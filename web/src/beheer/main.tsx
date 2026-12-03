import { render } from 'preact';

/** Beheerscherm voor de partner (M7). Alleen bereikbaar in partnermodus. */
function BeheerApp() {
  return (
    <main>
      <h1>Waarom beheer</h1>
      <p>Hier komt het beheerscherm voor de partner.</p>
    </main>
  );
}

const wortel = document.getElementById('app');
if (wortel) render(<BeheerApp />, wortel);
