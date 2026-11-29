// kit.js: the story kit book, as plain functions (no screen, no database).
//
// In the "you do" step of a lesson the writer makes a story kit book. The lesson's
// `kit` (data/lessons.json) says what it is made of:
//   kit: {
//     cards: ['who', 'where'],    parts not taught yet: the writer picks 1 of 3 story cards (or Surprise me)
//     own: ['who'],               parts taught before: the writer's own, with cards behind 💡 Ideas
//     focus: ['who'],             what this lesson teaches: the writer's own job, its pages marked ⭐
//     pages: [{ part: 'beginning', prompt: 'Who is it? ...', uses: ['who', 'where'] }, ...]
//   }
// `focus` names story parts or page parts (lesson 1's focus is all three pages).
// A page's `uses` are the story parts that belong on it: its chosen cards show on that page.
//
// The decks are data/story-cards.json: { screen, parts: { who: { label, icon, cards: [...] } } },
// a card is { id, words, emoji } and a who card has a `sticker` (an id in data/stickers.json),
// a where card a `scene` (an id in src/scenes.js). Cards are ideas, never sentences:
// the writer writes every word.
//
// On the book: `book.kit` is { <part>: <card id> } for the cards picked, and each kit page
// has `part` (its page part). The who card's sticker and the where card's scene are the
// seed of every kit page's automatic picture (kitSeed, autopicture.js): they are there
// from the start, and leaving the page adds what the words say. The writer can change
// the picture in Finish's "Fix up your pictures" step.
// Nothing here says right or wrong.

import { autoPictureFor } from './autopicture.js';

/** The story parts that have a deck. A later lesson adds craft layers, never a new part. */
export const STORY_PARTS = Object.freeze(['who', 'where', 'happens', 'wants', 'problem', 'tries', 'solved', 'ending']);
/** The parts a kit page can be. */
export const PAGE_PARTS = Object.freeze(['beginning', 'middle', 'end', ...STORY_PARTS]);

const CARD_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isWords = (value) => typeof value === 'string' && value.trim() !== '';
const isList = (value) => Array.isArray(value);
const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export const isStoryPart = (part) => STORY_PARTS.includes(part);
export const isPagePart = (part) => PAGE_PARTS.includes(part);

/**
 * The book's kit picks as { part: cardId }, whatever a damaged backup put there: only known
 * parts with a card-like id are kept (never `__proto__` or anything else). Null when there are none.
 */
export function cleanKit(kit) {
  if (!isObject(kit)) return null;
  const clean = {};
  for (const part of STORY_PARTS) {
    const id = Object.prototype.hasOwnProperty.call(kit, part) ? kit[part] : undefined;
    if (typeof id === 'string' && id.length <= 40 && CARD_ID.test(id)) clean[part] = id;
  }
  return Object.keys(clean).length ? clean : null;
}

/** The deck for a part, as a list of cards with words and an emoji (others left out). */
export function deckOf(cards, part) {
  const list = cards?.parts?.[part]?.cards;
  if (!isStoryPart(part) || !isList(list)) return [];
  return list.filter((card) => isObject(card) && typeof card.id === 'string' && CARD_ID.test(card.id) && isWords(card.words) && isWords(card.emoji));
}

/** One card by part and id, or null. */
export const cardOf = (cards, part, id) => deckOf(cards, part).find((card) => card.id === id) ?? null;

/** A part's name and icon for a row or an idea card. */
export const partName = (cards, part) => ({
  label: cards?.parts?.[part]?.label ?? part,
  icon: cards?.parts?.[part]?.icon ?? '💡',
});

/**
 * The lesson's kit, tidied: { cards, own, focus, pages }, or null when the lesson has none,
 * the decks are not there, or a part it needs has no deck (then the lesson works as before:
 * planning, then one empty page). A page with an unknown part or no prompt is left out.
 */
export function kitOf(lesson, cards) {
  const kit = lesson?.kit;
  if (!isObject(kit) || !cards) return null;
  const parts = (list) => (isList(list) ? list.filter(isStoryPart) : []);
  const tidy = {
    cards: parts(kit.cards),
    own: parts(kit.own),
    focus: isList(kit.focus) ? kit.focus.filter(isPagePart) : [],
    pages: (isList(kit.pages) ? kit.pages : [])
      .filter((page) => isPagePart(page?.part) && isWords(page.prompt))
      .map((page) => ({ part: page.part, prompt: page.prompt, uses: parts(page.uses) })),
  };
  if (!tidy.pages.length) return null;
  if ([...tidy.cards, ...tidy.own].some((part) => deckOf(cards, part).length < 4)) return null; // 3 to show and one to surprise
  return tidy;
}

/** A number from text, the same every time (so a book shows the same 3 cards when it is opened again). */
function seedOf(text) {
  let n = 7;
  for (const ch of String(text)) n = (Math.imul(n, 31) + ch.charCodeAt(0)) | 0;
  return n >>> 0;
}

/** `count` cards from the part's deck, picked by `seedText` (always the same ones for the same text). */
export function cardsToShow(cards, part, seedText, count = 3) {
  const deck = [...deckOf(cards, part)];
  let n = seedOf(`${seedText}/${part}`);
  const out = [];
  while (out.length < count && deck.length) {
    n = (Math.imul(n, 1103515245) + 12345) >>> 0;
    out.push(...deck.splice(n % deck.length, 1));
  }
  return out;
}

/**
 * A surprise card: any card in the deck that is not on show (`shown`) and not `current`.
 * `random` is 0 to 1 (Math.random in the app). Null only for a deck with nothing else.
 */
export function surpriseCard(cards, part, shown = [], current = null, random = Math.random()) {
  const skip = new Set([...shown.map((card) => card.id), current]);
  const left = deckOf(cards, part).filter((card) => !skip.has(card.id));
  return left.length ? left[Math.min(left.length - 1, Math.floor(random * left.length))] : null;
}

/** The book with card `id` picked for `part` (an unknown card picks nothing). */
export function pickCard(book, cards, part, id, now) {
  if (!cardOf(cards, part, id)) return book;
  return { ...book, kit: { ...(cleanKit(book.kit) ?? {}), [part]: id }, changed: now };
}

/** The picked card for each of the kit's card parts: { part: card }; a part not picked yet is not in it. */
export function pickedCards(kit, cards, book) {
  const picks = cleanKit(book?.kit) ?? {};
  const out = {};
  for (const part of kit.cards) {
    const card = cardOf(cards, part, picks[part]);
    if (card) out[part] = card;
  }
  return out;
}

/** The book with a surprise card for every card part not picked yet. `random()` gives 0 to 1. */
export function pickTheRest(book, kit, cards, now, random = Math.random) {
  let next = book;
  for (const part of kit.cards) {
    if (pickedCards(kit, cards, next)[part]) continue;
    next = pickCard(next, cards, part, surpriseCard(cards, part, [], null, random())?.id, now);
  }
  return next;
}

/**
 * The seed a kit page's automatic picture starts from (autopicture.js): { stickers: [id], scene },
 * the picked who card's sticker and where card's scene. Null for a page that is not a kit page
 * (no `part`), or when no picked card has a sticker or a scene.
 */
export function kitSeed(cards, book, page) {
  if (!page?.part) return null;
  const picks = cleanKit(book?.kit) ?? {};
  const sticker = cardOf(cards, 'who', picks.who)?.sticker;
  const scene = cardOf(cards, 'where', picks.where)?.scene;
  if (typeof sticker !== 'string' && typeof scene !== 'string') return null;
  return { stickers: typeof sticker === 'string' ? [sticker] : [], ...(typeof scene === 'string' && { scene }) };
}

/**
 * The book with its pages made from the kit: one empty page per kit page, each with its `part`
 * and the picture its seed gives (kitSeed: the who card's sticker, the where card's scene), marked
 * `autoPicture` so leaving the page can add what the words say. Only while no page has words, so
 * nothing the writer wrote is ever lost (then the book is returned as it is). `newId()` makes the
 * page ids. `isScene(id)` says whether a scene id is known (scenes.js), so an odd one is never stored.
 */
export function applyKit(book, kit, cards, now, newId, isScene = () => true) {
  if (book.pages.some((page) => page.text.trim() !== '')) return book;
  const pages = kit.pages.map((page) => {
    const made = { id: newId(), text: '', stickers: [], part: page.part };
    const seed = kitSeed(cards, book, made);
    const { stickers, scene } = autoPictureFor('', [], seed && { ...seed, scene: seed.scene && isScene(seed.scene) ? seed.scene : undefined });
    const pictured = stickers.length > 0 || Boolean(scene);
    return { ...made, stickers, ...(scene && { scene }), ...(pictured && { autoPicture: true }) };
  });
  return { ...book, pages, changed: now };
}

/** The kit page that page `index` of the book is, or null (a page the writer added has no part). */
export function kitPageOf(kit, book, index) {
  const part = book?.pages?.[index]?.part;
  return (part && kit?.pages.find((page) => page.part === part)) ?? null;
}

/** Whether a kit page is the lesson's focus: its part, or one of the parts it uses, is in `focus`. */
export const isFocusPage = (kit, page) => Boolean(page) && (kit.focus.includes(page.part) || page.uses.some((part) => kit.focus.includes(part)));

/**
 * What the page screen shows for page `index`: { prompt, focus, cards: [{ part, icon, label, words, emoji }] },
 * the kit page's prompt and the picked cards for the parts it uses; null for a page with no kit part.
 */
export function kitStrip(kit, cards, book, index) {
  const page = kitPageOf(kit, book, index);
  if (!page) return null;
  const picked = pickedCards(kit, cards, book);
  return {
    prompt: page.prompt,
    focus: isFocusPage(kit, page),
    cards: page.uses.filter((part) => picked[part]).map((part) => ({ part, ...partName(cards, part), words: picked[part].words, emoji: picked[part].emoji })),
  };
}

/**
 * The "Need an idea?" cards for page `index`: 3 cards for each `own` part the page uses, as
 * idea cards { id, icon, label, text } (the same 3 every time for this book). [] for other pages.
 */
export function ownIdeas(kit, cards, book, index) {
  const page = kitPageOf(kit, book, index);
  if (!page) return [];
  return page.uses.filter((part) => kit.own.includes(part)).flatMap((part) => {
    const { icon, label } = partName(cards, part);
    return cardsToShow(cards, part, `${book.id}/idea`).map((card) => ({ id: `${part}-${card.id}`, icon, label, text: `${card.emoji} ${card.words}` }));
  });
}

// "Plan your story" asks only about the writer's own parts. A planning question's id is its part,
// except "want" (asked before the parts had names) for the part "wants".
const PLAN_ID = { wants: 'want' };

/**
 * The planning questions for a book of this lesson: with a kit, only those for its own and focus
 * parts ([] when the kit covers everything: then planning is skipped); without one, all of them.
 */
export function planningFor(planning, kit) {
  if (!kit) return planning;
  const mine = new Set([...kit.own, ...kit.focus].map((part) => PLAN_ID[part] ?? part));
  return planning.filter((question) => mine.has(question.id));
}
