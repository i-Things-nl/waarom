/**
 * M7 punt 7 (Partner): toestemming van een ouder per kind (onder 16), met de versie van de
 * privacyverklaring waarvoor die gegeven is. Zonder geldige toestemming krijgt het kind geen AI; het
 * vangnet (crisistekst, hulplijn) werkt altijd.
 */
import type { GezinOpslag, KindId, OuderId } from '../opslag/types.js';
import { TOESTEMMING_VERSIES } from '../routes/ouder-onboarding.js';

export interface KindToestemming {
  readonly versie: string;
  readonly op: string;
  readonly door: OuderId;
  readonly ingetrokkenOp: string | null;
}

export function leesToestemming(g: GezinOpslag, kindId: KindId): KindToestemming | null {
  const t = g.instellingen.haal(kindId)['toestemming'] as Partial<KindToestemming> | undefined;
  return t && typeof t.versie === 'string' && typeof t.op === 'string' ? { versie: t.versie, op: t.op, door: t.door as OuderId, ingetrokkenOp: t.ingetrokkenOp ?? null } : null;
}

/** Geldig = gegeven voor een bekende versie en niet ingetrokken. */
export function heeftToestemming(g: GezinOpslag, kindId: KindId): boolean {
  const t = leesToestemming(g, kindId);
  return t !== null && t.ingetrokkenOp === null && (TOESTEMMING_VERSIES as readonly string[]).includes(t.versie);
}

export function zetToestemming(g: GezinOpslag, kindId: KindId, t: KindToestemming): void {
  g.instellingen.zet(kindId, { ...g.instellingen.haal(kindId), toestemming: t });
}

/** De nieuwste versie van de privacyverklaring (de app vraagt opnieuw als die afwijkt). */
export const privacyVersieNu = (): string => TOESTEMMING_VERSIES[TOESTEMMING_VERSIES.length - 1] ?? '';
