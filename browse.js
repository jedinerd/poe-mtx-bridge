const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };
const LABEL = { yes: 'Works in PoE2', likely: 'Likely works in PoE2', part: 'Some pieces work', no: 'Not in PoE2 yet' };
const PAGE = 120;
let items = [], shown = [], drawn = 0;

const price = (i) => {
  const p = el('span', { className: 'price' });
  if (i.base > i.cost) p.append(el('s', { textContent: i.base }));
  p.append(i.max > i.cost ? `${i.cost}–${i.max} points` : i.cost ? `${i.cost} points` : 'Not priced');
  return p;
};
const checked = (sel) => new Set([...document.querySelectorAll(`${sel} input:checked`)].map((x) => x.value));
const FLAG = { only1: (i) => i.s !== 'no' && !i.in2, sale: (i) => i.sale, buy: (i) => i.buy };

function filters() {
  return { q: $('#q').value.toLowerCase().split(/\s+/).filter(Boolean), st: checked('#status'), fl: checked('#flags'), cats: checked('#cats'), max: $('#max').value === '' ? Infinity : +$('#max').value };
}
// `skip` leaves one filter group out, so each group's counts show what picking it would give.
function match(i, f, skip) {
  if (skip !== 'st' && !f.st.has(i.s)) return false;
  for (const k of f.fl) if (skip !== k && !FLAG[k](i)) return false;
  if (skip !== 'cats' && f.cats.size && !f.cats.has(i.cat)) return false;
  return i.cost <= f.max && f.q.every((w) => i.hay.includes(w));
}

function card(i) {
  const b = el('button', { type: 'button', className: 'card', title: i.why },
    el('div', { className: 'pic' }, i.img ? el('img', { src: i.img, loading: 'lazy', alt: '' }) : null),
    el('div', { className: 'body' },
      el('span', { className: 'name', textContent: i.name }),
      el('span', { className: 'row' }, price(i), el('span', { textContent: i.sale ? 'On sale' : i.kind === 'variants' ? `${i.kids.length} variations` : i.kind === 'bundle' && i.kids.length > 1 ? `${i.kids.length} pieces` : '' })),
      el('span', { className: `st ${i.s}`, textContent: LABEL[i.s] })));
  b.addEventListener('click', () => open(i));
  return b;
}
function draw() {
  $('#grid').append(...shown.slice(drawn, drawn + PAGE).map(card));
  drawn = Math.min(drawn + PAGE, shown.length);
}
function update() {
  const f = filters();
  shown = items.filter((i) => match(i, f));
  const by = { cheap: (a, b) => a.cost - b.cost, dear: (a, b) => b.max - a.max, name: (a, b) => a.name.localeCompare(b.name), new: (a, b) => b.isNew - a.isNew }[$('#sort').value];
  if (by) shown.sort(by);
  const n = (skip, test) => items.reduce((c, i) => c + (match(i, f, skip) && test(i) ? 1 : 0), 0);
  for (const x of document.querySelectorAll('#status input')) x.parentElement.querySelector('b').textContent = n('st', (i) => i.s === x.value);
  for (const x of document.querySelectorAll('#flags input')) x.parentElement.querySelector('b').textContent = n(x.value, FLAG[x.value]);
  for (const x of document.querySelectorAll('#cats input')) x.parentElement.querySelector('b').textContent = n('cats', (i) => i.cat === x.value);
  $('#count').textContent = `${shown.length} of ${items.length} PoE1 shop items`;
  $('#grid').replaceChildren(); drawn = 0; draw();
  message(shown.length ? '' : 'Nothing matches these filters.');
}
const message = (t) => { $('#msg').textContent = t; $('#msg').hidden = !t; };

function open(i) {
  const d = $('#dlg');
  const other = i.in2 && i.cost2 != null && i.cost2 !== i.cost ? ` (${i.cost2} points there)` : '';
  d.replaceChildren(...[
    el('button', { type: 'button', className: 'close', textContent: 'Close', onclick: () => d.close() }),
    el('h2', { textContent: i.name }), price(i),
    i.big || i.img ? el('img', { className: 'big', src: i.big || i.img, alt: '' }) : null,
    el('p', { textContent: i.desc }),
    el('p', {}, el('span', { className: `st ${i.s}`, textContent: LABEL[i.s] }), ` · ${i.why}`),
    i.s === 'no' ? null : el('p', { textContent: i.in2 ? `Also sold in the PoE2 shop${other}.` : 'The PoE2 shop does not sell it, so buy it from the PoE1 shop.' }),
    i.buy ? null : el('p', { textContent: 'Not for sale in the PoE1 shop right now.' }),
    i.saleEnd ? el('p', { textContent: `Sale ends ${new Date(i.saleEnd).toLocaleString()}.` }) : null,
    i.kids ? el('ul', { className: 'kids' }, ...i.kids.map((k) => el('li', { title: k.why }, k.img ? el('img', { src: k.img, loading: 'lazy', alt: '' }) : null, el('span', { textContent: k.cost ? `${k.name} · ${k.cost}` : k.name }), el('span', { className: `st ${k.s}`, textContent: LABEL[k.s] })))) : null,
    el('div', { className: 'links' },
      el('a', { href: `https://www.pathofexile.com/shop/item/${encodeURIComponent(i.id)}`, target: '_blank', rel: 'noopener', textContent: 'Open in PoE1 shop' }),
      i.yt ? el('a', { className: 'alt', href: `https://www.youtube.com/watch?v=${encodeURIComponent(i.yt)}`, target: '_blank', rel: 'noopener', textContent: 'Watch video' }) : null)].filter(Boolean));
  d.showModal(); d.scrollTop = 0;
}

async function load() {
  const { catalogue, meta } = await chrome.storage.local.get(['catalogue', 'meta']);
  if (!catalogue) return false;
  items = catalogue.map((i) => ({ ...i, hay: `${i.name} ${i.desc} ${(i.kids || []).map((k) => k.name).join(' ')}`.toLowerCase() }));
  const on = checked('#cats');
  $('#cats').replaceChildren($('#cats legend'), ...[...new Set(items.filter((i) => i.buy).map((i) => i.cat))].sort().map((c) =>
    el('label', {}, el('input', { type: 'checkbox', value: c, checked: on.has(c) }), c, el('b'))));
  $('#meta').textContent = `Shop data loaded ${new Date(meta.at).toLocaleString()}. PoE2 item list from ${new Date(meta.compatDate).toLocaleDateString()}.`;
  update();
  return true;
}
async function run(msg, button) {
  if (button) button.disabled = true;
  const r = await chrome.runtime.sendMessage(msg).catch((e) => ({ ok: false, error: e.message }));
  if (button) button.disabled = false;
  if (r?.ok) return load();
  message(`Couldn’t update: ${r?.error || 'no answer from the extension'}. ${items.length ? 'Showing the last saved copy.' : 'Try “Reload shop prices” below.'}`);
}

document.querySelector('aside').addEventListener('change', update);
$('#sort').addEventListener('change', update);
let t; for (const s of ['#q', '#max']) $(s).addEventListener('input', () => { clearTimeout(t); t = setTimeout(update, 120); });
$('#reset').addEventListener('click', () => {
  for (const x of document.querySelectorAll('aside input[type=checkbox]')) x.checked = x.defaultChecked;
  $('#q').value = $('#max').value = ''; $('#sort').value = 'shop'; update();
});
$('#reload').addEventListener('click', (e) => run({ type: 'ensure', force: true }, e.target));
$('#compat').addEventListener('click', (e) => run({ type: 'refreshCompat' }, e.target));
$('#dlg').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
new IntersectionObserver((e) => { if (e[0].isIntersecting && drawn && drawn < shown.length) draw(); }, { rootMargin: '900px' }).observe($('#more'));

message('Loading the PoE1 and PoE2 shops…');
await load();
await run({ type: 'ensure' });
