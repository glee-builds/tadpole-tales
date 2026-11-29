// Tests for src/kit.js (the story kit book) and the kit parts of a book record. Run all tests with: node --test
// The lessons and the card decks are the real ones in data/.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  STORY_PARTS, cleanKit, deckOf, kitOf, cardsToShow, surpriseCard, pickCard, pickedCards, pickTheRest,
  kitSeed, applyKit, kitStrip, ownIdeas, planningFor, isFocusPage,
} from '../src/kit.js';
import { newBook, upgradeBook, setPageText, readBackup, makeBackup, isBlank } from '../src/book.js';
import { isScene } from '../src/scenes.js';
import { applyAutoPicture } from '../src/autopicture.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const { lessons, planning } = load('lessons.json');
const cards = load('story-cards.json');
const byId = (id) => lessons.find((l) => l.id === id);
const [first, who, where, review] = ['beginning-middle-end', 'who-is-in-it', 'where-and-when', 'review-shape-1'].map(byId);
let ids = 0;
const newId = () => `page-${++ids}`;

// The lessons up to this one have a story kit; the ones after it get theirs in a later change.
const LAST_KIT = 'review-bigger-1';

test('the lessons up to the last kit lesson have a kit the app accepts; the others have none yet', () => {
  const upTo = lessons.findIndex((l) => l.id === LAST_KIT) + 1;
  for (const lesson of lessons.slice(0, upTo)) assert.ok(kitOf(lesson, cards), lesson.id);
  for (const lesson of lessons.slice(upTo)) assert.equal(kitOf(lesson, cards), null, lesson.id);
  assert.equal(kitOf(first, null), null, 'no decks: no kit, the lesson works as before');
});

test('an odd kit is tidied, and one that needs a part with no deck is none', () => {
  const kit = kitOf({ kit: { cards: ['who', 'nope'], own: 'x', focus: ['end', 'odd'], pages: [{ part: 'end', prompt: 'End.', uses: ['who', 'zzz'] }, { part: 'nope', prompt: 'x' }, { part: 'middle' }] } }, cards);
  assert.deepEqual(kit, { cards: ['who'], own: [], focus: ['end'], pages: [{ part: 'end', prompt: 'End.', uses: ['who'] }] });
  assert.equal(kitOf({ kit: { cards: ['who'], pages: [] } }, cards), null, 'no pages');
  assert.equal(kitOf({ kit: { cards: ['who'], pages: [{ part: 'end', prompt: 'x', uses: [] }] } }, { parts: { who: { cards: [] } } }), null, 'an empty deck');
});

test('3 cards to show: the same 3 for the same book, different from each other, from the deck', () => {
  for (const part of STORY_PARTS) {
    const shown = cardsToShow(cards, part, 'book-a');
    assert.equal(shown.length, 3, part);
    assert.equal(new Set(shown.map((c) => c.id)).size, 3, part);
    assert.deepEqual(cardsToShow(cards, part, 'book-a'), shown, `${part}: the same every time`);
    for (const card of shown) assert.ok(deckOf(cards, part).includes(card));
  }
  const many = new Set(Array.from({ length: 20 }, (_, i) => cardsToShow(cards, 'who', `book-${i}`).map((c) => c.id).join()));
  assert.ok(many.size > 5, 'different books get different cards');
});

test('Surprise me picks a card not on show and not the one picked, for any random number', () => {
  const shown = cardsToShow(cards, 'where', 'b');
  for (const random of [0, 0.3, 0.999, 1]) {
    const card = surpriseCard(cards, 'where', shown, 'sunny-beach', random);
    assert.ok(card && !shown.includes(card) && card.id !== 'sunny-beach', String(random));
  }
  assert.equal(surpriseCard(cards, 'nope', []), null);
});

test('picking a card saves its id on the book; an unknown card or part picks nothing', () => {
  const book = newBook('b', 1);
  const picked = pickCard(book, cards, 'who', 'brave-bear', 5);
  assert.deepEqual(picked.kit, { who: 'brave-bear' });
  assert.equal(picked.changed, 5);
  assert.equal(pickCard(picked, cards, 'who', 'no-such-card', 6), picked);
  assert.equal(pickCard(picked, cards, 'nope', 'brave-bear', 6), picked);
  assert.equal(book.kit, undefined, 'the book passed in is not changed');
  const rest = pickTheRest(picked, kitOf(first, cards), cards, 7, () => 0.5);
  assert.deepEqual(Object.keys(rest.kit).sort(), ['happens', 'where', 'who']);
  assert.equal(rest.kit.who, 'brave-bear', 'a card already picked stays');
});

test('the pages: one per kit page, with its part, the who sticker and the where scene, and no words', () => {
  const kit = kitOf(first, cards);
  const book = { ...newBook('b', 1), kit: { who: 'brave-bear', where: 'snowy-hill', happens: 'lost-balloon' } };
  const made = applyKit(book, kit, cards, 9, newId, isScene);
  assert.deepEqual(made.pages.map((p) => p.part), ['beginning', 'middle', 'end']);
  for (const page of made.pages) {
    assert.equal(page.text, '');
    assert.equal(page.scene, 'snow');
    assert.deepEqual(page.stickers.map((s) => s.id), ['bear']);
    assert.equal(page.autoPicture, true, 'made like an automatic picture, so leaving the page can add to it');
  }
  assert.equal(new Set(made.pages.map((p) => p.id)).size, 3);
  assert.equal(isBlank(made), false, 'a picture is enough to keep the book');
  assert.equal(kitSeed(cards, { kit: {} }, made.pages[0]), null, 'no cards: no seed');
  assert.equal(kitSeed(cards, book, { id: 'x', text: '', stickers: [] }), null, 'a page the writer added: no seed');
  assert.deepEqual(kitSeed(cards, book, made.pages[0]), { stickers: ['bear'], scene: 'snow' });
  // Leaving a kit page: the words add to the seed; words with nothing to match keep it.
  const list = [{ id: 'bear', group: 'animals', words: ['bear'] }, { id: 'fish', group: 'animals', words: ['fish'] }];
  const seed = kitSeed(cards, book, made.pages[0]);
  const fished = applyAutoPicture(setPageText(made, 0, 'Bo sees a fish at the beach.', 10), 0, list, 11, seed);
  assert.deepEqual(fished.pages[0].stickers.map((s) => s.id), ['bear', 'fish'], 'the who sticker first, then the words');
  assert.equal(fished.pages[0].scene, 'beach', 'a scene word wins over the where card');
  const plain = setPageText(made, 1, 'Bo is happy.', 10);
  assert.equal(applyAutoPicture(plain, 1, list, 11, kitSeed(cards, book, plain.pages[1])), plain, 'nothing matched: the seed picture stays as it is');
  const bare = applyAutoPicture(plain, 1, list, 11);
  assert.deepEqual(bare.pages[1].stickers, [], 'without the seed the words alone decide');
  // Words on any page: the book is never changed.
  const written = setPageText(made, 0, 'Bo the bear.', 10);
  const kept = { ...written, kit: { who: 'clever-fox' } };
  assert.equal(applyKit(kept, kit, cards, 11, newId, isScene), kept);
});

test('the strip on each page: its prompt, ⭐ on the focus, and the picked cards it uses', () => {
  const book = applyKit({ ...newBook('b', 1), kit: { where: 'sunny-beach', happens: 'surprise-party' } }, kitOf(who, cards), cards, 1, newId, isScene);
  const kit = kitOf(who, cards);
  const [begin, middle, end] = [0, 1, 2].map((i) => kitStrip(kit, cards, book, i));
  assert.equal(begin.prompt, who.kit.pages[0].prompt);
  assert.equal(begin.focus, true, 'lesson 2 teaches who: the beginning is the focus');
  assert.deepEqual(begin.cards.map((c) => c.part), ['where'], 'who is the writer\'s own: no card');
  assert.deepEqual(middle.cards.map((c) => [c.emoji, c.words]), [['🎉', 'a surprise party']]);
  assert.equal(middle.focus, false);
  assert.deepEqual(end.cards, []);
  assert.equal(kitStrip(kit, cards, { ...book, pages: [...book.pages, { id: 'x', text: '', stickers: [] }] }, 3), null, 'an added page has none');
  // Lesson 1: every page is the focus.
  const one = kitOf(first, cards);
  assert.ok(one.pages.every((page) => isFocusPage(one, page)));
});

test('Need an idea?: 3 cards for each of the writer\'s own parts on that page, the same each time', () => {
  const kit = kitOf(review, cards);
  const book = applyKit(newBook('b', 1), kit, cards, 1, newId, isScene);
  const ideas = ownIdeas(kit, cards, book, 0);
  assert.equal(ideas.length, 6, 'who and where, 3 each');
  assert.deepEqual(ownIdeas(kit, cards, book, 0), ideas);
  assert.deepEqual(ownIdeas(kit, cards, book, 1), [], 'the middle uses no own part');
  assert.deepEqual(ownIdeas(kitOf(first, cards), cards, book, 0), [], 'lesson 1 has no own parts');
  for (const idea of ideas) assert.match(idea.text, /^\S+ [a-z]/);
});

test('planning asks only about the writer\'s own parts: none in lesson 1, who in 2, who and where in 3 and 4', () => {
  const asked = (lesson) => planningFor(planning, kitOf(lesson, cards)).map((q) => q.id);
  assert.deepEqual(asked(first), []);
  assert.deepEqual(asked(who), ['who']);
  assert.deepEqual(asked(where), ['who', 'where']);
  assert.deepEqual(asked(review), ['who', 'where']);
  assert.equal(planningFor(planning, null), planning, 'no kit: every question, as before');
});

test('book record: the kit picks and page parts are kept; anything odd is dropped', () => {
  const book = applyKit({ ...newBook('abc', 1), kit: { who: 'brave-bear' } }, kitOf(first, cards), cards, 1, newId, isScene);
  assert.deepEqual(upgradeBook(JSON.parse(JSON.stringify(book))), book);
  const odd = upgradeBook({
    ...book,
    kit: { who: 'brave-bear', where: 'BAD id', __proto__: { happens: 'x' }, nope: 'a', ending: 5 },
    pages: [{ ...book.pages[0], part: 'odd' }, { ...book.pages[1], part: '__proto__' }, book.pages[2]],
  });
  assert.deepEqual(odd.kit, { who: 'brave-bear' });
  assert.deepEqual(odd.pages.map((p) => 'part' in p), [false, false, true]);
  assert.equal('kit' in upgradeBook({ ...book, kit: 'x' }), false);
  assert.equal('kit' in upgradeBook({ ...book, kit: { nope: 'a' } }), false);
  assert.equal(cleanKit(Object.assign(Object.create({ who: 'brave-bear' }), {})), null, 'inherited names are not read');
  // Through a backup file and back.
  const back = readBackup(JSON.stringify(makeBackup({ books: [book] }, 0))).books[0];
  assert.deepEqual(back, book);
});
