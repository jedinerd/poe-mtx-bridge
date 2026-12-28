// Rebuilds data/compat.json.  node dev/build-compat.mjs <dir>
// <dir> holds poe2db.html, api_poe1.json and notes.txt ("version<TAB>sentence" lines).
import fs from 'node:fs';
import path from 'node:path';
import { norm, parsePoe2db } from '../core.js';
const dir = process.argv[2];
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const db = parsePoe2db(read('poe2db.html'));
if (db.length < 2500) throw new Error(`poe2db parse looks broken: ${db.length} items`);

// Only patch-note names that exactly match something in the PoE1 shop are kept.
const known = new Set();
const walk = (i) => { known.add(norm(i.name)); (i.items || []).forEach((x) => walk(x.item)); (i.variants || []).forEach(walk); };
JSON.parse(read('api_poe1.json')).data.forEach(walk);
const patch = {};
const add = (n, v) => { n = norm(n); if (known.has(n)) patch[n] ??= v; };
const PIECES = ['Body Armour', 'Helmet', 'Gloves', 'Boots'];
for (const line of read('notes.txt').split('\n')) {
  const [v, s] = line.split('\t');
  if (!s) continue;
  const list = s.replace(/^.*?for use in Path of Exile 2: /, '')
    .replace(/^(NEW: )?Enabled (all of )?(the )?(following )?(existing )?/, '')
    .replace(/ (cosmetic )?microtransactions? (for use )?in .*$| (cosmetic )?microtransactions? for use.*$/, '').replace(/\.$/, '');
  const kind = (s.match(/existing (Armour Set|Footprints Effect) microtransactions/) || [])[1];
  // "Black and White" and "Sin and Innocence" are single names, so only split a bare
  // "A and B" when the whole phrase is not itself an item or an armour set.
  const whole = (p) => { const b = p.replace(/ Armou?r Set$/, ''); return known.has(norm(p)) || PIECES.some((x) => known.has(norm(`${b} ${x}`))); };
  const parts = list.split(/, and |, /).flatMap((p) => (kind || whole(p) ? [p] : p.split(/ and (?=[A-Z])/)));
  const tail = (parts.at(-1).match(/ (Weapon Effect|Character Effect|Helmet Attachment)$/) || [])[1];
  for (const p of [...parts, list]) {
    add(p, v);
    if (/Footprints$/.test(p)) add(p + ' Effect', v);
    if (tail) add(`${p} ${tail}`, v);
    const set = p.match(/^(.*) Armou?r Set$/)?.[1] ?? (kind === 'Armour Set' ? p : null);
    if (set) PIECES.forEach((x) => add(`${set} ${x}`, v));
  }
}
const rules = [{ tag: 'FootprintsMtx', why: 'PoE2 patch 1.0.0 enabled all remaining footprints' }];
const out = { generated: new Date().toISOString(), db, patch, rules };
fs.writeFileSync(new URL('../data/compat.json', import.meta.url), JSON.stringify(out));
console.log(`${db.length} poe2db entries, ${Object.keys(patch).length} patch-note items`);
