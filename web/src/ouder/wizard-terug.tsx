import { useEffect } from 'preact/hooks';
import type { OuderApi } from '../gemeen/ouder-api.ts';

/**
 * Zolang de installatie van Waarom Thuis niet is afgerond (`klaar === false`) hoort een ingelogde ouder in de wizard:
 * de wizard blijft op het LAN open tot hij klaar is, en bijvoorbeeld na het terugzetten van een back-up moet hij nog
 * worden afgerond. Alleen bij een duidelijk `klaar: false`; bij een fout, een 404 (Partner heeft de route niet) of
 * onbegrijpelijk antwoord blijft de ouder gewoon in de ouder-app. Alleen de beheerder gaat terug: de wizard kan niets
 * voor een ouder of verzorger (afronden en back-up zijn voor de beheerder), en na terugzetten werken hun oude passkeys vaak nog.
 */
export async function moetNaarWizard(rol: () => Promise<string>, haal: typeof fetch = (...a) => fetch(...a)): Promise<boolean> {
  try {
    const r = await haal('/api/wizard/stand', { headers: { accept: 'application/json' }, credentials: 'same-origin' });
    if (!r.ok) return false;
    const d = (await r.json()) as { klaar?: unknown };
    if (d.klaar !== false) return false;
    return (await rol()) === 'beheerder';
  } catch {
    return false;
  }
}

export function WizardTerug(p: { api: OuderApi; naar?: (url: string) => void }): null {
  useEffect(() => {
    let leeft = true;
    void moetNaarWizard(async () => (await p.api.gezin()).ikBen.rol).then((ja) => {
      if (ja && leeft) (p.naar ?? ((u: string) => location.replace(u)))('/wizard/');
    });
    return () => {
      leeft = false;
    };
  }, []);
  return null;
}
