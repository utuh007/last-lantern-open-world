// main.ts — THE LAST LANTERN: every road you walk lights up forever.
// 6 districts, 7 beacons, 18 tasks, 24 landmarks, 60 shards, boat + glider,
// route-memory trail, minimap/compass/quest HUD, full map, shop upgrades.
// Hand-in program for the make.fun open world bounty.
// Copies game/ and screenshots/ into the output directory and writes the
// dossier with the kit library. Deterministic: same input, same bytes.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyEntryTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  if (!existsSync(from)) throw new Error('missing ' + name + '/ in repository');
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

function handInLastLantern(): void {
  mkdirSync(outputDir, { recursive: true });
  copyEntryTree('game');
  copyEntryTree('screenshots');
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('The Last Lantern handed in (7 beacons, 6 districts): game/, screenshots/, dossier.json -> ' + outputDir);
}

handInLastLantern();
