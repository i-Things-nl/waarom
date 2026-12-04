/**
 * Instellingen van het gezin (M4, BOUWPLAN §7/§8): bewaartermijnen, export (JSON en HTML) en het
 * hele gezin verwijderen. Export en verwijderen: alleen de beheerder.
 *
 * De export bevat wat Waarom over het gezin weet, leesbaar: gezin, ouders (naam, rol, e-mail),
 * kinderen en hun instellingen, regels, gesprekken, meldingen, wijzigingen en de AI-koppeling
 * zonder sleutel. Geen passkeys, hashes of tokens.
 *
 * Gesprekken volgen dezelfde zichtbaarheid als het dashboard (geen omweg via de export): 9+ alleen
 * gedeelde gesprekken heel, andere alleen met onderwerpen; 6–8 heel, en het kind ziet dat.
 */
import type { Hono } from 'hono';
import { leesJson, wisSessieCookie, type AuthVariabelen } from '../auth/sessie.js';
import { KluisFout, ontsleutelTekst } from '../kluis.js';
import type { Logger } from '../logger.js';
import { gezinssleutel } from '../opslag/gezinssleutel.js';
import type { GezinOpslag } from '../opslag/types.js';
import { bewaartermijn } from '../taken/nacht.js';
import { GROEP_NAAR_UI, type OuderHulp } from './ouder.js';
import { magHeelGesprek, zichtbaarheid } from './ouder-dashboard.js';

export interface InstellingenAfhankelijkheden {
  readonly serversleutel: Uint8Array;
  readonly logger: Logger;
  /** Thuis (review-r2 L2): wist de back-ups mee met het gezin; geeft het aantal. */
  readonly wisBackups?: () => number;
}

const GRENZEN = { gesprekkenDagen: [1, 365], meldingenDagen: [7, 730], verbruikMaanden: [1, 36] } as const;

export function instellingenRoutes(app: Hono<{ Variables: AuthVariabelen }>, h: OuderHulp, a: InstellingenAfhankelijkheden): void {
  app.get('/instellingen', (c) => {
    const g = h.gezin(c);
    return c.json({
      bewaartermijn: bewaartermijn(g),
      ouders: g.ouders.lijst().map((o) => ({ id: o.id, naam: o.weergavenaam, rol: o.rol })),
      // Alleen je eigen e-mailadres.
      email: g.ouders.haal(c.get('ouder').ouderId)?.email ?? null,
    });
  });

  app.put('/bewaartermijn', h.beheer, async (c) => {
    const b = await leesJson(c);
    const t: Record<string, number> = {};
    for (const [k, [min, max]] of Object.entries(GRENZEN)) {
      const v = b?.[k];
      if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) return h.fout(c, 400, `Kies voor ${k} een waarde van ${min} tot ${max}.`);
      t[k] = v;
    }
    const g = h.gezin(c);
    g.gezinInstellingen.zet({ ...g.gezinInstellingen.haal(), bewaartermijn: t });
    h.log(c, `Bewaartermijn: gesprekken ${t['gesprekkenDagen']} d, meldingen ${t['meldingenDagen']} d, verbruik ${t['verbruikMaanden']} mnd`);
    return c.json({ ok: true });
  });

  app.get('/export', h.beheer, (c) => {
    const formaat = c.req.query('formaat') === 'html' ? 'html' : 'json';
    const ik = h.gezin(c).ouders.haal(c.get('ouder').ouderId)?.weergavenaam ?? 'Je ouder';
    const data = verzamel(h.gezin(c), a, ik, h.nu().toISOString());
    h.log(c, `Gegevens geëxporteerd (${formaat.toUpperCase()})`);
    const naam = `waarom-export-${h.nu().toISOString().slice(0, 10)}.${formaat}`;
    const kop = { 'content-disposition': `attachment; filename="${naam}"`, 'cache-control': 'no-store' };
    if (formaat === 'json') return c.body(JSON.stringify(data, null, 2), 200, { ...kop, 'content-type': 'application/json; charset=utf-8' });
    return c.body(naarHtml(data), 200, { ...kop, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" });
  });

  /** Verwijdert het hele gezin. Bevestigen door de gezinsnaam te typen. */
  app.post('/verwijder', h.beheer, async (c) => {
    const bevestiging = (await leesJson(c))?.['bevestiging'];
    const g = h.gezin(c);
    if (typeof bevestiging !== 'string' || bevestiging.trim() !== g.gezin.naam) return c.json({ ok: false });
    h.opslag.gezinnen.verwijder(g.gezinId);
    const backups = a.wisBackups?.() ?? 0;
    a.logger.info('gezin verwijderd', { backups });
    // Niet deleteCookie: met https heet het cookie __Host-…, en dan gooit Hono zonder `secure` (500 bij verwijderen).
    wisSessieCookie(c, h.origin);
    return c.json({ ok: true });
  });
}

type Export = ReturnType<typeof verzamel>;

function verzamel(g: GezinOpslag, a: InstellingenAfhankelijkheden, door: string, nu: string) {
  let sleutel: Uint8Array | undefined;
  try {
    sleutel = gezinssleutel(g, a.serversleutel, false);
  } catch (f) {
    if (f instanceof KluisFout) a.logger.fout('gezinssleutel niet te openen bij export', {});
  }
  const lees = (blob: Uint8Array | null, context: string): string | null => {
    if (!sleutel || !blob) return null;
    try {
      return ontsleutelTekst(sleutel, blob, context);
    } catch {
      return null;
    }
  };
  const ouders = new Map(g.ouders.lijst().map((o) => [o.id as string, o.weergavenaam]));
  const koppeling = g.koppelingen.actief();
  return {
    uitgevoerdOp: new Date().toISOString(),
    gezin: { naam: g.gezin.naam, gemaaktOp: g.gezin.gemaaktOp, instellingen: zonder(g.gezinInstellingen.haal(), ['stilGemeld', 'ouderKosten']) },
    ouders: g.ouders.lijst().map((o) => ({ naam: o.weergavenaam, rol: o.rol, email: o.email, sinds: o.gemaaktOp })),
    aiKoppeling: koppeling ? { soort: koppeling.soort, modelAntwoord: koppeling.modelAntwoord, modelControle: koppeling.modelControle, sinds: koppeling.gemaaktOp, vervaltOp: koppeling.vervaltOp } : null,
    kinderen: g.kinderen.lijst().map((k) => ({
      bijnaam: k.bijnaam,
      groep: GROEP_NAAR_UI[k.leeftijdsgroep],
      instellingen: k ? g.instellingen.haal(k.id) : {},
      regels: g.regels.lijst(k.id).map((r) => ({ door: ouders.get(r.ouderId) ?? '', vragenPerDag: r.vragenPerDag, maxPerMaandEuro: r.maxMaandMicroEur === null ? null : r.maxMaandMicroEur / 1e6, tijden: r.tijden })),
      tablets: g.apparaten.lijst(k.id).map((x) => ({ naam: x.naam, gekoppeld: x.gemaaktOp, laatstGezien: x.laatstGezien, ingetrokken: x.ingetrokkenOp })),
      gesprekken: (g.gesprekken?.lijst(k.id, '0000', 10_000) ?? []).map((gs) => {
        const berichten = g.gesprekken!.berichten(gs.id);
        const onderwerpen = [...new Set(berichten.map((b) => (b.label ? lees(Buffer.from(b.label, 'base64'), `${g.gezinId}|${gs.id}|onderwerp`) : null)).filter((x): x is string => !!x))];
        if (!magHeelGesprek(k.leeftijdsgroep, gs)) return { gestart: gs.gestartOp, gedeeld: false, onderwerpen, berichten: null };
        if (zichtbaarheid(k.leeftijdsgroep) === 'samenvatting-en-heel') g.gesprekken!.markeerBekeken(gs.id, door, nu);
        return { gestart: gs.gestartOp, gedeeld: gs.gedeeld, onderwerpen, berichten: berichten.map((b) => ({ rol: b.rol, tijd: b.tijd, tekst: lees(b.inhoud, `${g.gezinId}|${gs.id}|${b.rol}`) })) };
      }),
      meldingen: g.meldingen.lijst({ kindId: k.id, max: 10_000 }).map((m) => {
        const inhoud = lees(m.samenvatting, `${g.gezinId}|melding`);
        let tekst: string | null = null;
        try {
          tekst = inhoud ? ((JSON.parse(inhoud) as { tekst?: string }).tekst ?? null) : null;
        } catch {
          /* leeg */
        }
        return { tijd: m.tijd, ernst: m.ernst, categorie: m.categorie, tekst, beoordelingen: g.meldingen.beoordelingen(m.id).map((b) => ({ ouder: ouders.get(b.ouderId) ?? 'Ouder', terecht: b.terecht })) };
      }),
    })),
    wijzigingen: g.wijzigingen.lijst({ max: 100_000 }).map((w) => ({ wanneer: w.wanneer, wie: (w.ouderId && ouders.get(w.ouderId)) || 'Waarom', wat: w.wat })),
  };
}

const zonder = (o: Record<string, unknown>, sleutels: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !sleutels.includes(k)));

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (t) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[t] ?? t);

function naarHtml(d: Export): string {
  const kinderen = d.kinderen
    .map(
      (k) => `<section><h2>${esc(k.bijnaam)} (${esc(k.groep)})</h2>
<h3>Gesprekken</h3>${k.gesprekken.length ? k.gesprekken.map((g) => `<div class="gesprek"><p class="tijd">${esc(g.gestart)}${g.gedeeld ? ' · gedeeld' : ''}${g.onderwerpen.length ? ` · ${esc(g.onderwerpen.join(', '))}` : ''}</p>${g.berichten === null ? `<p class="tijd">${esc(k.bijnaam)} heeft dit gesprek niet gedeeld.</p>` : g.berichten.map((b) => `<p class="${b.rol}"><b>${b.rol === 'kind' ? esc(k.bijnaam) : 'Waarom'}:</b> ${esc(b.tekst ?? '(niet te lezen)')}</p>`).join('')}</div>`).join('') : '<p>Geen.</p>'}
<h3>Meldingen</h3>${k.meldingen.length ? `<ul>${k.meldingen.map((m) => `<li>${esc(m.tijd)} · ${esc(m.ernst)} · ${esc(m.tekst ?? m.categorie)}</li>`).join('')}</ul>` : '<p>Geen.</p>'}
<h3>Tablets</h3><ul>${k.tablets.map((t) => `<li>${esc(t.naam)} · gekoppeld ${esc(t.gekoppeld)}${t.ingetrokken ? ` · ingetrokken ${esc(t.ingetrokken)}` : ''}</li>`).join('')}</ul></section>`,
    )
    .join('\n');
  return `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>Waarom: export ${esc(d.gezin.naam)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;line-height:1.5}.gesprek{border-left:3px solid #ccc;padding-left:1rem;margin:1rem 0}.tijd{color:#666;font-size:.9em}.waarom{color:#1B3489}</style></head><body>
<h1>Waarom: export van ${esc(d.gezin.naam)}</h1><p>Gemaakt op ${esc(d.uitgevoerdOp)}. Alles wat Waarom over jullie gezin bewaart.</p>
<h2>Ouders</h2><ul>${d.ouders.map((o) => `<li>${esc(o.naam)} · ${esc(o.rol)}${o.email ? ` · ${esc(o.email)}` : ''}</li>`).join('')}</ul>
<h2>AI-koppeling</h2><p>${d.aiKoppeling ? `${esc(d.aiKoppeling.soort)} · ${esc(d.aiKoppeling.modelAntwoord)} · sinds ${esc(d.aiKoppeling.sinds)}` : 'Geen.'}</p>
${kinderen}
<h2>Wijzigingen</h2><ul>${d.wijzigingen.map((w) => `<li>${esc(w.wanneer)} · ${esc(w.wie)} · ${esc(w.wat)}</li>`).join('')}</ul>
</body></html>`;
}
