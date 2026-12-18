// Nep voor de partnermodus: inloggen (passkey/magic link), OpenRouter OAuth en het beheerscherm.
// Alles in het geheugen; geen netwerk, geen echte e-mail. De "mailbox" is alleen voor tests.

import type { SleutelApi, 
  AuditRegel,
  BeheerApi,
  BeheerGezin,
  BeheerKoppelingen,
  Bewaartermijnen,
  Huisstijl,
  PartnerAuthApi,
  PartnerInfo,
  Sessie,
  SmtpInstelling, PrivacyGegevens } from './partner-api.ts';

export interface NepPartnerOpties {
  partner: PartnerInfo;
  /** 'bekend': er is al een account, dus inloggen = geen registratie */
  account: 'nieuw' | 'bekend';
  passkey: 'werkt' | 'niet-beschikbaar';
}

export const STANDAARD_PARTNER: NepPartnerOpties = {
  partner: { naam: 'Bibliotheek Voorbeeld', logo: null },
  account: 'nieuw',
  passkey: 'werkt',
};

export interface Postvak {
  aan: string;
  mailtitel: string;
  tekst: string;
  link: string;
}

/** Alleen voor de nep: wat de nep-mailer "verstuurd" heeft. De e2e leest hieruit de inloglink. */
export interface NepPostvak {
  berichten: Postvak[];
}

const BEWAARD = 'waarom-nep-gebruikte-tokens';
const gebruikt = (): string[] => {
  try {
    return JSON.parse(sessionStorage.getItem(BEWAARD) ?? '[]') as string[];
  } catch {
    return [];
  }
};

export function maakNepPartnerAuth(opties: Partial<NepPartnerOpties> = {}, postvak: NepPostvak = { berichten: [] }): PartnerAuthApi {
  const o = { ...STANDAARD_PARTNER, ...opties };
  const sessie: Sessie = { ingelogd: false, passkey: false, voornaam: null, nieuw: o.account === 'nieuw' };
  let aanvragen = 0;
  let teller = 0;

  return {
    async partner() {
      return { ...o.partner };
    },
    async sessie() {
      return { ...sessie };
    },
    async vraagLink(email) {
      aanvragen += 1;
      // Zelfde antwoord voor bekende en onbekende adressen; alleen de snelheidsgrens is zichtbaar.
      if (aanvragen > 3) return { ok: false, fout: 'te-vaak', opnieuwOverS: 60 };
      teller += 1;
      const token = `NEP-${teller}-${email.length}`;
      postvak.berichten.push({
        aan: email,
        mailtitel: 'Je inloglink voor Waarom',
        tekst: 'Tik op de knop om in te loggen op Waarom. De link werkt 15 minuten en maar één keer. Heb je dit niet gevraagd? Dan hoef je niets te doen.',
        link: `#inlog=${token}`,
      });
      return { ok: true };
    },
    async verifieerLink(token) {
      if (token === 'verlopen' || !token.startsWith('NEP-')) return { ok: false, fout: 'verlopen' };
      if (gebruikt().includes(token)) return { ok: false, fout: 'gebruikt' };
      sessionStorage.setItem(BEWAARD, JSON.stringify([...gebruikt(), token]));
      sessie.ingelogd = true;
      return { ok: true, nieuw: sessie.nieuw };
    },
    async maakPasskey() {
      if (o.passkey !== 'werkt') return { ok: false };
      sessie.passkey = true;
      return { ok: true };
    },
    async loginMetPasskey() {
      if (!sessie.passkey) return { ok: false };
      sessie.ingelogd = true;
      return { ok: true };
    },
    async startOpenRouter() {
      // De echte server levert de OpenRouter-URL met PKCE-challenge. Nep: terug naar dezelfde pagina met een code.
      return { url: `${location.pathname}${location.search}#oauth=NEP-CODE` };
    },
    async rondOpenRouterAf(code) {
      return { ok: code === 'NEP-CODE' };
    },
  };
}

// ---------------------------------------------------------------------------------------------------------

export interface NepBeheerOpties {
  partner: PartnerInfo;
  /** pauze voor het versturen van het incident (ms) */
  pauzeMs: number;
}

export function maakNepBeheerApi(opties: Partial<NepBeheerOpties> = {}): BeheerApi {
  const o = { naam: 'Bibliotheek Voorbeeld', ...opties };
  const partner: PartnerInfo = opties.partner ?? STANDAARD_PARTNER.partner;

  const gezinnen: (BeheerGezin & { email: string })[] = [
    { id: 'G-7K3Q', aangemaakt: '12 nov 2026', laatstActief: '3 dec 2026', status: 'actief', aantalKinderen: 2, aantalApparaten: 3, emailGemaskeerd: 'j***@voorbeeld.nl', email: 'jan@voorbeeld.nl' },
    { id: 'G-2MXD', aangemaakt: '20 nov 2026', laatstActief: '2 dec 2026', status: 'actief', aantalKinderen: 1, aantalApparaten: 2, emailGemaskeerd: 'f***@mail.example', email: 'fatima@mail.example' },
    { id: 'G-9PLW', aangemaakt: '1 dec 2026', laatstActief: '1 dec 2026', status: 'geblokkeerd', aantalKinderen: 3, aantalApparaten: 2, emailGemaskeerd: 's***@voorbeeld.nl', email: 'sanne@voorbeeld.nl' },
  ];
  const audit: AuditRegel[] = [];
  let koppelingen: BeheerKoppelingen = {
    openrouter: true,
    eigenAanbieder: false,
    lokaalModel: false,
    modellen: [
      { id: 'claude-haiku-5-5', naam: 'Claude Haiku 5.5', aanbevolen: true, toegestaan: true },
      { id: 'gpt-5-mini', naam: 'gpt-5-mini', aanbevolen: true, toegestaan: true },
      { id: 'mistral-small', naam: 'Mistral Small', aanbevolen: false, toegestaan: false },
    ],
  };
  let privacy: PrivacyGegevens = { adres: '', contact: '', links: '', contactBibliotheek: '' };
  let huisstijl: Huisstijl = { naam: partner.naam, logo: partner.logo, domein: 'waarom.voorbeeld.nl' };
  let smtp: SmtpInstelling = { host: 'smtp.voorbeeld.nl', poort: 587, gebruiker: 'waarom', wachtwoordIngesteld: true, afzenderNaam: partner.naam, afzenderAdres: 'waarom@voorbeeld.nl' };
  let termijnen: Bewaartermijnen = { meldingenDagen: 90, verbruikMaanden: 13, magicLinkMinuten: 15 };
  let verstuurd: { aantal: number; op: string } | null = null;
  const tijd = () => '3 dec 2026 20:15';
  const actief = () => gezinnen.filter((g) => g.status === 'actief').length;

  const zonderEmail = ({ email: _e, ...rest }: BeheerGezin & { email: string }): BeheerGezin => rest;

  return {
    async partner() {
      return { ...partner, naam: o.naam };
    },
    async overzicht() {
      return {
        gezinnenActief: actief(),
        gezinnenGeblokkeerd: gezinnen.length - actief(),
        apparaten: gezinnen.reduce((a, g) => a + g.aantalApparaten, 0),
        vragenDezeMaand: 1840,
        schijf: 'ok',
        backup: 'ok',
        versie: '0.7.0',
      };
    },
    async gezinnen(zoek) {
      const z = zoek.trim().toLowerCase();
      return gezinnen.filter((g) => !z || g.id.toLowerCase().includes(z) || g.email.toLowerCase().includes(z)).map(zonderEmail);
    },
    async blokkeer(id, geblokkeerd) {
      const g = gezinnen.find((x) => x.id === id);
      if (g) g.status = geblokkeerd ? 'geblokkeerd' : 'actief';
    },
    async verwijder(id, bevestiging) {
      if (bevestiging !== id) return { ok: false };
      const i = gezinnen.findIndex((x) => x.id === id);
      if (i >= 0) gezinnen.splice(i, 1);
      return { ok: true };
    },
    async toonEmail(id) {
      const g = gezinnen.find((x) => x.id === id);
      audit.push({ tijd: tijd(), wat: `E-mailadres van gezin ${id} getoond` });
      return { email: g?.email ?? '' };
    },
    async auditlog() {
      return audit.map((a) => ({ ...a }));
    },
    async koppelingen() {
      return structuredClone(koppelingen);
    },
    async bewaarKoppelingen(k) {
      koppelingen = structuredClone(k);
    },
    async privacygegevens() {
      return { ...privacy };
    },
    async bewaarPrivacygegevens(p) {
      privacy = { ...p };
      return { ok: true };
    },
    async huisstijl() {
      return { ...huisstijl };
    },
    async bewaarHuisstijl(h) {
      if (!h.naam.trim()) return { ok: false, uitleg: 'Vul een naam in.' };
      if (h.logo && h.logo.length > 200_000 * 1.37) return { ok: false, uitleg: 'Het logo is te groot: maximaal 200 kB.' };
      if (h.logo && !/^data:image\/(png|jpeg|webp);/.test(h.logo)) return { ok: false, uitleg: 'Het logo moet een PNG, JPEG of WebP zijn.' };
      huisstijl = { ...h };
      return { ok: true };
    },
    async smtp() {
      return { ...smtp };
    },
    async bewaarSmtp(s, wachtwoord) {
      smtp = { ...s, wachtwoordIngesteld: wachtwoord ? true : smtp.wachtwoordIngesteld };
    },
    async testmail() {
      return smtp.host.includes('kapot')
        ? { ok: false, melding: 'De mailserver antwoordt niet. Controleer de host en de poort.' }
        : { ok: true, melding: 'Gelukt: de testmail is verstuurd.' };
    },
    async bewaartermijnen() {
      return { ...termijnen };
    },
    async bewaarBewaartermijnen(t) {
      if (t.meldingenDagen > 90 || t.verbruikMaanden > 13 || t.magicLinkMinuten > 15) {
        return { ok: false, uitleg: 'Korter mag, langer niet zonder dit in je privacyverklaring te zetten.' };
      }
      termijnen = { ...t };
      return { ok: true };
    },
    async incident() {
      return { afzender: huisstijl.naam, mailtitel: 'Belangrijk: trek je OpenRouter-sleutel in', aantalOntvangers: actief(), verstuurd };
    },
    async verstuurIncident(wat, bevestiging) {
      if (bevestiging !== 'WAARSCHUW' || !wat.trim()) return { ok: false, aantal: 0, op: '' };
      await new Promise((r) => setTimeout(r, o.pauzeMs ?? 0));
      verstuurd = { aantal: actief(), op: tijd() };
      return { ok: true, ...verstuurd };
    },
  };
}

/** De kaart van de nep: vaste groepen, geldige tekens (geen I, L, O, U). */
export const NEP_KAART = ['A1B2', 'C3D4', 'E5F6', 'G7H8', 'J9K0', 'M1N2', 'P3Q4', 'R5S6'];

export interface NepSleutelOpties {
  /** S staat al op deze telefoon */
  opTelefoon?: boolean;
  /** het gezin heeft al een pk bij de server */
  opServer?: boolean;
}

/** Sleutelbeheer zonder echte crypto (voor de UI-tests). De echte versie staat in partner-sleutel.ts. */
export function maakNepSleutelApi(o: NepSleutelOpties = {}): SleutelApi {
  let opTelefoon = o.opTelefoon ?? false;
  let opServer = o.opServer ?? opTelefoon;
  const norm = (t: string) => t.toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  return {
    async stand() {
      return { opTelefoon, opServer };
    },
    async nieuweKaart() {
      return { groepen: [...NEP_KAART] };
    },
    async bewaarNieuweS() {
      opTelefoon = true;
      opServer = true;
    },
    async bewaarVernieuwdeS() {
      opTelefoon = true;
      return { tablets: 0 };
    },
    async voerKaartIn(kaart) {
      const t = norm(kaart);
      if (t.length !== 32 || /[^0-9A-HJKMNP-TV-Z]/.test(t)) return 'ongeldig';
      if (!opServer) return 'geen-sleutel';
      if (t !== NEP_KAART.join('')) return 'andere-kaart';
      opTelefoon = true;
      return 'ok';
    },
    nieuweRelaiscode: () => 'ABCDEFGHJKMNPQRSTVWX',
    async zetTabletRelais(a) {
      return opTelefoon && a.gezinId ? 'ok' : 'geen-sleutel';
    },
    async leesBackups() {
      return { backups: [], problemen: [] };
    },
    async openMeldingBox() {
      return 'geen-sleutel' as const;
    },
    async wisS() {
      opTelefoon = false;
    },
    async bestaandeKaart() {
      return opTelefoon ? [...NEP_KAART] : null;
    },
    async vraagBlijvendeOpslag() {
      return true;
    },
  };
}
