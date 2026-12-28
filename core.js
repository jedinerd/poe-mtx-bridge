// Shared logic: turns the two official shop catalogues plus the bundled
// compatibility data into one flat, classified list. Pure functions only, so
// it runs in the service worker and in Node tests.

export const norm = (s) =>
  s.toLowerCase().replace(/[’`]/g, "'").replace(/\(guild\)/g, ' ')
    .replace(/[^a-z0-9']+/g, ' ').trim();

// Shop image URLs carry a base64 JSON blob naming the game art file. Items that
// were renamed between games still share that file.
export function artKey(url) {
  const m = url && url.match(/gen\/image\/([^/]+)/);
  if (!m) return null;
  try {
    const json = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
    const k = json.match(/"k":"([^"]+)"/);
    return k ? k[1].replace(/\\\//g, '/').toLowerCase() : null;
  } catch { return null; }
}

const GENERIC = new Set(['effect', 'effects', 'skin', 'pet', 'the', 'of', 'and', 'decoration', 'hideout',
  'variations', 'portal', 'back', 'attachment', 'helmet', 'body', 'armour', 'gloves', 'boots', 'weapon', 'cat', 'character']);
const words = (s) => norm(s).split(' ').filter((w) => !GENERIC.has(w));
const sharesWord = (a, b) => { const B = new Set(words(b)); return words(a).some((w) => B.has(w)); };

const childrenOf = (i) =>
  (i.items?.length && i.items.map((x) => x.item)) || (i.variants?.length && i.variants) ||
  (i.contents?.length && i.contents) || [];

const CATEGORIES = [
  ['Mystery boxes', /MysteryBox/], ['Stash tabs', /StashTabs|Tabs$|TabBundle|StashBundle/],
  ['Skill effects', /AlternateSkillEffects|GemEffects|SkillEffects/],
  ['Footprints', /Footprint/], ['Finisher effects', /Finisher/], ['Portals', /^Portal|PoE2Portals/],
  ['Pets', /^Pets$|PetMtx|PoE2Pets|TencentPets/], ['Guild', /^Guild|PoE2Guild/], ['Hideout', /Hideout|MapDevice|UtilitySkins/],
  ['Back attachments', /BackAttachment|Wings|Cloak/], ['Weapon effects', /WeaponEffect1|PoE2WeaponEffect|TencentWeaponEffects/],
  ['Weapon skins', /WeaponSkin|PoE2Weapons|WeaponEffects/],
  ['Helmets', /HelmetSkin|HelmetAttachment|PoE2Helmets/],
  ['Armour', /Armour|GlovesMtx|BootsMtx|PoE2Gloves|PoE2Boots/],
  ['Character effects', /Character|Charge|DodgeRoll|LevelUp|VisualEffects|FlaskMtx/],
  ['Bundles', /Bundle/], ['Account features', /AccountFeatures/],
];
export function categoryOf(tags) {
  if (tags.some((t) => /ArmourSets/.test(t))) return 'Armour';
  for (const [name, re] of CATEGORIES) if (tags.some((t) => re.test(t))) return name;
  return 'Other';
}

export function buildIndex(poe2Items, compat) {
  const shop2 = new Map();
  const walk = (i) => { if (!shop2.has(i.id)) shop2.set(i.id, i); childrenOf(i).forEach(walk); };
  poe2Items.forEach((i) => shop2.set(i.id, i)); // top-level entries win over nested ones
  poe2Items.forEach((i) => childrenOf(i).forEach(walk));
  // Buyable on its own in PoE2: everything except mystery box contents.
  const sold2 = new Set();
  const sell = (i) => { sold2.add(i.id); if (!i.contents?.length) childrenOf(i).forEach(sell); };
  poe2Items.forEach(sell);
  return {
    shop2, sold2,
    names: new Set(compat.db.map(([n]) => n)),
    arts: new Map(compat.db.filter(([, a]) => a).map(([n, a]) => [a, n])),
    patch: compat.patch, rules: compat.rules,
  };
}

// status: yes = official evidence, likely = in PoE2's game data, part = some pieces, no = no evidence
export function classify(item, ix) {
  if (ix.shop2.has(item.id)) return { s: 'yes', why: 'Listed in the official PoE2 shop' };
  const kids = childrenOf(item);
  if (kids.length) {
    const r = kids.map((k) => classify(k, ix).s);
    const ok = r.filter((s) => s === 'yes' || s === 'likely').length;
    if (ok === r.length) {
      const all = r.every((s) => s === 'yes');
      return { s: all ? 'yes' : 'likely', why: `All ${r.length} pieces work in PoE2` };
    }
    if (ok || r.includes('part')) return { s: 'part', why: `${ok} of ${r.length} pieces work in PoE2` };
    return { s: 'no', why: 'None of the pieces are enabled in PoE2 yet' };
  }
  const n = norm(item.name);
  if (item.tags.some((t) => /^PoE2/.test(t))) return { s: 'yes', why: 'GGG tags this item for PoE2 in its own shop data' };
  const v = ix.patch[n];
  if (v) return { s: 'yes', why: `Enabled in PoE2 patch ${v}` };
  for (const r of ix.rules) if (item.tags.includes(r.tag)) return { s: 'yes', why: r.why };
  if (ix.names.has(n) || ix.names.has(n + ' effect') || ix.names.has(n + ' pet'))
    return { s: 'likely', why: 'Listed in PoE2 game data (poe2db)' };
  const a = ix.arts.get(artKey(item.imageUrl));
  if (a && sharesWord(a, item.name)) return { s: 'likely', why: `Listed in PoE2 game data as "${a}"` };
  return { s: 'no', why: 'Not enabled in PoE2 yet' };
}

const slim = (i, ix) => {
  const kids = childrenOf(i);
  const c = classify(i, ix);
  const costs = kids.length && i.cost == null ? kids.map((k) => k.cost).filter((x) => x != null) : [i.cost ?? 0];
  const has2 = (x) => ix.sold2.has(x.id);
  const in2 = has2(i) || (kids.length > 0 && !i.contents?.length && kids.every(has2));
  return {
    id: i.id, name: i.name, desc: i.description, cat: categoryOf(i.tags), guild: !!i.guild,
    s: c.s, why: c.why, cost: Math.min(...costs), max: Math.max(...costs), base: i.baseCost ?? null,
    sale: !!i.special || kids.some((k) => k.special), saleEnd: i.special?.end ?? null,
    buy: !!i.forsale || (!!i.variants && i.variants.some((k) => k.forsale)),
    isNew: i.tags.includes('NewItems'), in2, cost2: ix.sold2.has(i.id) ? ix.shop2.get(i.id).cost ?? null : null,
    kind: i.items?.length ? 'bundle' : i.variants?.length ? 'variants' : i.contents?.length ? 'box' : null,
    img: i.imageUrl, big: i.largeImageUrl, yt: i.youtubeVideo || null,
  };
};

export function buildCatalogue(poe1Items, poe2Items, compat) {
  const ix = buildIndex(poe2Items, compat);
  return poe1Items.map((i) => {
    const o = slim(i, ix);
    const kids = childrenOf(i);
    if (kids.length) o.kids = kids.map((k) => { const c = classify(k, ix); return { id: k.id, name: k.name, s: c.s, why: c.why, cost: k.cost ?? null, buy: !!k.forsale, img: k.imageUrl }; });
    return o;
  });
}

const decode = (s) => s.replace(/&#0*39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
// poe2db's list page -> [[normalised name, art key], ...]
export function parsePoe2db(html) {
  const out = [];
  for (const c of html.split('<div class="col"><div class="d-flex border-top rounded">').slice(1)) {
    const n = c.match(/flex-grow-1 ms-2">(?:<div class="fw-bold">)?<a [^>]*>([^<]+)</);
    if (!n) continue;
    const a = c.match(/image\/Art\/([^"]+?)\.\w+"/);
    out.push([norm(decode(n[1])), a ? a[1].toLowerCase() : null]);
  }
  return out;
}
