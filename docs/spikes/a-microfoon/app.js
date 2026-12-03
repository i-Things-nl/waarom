// Spike (a): microfoon en afspelen in een iPad-PWA op het beginscherm.
// Test: getUserMedia + MediaRecorder, stoppen na stilte of tweede tik, afspelen via AudioContext
// (ontgrendeld bij de eerste tik), en of iOS opnieuw om toestemming vraagt bij schermwissels.
'use strict';

const $ = (id) => document.getElementById(id);
const logRegels = [];
function log(tekst) {
  const regel = `${new Date().toISOString().slice(11, 23)} ${tekst}`;
  logRegels.push(regel);
  $('log').textContent = logRegels.join('\n');
}

const standalone =
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
$('omgeving').textContent = `Geïnstalleerd op beginscherm: ${standalone ? 'ja' : 'NEE (voeg eerst toe aan beginscherm)'}`;
log(`userAgent: ${navigator.userAgent}`);
log(`standalone: ${standalone}`);
const kandidaten = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
const mime = typeof MediaRecorder !== 'undefined' ? kandidaten.find((t) => MediaRecorder.isTypeSupported(t)) : undefined;
log(`MediaRecorder: ${typeof MediaRecorder !== 'undefined'}; ondersteund: ${kandidaten.filter((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)).join(', ') || 'geen'}`);

let audioContext;
let stream;
let recorder;
let laatsteOpname;
let opnameNummer = 0;

async function zorgVoorStream() {
  if (stream && stream.getAudioTracks().every((t) => t.readyState === 'live')) return stream;
  const start = performance.now();
  stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  log(`getUserMedia klaar na ${Math.round(performance.now() - start)} ms (lang = toestemmingsvraag getoond)`);
  return stream;
}

function zetStand(stand) {
  $('knop').dataset.stand = stand;
  $('knop').textContent = stand === 'luistert' ? 'Luistert… (tik = stop)' : 'Tik om te praten';
}

async function startOpname() {
  const tik = performance.now();
  zetStand('luistert');
  requestAnimationFrame(() => log(`zichtbare reactie na ${Math.round(performance.now() - tik)} ms`));

  // AudioContext ontgrendelen binnen de tik (iOS).
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    log(`AudioContext gemaakt, stand: ${audioContext.state}`);
  }
  if (audioContext.state !== 'running') await audioContext.resume();

  const s = await zorgVoorStream();
  const stukken = [];
  recorder = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
  recorder.ondataavailable = (e) => e.data.size > 0 && stukken.push(e.data);
  recorder.onstop = () => {
    laatsteOpname = new Blob(stukken, { type: recorder.mimeType });
    log(`opname ${opnameNummer} klaar: ${laatsteOpname.size} bytes, ${recorder.mimeType}`);
    $('afspelen').disabled = false;
    zetStand('klaar');
  };
  recorder.start(250);
  opnameNummer += 1;
  log(`opname ${opnameNummer} gestart`);
  bewaakStilte(s);
}

function bewaakStilte(s) {
  const bron = audioContext.createMediaStreamSource(s);
  const analyse = audioContext.createAnalyser();
  analyse.fftSize = 1024;
  bron.connect(analyse);
  const data = new Uint8Array(analyse.fftSize);
  const start = performance.now();
  let gesproken = false;
  let stilSinds = performance.now();
  const stap = () => {
    if (!recorder || recorder.state !== 'recording') {
      bron.disconnect();
      return;
    }
    analyse.getByteTimeDomainData(data);
    let som = 0;
    for (const v of data) som += ((v - 128) / 128) ** 2;
    const niveau = Math.sqrt(som / data.length);
    const nu = performance.now();
    if (niveau > 0.03) {
      gesproken = true;
      stilSinds = nu;
    }
    if (gesproken && nu - stilSinds > 1800) {
      log('stilte 1,8 s na praten: automatisch gestopt');
      recorder.stop();
    } else if (nu - start > 15000) {
      log('maximum 15 s bereikt: gestopt');
      recorder.stop();
    } else {
      requestAnimationFrame(stap);
    }
  };
  requestAnimationFrame(stap);
}

$('knop').addEventListener('click', async () => {
  try {
    if (recorder && recorder.state === 'recording') {
      log('tweede tik: gestopt');
      recorder.stop();
      return;
    }
    await startOpname();
  } catch (fout) {
    log(`FOUT: ${fout.name}: ${fout.message}`);
    zetStand('klaar');
  }
});

$('afspelen').addEventListener('click', async () => {
  if (!laatsteOpname) return;
  try {
    const start = performance.now();
    const buffer = await audioContext.decodeAudioData(await laatsteOpname.arrayBuffer());
    const bron = audioContext.createBufferSource();
    bron.buffer = buffer;
    bron.connect(audioContext.destination);
    bron.start();
    log(`afspelen via AudioContext: ${buffer.duration.toFixed(1)} s, gestart na ${Math.round(performance.now() - start)} ms`);
  } catch (fout) {
    log(`FOUT bij afspelen via AudioContext: ${fout.name}: ${fout.message}`);
  }
});

let scherm = 1;
$('scherm').addEventListener('click', () => {
  // Schermwissel via state, zonder URL- of hashwijziging (zoals de kind-app).
  scherm = scherm === 1 ? 2 : 1;
  $('schermlabel').textContent = `Scherm ${scherm}`;
  log(`scherm gewisseld naar ${scherm} (URL ongewijzigd: ${location.href})`);
});

$('kopieer').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(logRegels.join('\n'));
    log('logboek gekopieerd');
  } catch (fout) {
    log(`kopiëren mislukt: ${fout.message}`);
  }
});

document.addEventListener('visibilitychange', () => log(`zichtbaarheid: ${document.visibilityState}`));
