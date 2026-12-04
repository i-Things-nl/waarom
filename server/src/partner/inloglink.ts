/**
 * Magic links (M7 punt 2): terugval naast passkeys, geen wachtwoorden.
 *
 * - Het token staat alleen in de mail, in het `#fragment` van de link (nooit in het pad; dat komt in
 *   logs van de reverse proxy). De app stuurt het daarna in een POST-body. Op de server staat de hash.
 * - Eenmalig en kort geldig (beheerinstelling, standaard 15 minuten, nooit langer).
 * - Het antwoord op een aanvraag is altijd hetzelfde, ook voor een onbekend adres; de mail wordt
 *   verstuurd zonder dat het antwoord erop wacht (geen verschil in tijd).
 * - Remmen per adres en per client; ook die tellen voor bekende en onbekende adressen gelijk.
 */
import type { Logger } from '../logger.js';
import type { Mailer } from '../meldingen/bezorging.js';
import { hashToken, isTokenVorm, nieuwToken } from '../auth/tokens.js';
import { maakRemmer } from '../auth/uitdagingen.js';
import { normaliseerEmail, type LinkDoel, type PartnerOpslag } from '../opslag/partner-sqlite.js';

export const LINKS_PER_ADRES = 3;
export const ADRES_VENSTER_MS = 15 * 60_000;
export const LINKS_PER_CLIENT = 20;
export const CLIENT_VENSTER_MS = 60 * 60_000;

const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,189}\.[^\s@<>"]{2,}$/;

export type VraagUitkomst = { ok: true } | { ok: false; fout: 'te-vaak'; opnieuwOverS: number } | { ok: false; fout: 'ongeldig' };

export interface InloglinkAfhankelijkheden {
  readonly partner: PartnerOpslag;
  readonly mail: () => Mailer | undefined;
  readonly logger: Logger;
  readonly origin: string;
  readonly nu: () => Date;
  readonly minuten: () => number;
  readonly afzender: () => string;
}

export function maakInloglinks(a: InloglinkAfhankelijkheden) {
  const t = () => a.nu().getTime();
  const perAdres = maakRemmer(LINKS_PER_ADRES, ADRES_VENSTER_MS, t);
  const perClient = maakRemmer(LINKS_PER_CLIENT, CLIENT_VENSTER_MS, t);

  return {
    /**
     * Vraagt een link aan. `versturen`: false = wel remmen en antwoorden, maar geen mail (beheer: adres
     * staat niet op de lijst). Het antwoord is in beide gevallen gelijk.
     */
    vraag(emailRuw: unknown, doel: LinkDoel, client: string, versturen: (email: string) => boolean): VraagUitkomst {
      if (typeof emailRuw !== 'string' || !EMAIL.test(emailRuw.trim())) return { ok: false, fout: 'ongeldig' };
      const email = normaliseerEmail(emailRuw);
      if (!perClient.probeer(`${doel}|${client}`) || !perAdres.probeer(`${doel}|${email}`)) return { ok: false, fout: 'te-vaak', opnieuwOverS: Math.round(ADRES_VENSTER_MS / 1000) };
      if (!versturen(email)) return { ok: true };
      const token = nieuwToken();
      const minuten = a.minuten();
      a.partner.maakInloglink(hashToken(token), email, doel, new Date(t() + minuten * 60_000).toISOString());
      const link = `${a.origin}/${doel === 'beheer' ? 'beheer' : 'ouder'}/#inlog=${token}`;
      const tekst = [
        `Tik op deze link om in te loggen bij ${a.afzender()}:`,
        '',
        link,
        '',
        `De link werkt ${minuten} minuten en maar één keer.`,
        'Heb je dit niet gevraagd? Dan hoef je niets te doen.',
      ].join('\n');
      const mailer = a.mail();
      if (!mailer) {
        a.logger.waarschuwing('geen SMTP ingesteld: inloglink niet verstuurd', {});
        return { ok: true };
      }
      // Niet wachten: het antwoord mag niet langzamer zijn voor een adres waarheen echt iets gaat.
      void mailer.stuur(email, `Je inloglink voor ${a.afzender()}`, tekst).catch((f: unknown) => {
        // Nooit het adres of de link loggen.
        a.logger.waarschuwing('inloglink versturen mislukt', { soort: f instanceof Error ? f.name : 'onbekend' });
      });
      return { ok: true };
    },

    /** Eenmalig gebruiken. */
    gebruik(token: unknown, doel: LinkDoel): { email: string } | 'verlopen' | 'gebruikt' {
      if (!isTokenVorm(token)) return 'verlopen';
      const uit = a.partner.gebruikInloglink(hashToken(token), doel, a.nu().toISOString());
      return uit ?? 'verlopen';
    },
  };
}

export type Inloglinks = ReturnType<typeof maakInloglinks>;
