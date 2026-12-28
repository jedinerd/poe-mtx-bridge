import { buildCatalogue, parsePoe2db } from './core.js';

const SHOP = (g) => `https://pathofexile2.com/api/shop-microtransactions?game=${g}`;
const TTL = 6 * 3600e3;
let running = null;

async function getJson(url) {
  const r = await fetch(url, { credentials: 'omit' });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  const j = await r.json();
  if (!Array.isArray(j.data) || !j.data.length) throw new Error('The shop returned no items');
  return j.data;
}

async function build() {
  const [one, two, bundled, { compatDb }] = await Promise.all([
    getJson(SHOP('poe1')), getJson(SHOP('poe2')),
    fetch(chrome.runtime.getURL('data/compat.json')).then((r) => r.json()),
    chrome.storage.local.get('compatDb'),
  ]);
  // A list the user refreshed wins only while it is newer than the bundled one.
  const compat = compatDb && compatDb.date > bundled.generated ? { ...bundled, db: compatDb.db } : bundled;
  const items = buildCatalogue(one, two, compat);
  const status = {};
  for (const i of items) {
    status[i.id] = [i.s, i.why];
    for (const k of i.kids || []) status[k.id] ??= [k.s, k.why];
  }
  await chrome.storage.local.set({
    catalogue: items, status, version: chrome.runtime.getManifest().version,
    meta: { at: Date.now(), poe2: two.length, compatDate: compatDb && compatDb.date > bundled.generated ? compatDb.date : bundled.generated },
  });
}

async function ensure(force) {
  const { meta, version } = await chrome.storage.local.get(['meta', 'version']);
  if (!force && meta && version === chrome.runtime.getManifest().version && Date.now() - meta.at < TTL) return;
  running ??= build().finally(() => { running = null; });
  await running;
}

async function refreshCompat() {
  const r = await fetch('https://poe2db.tw/us/Microtransactions', { credentials: 'omit' });
  if (!r.ok) throw new Error(`poe2db answered ${r.status}`);
  const db = parsePoe2db(await r.text());
  if (db.length < 2500) throw new Error('poe2db changed its page layout; keeping the existing list');
  await chrome.storage.local.set({ compatDb: { date: new Date().toISOString(), db } });
  await ensure(true);
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  const job = msg.type === 'ensure' ? ensure(msg.force) : msg.type === 'refreshCompat' ? refreshCompat() : null;
  if (!job) return;
  job.then(() => reply({ ok: true }), (e) => reply({ ok: false, error: e.message }));
  return true;
});

chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: chrome.runtime.getURL('browse.html') }));
