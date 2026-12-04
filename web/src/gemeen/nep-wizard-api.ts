// Nep-implementatie van WizardApi: alles in het geheugen. Geen netwerk, geen echte Tailscale, geen schijf.
import type {
  BackupInstellingen,
  BackupRun,
  BeheerderGegevens,
  HerstelcodeUitkomst,
  HttpsStand,
  PadUitkomst,
  PasskeyUitkomst,
  TerugzetTest,
  WizardApi,
  WizardStand,
} from './wizard-api.ts';

export interface NepWizardOpties {
  /**
   * ok: werkt meteen · fout: blijft "niet bereikbaar" · herstelt: eerst niet bereikbaar, daarna ok ·
   * wacht: eerst "certificaat wacht" · login: eerst "niet ingelogd bij Tailscale" · blok: Funnel niet toegestaan
   */
  funnel: 'ok' | 'fout' | 'herstelt' | 'wacht' | 'login' | 'blok' | 'goedkeuren' | 'https-uit';
  passkey: 'ok' | 'niet' | 'annuleer';
  /** backup: 'fout' laat de back-up op verzoek mislukken; terugzet: 'kapot' geeft een beschadigde back-up */
  backup: 'ok' | 'fout';
  terugzet: 'ok' | 'kapot';
  /** de browser staat al op het veilige adres */
  opVeiligAdres: boolean;
  /** wat er al is gedaan als je midden in de wizard begint */
  voor: { https: boolean; beheerder: WizardStand['beheerder'] };
  pauzeMs: number;
}

export const STANDAARD_NEP_WIZARD: NepWizardOpties = {
  funnel: 'ok',
  passkey: 'ok',
  backup: 'ok',
  terugzet: 'ok',
  opVeiligAdres: false,
  voor: { https: false, beheerder: 'geen' },
  pauzeMs: 120,
};

export const NEP_INSTALLATIECODE = 'NEPX-4821';
export const NEP_ADRES = 'https://waarom-k7q2.tail1234.ts.net';
const codeKlopt = (c: string) => c.replace(/[\s-]/g, '').toUpperCase() === NEP_INSTALLATIECODE.replace('-', '');
const SLEEP = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export type NepWizardApi = WizardApi & {
  /** de UI "gaat" naar het veilige adres: in de nep verandert alleen de stand, de pagina blijft */
  zetOpVeiligAdres(): void;
};

export function maakNepWizardApi(opties: Partial<NepWizardOpties> = {}): NepWizardApi {
  const o: NepWizardOpties = { ...STANDAARD_NEP_WIZARD, ...opties, voor: { ...STANDAARD_NEP_WIZARD.voor, ...opties.voor } };
  let https: HttpsStand = o.voor.https ? { status: 'werkt', adres: NEP_ADRES } : { status: 'niet-gestart' };
  let veilig = o.opVeiligAdres || o.voor.https;
  let beheerder: WizardStand['beheerder'] = o.voor.beheerder;
  let backup: WizardStand['backup'] = 'open';
  let klaar = false;
  let pogingen = 0;
  let laatste: BackupRun | null = null;
  const inst: BackupInstellingen = { pad: null, uur: '03:00', bewaar: 14, laatste: null, kiesbarePaden: ['/backup', '/mnt/usb', '/data/backup'] };

  const funnelUitkomst = (): HttpsStand => {
    pogingen += 1;
    switch (o.funnel) {
      case 'ok':
        return { status: 'werkt', adres: NEP_ADRES };
      case 'fout':
        return { status: 'fout', fout: 'niet-bereikbaar' };
      case 'goedkeuren':
        return pogingen === 1 ? { status: 'fout', fout: 'apparaat-goedkeuren' } : { status: 'werkt', adres: NEP_ADRES };
      case 'https-uit':
        return { status: 'fout', fout: 'https-niet-toegestaan' };
      case 'blok':
        return { status: 'fout', fout: 'funnel-niet-toegestaan' };
      case 'herstelt':
        return pogingen === 1 ? { status: 'fout', fout: 'niet-bereikbaar' } : { status: 'werkt', adres: NEP_ADRES };
      case 'wacht':
        return pogingen === 1 ? { status: 'fout', fout: 'certificaat-wacht' } : { status: 'werkt', adres: NEP_ADRES };
      case 'login':
        return pogingen === 1 ? { status: 'fout', fout: 'tailscale-niet-ingelogd', inlogUrl: 'https://login.tailscale.com/a/nep' } : { status: 'werkt', adres: NEP_ADRES };
    }
  };

  const pauze = () => SLEEP(o.pauzeMs);
  const run = (ok: boolean): BackupRun => ({ tijdstip: new Date().toISOString(), ok, grootteMb: ok ? 12.4 : null, fout: ok ? null : 'pad-weg' });

  return {
    zetOpVeiligAdres() {
      veilig = true;
    },
    async stand() {
      await pauze();
      // de code alleen op het LAN-adres, zoals de echte server
      return { https, opVeiligAdres: veilig, beheerder, backup, klaar, ...(veilig ? {} : { installatiecode: NEP_INSTALLATIECODE }) };
    },
    async startHttps() {
      await pauze();
      https = funnelUitkomst();
      return https;
    },
    async controleerHttps() {
      await pauze();
      https = funnelUitkomst();
      return https;
    },
    async maakBeheerderPasskey(g: BeheerderGegevens): Promise<PasskeyUitkomst> {
      await pauze();
      if (!codeKlopt(g.installatiecode)) return { ok: false, fout: 'code-onjuist' };
      if (o.passkey === 'niet') return { ok: false, fout: 'niet-ondersteund' };
      if (o.passkey === 'annuleer') return { ok: false, fout: 'geannuleerd' };
      beheerder = 'passkey';
      return { ok: true };
    },
    async kiesHerstelcodeAlsInlog(g: BeheerderGegevens): Promise<HerstelcodeUitkomst> {
      await pauze();
      if (!codeKlopt(g.installatiecode)) return { ok: false, fout: 'code-onjuist' };
      beheerder = 'herstelcode';
      return { ok: true };
    },
    async backupInstellingen() {
      await pauze();
      return { ...inst, laatste };
    },
    async controleerPad(pad): Promise<PadUitkomst> {
      await pauze();
      if (pad === '/data/backup') return { ok: false, fout: 'zelfde-schijf' };
      if (pad === '/vol') return { ok: false, fout: 'te-vol' };
      if (pad === '/readonly') return { ok: false, fout: 'niet-beschrijfbaar' };
      if (!inst.kiesbarePaden.includes(pad)) return { ok: false, fout: 'bestaat-niet' };
      return { ok: true, vrijGb: 118 };
    },
    async bewaarBackup(i) {
      await pauze();
      const u = await this.controleerPad(i.pad);
      if (!u.ok && u.fout !== 'zelfde-schijf') return { ok: false, fout: u.fout };
      inst.pad = i.pad;
      inst.uur = i.uur;
      inst.bewaar = i.bewaar;
      backup = 'ingesteld';
      return { ok: true };
    },
    async backupNu() {
      await pauze();
      if (o.backup === 'fout') {
        laatste = run(false);
        return { ok: false, fout: 'pad-weg' };
      }
      laatste = run(true);
      return { ok: true, run: laatste };
    },
    async testTerugzetten(): Promise<TerugzetTest> {
      await pauze();
      if (!laatste?.ok) return { ok: false, fout: 'geen-backup' };
      if (o.terugzet === 'kapot') return { ok: false, fout: 'beschadigd' };
      return { ok: true, kinderen: 2, gesprekken: 14, gemaakt: laatste.tijdstip };
    },
    async slaBackupOver() {
      await pauze();
      if (backup === 'open') backup = 'overgeslagen';
    },
    async rondAf() {
      await pauze();
      klaar = true;
    },
  };
}
