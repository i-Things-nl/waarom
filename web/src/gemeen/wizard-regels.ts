// Vaste Nederlandse teksten van de wizard voor alles wat mis kan gaan. Geen foutcodes, geen jargon:
// wat is er, waarom, wat doe je nu. Gescheiden van de schermen zodat een test elke fout kan afdekken.
import type { BackupFout, FunnelFout, PadFout, TerugzetTest } from './wizard-api.ts';

export interface Herstel {
  titel: string;
  wat: string;
  doen: string[];
  /** knop om het nog eens te proberen; ontbreekt als er eerst iets buiten de wizard moet gebeuren */
  opnieuw: string;
}

export const FUNNEL_HERSTEL: Record<FunnelFout, Herstel> = {
  'tailscale-niet-ingelogd': {
    titel: 'Je bent nog niet ingelogd bij Tailscale',
    wat: 'Waarom kan het veilige adres pas maken als deze computer bij jouw Tailscale-account hoort.',
    doen: ['Tik op “Inloggen bij Tailscale” en log in. Een gratis account is genoeg.', 'Kom hier terug en tik op “Opnieuw controleren”.'],
    opnieuw: 'Opnieuw controleren',
  },
  'apparaat-goedkeuren': {
    titel: 'Tailscale wacht op goedkeuring van deze computer',
    wat: 'Je bent ingelogd, maar jouw Tailscale-netwerk vraagt eerst een goedkeuring voordat een nieuwe computer meedoet. Dat stelt de beheerder van het netwerk in. Bij een gratis account voor één persoon ben jij dat zelf.',
    doen: [
      'Open login.tailscale.com, pagina “Machines”, en kies bij deze computer (waarom) “Approve”.',
      'Kom hier terug en tik op “Opnieuw controleren”.',
    ],
    opnieuw: 'Opnieuw controleren',
  },
  'https-niet-toegestaan': {
    titel: 'Het veilige adres staat in Tailscale nog niet aan',
    wat: 'Voor een veilig adres (https) moet Tailscale eerst een naam en een beveiligingscertificaat voor je netwerk mogen maken. Bij sommige accounts staat dat standaard uit.',
    doen: [
      'Open login.tailscale.com, pagina “DNS”: zet “MagicDNS” aan en daaronder “HTTPS Certificates”.',
      'Kom hier terug en tik op “Opnieuw controleren”.',
      'Lukt dit niet? Lees in de installatiehandleiding (docs/installatie-thuis.md) het onderdeel “Tailscale klaarzetten”.',
    ],
    opnieuw: 'Opnieuw controleren',
  },
  'funnel-niet-toegestaan': {
    titel: 'Tailscale Funnel staat nog niet aan voor jouw account',
    wat: 'Funnel is de functie die Waarom bereikbaar maakt via een veilig adres, ook buiten je eigen wifi. Bij sommige accounts staat die standaard uit.',
    doen: [
      'Open login.tailscale.com, pagina “Access controls”, en zet Funnel aan voor deze computer.',
      'Kom hier terug en tik op “Opnieuw controleren”.',
      'Lukt dit niet? Lees in de installatiehandleiding (docs/installatie-thuis.md) het onderdeel “Tailscale klaarzetten”.',
    ],
    opnieuw: 'Opnieuw controleren',
  },
  'niet-bereikbaar': {
    titel: 'Het adres is nog niet bereikbaar van buiten',
    wat: 'Funnel staat aan, maar het adres antwoordt niet als je buiten je eigen wifi bent. Meestal is dit tijdelijk. Soms blokkeert de router of de provider iets.',
    doen: [
      'Wacht een minuut en tik op “Opnieuw controleren”.',
      'Staat de computer aan, met internet en zonder slaapstand?',
      'Start de computer opnieuw op en probeer het nog eens.',
      'Blijft het mislukken? Dan blokkeert je netwerk waarschijnlijk dit. Lees in de installatiehandleiding (docs/installatie-thuis.md) het onderdeel “Problemen”.',
    ],
    opnieuw: 'Opnieuw controleren',
  },
  'certificaat-wacht': {
    titel: 'Het veilige slotje wordt nog gemaakt',
    wat: 'Waarom wacht op het beveiligingscertificaat voor jouw adres. Dat duurt meestal 1 tot 3 minuten, de eerste keer.',
    doen: ['Je hoeft niets te doen. Tik over een paar minuten op “Opnieuw controleren”.'],
    opnieuw: 'Opnieuw controleren',
  },
};

export const PAD_FOUT: Record<PadFout, string> = {
  'bestaat-niet': 'Dit pad bestaat niet op de computer. Kies een map die bij de installatie is gekoppeld.',
  'niet-beschrijfbaar': 'Waarom mag in deze map niet schrijven. Controleer de rechten van de USB-stick of NAS-map.',
  'zelfde-schijf': 'Deze map staat op dezelfde schijf als de gegevens van Waarom. Gaat die schijf kapot, dan zijn ook de back-ups weg. Kies liever een USB-stick of een NAS-map.',
  'te-vol': 'Op deze plek is te weinig ruimte.',
};

export const BACKUP_FOUT: Record<BackupFout, string> = {
  'pad-weg': 'De map voor de back-up is niet bereikbaar. Zit de USB-stick er nog in?',
  'geen-ruimte': 'Er is geen ruimte meer voor de back-up.',
  'niet-beschrijfbaar': 'Waarom mag niet schrijven naar de back-upmap.',
  'versleutelen-mislukt': 'De back-up kon niet worden versleuteld, dus is hij niet gemaakt.',
  beschadigd: 'De laatste back-up is afgebroken of kan niet meer worden gelezen, dus telt hij niet mee. Maak een nieuwe.',
};

export const TERUGZET_FOUT: Record<Extract<TerugzetTest, { ok: false }>['fout'], string> = {
  'geen-backup': 'Er is nog geen back-up om te controleren. Maak er eerst een.',
  beschadigd: 'De laatste back-up is beschadigd en niet bruikbaar. Maak een nieuwe en controleer die.',
  'verkeerde-sleutel': 'De back-up is beschadigd, of is gemaakt met een andere herstelkaart (sleutel) dan die van dit gezin. Dat kunnen we niet uit elkaar houden. Maak een nieuwe back-up en controleer die; weet je zeker dat het dezelfde installatie is, bewaar dan de oude kaart.',
};

/** Uur in een leesbare tekst: "elke nacht om 03:00". */
export function backupMoment(uur: string): string {
  return `elke dag om ${uur}`;
}

const ONGELDIG_UUR = /^([01]\d|2[0-3]):[0-5]\d$/;
export function geldigUur(uur: string): boolean {
  return ONGELDIG_UUR.test(uur);
}
