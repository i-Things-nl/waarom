/**
 * M4 instellingen: bewaartermijn (beheerder), export JSON + HTML (beheerder, zichtbaarheid per
 * leeftijd blijft gelden, geen geheimen), gezin verwijderen (bevestigen met de gezinsnaam, alles weg).
 */
import { describe, expect, it } from 'vitest';
import { m4Omgeving } from './m4-hulp.js';

describe('M4 instellingen', () => {
  it('bewaartermijn: standaard 30/90/13, beheerder past aan binnen grenzen', async () => {
    const env = m4Omgeving();
    expect((await env.anna.vraag('GET', '/instellingen')).json['bewaartermijn']).toEqual({ gesprekkenDagen: 30, meldingenDagen: 90, verbruikMaanden: 13 });
    const nieuw = { gesprekkenDagen: 7, meldingenDagen: 30, verbruikMaanden: 6 };
    expect((await env.ouder().vraag('PUT', '/bewaartermijn', nieuw)).status).toBe(403);
    expect((await env.anna.vraag('PUT', '/bewaartermijn', { ...nieuw, gesprekkenDagen: 0 })).status).toBe(400);
    expect((await env.anna.vraag('PUT', '/bewaartermijn', nieuw)).json).toEqual({ ok: true });
    expect((await env.anna.vraag('GET', '/instellingen')).json['bewaartermijn']).toEqual(nieuw);
  });

  it('export JSON: leesbaar, zonder sleutels of hashes; 6–8 heel (kind ziet het), alleen beheerder', async () => {
    const env = m4Omgeving({ groep: '6-9' });
    const t = env.tablet();
    await t.vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    await env.anna.vraag('PUT', '/email', { email: 'anna@example.nl' });
    env.g.koppelingen.nieuw({ soort: 'openrouter', protocol: 'openai', basisUrl: null, sleutel: new Uint8Array([9, 9, 9]), modelAntwoord: 'm', modelControle: 'm', vervaltOp: null, limietMicroEur: null });
    expect((await env.ouder().vraag('GET', '/export')).status).toBe(403);
    const r = await env.anna.vraag('GET', '/export?formaat=json');
    expect(r.status).toBe(200);
    const d = r.json as { ouders: { naam: string; email: string | null }[]; kinderen: { gesprekken: { berichten: { tekst: string }[] | null; onderwerpen: string[] }[] }[]; aiKoppeling: Record<string, unknown> };
    expect(d.ouders.find((o) => o.naam === 'Anna')).toMatchObject({ email: 'anna@example.nl' });
    expect(d.kinderen[0]!.gesprekken[0]!.berichten!.map((b) => b.tekst)).toEqual(['Wat eet een egel?', 'Een egel eet insecten. Ook slakken en wormen.']);
    expect(d.kinderen[0]!.gesprekken[0]!.onderwerpen).toEqual(['egels']);
    expect(Object.keys(d.aiKoppeling)).not.toContain('sleutel');
    expect(r.tekst).not.toMatch(/token|hash|publiekeSleutel|webauthn/i);
    expect((await t.vraag('GET', '/profiel')).json['bekekenDoorOuder']).toMatchObject({ door: 'Anna' });
  });

  it('export 9+: niet-gedeelde gesprekken alleen met onderwerpen; HTML is veilig ge-escaped', async () => {
    const env = m4Omgeving({ groep: '9-12' });
    await env.tablet().vraag('POST', '/vraag', { tekst: 'Wat eet een <script>egel</script>?' });
    const j = await env.anna.vraag('GET', '/export?formaat=json');
    const gs = (j.json as { kinderen: { gesprekken: { berichten: unknown; onderwerpen: string[] }[] }[] }).kinderen[0]!.gesprekken[0]!;
    expect(gs).toMatchObject({ berichten: null, onderwerpen: ['egels'] });
    expect(j.tekst).not.toContain('script');
    await env.tablet().vraag('PUT', '/delen', { gedeeld: true });
    const h = await env.app.request('/api/ouder/export?formaat=html', { headers: { origin: 'http://localhost:8080', cookie: env.anna.cookie } });
    expect(h.headers.get('content-type')).toContain('text/html');
    expect(h.headers.get('content-disposition')).toMatch(/attachment; filename="waarom-export-2026-12-03\.html"/);
    const html = await h.text();
    expect(html).toContain('&lt;script&gt;egel&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('gezin verwijderen: verkeerde naam → niets; juiste naam → alles weg, sessie en tablet werken niet meer', async () => {
    const env = m4Omgeving();
    const t = env.tablet();
    await t.vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    expect((await env.ouder().vraag('POST', '/verwijder', { bevestiging: 'G' })).status).toBe(403);
    expect((await env.anna.vraag('POST', '/verwijder', { bevestiging: 'Fout' })).json).toEqual({ ok: false });
    expect(env.opslag.gezinnen.aantal()).toBe(1);
    expect((await env.anna.vraag('POST', '/verwijder', { bevestiging: 'G' })).json).toEqual({ ok: true });
    expect(env.opslag.gezinnen.aantal()).toBe(0);
    expect((await env.anna.vraag('GET', '/gezin')).status).toBe(401);
    expect((await t.vraag('GET', '/profiel')).status).toBe(401);
  });
});
