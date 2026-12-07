// Downloads the Fluent Emoji 3D renders (MIT, microsoft/fluentui-emoji) named by the content's `art`
// keys into game/public/art/<key>.png. Run from the repo root: node scripts/fetch-art.mjs
// Keys are Fluent names in snake_case ("kiwi_fruit"). Already present files are kept.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = join(root, 'game/public/art');
mkdirSync(out, { recursive: true });

// Every `art: '...'` literal of the content and meta sources, plus extras given on the command line.
const keys = new Set(process.argv.slice(2));
for (const dir of ['game/src/content', 'game/src/meta', 'game/src/ui']) {
  const full = join(root, dir);
  if (!existsSync(full)) continue;
  for (const file of readdirSync(full, { recursive: true })) {
    if (!/\.(ts|svelte)$/.test(String(file))) continue;
    const text = readFileSync(join(full, String(file)), 'utf8');
    for (const m of text.matchAll(/\bart(?:Key)?:\s*'([a-z0-9_]+)'/g)) keys.add(m[1]);
    for (const m of text.matchAll(/\bart=["']([a-z0-9_]+)["']/g)) keys.add(m[1]);
  }
}

const BASE = 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets';
const failed = [];
for (const key of [...keys].sort()) {
  const target = join(out, `${key}.png`);
  if (existsSync(target)) continue;
  // Troupe portraits are our own drawings, kept as game/public/art/troupe_<id>.svg.
  if (key.startsWith('troupe_')) continue;
  const folder = encodeURIComponent(key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()));
  // People emoji keep their renders one level down, per skin tone.
  const urls = [`${BASE}/${folder}/3D/${key}_3d.png`, `${BASE}/${folder}/Default/3D/${key}_3d_default.png`];
  let ok = false;
  for (const url of urls) {
    try {
      const data = execFileSync('curl', ['-sfL', '--max-time', '30', url], { maxBuffer: 1 << 24 });
      if (data.length > 500) {
        writeFileSync(target, data);
        ok = true;
        break;
      }
    } catch {
      // Try the next layout.
    }
  }
  console.log(`${ok ? 'ok  ' : 'MISS'} ${key}`);
  if (!ok) failed.push(key);
}
if (failed.length) {
  console.error(`\nNot found in Fluent Emoji: ${failed.join(', ')}`);
  process.exit(1);
}
