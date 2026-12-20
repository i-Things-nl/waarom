/**
 * Onboarding (M4, BOUWPLAN §7): toestemming en de AI-koppeling (OpenRouter OAuth PKCE) vóór de vijf
 * stappen. Alleen de beheerder: de sleutel staat op zijn of haar OpenRouter-account.
 *
 * PKCE aan de serverkant: de verifier verlaat de server nooit; de `state` bindt de terugkeer aan
 * dezelfde ouder en vervalt na 10 minuten.
 */
import type { Hono } from 'hono';
import { autorisatieUrl, nieuwePkce, sleutelPagina, versleutelAiSleutel, VERVAL_MAANDEN, wisselCode, STANDAARD_ANTWOORDMODEL, STANDAARD_CONTROLEMODEL } from '../ai/koppeling.js';
import { STANDAARD_EUR_PER_USD } from '../ai/kosten.js';
import { leesJson, type AuthVariabelen } from '../auth/sessie.js';
import type { Logger } from '../logger.js';
import { maakRemmer } from '../auth/uitdagingen.js';
import { isStem, stemOpties, type Stemmen } from '../spraak/piper.js';
import type { GezinId, OuderId } from '../opslag/types.js';
import { aiStatus, type OuderHulp } from './ouder.js';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface OnboardingAfhankelijkheden {
  readonly serversleutel: Uint8Array;
  readonly logger: Logger;
  readonly openRouterFetch?: Fetch;
  /** De huidige sleutel (voor de link naar OpenRouter bij intrekken). */
  readonly aiSleutel?: (gezinId: GezinId) => string | undefined;
  readonly stemmen?: Stemmen;
  /** Partner (M7): staat de beheerder OpenRouter toe? Zonder: altijd. */
  readonly openRouterToegestaan?: () => boolean;
  /** Partner (review-r2 B1): een nieuwe AI-koppeling melden aan het hele gezin. */
  readonly meldBeveiliging?: (gezinId: GezinId, soort: 'koppeling', sessieHash: string) => void;
}

export const VOORBEELDZIN = 'Hallo, ik ben een computerprogramma. Ik lees het antwoord voor.';

/**
 * Versies van de privacyverklaring die de ouder-app toont. De app leest de versie uit de regel "Versie: jjjj-mm-dd"
 * in docs/privacyverklaring-thuis.md (web/src/ouder/privacy.tsx); een nieuwe tekst = hier een nieuwe versie erbij
 * (de test in m4-onboarding.test.ts bewaakt dat). Oude versies blijven geldig voor bestaande toestemmingen.
 */
export const TOESTEMMING_VERSIES = ['2026-12-01', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-20'] as const; // 2026-12-20: kort online (met Google-stemmen), daarna weer 12-06/12-07
const POGING_MS = 10 * 60_000;
const MAX_POGINGEN = 200;
const MAX_POGINGEN_PER_OUDER = 5;

interface Poging {
  verifier: string;
  ouderId: OuderId;
  limietMicroEur: number | null;
  vervalMaanden: number;
  verlooptOp: number;
}

export function onboardingRoutes(app: Hono<{ Variables: AuthVariabelen }>, h: OuderHulp, a: OnboardingAfhankelijkheden): void {
  const pogingen = new Map<string, Poging>();
  const doeFetch: Fetch = a.openRouterFetch ?? ((url, init) => fetch(url, init));

  app.put('/toestemming', h.beheer, async (c) => {
    const versie = (await leesJson(c))?.['versie'];
    if (typeof versie !== 'string' || !(TOESTEMMING_VERSIES as readonly string[]).includes(versie)) return h.fout(c, 400, 'Onbekende versie van de privacyverklaring.');
    const g = h.gezin(c);
    g.gezinInstellingen.zet({ ...g.gezinInstellingen.haal(), toestemmingVersie: versie, toestemmingOp: h.nu().toISOString(), toestemmingDoor: c.get('ouder').ouderId });
    h.log(c, `Toestemming gegeven (privacyverklaring ${versie})`);
    return c.json({ ok: true });
  });

  app.post('/ai/start', h.beheer, async (c) => {
    const body = await leesJson(c);
    const limiet = body?.['limietEuro'];
    const verval = body?.['vervalMaanden'];
    if (!(limiet === null || (typeof limiet === 'number' && Number.isFinite(limiet) && limiet > 0 && limiet <= 1000))) return h.fout(c, 400, 'Kies een limiet tussen € 1 en € 1000, of geen.');
    if (typeof verval !== 'number' || !VERVAL_MAANDEN.includes(verval)) return h.fout(c, 400, 'Kies hoe lang de koppeling geldt.');
    const g = h.gezin(c);
    if (typeof g.gezinInstellingen.haal()['toestemmingVersie'] !== 'string') return h.fout(c, 409, 'Geef eerst toestemming.');
    if (a.openRouterToegestaan && !a.openRouterToegestaan()) return h.fout(c, 409, 'Koppelen met OpenRouter staat op deze server uit. Vraag de beheerder.');
    const nu = h.nu().getTime();
    for (const [k, p] of pogingen) if (p.verlooptOp <= nu) pogingen.delete(k);
    if (pogingen.size >= MAX_POGINGEN) return h.fout(c, 409, 'Even wachten en opnieuw proberen.');
    // Review-r2 nit: één ouder kan het globale plafond niet alleen vullen.
    const eigen = [...pogingen.values()].filter((p) => p.ouderId === c.get('ouder').ouderId).length;
    if (eigen >= MAX_POGINGEN_PER_OUDER) return h.fout(c, 409, 'Je hebt al een paar koppelpogingen open. Rond er een af of wacht tien minuten.');
    const pkce = nieuwePkce();
    pogingen.set(pkce.state, { verifier: pkce.verifier, ouderId: c.get('ouder').ouderId, limietMicroEur: limiet === null ? null : Math.round(limiet * 1_000_000), vervalMaanden: verval, verlooptOp: nu + POGING_MS });
    const url = autorisatieUrl({
      // M5: vanuit de installatiewizard terug naar de wizard; alleen deze twee vaste paden (geen open redirect).
      callback: `${h.origin}${body?.['terug'] === 'wizard' ? '/wizard/' : '/ouder/'}`,
      challenge: pkce.challenge,
      state: pkce.state,
      limietUsd: limiet === null ? null : limiet / STANDAARD_EUR_PER_USD,
      vervalMaanden: verval,
    });
    return c.json({ url });
  });

  app.post('/ai/voltooi', h.beheer, async (c) => {
    const body = await leesJson(c);
    const code = body?.['code'];
    const state = body?.['state'];
    if (typeof code !== 'string' || code.length > 2000 || !(state === undefined || state === null || typeof state === 'string')) return h.fout(c, 400, 'Ongeldige terugkeer van OpenRouter.');
    // OpenRouter stuurt alleen ?code= terug (geen state). Zonder state: de nieuwste open poging van déze
    // ouder. Veilig door PKCE: de code wisselt alleen met de verifier van die poging.
    const ouderId = c.get('ouder').ouderId;
    const sleutelPoging = typeof state === 'string' ? state : [...pogingen].reverse().find(([, q]) => q.ouderId === ouderId && q.verlooptOp > h.nu().getTime())?.[0];
    const p = sleutelPoging === undefined ? undefined : pogingen.get(sleutelPoging);
    // Eenmalig: ook bij een fout is deze poging op.
    if (sleutelPoging !== undefined) pogingen.delete(sleutelPoging);
    if (!p || p.verlooptOp <= h.nu().getTime() || p.ouderId !== ouderId) return h.fout(c, 409, 'Deze koppelpoging is verlopen. Begin opnieuw.');
    let sleutel: string;
    try {
      sleutel = await wisselCode(doeFetch, code, p.verifier);
    } catch (f) {
      a.logger.waarschuwing('OpenRouter-koppeling mislukt', { fout: f instanceof Error ? f.message.slice(0, 80) : 'onbekend' });
      return h.fout(c, 503, 'Koppelen met OpenRouter lukte niet. Probeer het opnieuw.');
    }
    const g = h.gezin(c);
    const vervaltOp = p.vervalMaanden === 0 ? null : maandenLater(h.nu(), p.vervalMaanden).toISOString();
    g.koppelingen.nieuw({
      soort: 'openrouter',
      protocol: 'openai',
      basisUrl: null,
      sleutel: versleutelAiSleutel(a.serversleutel, g.gezinId, sleutel),
      modelAntwoord: STANDAARD_ANTWOORDMODEL,
      modelControle: STANDAARD_CONTROLEMODEL,
      vervaltOp,
      limietMicroEur: p.limietMicroEur,
    });
    g.gezinInstellingen.zet({ ...g.gezinInstellingen.haal(), tegoedLaag: false });
    h.log(c, 'AI gekoppeld (OpenRouter)');
    a.meldBeveiliging?.(g.gezinId, 'koppeling', c.get('ouder').tokenHash);
    return c.json(aiStatus(g, h.nu()));
  });

  /** Onboarding stap 4: de stemmen die deze server heeft, in de volgorde van de app. */
  app.get('/stemmen', (c) => c.json(stemOpties(a.stemmen)));

  /** Onboarding stap 4: de vaste voorbeeldzin in de gekozen stem (WAV). */
  const stemRem = maakRemmer(30, 60 * 60_000, () => h.nu().getTime());
  app.post('/stem-voorbeeld', async (c) => {
    const stem = (await leesJson(c))?.['stem'];
    if (!isStem(stem)) return h.fout(c, 400, 'Onbekende stem.');
    if (!a.stemmen?.beschikbaar(stem)) return h.fout(c, 503, 'Deze stem is op deze server niet geïnstalleerd.');
    if (!stemRem.probeer(c.get('ouder').ouderId)) return h.fout(c, 409, 'Even wachten.');
    const wav = await a.stemmen.zin(stem, VOORBEELDZIN, { langzaam: false }, c.req.raw.signal);
    return new Response(new Uint8Array(wav), { headers: { 'content-type': 'audio/wav', 'cache-control': 'no-store' } });
  });

  /** Intrekken: de sleutel gaat hier weg; de link wijst naar de sleutel op OpenRouter om hem daar ook te verwijderen. */
  app.delete('/ai', h.beheer, (c) => {
    const g = h.gezin(c);
    const s = a.aiSleutel?.(g.gezinId);
    g.koppelingen.trekIn();
    h.log(c, 'AI-koppeling ingetrokken');
    return c.json({ ok: true, sleutelPagina: s ? sleutelPagina(s) : null });
  });
}

function maandenLater(d: Date, n: number): Date {
  const x = new Date(d);
  x.setUTCMonth(x.getUTCMonth() + n);
  return x;
}
