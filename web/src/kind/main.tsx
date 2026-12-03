import { render } from 'preact';
import { KindApp } from './KindApp.js';

const wortel = document.getElementById('app');
if (wortel) render(<KindApp />, wortel);
