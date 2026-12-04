// Vaste waarden van de nep voor de sleutelverdracht tablet → telefoon. Alleen de nep gebruikt dit;
// de echte server en tablet maken eenmalige, willekeurige codes.
export const POORTCODE = '483920';
export const TABLET_CODE = 'TAB-KEY-7Q2M';
export const normaliseer = (t: string): string => t.toUpperCase().replace(/[^A-Z0-9]/g, '');
