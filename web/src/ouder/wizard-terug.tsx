import { useEffect } from 'preact/hooks';

/**
 * Zolang de installatie van Waarom Thuis niet is afgerond (`klaar === false`) hoort een ingelogde ouder in de wizard:
 * de wizard blijft op het LAN open tot hij klaar is, en bijvoorbeeld na het terugzetten van een back-up moet hij nog
 * worden afgerond. Alleen bij een duidelijk `klaar: false`; bij een fout, een 404 (Partner heeft de route niet) of
 * onbegrijpelijk antwoord blijft de ouder gewoon in de ouder-app.
 */
export async function moetNaarWizard(haal: typeof fetch = (...a) => fetch(...a)): Promise<boolean> {
  try {
    const r = await haal('/api/wizard/stand', { headers: { accept: 'application/json' }, credentials: 'same-origin' });
    if (!r.ok) return false;
    const d = (await r.json()) as { klaar?: unknown };
    return d.klaar === false;
  } catch {
    return false;
  }
}

export function WizardTerug(p: { naar?: (url: string) => void }): null {
  useEffect(() => {
    let leeft = true;
    void moetNaarWizard().then((ja) => {
      if (ja && leeft) (p.naar ?? ((u: string) => location.replace(u)))('/wizard/');
    });
    return () => {
      leeft = false;
    };
  }, []);
  return null;
}
