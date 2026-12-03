import { describe, expect, it } from 'vitest';
import { SpraakWachtrij, type WachtrijBronnen } from './spraak-wachtrij.ts';

interface Uitgesteld<T> { belofte: Promise<T>; los: (v: T) => void; faal: (e: unknown) => void }
function uitgesteld<T>(): Uitgesteld<T> {
  let los!: (v: T) => void;
  let faal!: (e: unknown) => void;
  const belofte = new Promise<T>((a, b) => { los = a; faal = b; });
  return { belofte, los, faal };
}
const tik = () => new Promise<void>((r) => setTimeout(r, 0));

/** Nep-bronnen: elke zin heeft een eigen "ophaal" en "speel" die de test met de hand afrondt. */
function maak() {
  const gehaald = new Map<string, Uitgesteld<string>>();
  const gespeeld: string[] = [];
  const spelers = new Map<string, Uitgesteld<void>>();
  const afgebroken: string[] = [];
  const bronnen: WachtrijBronnen<string> = {
    haal(zin, _o, signal) {
      const u = uitgesteld<string>();
      gehaald.set(zin, u);
      signal.addEventListener('abort', () => afgebroken.push(`haal:${zin}`));
      return u.belofte;
    },
    speel(audio, signal) {
      gespeeld.push(audio);
      const u = uitgesteld<void>();
      spelers.set(audio, u);
      signal.addEventListener('abort', () => { afgebroken.push(`speel:${audio}`); u.los(); });
      return u.belofte;
    },
  };
  return { q: new SpraakWachtrij<string>(bronnen), gehaald, gespeeld, spelers, afgebroken };
}

describe('SpraakWachtrij', () => {
  it('haalt de volgende zin al op terwijl de eerste speelt (geen gat)', async () => {
    const m = maak();
    void m.q.plaats('een', { langzaam: false });
    void m.q.plaats('twee', { langzaam: false });
    expect([...m.gehaald.keys()]).toEqual(['een', 'twee']);
  });

  it('speelt in volgorde, ook als de tweede zin eerder binnen is', async () => {
    const m = maak();
    const p1 = m.q.plaats('een', { langzaam: false });
    const p2 = m.q.plaats('twee', { langzaam: false });
    m.gehaald.get('twee')!.los('audio-twee');
    await tik();
    expect(m.gespeeld).toEqual([]);
    m.gehaald.get('een')!.los('audio-een');
    await tik();
    expect(m.gespeeld).toEqual(['audio-een']);
    m.spelers.get('audio-een')!.los();
    await p1;
    await tik();
    expect(m.gespeeld).toEqual(['audio-een', 'audio-twee']);
    m.spelers.get('audio-twee')!.los();
    await p2;
    expect(m.q.actief).toBe(false);
  });

  it('stop onderbreekt de lopende zin en laat de rest niet meer spelen', async () => {
    const m = maak();
    const p1 = m.q.plaats('een', { langzaam: false });
    const p2 = m.q.plaats('twee', { langzaam: false });
    m.gehaald.get('een')!.los('a1');
    await tik();
    m.q.stop();
    await Promise.all([p1, p2]);
    m.gehaald.get('twee')!.los('a2'); // komt te laat binnen
    await tik();
    expect(m.gespeeld).toEqual(['a1']);
    expect(m.afgebroken).toContain('speel:a1');
    expect(m.afgebroken).toContain('haal:twee');
    expect(m.q.actief).toBe(false);
  });

  it('stop lost ook op als de bron niet op het afbreken reageert', async () => {
    const m = maak();
    const p = m.q.plaats('een', { langzaam: false });
    m.q.stop();
    await p; // hangt niet op de nooit voltooide ophaalactie
    expect(m.gespeeld).toEqual([]);
  });

  it('na stop kan er meteen opnieuw worden voorgelezen', async () => {
    const m = maak();
    const oud = m.q.plaats('oud', { langzaam: false });
    m.q.stop();
    await oud;
    const nieuw = m.q.plaats('nieuw', { langzaam: true });
    m.gehaald.get('nieuw')!.los('a-nieuw');
    await tik();
    expect(m.gespeeld).toEqual(['a-nieuw']);
    m.spelers.get('a-nieuw')!.los();
    await nieuw;
  });

  it('geeft de langzaam-vlag door aan de bron', async () => {
    const gezien: boolean[] = [];
    const q = new SpraakWachtrij<string>({
      haal: (_z, o) => { gezien.push(o.langzaam); return Promise.resolve('x'); },
      speel: () => Promise.resolve(),
    });
    await q.plaats('a', { langzaam: true });
    await q.plaats('b', { langzaam: false });
    expect(gezien).toEqual([true, false]);
  });

  it('een mislukte zin meldt de fout, maar houdt de rij niet vast', async () => {
    const m = maak();
    const p1 = m.q.plaats('een', { langzaam: false });
    const p2 = m.q.plaats('twee', { langzaam: false });
    const fout1 = p1.then(() => 'ok', (e: unknown) => String(e));
    m.gehaald.get('een')!.faal(new Error('stuk'));
    expect(await fout1).toContain('stuk');
    m.gehaald.get('twee')!.los('a2');
    await tik();
    expect(m.gespeeld).toEqual(['a2']);
    m.spelers.get('a2')!.los();
    await p2;
  });
});
