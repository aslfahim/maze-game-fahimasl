// LANTERN LABYRINTH — hand-in program for the make.fun best maze game bounty.
// Copies game/ and screenshots/ into the output directory and writes the
// dossier the judge reads, using the kit's own buildDossier unchanged.
// Node 22 standard library only; safe to run twice with identical output.

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(fromDir: string, toDir: string): number {
  let copied = 0;
  mkdirSync(toDir, { recursive: true });
  const entries = readdirSync(fromDir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(fromDir, entry.name);
    const to = join(toDir, entry.name);
    if (entry.isDirectory()) {
      copied += copyTree(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      copied += 1;
    }
  }
  return copied;
}

function requireDir(name: string): string {
  const dir = join(repoRoot, name);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    throw new Error('missing ' + name + '/ next to main.ts');
  }
  return dir;
}

mkdirSync(outputDir, { recursive: true });
const gameFiles = copyTree(requireDir('game'), join(outputDir, 'game'));
const shotFiles = copyTree(requireDir('screenshots'), join(outputDir, 'screenshots'));

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log(
  'lantern-labyrinth: copied ' + gameFiles + ' game files and '
  + shotFiles + ' screenshots; dossier.json is ' + dossier.length + ' bytes',
);
