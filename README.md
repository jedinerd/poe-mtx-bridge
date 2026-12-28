# PoE MTX Bridge

A Chrome extension that shows which Path of Exile 1 shop cosmetics also work in Path of Exile 2.

- **On the official PoE1 shop:** every item gets a "Works in PoE2" or "Not in PoE2" badge, and one switch hides everything that doesn't carry over.
- **On its own page:** search the whole PoE1 shop at once, filtered by PoE2 support, category, price and sales. You can also list items that work in PoE2 but aren't sold in the PoE2 shop.

![The extension's own page, listing PoE1 items that work in PoE2](docs/browse.jpg)

![Badges and the hide switch on the official PoE1 shop](docs/shop.jpg)

## Install

You need Chrome 110 or newer on a computer.

1. Download `poe-mtx-bridge-<version>.zip` from the [latest release](https://github.com/jedinerd/poe-mtx-bridge/releases/latest).
2. Unzip it somewhere you'll keep it. Chrome runs the extension from that folder, so deleting or moving the folder breaks it.
3. Open `chrome://extensions` and turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the unzipped `poe-mtx-bridge` folder, the one with `manifest.json` in it.
5. Optional: click the puzzle-piece icon in Chrome's toolbar and pin **PoE MTX Bridge**.

### Update

It doesn't update itself. Download the new zip, replace the contents of your existing folder with it, then click the reload arrow on the extension's card in `chrome://extensions`.

### Remove

Click **Remove** on its card in `chrome://extensions`, then delete the folder.

## Use

- Open any category in the [PoE1 shop](https://www.pathofexile.com/shop). Hover over a badge to see why the item got it. The hide switch is at the bottom right.
- Click the extension's icon to open its own page. Click an item for details and a link to buy it in the official shop.
- If GGG enables more items in a patch, click **Update PoE2 item list from poe2db** at the bottom of that page.

## What the labels mean

| Label | Evidence |
| --- | --- |
| Works | Sold in the official PoE2 shop, tagged for PoE2 by GGG in the PoE1 shop data, or covered by PoE2 patch notes |
| Likely works | Found only in PoE2's game data, as listed by poe2db |
| Some pieces / Partly works | A bundle or set of variations where only part qualifies |
| Not in PoE2 | None of the above. GGG keeps enabling older items, so this can change |

The labels come from published data, not from trying each item in the game. Before spending points on something you only want for PoE2, check the reason shown for its label.

## Privacy

There is no account access, tracking or analytics. The extension requests shop data from pathofexile2.com and, only when you click the update button, the item list from poe2db.tw. Both requests are sent without cookies. Item pictures load from the shop's own image servers. Everything it saves stays in your browser. It never buys anything.

## Development

There is no build step and there are no dependencies: load the repository folder as an unpacked extension.

- `core.js` decides the labels. `background.js` fetches and caches shop data for 6 hours. `shop.js` adds the badges. `browse.*` is the extension's own page.
- Shop data comes from `https://pathofexile2.com/api/shop-microtransactions?game=poe1` (and `game=poe2`). It is undocumented, so GGG could change it.
- `data/compat.json` holds the poe2db list and the item names from patch notes. `data/patch-notes.txt` holds the patch-note lines used, one `version<TAB>sentence` per line.

To rebuild and check the data with Node, save these in one folder: the two shop responses as `api_poe1.json` and `api_poe2.json`, `https://poe2db.tw/us/Microtransactions` as `poe2db.html`, and a copy of `data/patch-notes.txt` as `notes.txt`. Then run:

```
node dev/build-compat.mjs <folder>
node dev/check.mjs <folder>
```

To make a release zip from the current commit, run `sh dev/pack.sh`. It writes to `dist/`.

## Credits

Unofficial fan project, not affiliated with or endorsed by Grinding Gear Games. Path of Exile, its item names and its artwork belong to Grinding Gear Games. PoE2 item data comes from [poe2db](https://poe2db.tw).

## License

The code is under the [MIT License](LICENSE). It does not cover Grinding Gear Games' names, artwork and patch-note text, or poe2db's data.
