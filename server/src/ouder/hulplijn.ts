/**
 * Review-r1 B2: een Waarom-antwoord dat een hulplijn noemt, ziet een ouder nooit. Dat geldt ook voor
 * vaste teksten (buiten tijden, "praat erover met"): elk kind krijgt die, dus verbergen verraadt niets.
 */
const HULPLIJN_IN_ANTWOORD = /kindertelefoon|0800[\s-]?0432|0800[\s-]?0113|\b113\b|veilig\s+thuis|0800[\s-]?2000/i;

export const noemtHulplijn = (tekst: string): boolean => HULPLIJN_IN_ANTWOORD.test(tekst);
