/**
 * Dashboard (M4, BOUWPLAN §7, ontwerp §6.1): per kind de week (onderwerpen, gespreksopener),
 * gesprekken met zichtbaarheid per leeftijd, vandaag, kosten, tijden, leermodus, apparaten en
 * wijzigingen. Plus het hele gesprek (volgens de leeftijdsregels) en de zorgmeldingen.
 *
 * Zichtbaarheid (BOUWPLAN §7):
 * - 3–5: hele gesprekken;
 * - 6–8: samenvatting + heel gesprek; het kind ziet dat een ouder het opende;
 * - 9–11 en 12+: onderwerpen + weekoverzicht; heel gesprek alleen als het kind het deelde.
 *
 * "Samenvatting" en "opener" zijn vast samengesteld uit de goedgekeurde onderwerpen (geen extra
 * AI-aanroep, geen ruwe tekst van het kind): zie beslissingen M4.
 *
 * De verzorger ziet geen inhoud: wel vandaag, kosten, tijden en apparaten; onderwerpen en
 * gesprekken blijven leeg.
 */
import type { Hono } from 'hono';
import { leesJson, type AuthVariabelen } from '../auth/sessie.js';
import { geldendeLaag } from '../ouder/laag.js';
import { lokaalMoment, strengste } from '../budget/regels.js';
import { KluisFout, ontsleutelTekst } from '../kluis.js';
import type { Logger } from '../logger.js';
import { gezinssleutel } from '../opslag/gezinssleutel.js';
import type { GesprekRij, GezinOpslag, Kind, KindId, MeldingRij, OuderId, Rol } from '../opslag/types.js';
import { GROEP_NAAR_UI, type C, type OuderHulp } from './ouder.js';

export interface DashboardAfhankelijkheden {
  readonly serversleutel: Uint8Array;
  readonly logger: Logger;
}

const WEEK_MS = 7 * 24 * 60 * 60_000;
/** Een melding staat "open" tot een ouder hem beoordeelt, hoogstens 30 dagen. */
const OPEN_MS = 30 * 24 * 60 * 60_000;
const euro = (micro: number) => Math.round(micro / 100) / 10_000;

export type Zichtbaarheid = 'hele-gesprekken' | 'samenvatting-en-heel' | 'onderwerpen-en-gedeeld';
export function zichtbaarheid(groep: Kind['leeftijdsgroep']): Zichtbaarheid {
  return groep === '3-6' ? 'hele-gesprekken' : groep === '6-9' ? 'samenvatting-en-heel' : 'onderwerpen-en-gedeeld';
}
/** Mag de ouder het hele gesprek openen? */
export function magHeelGesprek(groep: Kind['leeftijdsgroep'], gesprek: Pick<GesprekRij, 'gedeeld'>): boolean {
  return zichtbaarheid(groep) !== 'onderwerpen-en-gedeeld' || gesprek.gedeeld;
}

const LEERMODUS_TEKST = { hint: 'Hint', uitleg: 'Uitleg', antwoord_buiten_huiswerk: 'Antwoord (bij huiswerk een hint)' } as const;

/** Open voor déze ouder (review-r1 M3): tot die ouder zelf "Was dit terecht?" beantwoordt. */
export function openMeldingen(g: GezinOpslag, nu: Date, ouderId: OuderId, kindId?: KindId): MeldingRij[] {
  return g.meldingen
    .lijst({ ...(kindId ? { kindId } : {}), sinds: new Date(nu.getTime() - OPEN_MS).toISOString(), max: 50 })
    // Zorgmeldingen: geen systeemmeldingen (tablet stil/ontkoppeld; die staan bij Apparaten en in het overzicht).
    .filter((m) => m.ernst !== 'laag' && !m.categorie.startsWith('apparaat_') && g.meldingen.beoordelingVan(m.id, ouderId) === null);
}

interface MeldingInhoud {
  tekst: string | null;
  gesprekstip: string | null;
}

export function dashboardRoutes(app: Hono<{ Variables: AuthVariabelen }>, h: OuderHulp, { serversleutel, logger }: DashboardAfhankelijkheden): void {
  const sleutel = (g: GezinOpslag): Uint8Array | undefined => {
    try {
      return gezinssleutel(g, serversleutel, false);
    } catch (f) {
      if (f instanceof KluisFout) logger.fout('gezinssleutel niet te openen', {});
      return undefined;
    }
  };
  const lees = (s: Uint8Array | undefined, blob: Uint8Array | null | string, context: string): string | null => {
    if (!s || !blob) return null;
    try {
      return ontsleutelTekst(s, typeof blob === 'string' ? Buffer.from(blob, 'base64') : blob, context);
    } catch {
      logger.fout('niet te ontsleutelen', {});
      return null;
    }
  };
  const isInhoud = (c: C) => c.get('ouder').rol !== 'verzorger';

  /** Onderwerpen van een gesprek (uit de versleutelde labels), in volgorde, zonder dubbele. */
  const onderwerpenVan = (g: GezinOpslag, s: Uint8Array | undefined, gesprek: GesprekRij) => {
    const uit: string[] = [];
    let vragen = 0;
    for (const b of g.gesprekken?.berichten(gesprek.id) ?? []) {
      if (b.rol === 'kind') vragen++;
      const o = b.label ? lees(s, b.label, `${g.gezinId}|${gesprek.id}|onderwerp`) : null;
      if (o && !uit.includes(o)) uit.push(o);
    }
    return { onderwerpen: uit, vragen };
  };

  const meldingInhoud = (g: GezinOpslag, m: MeldingRij): MeldingInhoud => {
    const json = lees(sleutel(g), m.samenvatting, `${g.gezinId}|melding`);
    if (!json) return { tekst: null, gesprekstip: null };
    try {
      const x = JSON.parse(json) as Record<string, unknown>;
      return { tekst: typeof x['tekst'] === 'string' ? x['tekst'] : null, gesprekstip: typeof x['gesprekstip'] === 'string' ? x['gesprekstip'] : null };
    } catch {
      return { tekst: null, gesprekstip: null };
    }
  };

  app.get('/kinderen/:kindId/dashboard', (c) => {
    const k = h.kindVan(c);
    if (!k) return h.fout(c, 404, 'Niet gevonden.');
    const { g, kind } = k;
    const nu = h.nu();
    const moment = lokaalMoment(nu, h.tijdzone);
    const r = strengste(g.regels.lijst(kind.id));
    const vandaag = g.verbruik.dag(kind.id, moment.dag);
    let vragenDezeWeek = 0;
    for (let d = 0; d < 7; d++) vragenDezeWeek += g.verbruik.dag(kind.id, lokaalMoment(new Date(nu.getTime() - d * 86_400_000), h.tijdzone).dag).aantalVragen;

    // Inhoud (alleen beheerder/ouder).
    const zicht = zichtbaarheid(kind.leeftijdsgroep);
    const telling = new Map<string, number>();
    const gesprekken: { id: string; tijd: string; titel: string; samenvatting: string; gedeeld: boolean }[] = [];
    if (isInhoud(c) && g.gesprekken) {
      const s = sleutel(g);
      for (const gesprek of g.gesprekken.lijst(kind.id, new Date(nu.getTime() - WEEK_MS).toISOString(), 30)) {
        const { onderwerpen, vragen } = onderwerpenVan(g, s, gesprek);
        for (const o of onderwerpen) telling.set(o, (telling.get(o) ?? 0) + 1);
        gesprekken.push({
          id: gesprek.id,
          tijd: gesprek.laatsteOp,
          titel: onderwerpen[0] ? hoofdletter(onderwerpen[0]) : 'Gesprek',
          samenvatting:
            zicht === 'onderwerpen-en-gedeeld'
              ? ''
              : `${vragen === 1 ? '1 vraag' : `${vragen} vragen`}${onderwerpen.length ? ` over ${opsomming(onderwerpen)}` : ''}.`,
          gedeeld: zicht === 'onderwerpen-en-gedeeld' ? gesprek.gedeeld : true,
        });
      }
    }
    const onderwerpen = [...telling].sort((a, b) => b[1] - a[1]).map(([naam, aantal]) => ({ naam, aantal }));
    const top = onderwerpen[0]?.naam;
    const laag = geldendeLaag(g.instellingen, kind.id);
    const ouderNamen = new Map(g.ouders.lijst().map((o) => [o.id as string, o.weergavenaam]));
    const pushApparaten = g.push.apparaten();
    const abonnementen = new Set(g.push.lijst().map((a) => a.ouderId as string));
    const namen = new Map(g.kinderen.lijst().map((x) => [x.id, x.bijnaam]));
    const stilNa = nu.getTime() - WEEK_MS;

    return c.json({
      kind: kindKort(g, kind, nu, { ouderId: c.get('ouder').ouderId, rol: c.get('ouder').rol }),
      zichtbaarheid: zicht,
      periode: 'Afgelopen 7 dagen',
      vragenDezeWeek,
      onderwerpen,
      opener: top ? `Vraag eens: "${kind.bijnaam}, wat weet jij over ${top}?"` : '',
      gesprekken,
      vandaag: { gebruikt: vandaag.aantalVragen, totaal: r.vragenPerDag === null ? null : r.vragenPerDag + vandaag.extraVragen },
      kosten: {
        totaalEuro: euro(g.verbruik.maandKosten(kind.id, moment.maand)),
        maxEuro: r.maxMaandMicroEur === null ? null : euro(r.maxMaandMicroEur),
        perKind: g.verbruik.maandKostenPerKind(moment.maand).map((x) => ({ naam: namen.get(x.kindId) ?? '', euro: euro(x.microEur) })),
      },
      tijden: r.tijden ? [`Doordeweeks ${r.tijden.doordeweeks.van}–${r.tijden.doordeweeks.tot}`, `Weekend ${r.tijden.weekend.van}–${r.tijden.weekend.tot}`] : ['Altijd'],
      leermodus: `${LEERMODUS_TEKST[laag.leermodus ?? (kind.leeftijdsgroep === '9-12' ? 'hint' : 'antwoord_buiten_huiswerk')]}${laag.schoolmodus ? ' · schoolmodus' : ''}`,
      apparaten: [
        ...g.apparaten.lijst(kind.id).map((a) => ({
          id: a.id,
          naam: a.naam,
          soort: 'kind' as const,
          wie: kind.bijnaam,
          status: a.ingetrokkenOp ? 'ingetrokken' : !a.laatstGezien ? 'gekoppeld' : Date.parse(a.laatstGezien) < stilNa ? 'lang niet gebruikt' : 'in gebruik',
        })),
        ...pushApparaten.map((a) => ({
          id: a.id,
          naam: a.naam,
          soort: 'ouder' as const,
          wie: ouderNamen.get(a.ouderId) ?? '',
          status: 'meldingen aan',
          meldingenWerken: abonnementen.has(a.ouderId),
        })),
      ],
      wijzigingen: g.wijzigingen.lijst({ kindId: kind.id, max: 20, verzorger: c.get('ouder').rol === 'verzorger' }).map((w) => ({ wie: (w.ouderId && ouderNamen.get(w.ouderId)) || 'Waarom', wat: w.wat, wanneer: w.wanneer })),
    });
  });

  app.get('/kinderen/:kindId/gesprekken', h.inhoud, (c) => {
    const k = h.kindVan(c);
    if (!k) return h.fout(c, 404, 'Niet gevonden.');
    const s = sleutel(k.g);
    const lijst = (k.g.gesprekken?.lijst(k.kind.id, '0000', 100) ?? []).map((gesprek) => {
      const { onderwerpen, vragen } = onderwerpenVan(k.g, s, gesprek);
      return { id: gesprek.id, tijd: gesprek.laatsteOp, onderwerpen, vragen, heelGesprek: magHeelGesprek(k.kind.leeftijdsgroep, gesprek) };
    });
    return c.json({ zichtbaarheid: zichtbaarheid(k.kind.leeftijdsgroep), gesprekken: lijst });
  });

  /** Het hele gesprek, als de leeftijdsregels dat toestaan. 6–8: het kind ziet dat je het opende. */
  app.get('/kinderen/:kindId/gesprekken/:gesprekId', h.inhoud, (c) => {
    const k = h.kindVan(c);
    if (!k || !k.g.gesprekken) return h.fout(c, 404, 'Niet gevonden.');
    const gesprek = k.g.gesprekken.haalGesprek(c.req.param('gesprekId') as GesprekRij['id']);
    if (!gesprek || gesprek.kindId !== k.kind.id) return h.fout(c, 404, 'Niet gevonden.');
    if (!magHeelGesprek(k.kind.leeftijdsgroep, gesprek)) return h.fout(c, 403, `${k.kind.bijnaam} heeft dit gesprek niet gedeeld.`);
    const s = sleutel(k.g);
    const beurten = k.g.gesprekken.berichten(gesprek.id).map((b) => ({ rol: b.rol, tekst: lees(s, b.inhoud, `${k.g.gezinId}|${gesprek.id}|${b.rol}`) ?? '(niet te lezen)', tijd: b.tijd }));
    if (zichtbaarheid(k.kind.leeftijdsgroep) === 'samenvatting-en-heel') {
      const ik = k.g.ouders.haal(c.get('ouder').ouderId);
      k.g.gesprekken.markeerBekeken(gesprek.id, ik?.weergavenaam ?? 'Je ouder', h.nu().toISOString());
    }
    h.log(c, `Heel gesprek van ${k.kind.bijnaam} geopend`, k.kind.id);
    return c.json({ id: gesprek.id, tijd: gesprek.laatsteOp, beurten, kindZietDit: zichtbaarheid(k.kind.leeftijdsgroep) === 'samenvatting-en-heel' });
  });

  app.get('/meldingen/:meldingId', h.inhoud, (c) => {
    const g = h.gezin(c);
    const m = g.meldingen.haal(c.req.param('meldingId'));
    const kind = m ? g.kinderen.haal(m.kindId) : undefined;
    if (!m || !kind) return h.fout(c, 404, 'Niet gevonden.');
    const generiek = m.categorie === 'zorgsignaal';
    const inhoud = generiek ? { tekst: null, gesprekstip: null } : meldingInhoud(g, m);
    return c.json({
      id: m.id,
      kindId: kind.id,
      kindBijnaam: kind.bijnaam,
      leeftijd: null,
      groep: GROEP_NAAR_UI[kind.leeftijdsgroep],
      ernst: m.ernst,
      tijd: m.tijd,
      generiek,
      titel: inhoud.tekst,
      uitleg: null,
      tip: inhoud.gesprekstip,
      // QA-F4: niemand kreeg een push of e-mail; de app zegt "zet meldingen of e-mail aan".
      nietVerstuurd: m.ernst === 'hoog' && m.bezorging === 'geen',
      beoordeeld: ((b) => (b === null ? null : b ? 'ja' : 'nee'))(g.meldingen.beoordelingVan(m.id, c.get('ouder').ouderId)),
    });
  });

  app.post('/meldingen/:meldingId/beoordeling', h.inhoud, async (c) => {
    const nuttig = (await leesJson(c))?.['nuttig'];
    if (typeof nuttig !== 'boolean') return h.fout(c, 400, 'Kies ja of nee.');
    const g = h.gezin(c);
    const m = g.meldingen.haal(c.req.param('meldingId'));
    if (!m || !g.meldingen.beoordeel(m.id, c.get('ouder').ouderId, nuttig)) return h.fout(c, 404, 'Niet gevonden.');
    h.log(c, `Melding beoordeeld: ${nuttig ? 'terecht' : 'niet nodig'}`, m.kindId);
    return c.json({ ok: true });
  });
}

/** Meldingen per kind voor de kopbalk en het gezinsoverzicht. */
/** Review-r2 L2: een verzorger ziet geen meldingen, dus ook geen teller. */
export function kindKort(g: GezinOpslag, kind: Kind, nu: Date, ik: { ouderId: OuderId; rol: Rol }) {
  return { id: kind.id, bijnaam: kind.bijnaam, groep: GROEP_NAAR_UI[kind.leeftijdsgroep], leeftijd: null, meldingen: ik.rol === 'verzorger' ? 0 : openMeldingen(g, nu, ik.ouderId, kind.id).length };
}

const hoofdletter = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const opsomming = (lijst: string[]) => (lijst.length <= 1 ? (lijst[0] ?? '') : `${lijst.slice(0, -1).join(', ')} en ${lijst.at(-1)}`);


