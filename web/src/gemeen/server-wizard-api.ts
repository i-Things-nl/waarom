// De echte server-aansluiting van de installatiewizard (M5): WizardApi over HTTP (server/src/routes/wizard.ts).
//
// - Vóór de beheerder praat de wizard met /api/wizard (stand, https) en /api/installatie (beheerder maken,
//   alleen op het veilige adres, met de installatiecode die de stand op het LAN toonde).
// - Daarna is er een sessiecookie (HttpOnly); back-up en afronden vragen de ingelogde beheerder.
// - Fouten van de server zijn Nederlandse zinnen ({fout}); die gooien we door als Error. Uitkomsten die
//   de UI zelf uitlegt (code-onjuist, geannuleerd, niet-ondersteund, pad- en back-upfouten) komen als waarde.
import { startRegistration } from '@simplewebauthn/browser';
import type {
  BackupInstellingen,
  BackupNuUitkomst,
  BeheerderGegevens,
  HerstelcodeUitkomst,
  HttpsStand,
  PadFout,
  PadUitkomst,
  PasskeyUitkomst,
  TerugzetTest,
  WizardApi,
  WizardStand,
} from './wizard-api.ts';

type Json = Record<string, unknown>;

export function maakServerWizardApi(o: { fetch?: typeof fetch } = {}): WizardApi {
  const doeFetch = o.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));

  async function vraag(methode: string, pad: string, body?: unknown): Promise<{ status: number; data: Json }> {
    const res = await doeFetch(pad, {
      method: methode,
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = res.status === 204 ? {} : ((await res.json().catch(() => ({}))) as Json);
    return { status: res.status, data };
  }
  async function json<T>(methode: string, pad: string, body?: unknown): Promise<T> {
    const { status, data } = await vraag(methode, pad, body);
    if (status < 200 || status >= 300) throw new Error(typeof data['fout'] === 'string' ? data['fout'] : `Er ging iets mis (${status}).`);
    return data as T;
  }

  const gegevens = (g: BeheerderGegevens) => ({ installatiecode: g.installatiecode.trim(), naam: g.naam.trim(), gezinsnaam: g.gezinsnaam.trim() });
  /** 403 (verkeerde code) en 429 (te veel pogingen) zegt de wizard als 'code-onjuist'. */
  const codeOnjuist = (status: number) => status === 403 || status === 429;

  return {
    stand: () => json<WizardStand>('GET', '/api/wizard/stand'),
    startHttps: () => json<HttpsStand>('POST', '/api/wizard/https/start', {}),
    controleerHttps: () => json<HttpsStand>('POST', '/api/wizard/https/controleer', {}),

    async maakBeheerderPasskey(g): Promise<PasskeyUitkomst> {
      if (typeof window !== 'undefined' && !('PublicKeyCredential' in window)) return { ok: false, fout: 'niet-ondersteund' };
      const start = await vraag('POST', '/api/installatie/start', gegevens(g));
      if (codeOnjuist(start.status)) return { ok: false, fout: 'code-onjuist' };
      if (start.status !== 200) throw new Error(typeof start.data['fout'] === 'string' ? start.data['fout'] : 'Er ging iets mis.');
      let antwoord: unknown;
      try {
        antwoord = await startRegistration({ optionsJSON: start.data['opties'] as Parameters<typeof startRegistration>[0]['optionsJSON'] });
      } catch (e) {
        const naam = e instanceof Error ? e.name : '';
        if (naam === 'NotAllowedError' || naam === 'AbortError') return { ok: false, fout: 'geannuleerd' };
        if (naam === 'NotSupportedError' || naam === 'SecurityError' || naam === 'WebAuthnError') return { ok: false, fout: 'niet-ondersteund' };
        throw e;
      }
      await json('POST', '/api/installatie/voltooi', { uitdagingId: start.data['uitdagingId'], antwoord });
      return { ok: true };
    },

    async kiesHerstelcodeAlsInlog(g): Promise<HerstelcodeUitkomst> {
      const r = await vraag('POST', '/api/installatie/herstelcode', gegevens(g));
      if (codeOnjuist(r.status)) return { ok: false, fout: 'code-onjuist' };
      if (r.status !== 200) throw new Error(typeof r.data['fout'] === 'string' ? r.data['fout'] : 'Er ging iets mis.');
      return { ok: true };
    },

    backupInstellingen: () => json<BackupInstellingen>('GET', '/api/wizard/backup'),
    controleerPad: (pad) => json<PadUitkomst>('POST', '/api/wizard/backup/pad', { pad }),
    bewaarBackup: (i) => json<{ ok: true } | { ok: false; fout: PadFout }>('PUT', '/api/wizard/backup', i),
    backupNu: () => json<BackupNuUitkomst>('POST', '/api/wizard/backup/nu', {}),
    testTerugzetten: () => json<TerugzetTest>('POST', '/api/wizard/backup/test', {}),
    async slaBackupOver() {
      await json('POST', '/api/wizard/backup/overslaan', {});
    },
    async rondAf() {
      await json('POST', '/api/wizard/rondaf', {});
    },
  };
}
