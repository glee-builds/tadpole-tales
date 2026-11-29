// book.js: what a book is, as plain functions (no screen, no database).
//
// A book is { format, id, created, changed, finished, title, cover, pages }.
// `title` is text (at most TITLE_LIMIT characters when typed); `cover` is null
// or { stickers: [...], scene? }, the same sticker shape as a page's.
// `pages` is a list of { id, text, stickers, scene? }, 1 to 12 long (a hand-made backup
// can hold more: they are kept, and no page can be added). Every function
// returns a new book and sets `changed` to `now`; none changes the one passed in.
// A page's stickers are { id, x, y, size } (see stickers.js); the format number stays 1
// because upgradeBook already fills `stickers` with [] on an older record.
// A page's `id` never changes, so a Tell it recording (kept apart, by book id and
// page id) stays with its page when pages move. A page saved before ids existed
// gets 'p' + its place when read (upgradeBook), and keeps that once the book is saved.
// `scene` (on a page or the cover) is a background scene's id from scenes.js;
// no scene means no `scene` field. It is still format 1: an old book simply has none.
// `pictureByWriter: true` on a page means the writer changed its picture (set by
// setPageStickers and setPageScene), so the automatic picture (autopicture.js) never
// touches it; `autoPicture: true` means the picture was made from the page's words.
// Both are there only when true.
// A story kit book (kit.js) also has `kit` ({ <story part>: <card id> }, the cards picked)
// and its pages a `part` (beginning, middle, end ...). Both are optional, so still format 1.
// `own: true` marks the writer's own book ("✏️ My own book" on the shelf): no lesson, no story kit,
// no planning, and the page screen has a 🎨 Picture button. Only there when true, so still format 1.
// `together` on a lesson book is the short story from "Let's write together" (we do, teach.js):
// { lesson: <lesson id>, lines: [{ text, by: 'tadpole' | 'writer', picked? }] }, in story order.
// `by: 'writer'` is the writer's own sentence; `picked: true` marks the line the writer chose
// (Tadpole's words, the writer's pick). Optional, so still format 1. The reading view shows it
// as a page before page 1 (reading.js); Polish and Finish look only at the pages.
// The 300-character limit per page is kept by typing.js while the writer types.
// setPageText stores whatever it is given, so a book's words are never cut.

import { isScene } from './scenes.js';
import { cleanKit, isPagePart } from './kit.js';
import { planOf } from './plan.js';
import { collectionOf } from './gifts.js';

export const BOOK_FORMAT = 1; // bump only with an upgrade step in upgradeBook
export const MAX_PAGES = 12;
export const TITLE_LIMIT = 40; // typed in the finish step; a longer restored title is trimmed to it
export const NAME_LIMIT = 20;  // the author name, the same limit as the finish step's

const newPage = () => ({ id: newId(), text: '', stickers: [] });

/** A new book with one empty page. The caller passes in the id and the time. */
export function newBook(id, now) {
  return {
    format: BOOK_FORMAT,
    id,
    created: now,
    changed: now,
    finished: false,
    title: '',
    cover: null,
    pages: [newPage()],
  };
}

/** A new book of the writer's own (no lesson): one empty page, marked `own`. */
export const newOwnBook = (id, now) => ({ ...newBook(id, now), own: true });

/** True for the writer's own book (see newOwnBook): pictures can be made while writing, and Finish opens no lesson. */
export const isOwnBook = (book) => book?.own === true;

export const canAddPage = (book) => book.pages.length < MAX_PAGES;

/** Put a page into the book at `index` (0 to the number of pages). */
function insertPage(book, index, page, now) {
  const pages = [...book.pages.slice(0, index), page, ...book.pages.slice(index)];
  return { ...book, pages, changed: now };
}

/** A new empty page after page `after`. Unchanged at 12 pages. */
export function addPage(book, after, now) {
  if (!canAddPage(book)) return book;
  return insertPage(book, after + 1, newPage(), now);
}

/** Take page `index` out. Never removes the last page: `removed` is then null. */
export function removePage(book, index, now) {
  if (book.pages.length <= 1 || !book.pages[index]) return { book, removed: null };
  const pages = book.pages.filter((_, i) => i !== index);
  return { book: { ...book, pages, changed: now }, removed: { page: book.pages[index], index } };
}

/** Put a removed page back at its old place, or at the end if that is past the end. */
export function putBackPage(book, removed, now) {
  if (!canAddPage(book)) return book;
  return insertPage(book, Math.min(removed.index, book.pages.length), removed.page, now);
}

/** The book with page `index` changed by `change` (text or stickers). */
const updatePage = (book, index, change, now) => ({
  ...book,
  pages: book.pages.map((page, i) => (i === index ? { ...page, ...change } : page)),
  changed: now,
});

export const setPageText = (book, index, text, now) => updatePage(book, index, { text }, now);

export const setTitle = (book, title, now) => ({ ...book, title, changed: now });

/** The cover's stickers (the title is separate). Its scene stays. */
export const setCoverStickers = (book, stickers, now) => ({ ...book, cover: withScene({ stickers }, book.cover?.scene), changed: now });

/** The cover's background scene: an id from scenes.js, or null for none. Its stickers stay. */
export const setCoverScene = (book, scene, now) => ({ ...book, cover: withScene({ stickers: book.cover?.stickers ?? [] }, scene), changed: now });

/** Page `index` with `change`, marked as the writer's own picture (never made again from its words). */
function writerPicture(page, change) {
  const { autoPicture: _auto, ...rest } = page;
  return { ...rest, ...change, pictureByWriter: true };
}

/** Replace page `index`'s stickers (a list of { id, x, y, size }, kept by stickers.js). The picture is now the writer's. */
export function setPageStickers(book, index, stickers, now) {
  if (!book.pages[index]) return book;
  const pages = book.pages.map((page, i) => (i === index ? writerPicture(page, { stickers }) : page));
  return { ...book, pages, changed: now };
}

/** Page `index`'s background scene: an id from scenes.js, or null for none (an unknown id is none too). The picture is now the writer's. */
export function setPageScene(book, index, scene, now) {
  if (!book.pages[index]) return book;
  const pages = book.pages.map((page, i) => (i === index ? withScene(writerPicture(page, {}), scene) : page));
  return { ...book, pages, changed: now };
}

/** `thing` (a page or cover) with `scene` if it is a known scene id, else with no scene field. */
function withScene(thing, scene) {
  const { scene: _old, ...rest } = thing;
  return isScene(scene) ? { ...rest, scene } : rest;
}

/** Move page `from` to place `to` (both 0 to pages - 1). Out of range: unchanged. Never loses a page. */
export function movePage(book, from, to, now) {
  const last = book.pages.length - 1;
  if (![from, to].every((n) => Number.isInteger(n) && n >= 0 && n <= last) || from === to) return book;
  const pages = [...book.pages];
  pages.splice(to, 0, ...pages.splice(from, 1));
  return { ...book, pages, changed: now };
}

/**
 * The book's name for a cover or a list: its title, else its first words, cut
 * to `limit` characters with "…". Empty if it has neither (the caller says so).
 */
export function bookTitle(book, limit) {
  const words = (book.title || book.pages.map((page) => page.text).join(' ')).replace(/\s+/g, ' ').trim();
  return words.length > limit ? `${words.slice(0, limit)}…` : words;
}

/** True when no page has any words, stickers or a scene. */
export const isBlank = (book) => book.pages.every((page) => page.text === '' && page.stickers.length === 0 && !page.scene);

/**
 * True when the writer has done something in the book: words, a picture, a plan answer, a story
 * card or "Let's write together". Only such a book is saved, so backing out of a new book with
 * nothing done leaves no book on the shelf.
 */
export const hasWork = (book) => !isBlank(book) || Object.keys(planOf(book)).length > 0 || Boolean(book.kit) || Boolean(cleanTogether(book.together));

/**
 * Where an unfinished book picks up when its shelf card is tapped: 'page' (page 1) for a book with
 * words or a picture, or the writer's own book; 'kit' (the story cards) for a story kit book whose
 * cards are not made into pages yet; 'plan' for any other lesson book with nothing written or planned
 * yet when there are questions to plan. `kit` is its lesson's story kit (or null), `planning` how many
 * planning questions it has.
 */
export function resumeStep(book, { kit = null, planning = 0 } = {}) {
  if (!isBlank(book) || isOwnBook(book)) return 'page';
  if (kit) return book.pages.some((page) => page.part) ? 'page' : 'kit';
  // Planning not started yet (a plan answer means it was: then the page, where 💡 Ideas shows them).
  const planned = Object.keys(planOf(book)).length > 0;
  return typeof book.lesson === 'string' && !planned && planning > 0 ? 'plan' : 'page';
}

/** The book with its "Let's write together" story (see `together` above). Bad data leaves the book as it is. */
export function setTogether(book, together, now) {
  const clean = cleanTogether(together);
  return clean ? { ...book, together: clean, changed: now } : book;
}

export const TOGETHER_LINES = 20;  // lines a shared story can hold (a real one has 3 to 5)
export const TOGETHER_TEXT = 300;  // characters in one line (the writer's own is at most 64)

/**
 * A "Let's write together" story as { lesson, lines }, or null when it can't be one: no lesson id
 * (see ID), or no good line. A line needs words (text, at most TOGETHER_TEXT characters) and `by`
 * 'tadpole' or 'writer'; other lines are left out, and anything else on a line is dropped. A new line
 * inside a line's text becomes a space (the reading view counts on one line being one piece of text).
 */
export function cleanTogether(value) {
  if (!isObject(value) || typeof value.lesson !== 'string' || !ID.test(value.lesson) || !Array.isArray(value.lines)) return null;
  const lines = value.lines
    .filter((line) => isObject(line) && typeof line.text === 'string' && line.text.trim() !== '' && line.text.length <= TOGETHER_TEXT && (line.by === 'tadpole' || line.by === 'writer'))
    .slice(0, TOGETHER_LINES)
    .map((line) => ({ text: line.text.replace(/\s+/g, ' ').trim(), by: line.by, ...(line.picked === true && { picked: true }) }));
  return lines.length ? { lesson: value.lesson, lines } : null;
}

/** True for a book made by a newer version of the app: shown on the shelf, never opened or changed. */
export const isNewer = (book) => book.format > BOOK_FORMAT;

/**
 * Turn a saved record into a format-1 book, filling in anything missing.
 * Fields it doesn't know (from a later phase) are kept, on the book and on
 * each page. A book over 12 pages keeps every page. A book from a newer
 * format is returned whole and unchanged (see isNewer). Anything of the
 * wrong type (from a damaged or hand-edited backup) is mended: words and the
 * title that aren't text become '', a sticker without a string id and
 * numeric x, y and size is left out, `finished` is true or false, and the
 * dates are numbers. A page's or the cover's `scene` is kept only if it is
 * a scene id this version knows (scenes.js); anything else is dropped, so it
 * never reaches a class name. The book's `own`, a page's `pictureByWriter` and `autoPicture` are kept only if
 * exactly true. A story kit's `kit` keeps only known parts with a card-like id, and a page's
 * `part` only a known part (kit.js). `together` is kept only as cleanTogether leaves it (else dropped). Every page gets a unique id (see newPage). Throws
 * 'not a book' without a good id (see ID).
 */
export function upgradeBook(record) {
  if (!isObject(record) || typeof record.id !== 'string' || !ID.test(record.id)) throw new Error('not a book');
  if (isNewer(record)) return record;
  if (!Array.isArray(record.pages)) throw new Error('not a book');
  const created = time(record.created) ?? time(record.changed) ?? 0;
  const ids = new Set();
  const pages = record.pages.map((page, i) => {
    // A page with no good id, or one another page has, gets 'p' + its place (made unique).
    let id = typeof page?.id === 'string' && ID.test(page.id) && !ids.has(page.id) ? page.id : `p${i}`;
    while (ids.has(id)) id += 'x';
    ids.add(id);
    const { pictureByWriter: _writer, autoPicture: _auto, ...rest } = isObject(page) ? page : {};
    return withPart(withScene({
      ...rest, id, text: asText(page?.text), stickers: stickersOf(page?.stickers),
      ...(page?.pictureByWriter === true && { pictureByWriter: true }), // only exactly true: anything else is dropped
      ...(page?.autoPicture === true && { autoPicture: true }),
    }, page?.scene), page?.part);
  });
  const { kit: _kit, own: _own, together: _together, ...rest } = record;
  const kit = cleanKit(record.kit);
  const together = cleanTogether(record.together);
  return {
    ...rest,
    ...(kit && { kit }),
    ...(together && { together }),
    ...(record.own === true && { own: true }), // only exactly true: anything else is dropped
    format: BOOK_FORMAT,
    created,
    changed: time(record.changed) ?? created,
    finished: record.finished === true,
    title: asText(record.title).slice(0, TITLE_LIMIT),
    cover: isObject(record.cover) ? withScene({ ...record.cover, stickers: stickersOf(record.cover.stickers) }, record.cover.scene) : null,
    pages: pages.length ? pages : [{ id: 'p0', text: '', stickers: [] }],
  };
}

/** `page` with `part` if it is a kit page part (kit.js), else with no part field. */
function withPart(page, part) {
  const { part: _old, ...rest } = page;
  return isPagePart(part) ? { ...rest, part } : rest;
}

/** A book or page id: short, letters, digits, '-' and '_' only (never '/' or '#', which the screen addresses and recording keys use). */
const ID = /^[\w-]{1,100}$/;
const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const asText = (value) => (typeof value === 'string' ? value : '');
const time = (value) => (Number.isFinite(value) ? value : undefined);
const isSticker = (sticker) => isObject(sticker) && typeof sticker.id === 'string' && [sticker.x, sticker.y, sticker.size].every(Number.isFinite);
const stickersOf = (list) => (Array.isArray(list) ? list.filter(isSticker) : []);

/** A random id for a new book. crypto.randomUUID needs Safari 15.4, so older ones make it from random bytes. */
export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// ---------- The backup file ----------
//
// { app: 'tadpole-tales', backup: 1, made, author, progress, gifts, books }
// `gifts` is the sticker book (src/gifts.js); a file made before stickers has none.
// No recordings, ever. Restoring only adds books that aren't on the shelf.

export const BACKUP_FORMAT = 1; // bump only with a matching step in readBackup

/** The backup object for these books, made at `now` (ms). */
export function makeBackup({ books, author = '', progress = {}, gifts }, now) {
  return { app: 'tadpole-tales', backup: BACKUP_FORMAT, made: new Date(now).toISOString(), author, progress, gifts: collectionOf(gifts), books };
}

/** tadpole-tales-backup-YYYY-MM-DD.json, with the device's own date. */
export function backupName(now) {
  const date = new Date(now);
  const two = (n) => String(n).padStart(2, '0');
  return `tadpole-tales-backup-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.json`;
}

/**
 * Read a backup file's text. Returns { books, author, progress, gifts, unreadable }
 * (`unreadable` counts books in the file that couldn't be read), or throws
 * an Error whose message is a short sentence for a grown-up.
 */
export function readBackup(text) {
  if (text.length > BACKUP_LIMIT) throw new Error('This file is too big to be a Tadpole Tales backup.');
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is damaged or cut short. Try another backup.');
  }
  if (data?.app !== 'tadpole-tales') throw new Error('This isn\'t a Tadpole Tales backup.');
  if (data.backup > BACKUP_FORMAT) throw new Error('This backup is from a newer Tadpole Tales. Open the app online to update it, then try again.');
  if (!Array.isArray(data.books)) throw new Error('This file is damaged or cut short. Try another backup.');
  const books = [];
  for (const record of data.books) {
    try {
      const book = upgradeBook(record);
      // A page far longer than the app lets anyone type: counted as unreadable, never cut.
      if (!isNewer(book) && book.pages.some((page) => page.text.length > PAGE_TEXT_LIMIT)) continue;
      books.push(book);
    } catch { /* counted below */ }
  }
  return {
    books,
    author: asText(data.author).slice(0, NAME_LIMIT),
    progress: progressOf(data.progress),
    gifts: collectionOf(data.gifts), // the sticker book, made safe (empty if the file has none)
    unreadable: data.books.length - books.length,
  };
}

export const BACKUP_LIMIT = 5e6;     // characters: a real backup is far smaller
export const PAGE_TEXT_LIMIT = 2000; // characters on one page in a backup (typing stops at 300)

/**
 * Lesson progress from a backup (lessonsOpened, lastFinished and other plain entries): only
 * entries come back, a name of letters, digits, '-' or '_' (starting with a letter) set to a
 * number or true/false. Anything else is left out. (A book's plan and lesson are kept by upgradeBook.)
 */
function progressOf(progress) {
  if (!isObject(progress)) return {};
  return Object.fromEntries(Object.entries(progress).filter(([key, value]) => (
    /^[a-z][\w-]{0,63}$/i.test(key) && (Number.isFinite(value) || typeof value === 'boolean')
  )).slice(0, 500));
}

/**
 * The books to add from a backup: only those whose id isn't on the shelf
 * (or earlier in the file). Never changes or removes a shelf book.
 */
export function mergeBooks(shelf, incoming) {
  const ids = new Set(shelf.map((book) => book.id));
  const add = [];
  for (const book of incoming) {
    if (ids.has(book.id)) continue;
    ids.add(book.id);
    add.push(book);
  }
  return { add, skipped: incoming.length - add.length };
}
