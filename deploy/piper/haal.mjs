// Haalt Piper en de Nederlandse stemmen op voor het image, met vaste sha256 (bouwstap "stem").
// Werkt met de klassieke Docker-builder én BuildKit; de architectuur komt van Node zelf.
//   node deploy/piper/haal.mjs /opt/piper
import { createHash } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const doel = process.argv[2] ?? '/opt/piper';
const PIPER = 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2';
const STEMMEN = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/nl';
const piper = {
  x64: ['piper_linux_x86_64.tar.gz', 'a50cb45f355b7af1f6d758c1b360717877ba0a398cc8cbe6d2a7a3a26e225992'],
  arm64: ['piper_linux_aarch64.tar.gz', 'fea0fd2d87c54dbc7078d0f878289f404bd4d6eea6e7444a77835d1537ab88eb'],
}[process.arch];
if (!piper) throw new Error(`Geen Piper voor architectuur ${process.arch}.`);

const bestanden = [
  [`${PIPER}/${piper[0]}`, 'piper.tar.gz', piper[1]],
  [`${STEMMEN}/nl_NL/pim/medium/nl_NL-pim-medium.onnx`, 'nl_NL-pim-medium.onnx', '403e58c3675c394f505c2428117bf34cc56e9542dcf6eadbdd3a84706c12e048'],
  [`${STEMMEN}/nl_NL/pim/medium/nl_NL-pim-medium.onnx.json`, 'nl_NL-pim-medium.onnx.json', '08b58456ca00cf77123826b1712758f99d5fd19ddfb7ec7da8e1a715b047f642'],
  [`${STEMMEN}/nl_BE/nathalie/medium/nl_BE-nathalie-medium.onnx`, 'nl_BE-nathalie-medium.onnx', '49cf48023861f9fd42e13a8632f068fee67d1ce244a6ee38f29595afbf0a6be4'],
  [`${STEMMEN}/nl_BE/nathalie/medium/nl_BE-nathalie-medium.onnx.json`, 'nl_BE-nathalie-medium.onnx.json', '4704af2736022e910a3f32672480d5530dd39da5c2bcc079f315f604166ff0de'],
  // Dataset CC0 (MODEL_CARD). Getest met Piper 2023.11.14; alex en flemishguy (nieuwere Piper) werken daar niet mee.
  [`${STEMMEN}/nl_NL/ronnie/medium/nl_NL-ronnie-medium.onnx`, 'nl_NL-ronnie-medium.onnx', 'ac9aba346d2088ed1ddea646a843ef97dc8e1514cc75e969c90a0c843bb5cbf5'],
  [`${STEMMEN}/nl_NL/ronnie/medium/nl_NL-ronnie-medium.onnx.json`, 'nl_NL-ronnie-medium.onnx.json', '4329a4deb198d119b7f7364173e388afb8efec9eca10e849f9394aa1a92bb7bc'],
  [`${STEMMEN}/nl_BE/rdh/medium/nl_BE-rdh-medium.onnx`, 'nl_BE-rdh-medium.onnx', 'fb1a9d89ff53dbd510c5d10bd1365c36a5f76249c3ca603076646fd778003db1'],
  [`${STEMMEN}/nl_BE/rdh/medium/nl_BE-rdh-medium.onnx.json`, 'nl_BE-rdh-medium.onnx.json', '65deb256664d22099b0db5bb36d96237a3e32e43885c6ce4ee6811e6c04a8d79'],
  // Meersprekermodel (Multilingual LibriSpeech, CC BY 4.0): vier vrouwenstemmen, zie STEMMEN in server/src/spraak/piper.ts.
  [`${STEMMEN}/nl_NL/mls/medium/nl_NL-mls-medium.onnx`, 'nl_NL-mls-medium.onnx', '88312e0fbf505b87caf2373d94c1384892e86b1bf2ee482cf65dc8ba179cc7d3'],
  [`${STEMMEN}/nl_NL/mls/medium/nl_NL-mls-medium.onnx.json`, 'nl_NL-mls-medium.onnx.json', '6ddb215d38f1392ab935ad45441b82ada1eeae0452a2d6849ed71ea4f2e0aa63'],
];

mkdirSync(doel, { recursive: true });
for (const [url, naam, sha] of bestanden) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${naam}: HTTP ${res.status}`);
  const data = Buffer.from(await res.arrayBuffer());
  const echt = createHash('sha256').update(data).digest('hex');
  if (echt !== sha) throw new Error(`${naam}: sha256 klopt niet (${echt}).`);
  writeFileSync(join(doel, naam), data);
  console.log(`ok ${naam} (${data.length} bytes)`);
}
