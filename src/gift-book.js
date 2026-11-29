// gift-book.js: how sticker gifts and the sticker book are drawn.
//
// Which stickers there are, and which gift comes next, is in src/gifts.js. This file
// draws them: a sticker's picture (plain, shiny or rainbow), the wrapped gift at the
// end of Finish, the book's covers (a tile for each page) and one page of stickers.
// Copied from Lily Pad (kids-puzzles: src/sticker-book.js) and trimmed. Styles: src/gift-book.css.
//
//   drawGift(box, sticker, { onOpen, onBook })   the wrapped gift; a tap opens it
//   drawGiftBook(area, collection, page)          the covers (page null) or one page

import { make, button } from './ui.js';
import { PAGES, STICKERS, known, newestOf } from './gifts.js';

// The mark beside each kind of copy, so it isn't told apart by color alone.
export const TIER_MARKS = { shiny: '✨', rainbow: '🌈' };

// How far each sticker in a row is turned, so they look stuck on by hand.
const TILTS = [-7, 4, -3, 6, -5, 3, -6, 5, -2, 7];

/**
 * A sticker's picture. A shiny one gets a gold edge (src/gift-book.css). A rainbow
 * one is drawn as a small SVG picture, so its edge can follow the sticker's shape in
 * rainbow colors: the shape is made 6 units fatter all round (and its corners
 * rounded off), filled with the colors, and the sticker is drawn on top.
 */
export function stickerArt(picture, tier, extraClass = '') {
  const art = make('span', `${extraClass} gb-art${tier ? ` gb-art-${tier}` : ''}`.trim(), tier === 'rainbow' ? '' : picture);
  if (tier !== 'rainbow') return art;
  const color = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const stops = ['--rainbow-1', '--rainbow-2', '--rainbow-3', '--rainbow-4', '--rainbow-5', '--rainbow-6']
    .map((name, i, all) => `<stop offset="${i / (all.length - 1)}" stop-color="${color(name)}"/>`).join('');
  const text = `<text x="50" y="50" font-size="62" text-anchor="middle" dominant-baseline="central">${picture}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>
    <linearGradient id="colors" x1="0.15" y1="0.15" x2="0.85" y2="0.85">${stops}</linearGradient>
    <filter id="fatter" x="-30%" y="-30%" width="160%" height="160%"><feMorphology operator="dilate" radius="6"/><feGaussianBlur stdDeviation="1.5"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 9 -4"/></filter>
    <mask id="edge"><g filter="url(#fatter)">${text}</g></mask></defs>
    <rect width="100" height="100" fill="url(#colors)" mask="url(#edge)"/>${text}</svg>`;
  art.classList.add('gb-rainbow-art');
  art.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  return art;
}

/** "A new sticker: frog!", or "✨ A shiny sticker: frog!" for a copy. */
export const giftWords = (sticker) => (sticker.tier
  ? `${TIER_MARKS[sticker.tier]} A ${sticker.tier} sticker: ${sticker.name}!`
  : `A new sticker: ${sticker.name}!`);

/**
 * The wrapped gift, drawn into `box`. A tap opens it: `onOpen()` keeps the sticker,
 * then the sticker shows with its name and "Add to my sticker book" (which calls `onBook()`).
 */
export function drawGift(box, sticker, { onOpen, onBook }) {
  box.replaceChildren();
  const wrapped = box.appendChild(button('gb-gift', '', () => {
    onOpen();
    box.replaceChildren();
    const shown = box.appendChild(make('div', 'gb-gift-open'));
    shown.setAttribute('role', 'status');
    shown.append(stickerArt(sticker.picture, sticker.tier, 'gb-gift-picture'), make('span', 'gb-gift-name', giftWords(sticker)));
    const add = shown.appendChild(button('pill pill-go gb-gift-add', '', onBook));
    add.append(make('span', '', '📒'), ' Add to my sticker book');
    add.firstChild.setAttribute('aria-hidden', 'true');
  }));
  wrapped.append(make('span', 'gb-gift-box', '🎁'), make('span', 'gb-gift-say', 'A gift for you! Tap to open it.'));
  wrapped.firstChild.setAttribute('aria-hidden', 'true');
}

/**
 * Draw the sticker book inside `area`, for `collection` (see src/gifts.js).
 * With no `page` it shows the covers; with a page number, that page.
 */
export function drawGiftBook(area, collection, page = null) {
  area.replaceChildren();
  const { stickers: owned, shiny, rainbow } = collection;
  const all = STICKERS.length;
  const newest = newestOf(collection);
  // No count of stickers or books here: the gift is a thank-you, never a score.
  // Only a full book says so, because then gifts become shiny copies, then rainbow ones.
  let note = '';
  if (known(owned) === all) note = '✨ Your sticker book is full! Now your stickers can turn shiny.';
  if (known(shiny) === all) note = '🌈 Every sticker is shiny! Now they can turn rainbow.';
  if (known(rainbow) === all) note = '🌈 Every sticker is rainbow. Wow!';
  if (note) area.append(make('p', 'gb-note', note));
  const onPage = (p) => STICKERS.filter((s) => s.page === p);
  const haveOn = (p) => onPage(p).filter((s) => owned.includes(s.id)).length;
  const full = (p) => haveOn(p) === onPage(p).length;
  const haveText = (p) => (full(p) ? '★ All 15' : `${haveOn(p)} of ${onPage(p).length}`);
  const haveNode = (p) => make('span', `gb-have${full(p) ? ' gb-have-all' : ''}`, haveText(p));

  // The covers: one tile for each page. Tap a tile to open its page.
  if (page === null) {
    const covers = area.appendChild(make('div', 'gb-covers'));
    PAGES.forEach((one, p) => {
      const isNew = onPage(p).some((s) => s.id === newest);
      const cover = covers.appendChild(button(`gb-cover gb-page-${p % 8}${isNew ? ' gb-cover-new' : ''}`, '', () => {
        location.hash = `gifts/${p}`;
      }));
      // A taste of the page: its first 3 stickers (pale if not collected yet).
      const taste = make('span', 'gb-taste');
      for (const sticker of onPage(p).slice(0, 3)) {
        taste.append(make('span', `gb-art${owned.includes(sticker.id) ? '' : ' gb-pale'}`, sticker.picture));
      }
      taste.setAttribute('aria-hidden', 'true');
      cover.append(make('span', 'gb-cover-name', one.name), taste, haveNode(p));
      cover.setAttribute('aria-label', `${one.name}: ${haveText(p)}${isNew ? ', with your newest sticker' : ''}`);
    });
    return;
  }

  // One page: a card in its own soft color, with the stickers stuck on at slightly different angles.
  const p = page;
  const album = area.appendChild(make('section', `gb-album gb-page-${p % 8}`)); // 8 page colors, used in turn
  const heading = album.appendChild(make('h2', 'gb-page-name', PAGES[p].name));
  heading.append(haveNode(p));
  const grid = album.appendChild(make('div', 'gb-grid'));
  onPage(p).forEach((sticker, i) => {
    const got = owned.includes(sticker.id);
    const tier = rainbow.includes(sticker.id) ? 'rainbow' : shiny.includes(sticker.id) ? 'shiny' : '';
    const spot = grid.appendChild(make('span', `gb-sticker${got ? '' : ' gb-empty'}${tier ? ` gb-${tier}` : ''}${sticker.id === newest ? ' gb-new' : ''}`));
    // A sticker not collected yet shows as a pale outline of what's coming.
    const art = spot.appendChild(stickerArt(sticker.picture, tier));
    art.style.setProperty('--tilt', `${TILTS[i % TILTS.length]}deg`);
    spot.setAttribute('role', 'img');
    spot.setAttribute('aria-label', tier ? `${sticker.name}, ${tier}` : got ? sticker.name : 'A sticker still to come');
  });
}

/**
 * The sticker book screen (#gifts, or #gifts/<page>), drawn into `screen`: ← and the
 * title on top, then the covers or one page. ← on a page goes back to the covers.
 */
export function showGiftBook(screen, { collection, page, onBack }) {
  const top = screen.appendChild(make('div', 'screen-top'));
  if (!(page >= 0 && page < PAGES.length)) page = null; // no such page: the covers
  const onCovers = page === null;
  const back = top.appendChild(button('back', '←', onCovers ? onBack : () => { location.hash = 'gifts'; }));
  back.setAttribute('aria-label', onCovers ? 'Back to your books' : 'Back to all the pages');
  top.append(make('h1', 'screen-title', 'My sticker book'), make('span', 'top-balance'));
  const area = screen.appendChild(make('div', 'gb-area'));
  drawGiftBook(area, collection, page);
}
