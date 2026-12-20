/**
 * Ouderomgeving (M2-deel): gezin, kinderen, tablet koppelen, budget en tijden, extra vraag,
 * apparaten intrekken, rollen en uitnodigingen, wijzigingslog.
 *
 * Rollen (afgedwongen hier, niet in de app):
 * - beheerder: alles, ook rollen en uitnodigingen;
 * - ouder: alles behalve rollen en uitnodigingen;
 * - verzorger: alleen tijden en budget (lezen en wijzigen, extra vraag). Nooit inhoud: geen
 *   gesprekken, meldingen of gezinslaag, geen kinderen toevoegen, geen tablets koppelen.
 *
 * Het `GezinId` komt alleen uit de sessie. Een kind- of apparaat-id uit de URL wordt altijd binnen
 * dat gezin opgezocht; van een ander gezin is het "niet gevonden".
 */
import { herstelkaartBevestigd, toonHerstelkaart } from '../thuis/herstelkaart.js';
import type { BackupGezondheid } from '../backup/backup.js';
import { Hono, type Context, type MiddlewareHandler } from 'hono';
import type { Bezorger } from '../meldingen/bezorging.js';
import { meldingRoutes } from './ouder-meldingen.js';
import { instellingenRoutes } from './ouder-instellingen.js';
import { onboardingRoutes, TOESTEMMING_VERSIES, type OnboardingAfhankelijkheden } from './ouder-onboarding.js';
import { leesToestemming, privacyVersieNu, zetToestemming } from '../partner/toestemming.js';
import type { Relais, RelaisDoel } from '../partner/relais.js';
import { systeemMelding } from '../meldingen/systeem.js';
import { dashboardRoutes, kindKort, openMeldingen } from './ouder-dashboard.js';
import { gezinslaagRoutes, type GezinslaagAfhankelijkheden } from './ouder-gezinslaag.js';
import { csrf, leesJson, vereisOuder, vereisRol, type AuthVariabelen } from '../auth/sessie.js';
import { BEVEILIGING_DAGEN } from '../opslag/partner-sqlite.js';
import { hashToken, nieuwToken } from '../auth/tokens.js';
import { lokaalMoment, strengste } from '../budget/regels.js';
import { bewaardeStem, isStem, stemOpties } from '../spraak/piper.js';
import { OpslagFout, ROLLEN, type ApparaatId, type GezinOpslag, type Kind, type KindId, type Leeftijdsgroep, type Opslag, type OuderId, type Rol, type Tijden } from '../opslag/types.js';

export const KOPPELCODE_MS = 5 * 60_000;
export const UITNODIGING_MS = 48 * 60 * 60_000;
export const STANDAARD_EXTRA_PER_DAG = 10;
/** Zoveel extra vragen kan een ouder in één keer geven (de knoppen in het dashboard). */
export const EXTRA_STAPPEN = [1, 5, 10] as const;

/** Plafond voor extra vragen per kind per dag (review-r2 M2); standaard 10, de beheerder stelt 0–20 in. */
export function extraPlafond(g: GezinOpslag, kindId: KindId): number {
  const w = g.instellingen.haal(kindId)['extraPerDag'];
  return typeof w === 'number' && Number.isInteger(w) && w >= 0 && w <= 20 ? w : STANDAARD_EXTRA_PER_DAG;
}

/** De UI rekent met halfopen groepen 3-5/6-8/9-11; de server met 3-6/6-9/9-12. Zelfde grenzen. */
const UI_NAAR_GROEP: Readonly<Record<string, Leeftijdsgroep>> = { '3-5': '3-6', '6-8': '6-9', '9-11': '9-12', '12+': '12+', '3-6': '3-6', '6-9': '6-9', '9-12': '9-12' };
export const GROEP_NAAR_UI: Readonly<Record<Leeftijdsgroep, string>> = { '3-6': '3-5', '6-9': '6-8', '9-12': '9-11', '12+': '12+' };

/** Review-r2 M2 (Partner): zoveel gekoppelde tablets per gezin. */
export const MAX_TABLETS_PARTNER = 10;

export interface OuderAfhankelijkheden {
  readonly opslag: Opslag;
  readonly origin: string;
  readonly tijdzone: string;
  readonly nu: () => Date;
  /** M4: gezinslaag, proefgesprek, meldingen, dashboard. */
  readonly m4?: OuderM4Afhankelijkheden;
  /** M5 (Thuis): hoe het met de back-up staat, voor het dashboard. */
  readonly backup?: () => BackupGezondheid;
  /** M5 (Thuis, review-r2 L2): de back-ups wissen als het gezin verwijderd wordt. */
  readonly wisBackups?: () => number;
  /** M7 punt 4 (Partner): het relais telefoon → apparaat (gedeeld met de kindroutes). */
  readonly relais?: Relais;
}

export interface OuderM4Afhankelijkheden extends GezinslaagAfhankelijkheden, Omit<OnboardingAfhankelijkheden, 'serversleutel' | 'logger'> {
  readonly serversleutel: Uint8Array;
  readonly bezorger?: Bezorger;
  readonly pushDiensten?: readonly string[];
}

export type C = Context<{ Variables: AuthVariabelen }>;

/** Wat de deelroutes (M4) van de ouderomgeving delen. */
export interface OuderHulp {
  readonly opslag: Opslag;
  readonly origin: string;
  readonly tijdzone: string;
  readonly nu: () => Date;
  gezin(c: C): GezinOpslag;
  kindVan(c: C): { g: GezinOpslag; kind: Kind } | undefined;
  log(c: C, wat: string, kindId?: KindId, voorVerzorger?: boolean): void;
  fout(c: C, status: 400 | 403 | 404 | 409 | 429 | 503, tekst: string): Response;
  readonly inhoud: MiddlewareHandler;
  readonly beheer: MiddlewareHandler;
}

const fout = (c: C, status: 400 | 403 | 404 | 409 | 429 | 503, tekst: string) => c.json({ fout: tekst }, status);

function leesTijden(waarde: unknown): Tijden | null | undefined {
  if (waarde === null) return null;
  if (typeof waarde !== 'object' || waarde === undefined) return undefined;
  const w = waarde as Record<string, unknown>;
  const venster = (v: unknown) => (Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'string') ? { van: v[0] as string, tot: v[1] as string } : undefined);
  const doordeweeks = venster(w['doordeweeks']);
  const weekend = venster(w['weekend']);
  return doordeweeks && weekend ? { doordeweeks, weekend } : undefined;
}

function leesRegel(body: Record<string, unknown> | undefined) {
  if (!body) return undefined;
  const v = body['vragenPerDag'];
  const e = body['maxPerMaandEuro'];
  const tijden = leesTijden(body['tijden']);
  if (!(v === null || (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100))) return undefined;
  if (!(e === null || (typeof e === 'number' && Number.isFinite(e) && e >= 0 && e <= 1000))) return undefined;
  if (tijden === undefined) return undefined;
  return { vragenPerDag: v, maxMaandMicroEur: e === null ? null : Math.round(e * 1_000_000), tijden };
}

/** AI-koppeling voor de gezinskop (M4). `laag-tegoed` zet de tegoedcontrole (nachtelijke taak). */
export function aiStatus(g: GezinOpslag, nu: Date): { status: 'geen' | 'actief' | 'weg' | 'laag-tegoed'; limietEuro: number | null; vervaltOp: string | null } {
  const k = g.koppelingen.actief();
  if (!k) return { status: 'geen', limietEuro: null, vervaltOp: null };
  const limietEuro = k.limietMicroEur === null ? null : Math.round(k.limietMicroEur / 10_000) / 100;
  if (k.vervaltOp && Date.parse(k.vervaltOp) <= nu.getTime()) return { status: 'weg', limietEuro, vervaltOp: k.vervaltOp };
  const laag = g.gezinInstellingen.haal()['tegoedLaag'] === true;
  return { status: laag ? 'laag-tegoed' : 'actief', limietEuro, vervaltOp: k.vervaltOp };
}

/** Euro met 4 decimalen: een vraag kost vaak minder dan een cent. */
const euro = (micro: number) => Math.round(micro / 100) / 10_000;

export function ouderRoutes({ opslag, origin, tijdzone, nu, m4, backup, wisBackups, relais }: OuderAfhankelijkheden): Hono<{ Variables: AuthVariabelen }> {
  const app = new Hono<{ Variables: AuthVariabelen }>();
  app.use('*', csrf(origin));
  app.use('*', vereisOuder(opslag, origin, nu));

  const inhoud = vereisRol('beheerder', 'ouder');
  const beheer = vereisRol('beheerder');
  const gezin = (c: C): GezinOpslag => opslag.voorGezin(c.get('ouder').gezinId);
  const kindVan = (c: C): { g: GezinOpslag; kind: Kind } | undefined => {
    const g = gezin(c);
    const kind = g.kinderen.haal(c.req.param('kindId') as KindId);
    return kind ? { g, kind } : undefined;
  };
  /** `voorVerzorger`: budget, tijden en apparaten; de rest is alleen voor wie inhoud ziet (review-r2 L2). */
  const log = (c: C, wat: string, kindId?: KindId, voorVerzorger = false) => gezin(c).wijzigingen.log(wat, { ouderId: c.get('ouder').ouderId, ...(kindId ? { kindId } : {}) }, { voorVerzorger });
  const persoon = (o: { id: OuderId; weergavenaam: string; rol: Rol }) => ({ id: o.id, naam: o.weergavenaam, rol: o.rol });

  /**
   * Review-r2 B1 (Partner). `beveiliging`: logins met een e-maillink en nieuwe AI-koppelingen van de laatste
   * 30 dagen die deze ouder nog niet zag (voor de banner "Was jij dit?"); niet voor de verzorger, die kan er
   * niets aan doen. `inloglink`: staat inloggen met een e-maillink aan, en mag deze ouder het uitzetten (alleen
   * met een passkey, anders sluit hij zichzelf buiten).
   */
  const partnerBeveiliging = (c: C, rol: Rol | undefined) => {
    const p = opslag.partner;
    const { gezinId, ouderId, tokenHash } = c.get('ouder');
    if (!p) return {};
    const sinds = new Date(nu().getTime() - BEVEILIGING_DAGEN * 86_400_000).toISOString();
    return {
      beveiliging: rol === 'verzorger' ? [] : p.beveiligingOngezien(gezinId, ouderId, sinds, tokenHash),
      inloglink: { aan: !p.inloglinkUit(ouderId), magUit: gezin(c).ouders.passkeys(ouderId).length > 0 },
    };
  };

  if (opslag.partner) {
    const p = opslag.partner;
    /**
     * De banner is gezien ("Ja, dat was ik", of na het intrekken). Review-r2 nacontrole: alleen voor de gebeurtenissen
     * die deze sessie mag bevestigen (ze bestond al ervoor en veroorzaakte ze niet); de rest blijft staan.
     */
    app.post('/beveiliging/gezien', (c) => {
      const { gezinId, ouderId, tokenHash } = c.get('ouder');
      const sinds = new Date(nu().getTime() - BEVEILIGING_DAGEN * 86_400_000).toISOString();
      return c.json({ ok: true, gezien: p.zetBeveiligingGezien(gezinId, ouderId, sinds, tokenHash) });
    });
    /** Inloggen met een e-maillink aan of uit, per ouder; uit kan alleen met een passkey. */
    app.put('/inloglink', async (c) => {
      const aan = (await leesJson(c))?.['aan'];
      if (typeof aan !== 'boolean') return fout(c, 400, 'Ongeldige keuze.');
      const { ouderId } = c.get('ouder');
      if (!aan && gezin(c).ouders.passkeys(ouderId).length === 0) return fout(c, 409, 'Maak eerst een passkey. Anders kun je niet meer inloggen.');
      p.zetInloglinkUit(ouderId, !aan);
      log(c, aan ? 'Inloggen met een e-maillink aangezet' : 'Inloggen met een e-maillink uitgezet');
      return c.json({ ok: true });
    });
  }

  app.get('/gezin', (c) => {
    const g = gezin(c);
    const ik = g.ouders.haal(c.get('ouder').ouderId);
    const namen = new Map(g.kinderen.lijst().map((k) => [k.id as string, k.bijnaam]));
    return c.json({
      naam: g.gezin.naam,
      ikBen: ik ? persoon(ik) : null,
      ouders: g.ouders.lijst().map(persoon),
      kinderen: g.kinderen.lijst().map((k) => {
        const kort = kindKort(g, k, nu(), { ouderId: c.get('ouder').ouderId, rol: ik?.rol ?? 'verzorger' });
        if (opslag.modus !== 'partner') return kort;
        const t = leesToestemming(g, k.id);
        return { ...kort, toestemming: { versie: t?.versie ?? null, ingetrokken: Boolean(t?.ingetrokkenOp) } };
      }),
      // Partner: gezinId voor de AAD van het relais (waarom-relais-v1|gezin|doel); de ouder kent zijn gezin al.
      ...(opslag.modus === 'partner' ? { privacyVersieNu: privacyVersieNu(), gezinId: c.get('ouder').gezinId, ...partnerBeveiliging(c, ik?.rol) } : {}),
      ai: aiStatus(g, nu()),
      toestemmingVersie: typeof g.gezinInstellingen.haal()['toestemmingVersie'] === 'string' ? g.gezinInstellingen.haal()['toestemmingVersie'] : null,
      // M5: de wizard wacht in stap 3 tot de ouder zijn herstelkaart heeft bewaard.
      herstelkaartBevestigd: herstelkaartBevestigd(g, c.get('ouder').ouderId),
      // M5-aanvulling: rood op het dashboard zolang de back-up mislukt of uitblijft. Niet voor de verzorger
      // (die krijgt ook de melding niet); null in Partner.
      backup: backup && ik?.rol !== 'verzorger' ? backup() : null,
      // Zorgmeldingen bovenaan: alleen voor wie inhoud mag zien; zonder inhoud (alleen titel bij niet-generiek).
      meldingen: ik?.rol === 'verzorger' ? [] : openMeldingen(g, nu(), c.get('ouder').ouderId).map((m) => ({ id: m.id, kindId: m.kindId, kindBijnaam: namen.get(m.kindId) ?? '', tijd: m.tijd, ernst: m.ernst, titel: null, nietVerstuurd: m.ernst === 'hoog' && m.bezorging === 'geen' })),
    });
  });

  // M5: de herstelkaart van deze ouder, zolang hij niet is bevestigd (daarna is de code weg).
  app.get('/herstelkaart', (c) => {
    const g = gezin(c);
    const k = m4 ? toonHerstelkaart(g, c.get('ouder').ouderId, m4.serversleutel) : null;
    if (!k) return c.json({ fout: 'Er is geen herstelkaart om te tonen.' }, 404);
    return c.json({ sleutel: k.sleutel, gezinsnaam: g.gezin.naam, datum: new Date(k.datum).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: tijdzone }) });
  });

  app.post('/herstelkaart/bevestig', (c) => {
    const g = gezin(c);
    g.herstelkaarten?.bevestig(c.get('ouder').ouderId);
    return c.body(null, 204);
  });

  app.post('/kinderen', inhoud, async (c) => {
    const body = await leesJson(c);
    const groep = UI_NAAR_GROEP[String(body?.['groep'])];
    const regel = leesRegel(body);
    const bijnaam = body?.['bijnaam'];
    const noemt = body?.['ouders'] ?? '';
    if (!groep || !regel || typeof bijnaam !== 'string' || typeof noemt !== 'string' || noemt.length > 40) return fout(c, 400, 'Vul alle velden goed in.');
    const g = gezin(c);
    let kind: Kind;
    try {
      kind = g.kinderen.voegToe({ bijnaam, leeftijdsgroep: groep });
      g.regels.zet(kind.id, c.get('ouder').ouderId, regel);
    } catch (f) {
      if (f instanceof OpslagFout) return fout(c, 400, f.message);
      throw f;
    }
    // Stem (stap 4) en "Leermodus altijd aan" (stap 3) bij het aanmaken.
    const stem = body?.['stem'];
    const leermodusAltijd = (body?.['tijden'] as Record<string, unknown> | undefined)?.['leermodusAltijd'] === true;
    g.instellingen.zet(kind.id, {
      ...(noemt.trim() ? { ouders: noemt.trim() } : {}),
      ...(isStem(stem) ? { stem } : {}),
      ...(leermodusAltijd ? { gezinslaag: { [c.get('ouder').ouderId]: { leermodus: 'hint' } } } : {}),
    });
    log(c, `Kind toegevoegd: ${kind.bijnaam}`, kind.id);
    return c.json({ id: kind.id, bijnaam: kind.bijnaam, groep: GROEP_NAAR_UI[kind.leeftijdsgroep], leeftijd: null, meldingen: 0 }, 201);
  });

  app.post('/kinderen/:kindId/koppelcode', inhoud, (c) => {
    const k = kindVan(c);
    if (!k) return fout(c, 404, 'Niet gevonden.');
    // Review-r2 S1 (M7): in Partner eerst de gezinssleutel. Anders krijgt de tablet geen sleutels en heeft
    // een melding geen inhoud die een ouder kan openen.
    if (opslag.partner && !opslag.partner.pk(k.g.gezinId)) return fout(c, 409, 'Maak eerst je herstelkaart. Daarna kun je een tablet koppelen.');
    // Review-r2 M2: hooguit MAX_TABLETS_PARTNER tablets per gezin (ook bij het koppelen zelf gecontroleerd).
    if (opslag.partner && k.g.apparaten.lijst().filter((a) => !a.ingetrokkenOp).length >= MAX_TABLETS_PARTNER) return fout(c, 409, `Er zijn al ${MAX_TABLETS_PARTNER} tablets gekoppeld. Ontkoppel er eerst een.`);
    const code = nieuwToken();
    const sinds = nu();
    const verlooptOp = new Date(sinds.getTime() + KOPPELCODE_MS);
    opslag.toegang.maakKoppelcode(hashToken(code), c.get('ouder').gezinId, k.kind.id, verlooptOp.toISOString());
    // De code staat in het #fragment: dat gaat nooit naar een server of in een log.
    return c.json({ code, link: `${origin}/kind/#koppel=${code}`, verlooptOpMs: verlooptOp.getTime(), sinds: sinds.toISOString() });
  });

  app.get('/kinderen/:kindId/koppelstatus', inhoud, (c) => {
    const k = kindVan(c);
    if (!k) return fout(c, 404, 'Niet gevonden.');
    const sinds = c.req.query('sinds');
    if (!sinds || Number.isNaN(Date.parse(sinds))) return fout(c, 400, 'sinds ontbreekt.');
    const status = opslag.toegang.koppelStatus(c.get('ouder').gezinId, k.kind.id, sinds);
    return c.json({ apparaat: status?.naam ?? null, apparaatId: status?.apparaatId ?? null });
  });

  // M7 punt 7 (Partner): toestemming per kind, met de versie van de privacyverklaring. Ouder of beheerder.
  if (opslag.modus === 'partner') {
    app.put('/kinderen/:kindId/toestemming', inhoud, async (c) => {
      const k = kindVan(c);
      if (!k) return fout(c, 404, 'Onbekend kind.');
      const versie = (await leesJson(c))?.['versie'];
      if (typeof versie !== 'string' || !(TOESTEMMING_VERSIES as readonly string[]).includes(versie)) return fout(c, 400, 'Onbekende versie van de privacyverklaring.');
      zetToestemming(k.g, k.kind.id, { versie, op: nu().toISOString(), door: c.get('ouder').ouderId, ingetrokkenOp: null });
      log(c, `Toestemming gegeven voor ${k.kind.bijnaam} (privacyverklaring ${versie})`, k.kind.id);
      return c.json({ ok: true });
    });
    // M7 punt 4: sleutels en back-ups. Alles alleen voor beheerder en ouder; een verzorger krijgt nooit S
    // (review-r2) en ook geen back-up of pk. De server ziet alleen pk en cijfertekst.
    const partner = opslag.partner;
    if (partner && relais) {
      app.get('/sleutel', inhoud, (c) => {
        const pk = partner.pk(c.get('ouder').gezinId);
        return c.json({ pk: pk ? Buffer.from(pk).toString('base64') : null });
      });
      app.put('/sleutel', beheer, async (c) => {
        const ruw = (await leesJson(c))?.['pk'];
        const pk = typeof ruw === 'string' && /^[A-Za-z0-9+/]{43}=$/.test(ruw) ? Buffer.from(ruw, 'base64') : null;
        if (!pk || pk.length !== 32) return fout(c, 400, 'Ongeldige sleutel.');
        if (!partner.zetPk(c.get('ouder').gezinId, pk)) return fout(c, 409, 'Dit gezin heeft al een sleutel.');
        log(c, 'Gezinssleutel ingesteld');
        return c.json({ ok: true });
      });
      /**
       * Herstelkaart kwijt (alleen de beheerder): een nieuwe S op de telefoon, hier de nieuwe pk. `oud` moet de
       * huidige pk zijn (de app haalt hem net op), zodat een verouderd scherm niets overschrijft. Gevolgen, die
       * de app vooraf toont: oude meldingsboxen en back-ups zijn onleesbaar, alle tablets worden ontkoppeld
       * (zij hebben sleutels uit de oude S) en de andere ouders moeten de nieuwe kaart intypen. Het hele gezin
       * krijgt bericht, zodat een vernieuwing door iemand anders niet onopgemerkt blijft.
       */
      app.post('/sleutel/vernieuw', beheer, async (c) => {
        const b = await leesJson(c);
        const lees = (ruw: unknown) => (typeof ruw === 'string' && /^[A-Za-z0-9+/]{43}=$/.test(ruw) ? Buffer.from(ruw, 'base64') : null);
        const nieuw = lees(b?.['pk']);
        const oud = lees(b?.['oud']);
        if (!nieuw || nieuw.length !== 32 || !oud || oud.length !== 32) return fout(c, 400, 'Ongeldige sleutel.');
        const g = gezin(c);
        if (!partner.pk(g.gezinId)) return fout(c, 409, 'Dit gezin heeft nog geen herstelkaart. Maak er eerst een.');
        if (Buffer.compare(nieuw, oud) === 0) return fout(c, 400, 'Dit is dezelfde sleutel.');
        if (!partner.vernieuwPk(g.gezinId, oud, nieuw)) return fout(c, 409, 'De herstelkaart is intussen al vernieuwd. Begin opnieuw.');
        let tablets = 0;
        for (const a of g.apparaten.lijst()) if (!a.ingetrokkenOp && g.apparaten.trekIn(a.id)) tablets++;
        log(c, `Nieuwe herstelkaart gemaakt${tablets ? `; ${tablets === 1 ? '1 tablet' : `${tablets} tablets`} ontkoppeld` : ''}`);
        const wie = g.ouders.haal(c.get('ouder').ouderId)?.weergavenaam ?? 'De beheerder';
        void m4?.bezorger
          ?.systeem(g.gezinId, `${wie} heeft een nieuwe herstelkaart gemaakt voor Waarom. Op andere telefoons typ je de nieuwe kaart in; tablets koppel je opnieuw. Was jij dit niet? Neem dan contact op met de beheerder van je gezin.`)
          .catch(() => undefined);
        return c.json({ ok: true, tablets });
      });
      app.post('/relais', inhoud, async (c) => {
        const b = await leesJson(c);
        const gezinId = c.get('ouder').gezinId;
        let doel: RelaisDoel;
        if (b?.['doel'] === 'telefoon') doel = { soort: 'telefoon', ouderId: c.get('ouder').ouderId };
        else if (b?.['doel'] === 'tablet') {
          const apparaatId = b['apparaatId'] ?? null;
          if (apparaatId !== null && !(typeof apparaatId === 'string' && gezin(c).apparaten.lijst().some((a) => a.id === apparaatId && !a.ingetrokkenOp))) return fout(c, 404, 'Onbekende tablet.');
          doel = { soort: 'tablet', apparaatId: apparaatId };
        } else return fout(c, 400, 'Onbekend doel.');
        const uit = relais.zet(gezinId, b?.['id'], b?.['c'], doel, nu().getTime());
        if (uit === 'ongeldig') return fout(c, 400, 'Ongeldig relais.');
        if (uit === 'te-veel') return fout(c, 429, 'Te veel open relais. Probeer het over 5 minuten opnieuw.');
        return c.json({ ok: true });
      });
      app.post('/relais/ophalen', inhoud, async (c) => {
        const inh = relais.haal(c.get('ouder').gezinId, (await leesJson(c))?.['id'], { soort: 'telefoon' }, nu().getTime());
        if (!inh) return fout(c, 404, 'Deze code is verlopen of al gebruikt. Maak een nieuwe.');
        return c.json({ c: Buffer.from(inh).toString('base64') });
      });
      app.get('/backups', inhoud, (c) => {
        const g = gezin(c);
        const apparaten = new Map(g.apparaten.lijst().map((a) => [a.id as string, a]));
        return c.json(
          partner.backups(g.gezinId).flatMap((b) => {
            const a = apparaten.get(b.apparaatId);
            return a ? [{ apparaatId: b.apparaatId, kindId: a.kindId, naam: a.naam, tijdstip: b.tijdstip, inhoud: Buffer.from(b.inhoud).toString('base64') }] : [];
          }),
        );
      });
      // Standaard aan; per kind uit. Uit = de back-ups van dat kind weg, en de tablet stuurt er geen meer.
      app.put('/kinderen/:kindId/backup', inhoud, async (c) => {
        const k = kindVan(c);
        if (!k) return fout(c, 404, 'Onbekend kind.');
        const aan = (await leesJson(c))?.['aan'];
        if (typeof aan !== 'boolean') return fout(c, 400, 'Kies aan of uit.');
        k.g.instellingen.zet(k.kind.id, { ...k.g.instellingen.haal(k.kind.id), backupUit: !aan });
        if (!aan) for (const a of k.g.apparaten.lijst(k.kind.id)) partner.verwijderBackup(k.g.gezinId, a.id);
        log(c, `Back-up voor ${k.kind.bijnaam} ${aan ? 'aan' : 'uit'}`, k.kind.id);
        return c.json({ ok: true });
      });
    }

    app.delete('/kinderen/:kindId/toestemming', inhoud, (c) => {
      const k = kindVan(c);
      if (!k) return fout(c, 404, 'Onbekend kind.');
      const t = leesToestemming(k.g, k.kind.id);
      if (t && !t.ingetrokkenOp) zetToestemming(k.g, k.kind.id, { ...t, ingetrokkenOp: nu().toISOString() });
      log(c, `Toestemming ingetrokken voor ${k.kind.bijnaam}`, k.kind.id);
      return c.json({ ok: true });
    });
  }

  app.put('/kinderen/:kindId/regels', async (c) => {
    const k = kindVan(c);
    if (!k) return fout(c, 404, 'Niet gevonden.');
    const regel = leesRegel(await leesJson(c));
    if (!regel) return fout(c, 400, 'Vul alle velden goed in.');
    try {
      k.g.regels.zet(k.kind.id, c.get('ouder').ouderId, regel);
    } catch (f) {
      if (f instanceof OpslagFout) return fout(c, 400, f.message);
      throw f;
    }
    const tijden = regel.tijden ? `, tijden ${regel.tijden.doordeweeks.van}–${regel.tijden.doordeweeks.tot} / weekend ${regel.tijden.weekend.van}–${regel.tijden.weekend.tot}` : '';
    log(c, `Regels voor ${k.kind.bijnaam}: ${regel.vragenPerDag ?? '–'} vragen per dag, max € ${regel.maxMaandMicroEur === null ? '–' : euro(regel.maxMaandMicroEur)} per maand${tijden}`, k.kind.id, true);
    return c.json({ geldend: geldend(k.g, k.kind.id) });
  });

  const geldend = (g: GezinOpslag, kindId: KindId) => {
    const r = strengste(g.regels.lijst(kindId));
    return {
      vragenPerDag: r.vragenPerDag,
      maxPerMaandEuro: r.maxMaandMicroEur === null ? null : euro(r.maxMaandMicroEur),
      tijden: r.tijden && { doordeweeks: [r.tijden.doordeweeks.van, r.tijden.doordeweeks.tot], weekend: [r.tijden.weekend.van, r.tijden.weekend.tot] },
    };
  };

  /** De voorleesstem van een kind; het kind kan hem ook zelf kiezen (wie het laatst kiest, bepaalt). */
  app.get('/kinderen/:kindId/stem', (c) => {
    const k = kindVan(c);
    if (!k) return fout(c, 404, 'Niet gevonden.');
    return c.json({ stem: bewaardeStem(k.g.instellingen.haal(k.kind.id)['stem']), stemmen: stemOpties(m4?.stemmen) });
  });
  app.put('/kinderen/:kindId/stem', async (c) => {
    const k = kindVan(c);
    if (!k) return fout(c, 404, 'Niet gevonden.');
    const stem = (await leesJson(c))?.['stem'];
    if (!isStem(stem) || !m4?.stemmen?.beschikbaar(stem)) return fout(c, 400, 'Onbekende stem.');
    k.g.instellingen.zet(k.kind.id, { ...k.g.instellingen.haal(k.kind.id), stem });
    log(c, `Stem voor ${k.kind.bijnaam} gewijzigd`, k.kind.id);
    return c.json({ stem });
  });

  app.put('/kinderen/:kindId/extra-plafond', beheer, async (c) => {
    const k = kindVan(c);
    if (!k) return fout(c, 404, 'Niet gevonden.');
    const max = (await leesJson(c))?.['extraPerDag'];
    if (typeof max !== 'number' || !Number.isInteger(max) || max < 0 || max > 20) return fout(c, 400, 'Kies 0 tot 20.');
    k.g.instellingen.zet(k.kind.id, { ...k.g.instellingen.haal(k.kind.id), extraPerDag: max });
    log(c, `Plafond "één vraag extra" voor ${k.kind.bijnaam}: ${max} per dag`, k.kind.id, true);
    return c.json({ extraPerDag: max });
  });

  app.post('/kinderen/:kindId/extra-vraag', async (c) => {
    const k = kindVan(c);
    if (!k) return fout(c, 404, 'Niet gevonden.');
    const gevraagd = (await leesJson(c))?.['aantal'] ?? 1;
    if (!EXTRA_STAPPEN.some((x) => x === gevraagd)) return fout(c, 400, `Kies ${EXTRA_STAPPEN.join(', ')} vragen extra.`);
    const aantal = gevraagd as number;
    const { dag } = lokaalMoment(nu(), tijdzone);
    const max = extraPlafond(k.g, k.kind.id);
    const v = k.g.verbruik.extraVraag(k.kind.id, dag, max, aantal);
    if (!v) {
      const over = Math.max(0, max - k.g.verbruik.dag(k.kind.id, dag).extraVragen);
      return fout(c, 409, over === 0 ? `Vandaag kunnen er geen vragen extra meer bij (maximaal ${max} per dag).` : `Vandaag kunnen er nog maar ${over} ${over === 1 ? 'vraag' : 'vragen'} extra bij (maximaal ${max} per dag).`);
    }
    log(c, aantal === 1 ? `Eén vraag extra voor ${k.kind.bijnaam}` : `${aantal} vragen extra voor ${k.kind.bijnaam}`, k.kind.id, true);
    return c.json({ gebruikt: v.aantalVragen, totaal: strengste(k.g.regels.lijst(k.kind.id)).vragenPerDag + v.extraVragen });
  });

  app.delete('/kinderen/:kindId/apparaten/:apparaatId', inhoud, (c) => {
    const k = kindVan(c);
    if (!k) return fout(c, 404, 'Niet gevonden.');
    const id = c.req.param('apparaatId') as ApparaatId;
    if (!k.g.apparaten.lijst(k.kind.id).some((a) => a.id === id)) return fout(c, 404, 'Niet gevonden.');
    // Al ingetrokken: niets te doen (en geen tweede melding).
    if (!k.g.apparaten.trekIn(id)) return c.json({ ok: true });
    log(c, `Tablet van ${k.kind.bijnaam} ingetrokken`, k.kind.id, true);
    // Melding ontkoppeld apparaat (BOUWPLAN §7): de andere ouders zien het in het dagoverzicht.
    if (m4) {
      const wie = k.g.ouders.haal(c.get('ouder').ouderId)?.weergavenaam ?? 'een ouder';
      systeemMelding(k.g, m4.serversleutel, k.kind.id, 'apparaat_ontkoppeld', 'middel', `De tablet van ${k.kind.bijnaam} is ontkoppeld door ${wie}.`, opslag.partner?.pk(k.g.gezinId));
    }
    return c.json({ ok: true });
  });

  /** Een ingetrokken tablet uit het overzicht halen (zijn back-up gaat mee). Een gekoppelde tablet eerst intrekken. */
  app.delete('/kinderen/:kindId/apparaten/:apparaatId/verwijderen', inhoud, (c) => {
    const k = kindVan(c);
    if (!k) return fout(c, 404, 'Niet gevonden.');
    const id = c.req.param('apparaatId') as ApparaatId;
    const a = k.g.apparaten.lijst(k.kind.id).find((x) => x.id === id);
    if (!a) return fout(c, 404, 'Niet gevonden.');
    if (!a.ingetrokkenOp) return fout(c, 409, 'Trek de tablet eerst in.');
    k.g.apparaten.verwijder(id);
    log(c, `Ingetrokken tablet van ${k.kind.bijnaam} verwijderd`, k.kind.id, true);
    return c.json({ ok: true });
  });

  /** Budget, tijden, verbruik, apparaten en wijzigingen. Geen inhoud: ook voor de verzorger. */
  app.get('/kinderen/:kindId/overzicht', (c) => {
    const k = kindVan(c);
    if (!k) return fout(c, 404, 'Niet gevonden.');
    const moment = lokaalMoment(nu(), tijdzone);
    const r = geldend(k.g, k.kind.id);
    const vandaag = k.g.verbruik.dag(k.kind.id, moment.dag);
    const namen = new Map(k.g.kinderen.lijst().map((x) => [x.id, x.bijnaam]));
    const ouders = new Map(k.g.ouders.lijst().map((o) => [o.id as string, o.weergavenaam]));
    return c.json({
      kind: { id: k.kind.id, bijnaam: k.kind.bijnaam, groep: GROEP_NAAR_UI[k.kind.leeftijdsgroep] },
      regels: r,
      mijnRegel: k.g.regels.lijst(k.kind.id).find((x) => x.ouderId === c.get('ouder').ouderId) ?? null,
      vandaag: { gebruikt: vandaag.aantalVragen, totaal: r.vragenPerDag + vandaag.extraVragen },
      kosten: {
        totaalEuro: euro(k.g.verbruik.maandKosten(k.kind.id, moment.maand)),
        maxEuro: r.maxPerMaandEuro,
        perKind: k.g.verbruik.maandKostenPerKind(moment.maand).map((x) => ({ naam: namen.get(x.kindId) ?? '', euro: euro(x.microEur) })),
      },
      apparaten: k.g.apparaten.lijst(k.kind.id).map((a) => ({
        id: a.id,
        naam: a.naam,
        soort: 'kind',
        wie: k.kind.bijnaam,
        status: a.ingetrokkenOp ? 'ingetrokken' : a.laatstGezien ? `laatst gezien ${a.laatstGezien}` : 'gekoppeld',
      })),
      wijzigingen: k.g.wijzigingen.lijst({ kindId: k.kind.id, max: 20, verzorger: c.get('ouder').rol === 'verzorger' }).map((w) => ({ wie: (w.ouderId && ouders.get(w.ouderId)) || 'Waarom', wat: w.wat, wanneer: w.wanneer })),
    });
  });


  app.get('/ouders', (c) => c.json({ ouders: gezin(c).ouders.lijst().map(persoon) }));

  app.put('/ouders/:ouderId/rol', beheer, async (c) => {
    const rol = (await leesJson(c))?.['rol'];
    if (typeof rol !== 'string' || !(ROLLEN as readonly string[]).includes(rol)) return fout(c, 400, 'Onbekende rol.');
    const g = gezin(c);
    const doel = g.ouders.haal(c.req.param('ouderId') as OuderId);
    if (!doel) return fout(c, 404, 'Niet gevonden.');
    try {
      g.ouders.zetRol(doel.id, rol as Rol);
    } catch (f) {
      if (f instanceof OpslagFout) return fout(c, 409, f.message);
      throw f;
    }
    // Rol omlaag: bestaande sessies van die ouder vervallen, zodat de nieuwe rol meteen geldt.
    opslag.toegang.verwijderSessiesVanOuder(doel.id);
    log(c, `${doel.weergavenaam} is nu ${rol}`);
    return c.json({ ok: true });
  });

  app.post('/uitnodigingen', beheer, async (c) => {
    const rol = (await leesJson(c))?.['rol'];
    if (typeof rol !== 'string' || !(ROLLEN as readonly string[]).includes(rol)) return fout(c, 400, 'Onbekende rol.');
    const token = nieuwToken();
    const verlooptOp = new Date(nu().getTime() + UITNODIGING_MS);
    opslag.toegang.maakUitnodiging(hashToken(token), c.get('ouder').gezinId, rol as Rol, c.get('ouder').ouderId, verlooptOp.toISOString());
    log(c, `Uitnodiging gemaakt (${rol})`);
    return c.json({ link: `${origin}/ouder/#uitnodiging=${token}`, verlooptOpMs: verlooptOp.getTime() });
  });

  const hulp: OuderHulp = { opslag, origin, tijdzone, nu, gezin, kindVan, log, fout, inhoud, beheer };
  if (m4) {
    gezinslaagRoutes(app, hulp, m4);
    dashboardRoutes(app, hulp, m4);
    meldingRoutes(app, hulp, m4.bezorger, m4.pushDiensten);
    onboardingRoutes(app, hulp, m4);
    instellingenRoutes(app, hulp, { ...m4, ...(wisBackups ? { wisBackups } : {}) });
  }

  app.get('/wijzigingen', (c) => {
    const g = gezin(c);
    const ouders = new Map(g.ouders.lijst().map((o) => [o.id as string, o.weergavenaam]));
    return c.json({ wijzigingen: g.wijzigingen.lijst({ max: 100, verzorger: c.get('ouder').rol === 'verzorger' }).map((w) => ({ wie: (w.ouderId && ouders.get(w.ouderId)) || 'Waarom', wat: w.wat, wanneer: w.wanneer })) });
  });

  return app;
}
