/**
 * Kind-app, M0-skelet. Eén pagina: schermwissels lopen later via state, nooit via de URL of
 * hash (iOS vraagt anders opnieuw om microfoontoestemming). Ontwerp en thema volgen in M3.
 */
export function KindApp() {
  return (
    <main>
      <header>
        {/* Vast label (AI Act art. 50, BOUWPLAN §1.6): altijd zichtbaar. */}
        <span data-testid="label-computer">computer</span>
      </header>
      <h1>Waarom</h1>
      <p>Hier komt de kind-app.</p>
    </main>
  );
}
