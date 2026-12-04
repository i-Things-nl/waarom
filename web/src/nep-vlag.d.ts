/**
 * Review-r2 (nep-API uit productie): `true` in dev en in de testbouw (`vite build --mode test`,
 * map dist-test, voor e2e), `false` in de productiebouw. Code achter `if (__NEP__)` en de
 * dynamische imports daarin komen dan niet in web/dist.
 */
declare const __NEP__: boolean;
