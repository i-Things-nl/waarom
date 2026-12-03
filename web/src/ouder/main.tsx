import { render } from 'preact';

function OuderApp() {
  return (
    <main>
      <h1>Waarom voor ouders</h1>
      <p>Hier komt de ouderomgeving.</p>
    </main>
  );
}

const wortel = document.getElementById('app');
if (wortel) render(<OuderApp />, wortel);
