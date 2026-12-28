// node dev/check.mjs <dir with api_poe1.json and api_poe2.json>
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { buildCatalogue } from '../core.js';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const d = process.argv[2];
const cat = buildCatalogue(J(path.join(d, 'api_poe1.json')).data, J(path.join(d, 'api_poe2.json')).data, J(new URL('../data/compat.json', import.meta.url)));
const by = (n) => cat.find((i) => i.name === n);
for (const n of ['Nightfall Wings', 'Siren Wings', 'Havenwood Cloak', 'Weta Pet', 'Currency Stash Tab']) assert.equal(by(n)?.s, 'yes', n);
for (const n of ['Midnight Pact Character Effect', 'Blight Stash Tab', 'Delve Stash Tab', 'Oblivion Fireball Effect']) assert.equal(by(n)?.s, 'no', n);
assert.equal(new Set(cat.map((i) => i.id)).size, cat.length, 'ids unique');
assert.ok(cat.every((i) => Number.isFinite(i.cost)), 'every price is a number');
const t = {};
for (const i of cat) { const r = (t[i.cat] ??= { yes: 0, likely: 0, part: 0, no: 0, poe1ShopOnly: 0 }); if (!i.buy) continue; r[i.s]++; if (i.s !== 'no' && !i.in2) r.poe1ShopOnly++; }
console.log('Buyable in PoE1:', cat.filter((i) => i.buy).length, 'of', cat.length); console.table(t);
const tot = {}; for (const r of Object.values(t)) for (const k in r) tot[k] = (tot[k] || 0) + r[k]; console.log(tot);
if (process.argv[3]) for (const i of cat.filter((i) => i.s === process.argv[3])) console.log(i.name, '|', i.cat, '|', i.why, i.kids ? '| ' + i.kids.map((k) => k.name + ':' + k.s).join(', ') : '');
