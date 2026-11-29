// autopicture.js: a page's picture made from its words, so the writer can keep writing.
//
// When the writer leaves a page (Prev, Next, Finish, or back to the shelf), a
// page with words gets up to 3 stickers whose words are on the page ("fish" ->
// the fish, "rain" -> the rain cloud, "dogs" -> the dog), and a scene if a
// scene word is there ("beach", "space", "snow" ...). It all happens on the
// device: plain lowercase whole words, matched against the `words` list each
// sticker has in data/stickers.json and SCENE_WORDS in src/scenes.js.
//
// A picture the writer has changed is never touched: the picture editors set
// `page.pictureByWriter = true` (setPageStickers and setPageScene in book.js).
// A picture made here has `page.autoPicture = true`, so it may be made again
// when the words change. A page with a picture and neither mark (made by hand
// before this file existed) is treated as the writer's.
//
// A page can have a seed, { stickers: [id], scene }: what the picture starts
// from whatever the words say (a story kit page's who sticker and where scene,
// from kitSeed in kit.js). Seed stickers come first; a scene word on the page
// wins over the seed's scene.
//
// Plain functions only, so tests/autopicture.test.js runs them in Node.

import { clampPosition } from './stickers.js';
import { SCENE_WORDS } from './scenes.js';

export const AUTO_MAX = 3; // stickers at most, so the picture stays tidy

/** The page's words, lowercase, with apostrophes dropped ("Dog's" -> "dogs"). */
export function wordsOf(text) {
  return String(text ?? '').toLowerCase().replace(/['’]/g, '').match(/\p{L}+/gu) ?? [];
}

/** `word` and the simple singulars it could be: "puppies" -> "puppy", "boxes" -> "box", "dogs" -> "dog". */
export function formsOf(word) {
  const forms = [word];
  if (word.length > 4 && word.endsWith('ies')) forms.push(`${word.slice(0, -3)}y`);
  if (word.length > 3 && word.endsWith('es')) forms.push(word.slice(0, -2));
  if (word.length > 2 && word.endsWith('s') && !word.endsWith('ss')) forms.push(word.slice(0, -1));
  return forms;
}

const indexes = new WeakMap(); // sticker list -> Map(word -> sticker), made once per list

/** Each sticker word in the list, pointing at its sticker (the first sticker with a word keeps it). */
function indexOf(list) {
  let index = indexes.get(list);
  if (index) return index;
  index = new Map();
  for (const sticker of list) {
    for (const word of Array.isArray(sticker.words) ? sticker.words : []) {
      if (typeof word === 'string' && !index.has(word)) index.set(word, sticker);
    }
  }
  indexes.set(list, index);
  return index;
}

const lookup = (index, word) => formsOf(word).map((form) => index.get(form)).find(Boolean);

/**
 * The ids of up to `max` stickers whose words are on the page, in the order the words come.
 * A two-word name ("ice cream") counts before its single words. Feelings ("sad", "happy")
 * come after things, people and animals, so they only fill a spare place.
 */
export function matchStickers(text, list, max = AUTO_MAX) {
  const index = indexOf(list);
  const words = wordsOf(text);
  const found = [];
  for (let i = 0; i < words.length; i++) {
    let hit = i + 1 < words.length && lookup(index, `${words[i]} ${words[i + 1]}`);
    if (hit) i++;
    else hit = lookup(index, words[i]);
    if (hit && !found.includes(hit)) found.push(hit);
  }
  const feelings = found.filter((sticker) => sticker.group === 'feelings');
  return [...found.filter((sticker) => sticker.group !== 'feelings'), ...feelings].slice(0, max).map((sticker) => sticker.id);
}

const SCENE_OF = new Map(Object.entries(SCENE_WORDS).flatMap(([scene, words]) => words.map((word) => [word, scene])));

/** The scene of the first scene word on the page, or null. */
export function matchScene(text) {
  for (const word of wordsOf(text)) {
    const scene = formsOf(word).map((form) => SCENE_OF.get(form)).find(Boolean);
    if (scene) return scene;
  }
  return null;
}

// Tidy spots that never overlap: one big sticker in the middle, two side by side, three in a low arc.
const LAYOUTS = [
  [],
  [[0.5, 0.55, 2]],
  [[0.28, 0.58, 1.5], [0.72, 0.5, 1.5]],
  [[0.18, 0.6, 1.5], [0.5, 0.42, 1.5], [0.82, 0.6, 1.5]],
];

/** Placed stickers ({ id, x, y, size }) for up to 3 ids, in tidy spots inside the picture. */
export function placeStickers(ids) {
  const spots = LAYOUTS[Math.min(ids.length, AUTO_MAX)];
  return spots.map(([x, y, size], i) => ({ id: ids[i], ...clampPosition(x, y, size), size }));
}

/**
 * The picture for these words: { stickers, scene } (scene is null when no scene word is there).
 * With a `seed` ({ stickers: [id], scene }), its stickers come first and its scene is used when
 * the words have none.
 */
export function autoPictureFor(text, list, seed = null) {
  const first = Array.isArray(seed?.stickers) ? seed.stickers.filter((id) => typeof id === 'string') : [];
  const ids = [...new Set([...first, ...matchStickers(text, list)])].slice(0, AUTO_MAX);
  const scene = matchScene(text) ?? (typeof seed?.scene === 'string' ? seed.scene : null);
  return { stickers: placeStickers(ids), scene };
}

/** True when the picture may be made (again) from the words: the writer never changed it, and it is empty or made here. */
export function canAutoPicture(page) {
  if (page?.pictureByWriter === true) return false;
  return page?.autoPicture === true || (!page?.stickers?.length && !page?.scene);
}

const sameStickers = (a = [], b = []) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The book with page `index`'s picture made from its words, if it may be (see
 * canAutoPicture). Words that match nothing leave the page with no picture (or just the seed's,
 * see autoPictureFor). Returns the same book, unchanged, when the picture would not change or the
 * list is missing.
 */
export function applyAutoPicture(book, index, list, now, seed = null) {
  const page = book.pages[index];
  if (!page || !Array.isArray(list) || !list.length || !canAutoPicture(page)) return book;
  const { stickers, scene } = autoPictureFor(page.text, list, seed);
  const made = stickers.length > 0 || Boolean(scene);
  const { scene: _scene, autoPicture: _auto, ...rest } = page;
  const next = { ...rest, stickers, ...(scene && { scene }), ...(made && { autoPicture: true }) };
  if (sameStickers(page.stickers, next.stickers) && page.scene === next.scene && page.autoPicture === next.autoPicture) return book;
  return { ...book, pages: book.pages.map((one, i) => (i === index ? next : one)), changed: now };
}

/** applyAutoPicture on every page (at Finish). `seedOf(page)` gives a page's seed. The same book if nothing changes. */
export const applyAutoPictures = (book, list, now, seedOf = () => null) =>
  book.pages.reduce((next, page, index) => applyAutoPicture(next, index, list, now, seedOf(page)), book);
