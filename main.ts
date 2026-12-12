// Lantern Vault hand-in program (Node 22, standard library only).
//
// The game is the static site under game/ (game/index.html plus its ES
// modules; no build step, no library, no network request). This program
// copies game/ and screenshots/ beside this file into /output — or into
// $MAKEFUN_OUTPUT_DIR outside the grader — and writes /output/dossier.json
// with buildDossier from the vendored make.fun library, under the same
// caps the scorer applies. Two runs over the same repository therefore
// write byte-identical output.
//
// Play locally with:  node serve.ts   then open http://localhost:8080
// Hand in locally:    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: 160 KiB of dossier text, at most 4 screenshots of
// at most 256 KiB each, and game/ held to 993 entries / 48 MiB with no
// path over 1,000 bytes, leaving room in /output for the rest.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from the entrant, so this local
  // message is where a refusal is read and fixed before submitting.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
