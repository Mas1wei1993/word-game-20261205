// Wordfall — the entrypoint. It hands the game in: it copies game/ and
// screenshots/ from this repository into the output directory and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
//
// Run it:  node main.ts            (writes /output)
//           MAKEFUN_OUTPUT_DIR=out node main.ts   (writes ./out)
// Node 22.18+ runs this TypeScript as-is; standard library only, no install.
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('game/: no such directory in the repository');
  if (!existsSync(shotsDir)) throw new Error('screenshots/: no such directory in the repository');
  assertNoSymlinks(gameDir);
  assertNoSymlinks(shotsDir);

  // Start from a clean output: drop only the three entries this program owns.
  mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const name of ['game', 'screenshots', 'dossier.json']) {
    const target = join(OUTPUT_DIR, name);
    if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  }

  cpSync(gameDir, join(OUTPUT_DIR, 'game'), { recursive: true, dereference: false });
  cpSync(shotsDir, join(OUTPUT_DIR, 'screenshots'), { recursive: true, dereference: false });

  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  // Read the dossier back: it must parse, name this schema, and hold the game.
  const readBack = JSON.parse(readFileSync(dossierPath, 'utf8')) as { schema?: string; text?: string };
  if (readBack.schema !== 'makefun/dossier/v1') throw new Error('dossier.json: unexpected schema after write');
  if (typeof readBack.text !== 'string' || !readBack.text.includes('## Game')) {
    throw new Error('dossier.json: Game block missing after write');
  }
  console.log(`Wordfall handed in: ${OUTPUT_DIR} (dossier.json, ${dossier.length} bytes)`);
}

function assertNoSymlinks(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isSymbolicLink() || lstatSync(full).isSymbolicLink()) {
      throw new Error(`${full}: symbolic link (game/ holds plain files only)`);
    }
    if (entry.isDirectory()) assertNoSymlinks(full);
  }
}

main();
