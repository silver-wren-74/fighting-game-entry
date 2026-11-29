// Ember Clash — hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/: plain files a desktop browser
// loads offline. This program delivers it the way the grader expects — it
// copies game/ and screenshots/ into the output directory and writes
// dossier.json there with the vendored make.fun library
// (vendor/makefun-game.ts, copied unchanged from the kit).
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// MAKEFUN_OUTPUT_DIR stands in for /output outside the grader's container.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for a game entry: dossier text budget, at most 4
// screenshots of 256 KiB each, at most 993 files / 48 MiB under game/, and
// no game/ path longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`ember-clash: wrote dossier.json (${dossier.length} bytes) to ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`ember-clash: dossier refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
