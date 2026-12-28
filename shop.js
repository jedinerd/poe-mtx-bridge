// Runs on the official PoE1 shop: badges each card and can hide what won't carry over.
(async () => {
  const LABEL = { yes: 'Works in PoE2', likely: 'Likely works in PoE2', part: 'Partly works in PoE2', no: 'Not in PoE2' };
  let status = {};
  let { shopHide = false } = await chrome.storage.local.get('shopHide');

  const bar = document.createElement('div');
  bar.id = 'mtxb-bar';
  const count = document.createElement('span');
  const label = document.createElement('label');
  const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: shopHide });
  label.append(box, ' Hide items that don’t work in PoE2');
  bar.append(label, count);

  const root = document.documentElement;
  const apply = () => {
    root.classList.toggle('mtxb-hide', shopHide);
    let ok = 0, all = 0;
    for (const el of document.querySelectorAll('.shopItem[id]')) {
      const st = status[el.id];
      if (!st) continue;
      all++;
      if (st[0] !== 'no') ok++;
      if (el.dataset.mtxb === st[0]) continue;
      el.dataset.mtxb = st[0];
      el.querySelector(':scope > .mtxb-badge')?.remove();
      const b = document.createElement('div');
      b.className = 'mtxb-badge';
      b.textContent = LABEL[st[0]];
      b.title = st[1];
      el.append(b);
    }
    if (all && !bar.isConnected) document.body.append(bar);
    const text = `${ok} of ${all} loaded items work`;
    if (count.textContent !== text) count.textContent = text;
  };
  box.addEventListener('change', () => {
    shopHide = box.checked;
    chrome.storage.local.set({ shopHide });
    apply();
    window.dispatchEvent(new Event('scroll'));
  });

  const load = async () => { ({ status = {} } = await chrome.storage.local.get('status')); apply(); };
  await load();
  const r = await chrome.runtime.sendMessage({ type: 'ensure' });
  if (!r?.ok) console.warn('PoE MTX Bridge:', r?.error);
  await load();

  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; apply(); });
  }).observe(document.body, { childList: true, subtree: true });
})();
