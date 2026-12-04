/**
 * Bezorging van meldingen (M4, BOUWPLAN §7, ontwerp §6.3):
 * - hoog → Web Push direct naar elke ouder met inhoudsrecht (beheerder, ouder; nooit de verzorger),
 *   e-mail als terugval voor wie geen werkende push heeft;
 * - middel → dagoverzicht (e-mail), laag → weekoverzicht (e-mail); beide ook op het dashboard.
 *
 * Nooit inhoud in push of e-mail: alleen de vaste tekst met de bijnaam en een link naar het
 * dashboard (geen onderwerp, geen leeftijd, nooit Kindertelefoon of 113).
 */
import { pushEndpointToegestaan, STANDAARD_PUSH_DIENSTEN } from './push-diensten.js';
import type { Logger } from '../logger.js';
import type { GezinId, GezinOpslag, MeldingRij, Opslag, OuderId, PushAbonnement } from '../opslag/types.js';

export interface PushBericht {
  readonly titel: string;
  readonly tekst: string;
  /** Pad in de ouder-app; zonder inhoud (alleen een id). */
  readonly url: string;
}

export type PushUitkomst = 'ok' | 'weg' | 'fout';

export interface PushZender {
  readonly publiekeSleutel: string;
  stuur(abonnement: Pick<PushAbonnement, 'endpoint' | 'p256dh' | 'auth'>, bericht: PushBericht, dringend: boolean): Promise<PushUitkomst>;
}

export interface Mailer {
  stuur(aan: string, onderwerp: string, tekst: string): Promise<void>;
}

/** Review-r2 B1: vaste teksten zonder inhoud (ook geen naam of tijdstip). */
export const BEVEILIGING_TEKST = {
  inloglink: 'Er is ingelogd in Waarom met een e-maillink. Was jij dit niet? Open Waarom.',
  koppeling: 'De AI-koppeling van Waarom is gewijzigd. Was jij dit niet? Open Waarom.',
} as const;

/** `null` = Partner (M7 punt 4): een vaste tekst zonder naam; push en mail gaan via diensten van derden. */
export const pushTekst = (bijnaam: string | null) => (bijnaam === null ? 'Er is iets om naar te kijken in Waarom.' : `Er is iets om naar te kijken bij ${bijnaam}.`);
export const mailOnderwerp = (bijnaam: string | null) => (bijnaam === null ? 'Er is iets om naar te kijken in Waarom' : `Er is iets om naar te kijken bij ${bijnaam}`);

export interface BezorgAfhankelijkheden {
  readonly opslag: Opslag;
  readonly logger: Logger;
  /** Het adres voor links in meldingen; een functie als het kan veranderen (Thuis: na de wizard). */
  readonly origin: string | (() => string);
  readonly nu: () => Date;
  readonly push?: PushZender | undefined;
  readonly mail?: Mailer | undefined;
  /** Review-r2 M1: alleen naar deze pushdiensten (standaard STANDAARD_PUSH_DIENSTEN). */
  readonly pushDiensten?: readonly string[];
}

export interface Bezorger {
  readonly push: PushZender | undefined;
  /** Na het opslaan van een melding. Hoog: meteen; middel en laag wachten op het overzicht. */
  nieuweMelding(gezinId: GezinId, meldingId: string): Promise<void>;
  /** Dag- (middel) of weekoverzicht (laag) voor alle gezinnen. */
  overzicht(soort: 'dag' | 'week'): Promise<number>;
  /**
   * Review-r2 B1: een login met een e-maillink of een nieuwe AI-koppeling. Alleen push (nooit e-mail: wie de SMTP
   * beheert, kan die lezen of tegenhouden), naar beheerders en ouders, vaste tekst zonder inhoud.
   */
  beveiliging(gezinId: GezinId, soort: 'inloglink' | 'koppeling'): Promise<void>;
  /** Systeemmelding zonder kind (tegoed laag): push + e-mail naar beheerders en ouders. */
  systeem(gezinId: GezinId, tekst: string): Promise<void>;
  /**
   * QA-F4: een ouder zette net push of e-mail aan. Hoog-meldingen van de laatste 30 dagen die niemand
   * bereikten ('geen') en die deze ouder nog niet beoordeelde, gaan alsnog naar deze ouder.
   * Geeft het aantal bezorgde meldingen.
   */
  naKanaal(gezinId: GezinId, ouderId: OuderId): Promise<number>;
  /** "Werken meldingen?": een vaste testmelding naar de apparaten van één ouder. */
  test(gezinId: GezinId, ouderId: OuderId): Promise<{ push: number; gelukt: number }>;
}

export function maakBezorger({ opslag, logger, origin, nu, push, mail, pushDiensten = STANDAARD_PUSH_DIENSTEN }: BezorgAfhankelijkheden): Bezorger {
  const basis = typeof origin === 'function' ? origin : () => origin;
  const ontvangers = (g: GezinOpslag) => g.ouders.lijst().filter((o) => o.rol !== 'verzorger');

  /** Push naar alle apparaten van één ouder; true als er minstens één aankwam. */
  async function pushNaar(g: GezinOpslag, ouderId: OuderId, bericht: PushBericht, dringend: boolean): Promise<{ push: number; gelukt: number }> {
    if (!push) return { push: 0, gelukt: 0 };
    // Ook bij het versturen: een oud abonnement buiten de lijst krijgt niets (review-r2 M1).
    const abonnementen = g.push.lijst().filter((a) => a.ouderId === ouderId && pushEndpointToegestaan(a.endpoint, pushDiensten));
    let gelukt = 0;
    for (const a of abonnementen) {
      let u: PushUitkomst;
      try {
        u = await push.stuur(a, bericht, dringend);
      } catch {
        u = 'fout';
      }
      if (u === 'ok') gelukt++;
      // De pushdienst zegt dat het abonnement niet meer bestaat: opruimen.
      else if (u === 'weg') g.push.verwijder(a.endpoint);
      else logger.waarschuwing('push mislukt', {});
    }
    return { push: abonnementen.length, gelukt };
  }

  async function mailNaar(aan: string | null, onderwerp: string, tekst: string): Promise<boolean> {
    if (!mail || !aan) return false;
    try {
      await mail.stuur(aan, onderwerp, tekst);
      return true;
    } catch (f) {
      logger.waarschuwing('e-mail mislukt', { fout: f instanceof Error ? f.name : 'onbekend' });
      return false;
    }
  }

  return {
    push,
    async nieuweMelding(gezinId, meldingId) {
      const g = opslag.voorGezin(gezinId);
      const m = g.meldingen.haal(meldingId);
      if (!m || m.ernst !== 'hoog' || m.bezorgdOp) return;
      const kind = g.kinderen.haal(m.kindId);
      if (!kind) return;
      const naam = opslag.modus === 'partner' ? null : kind.bijnaam;
      const bericht: PushBericht = { titel: 'Waarom', tekst: pushTekst(naam), url: `/ouder/#melding=${m.id}` };
      let pushOk = 0;
      let mailOk = 0;
      for (const o of ontvangers(g)) {
        const p = await pushNaar(g, o.id, bericht, true);
        pushOk += p.gelukt;
        // E-mail als terugval: alleen voor wie geen push ontving.
        if (p.gelukt === 0 && (await mailNaar(o.email, mailOnderwerp(naam), `Open Waarom om te kijken: ${basis()}/ouder/`))) mailOk++;
      }
      g.meldingen.markeerBezorgd([m.id], pushOk ? 'push' : mailOk ? 'mail' : 'geen', nu().toISOString());
      if (!pushOk && !mailOk) logger.waarschuwing('melding hoog niet bezorgd: geen werkende push of e-mail', {});
    },

    async naKanaal(gezinId, ouderId) {
      const g = opslag.voorGezin(gezinId);
      const o = ontvangers(g).find((x) => x.id === ouderId);
      if (!o) return 0;
      const sinds = new Date(nu().getTime() - 30 * 24 * 60 * 60_000).toISOString();
      const open = g.meldingen.lijst({ sinds, max: 50 }).filter((m) => m.ernst === 'hoog' && m.bezorging === 'geen' && g.meldingen.beoordelingVan(m.id, ouderId) === null);
      let bezorgd = 0;
      for (const m of open) {
        const kind = g.kinderen.haal(m.kindId);
        if (!kind) continue;
        const naam = opslag.modus === 'partner' ? null : kind.bijnaam;
        const p = await pushNaar(g, o.id, { titel: 'Waarom', tekst: pushTekst(naam), url: `/ouder/#melding=${m.id}` }, true);
        const ok = p.gelukt > 0 ? 'push' : (await mailNaar(o.email, mailOnderwerp(naam), `Open Waarom om te kijken: ${basis()}/ouder/`)) ? 'mail' : null;
        if (ok) {
          g.meldingen.markeerBezorgd([m.id], ok, nu().toISOString());
          bezorgd++;
        }
      }
      if (bezorgd) logger.info('hoog-melding alsnog bezorgd na nieuw kanaal', { aantal: bezorgd });
      return bezorgd;
    },

    async overzicht(soort) {
      const ernst = soort === 'dag' ? 'middel' : 'laag';
      let n = 0;
      for (const gezinId of opslag.gezinnen.lijstIds()) {
        const g = opslag.voorGezin(gezinId);
        const open = g.meldingen.onbezorgd(ernst);
        if (!open.length) continue;
        const namen = [...new Set(open.map((m: MeldingRij) => g.kinderen.haal(m.kindId)?.bijnaam).filter((x): x is string => !!x))];
        const onderwerp = soort === 'dag' ? 'Waarom: dagoverzicht' : 'Waarom: weekoverzicht';
        const tekst = `Er ${open.length === 1 ? 'staat 1 melding' : `staan ${open.length} meldingen`} voor je klaar${opslag.modus === 'partner' ? '' : ` bij ${namen.join(' en ')}`}. Open Waarom om te kijken: ${basis()}/ouder/`;
        let verstuurd = 0;
        for (const o of ontvangers(g)) if (await mailNaar(o.email, onderwerp, tekst)) verstuurd++;
        g.meldingen.markeerBezorgd(
          open.map((m) => m.id),
          verstuurd ? (soort === 'dag' ? 'dagoverzicht' : 'weekoverzicht') : 'geen',
          nu().toISOString(),
        );
        n += open.length;
      }
      return n;
    },

    async systeem(gezinId, tekst) {
      const g = opslag.voorGezin(gezinId);
      for (const o of ontvangers(g)) {
        const p = await pushNaar(g, o.id, { titel: 'Waarom', tekst, url: '/ouder/' }, false);
        if (p.gelukt === 0) await mailNaar(o.email, 'Waarom', `${tekst} ${basis()}/ouder/`);
      }
    },

    async beveiliging(gezinId, soort) {
      const g = opslag.voorGezin(gezinId);
      const tekst = BEVEILIGING_TEKST[soort];
      for (const o of ontvangers(g)) await pushNaar(g, o.id, { titel: 'Waarom', tekst, url: '/ouder/' }, true);
    },

    async test(gezinId, ouderId) {
      const g = opslag.voorGezin(gezinId);
      return pushNaar(g, ouderId, { titel: 'Waarom', tekst: 'Meldingen werken op dit apparaat.', url: '/ouder/' }, false);
    },
  };
}
