import { describe, expect, it } from 'vitest';
import type { KindProfiel } from '../gemeen/api.ts';
import { begin, verwerk } from './staat.ts';

const PROFIEL: KindProfiel = {
  bijnaam: 'Sam',
  leeftijdsgroep: '6-8',
  dagBudget: 2,
  gebruikt: 2,
  open: true,
  ouders: 'papa en mama',
  favorieteWerelden: ['ruimte'],
  actieveWereld: 'ruimte',
  eigenKleuren: {},
  leesgemak: true,
  introGezien: true,
  laatsteGesprekGedeeld: false,
  bekekenDoorOuder: null,
};

describe('tablet ververst het budget terwijl hij dicht staat', () => {
  it('dagbudget op, ouder zet later 5 per dag: de tablet gaat vanzelf weer open', () => {
    const s = begin(PROFIEL);
    expect(s.scherm).toBe('afgerond');
    const n = verwerk(s, { t: 'ververs', profiel: { ...PROFIEL, dagBudget: 5 } });
    expect(n.scherm).toBe('start');
    expect(n.over).toBe(3);
    expect(n.budget).toBe(5);
  });

  it('buiten de tijden: open zodra de server zegt dat het weer mag', () => {
    const s = verwerk(begin({ ...PROFIEL, dagBudget: 5 }), { t: 'vast', reden: 'buiten-tijden', vanaf: 'morgen 15:00' });
    expect(verwerk(s, { t: 'ververs', profiel: { ...PROFIEL, dagBudget: 5, open: false } }).scherm).toBe('vast');
    expect(verwerk(s, { t: 'ververs', profiel: { ...PROFIEL, dagBudget: 5, open: true } }).scherm).toBe('start');
  });

  it('niet tijdens denken of op andere schermen', () => {
    const s = verwerk(begin({ ...PROFIEL, dagBudget: 5, gebruikt: 0 }), { t: 'denk' });
    expect(verwerk(s, { t: 'ververs', profiel: { ...PROFIEL, dagBudget: 5, gebruikt: 1 } })).toBe(s);
    const geen = verwerk(begin({ ...PROFIEL, dagBudget: 5 }), { t: 'vast', reden: 'geen-microfoon' });
    expect(verwerk(geen, { t: 'ververs', profiel: { ...PROFIEL, dagBudget: 9 } })).toBe(geen);
  });
});
