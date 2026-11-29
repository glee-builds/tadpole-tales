// Tests for src/autopicture.js: a page's picture made from its words.
// Run all tests with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  AUTO_MAX, wordsOf, formsOf, matchStickers, matchScene, placeStickers, autoPictureFor,
  canAutoPicture, applyAutoPicture, applyAutoPictures,
} from '../src/autopicture.js';
import { BASE } from '../src/stickers.js';
import { SCENE_WORDS, SCENE_IDS } from '../src/scenes.js';
import { newBook, addPage, setPageText, setPageStickers, setPageScene, upgradeBook } from '../src/book.js';

const list = JSON.parse(readFileSync(new URL('../data/stickers.json', import.meta.url), 'utf8'));
const bookOf = (...texts) => texts.reduce((book, text, i) => setPageText(i ? addPage(book, i - 1, 1) : book, i, text, 1), newBook('b-1', 1));

test('words are lowercase whole words, with apostrophes dropped', () => {
  assert.deepEqual(wordsOf('The DOG\'s ball, and a cat!'), ['the', 'dogs', 'ball', 'and', 'a', 'cat']);
  assert.deepEqual(wordsOf('It’s raining.'), ['its', 'raining']);
  assert.deepEqual(wordsOf(''), []);
  assert.deepEqual(wordsOf(undefined), []);
});

test('simple plurals', () => {
  assert.ok(formsOf('dogs').includes('dog'));
  assert.ok(formsOf('puppies').includes('puppy'));
  assert.ok(formsOf('boxes').includes('box'));
  assert.deepEqual(formsOf('grass'), ['grass']);
});

test('stickers whose words are on the page, in the order they come, at most 3', () => {
  assert.deepEqual(matchStickers('A fish swam.', list), ['fish', 'swimming']);
  assert.deepEqual(matchStickers('Then the rain came.', list), ['rain']);
  assert.deepEqual(matchStickers('Two dogs and three cats.', list), ['dog', 'cat']);
  assert.deepEqual(matchStickers('My puppy is big.', list), ['dog']);
  assert.deepEqual(matchStickers('A frog, a duck, a cat and a dog.', list), ['frog', 'duck', 'cat']);
  assert.equal(matchStickers('A frog, a duck, a cat and a dog.', list).length, AUTO_MAX);
  assert.deepEqual(matchStickers('The dog and the dog and the DOG.', list), ['dog'], 'each sticker once');
  assert.deepEqual(matchStickers('We had ice cream.', list), ['ice-cream'], 'a two-word name');
  assert.deepEqual(matchStickers('The police car went fast.', list), ['police-car']);
});

test('only whole words: "cat" is not in "catch" and "car" is not in "card"', () => {
  assert.deepEqual(matchStickers('I can catch a card.', list), []);
  assert.deepEqual(matchStickers('', list), []);
});

test('feelings come after things, people and animals', () => {
  assert.deepEqual(matchStickers('I was sad. A dog came.', list), ['dog', 'sad']);
  assert.deepEqual(matchStickers('Happy sad angry dog cat frog', list), ['dog', 'cat', 'frog']);
});

test('a list without words, or with odd words, matches nothing and never throws', () => {
  assert.deepEqual(matchStickers('dog', [{ id: 'dog', group: 'animals' }]), []);
  assert.deepEqual(matchStickers('dog', [{ id: 'dog', group: 'animals', words: 'dog' }, { id: 'x', words: [7, null] }]), []);
});

test('a scene from the first scene word', () => {
  assert.equal(matchScene('We went to the beach.'), 'beach');
  assert.equal(matchScene('A rocket flew to space at night.'), 'space');
  assert.equal(matchScene('Deep in the woods.'), 'forest');
  assert.equal(matchScene('It was snowy.'), 'snow');
  assert.equal(matchScene('A dog ran.'), null);
});

test('scene words are lowercase, belong to real scenes, and are never on two scenes', () => {
  const seen = new Set();
  for (const [scene, words] of Object.entries(SCENE_WORDS)) {
    assert.ok(SCENE_IDS.has(scene), scene);
    assert.ok(words.includes(scene), `${scene} is matched by its own id`);
    for (const word of words) {
      assert.match(word, /^[a-z]+$/);
      assert.ok(!seen.has(word), word);
      seen.add(word);
    }
  }
});

test('placed stickers are inside the picture and never overlap', () => {
  for (const ids of [['a'], ['a', 'b'], ['a', 'b', 'c']]) {
    const placed = placeStickers(ids);
    assert.deepEqual(placed.map((s) => s.id), ids);
    const boxes = placed.map(({ x, y, size }) => {
      const w = (BASE * size) / 2;
      const h = w * (4 / 3);
      assert.ok(x - w >= 0 && x + w <= 1 && y - h >= 0 && y + h <= 1, `${x},${y} at ${size} is inside`);
      return { left: x - w, right: x + w, top: y - h, bottom: y + h };
    });
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i], boxes[j]];
        assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, `${ids.length}: ${i} and ${j} overlap`);
      }
    }
  }
  assert.deepEqual(placeStickers([]), []);
});

test('autoPictureFor gives stickers and a scene', () => {
  const made = autoPictureFor('A crab on the beach.', list);
  assert.deepEqual(made.stickers.map((s) => s.id), ['crab', 'beach-umbrella']);
  assert.equal(made.scene, 'beach');
  assert.deepEqual(autoPictureFor('Once upon a time.', list).scene, null);
});

test('canAutoPicture: an empty or auto-made picture, never the writer\'s', () => {
  assert.equal(canAutoPicture({ stickers: [] }), true);
  assert.equal(canAutoPicture({ stickers: [{ id: 'dog', x: 0.5, y: 0.5, size: 1 }], autoPicture: true }), true);
  assert.equal(canAutoPicture({ stickers: [], scene: 'forest', autoPicture: true }), true);
  assert.equal(canAutoPicture({ stickers: [], pictureByWriter: true }), false, 'the writer emptied it');
  assert.equal(canAutoPicture({ stickers: [{ id: 'dog', x: 0.5, y: 0.5, size: 1 }], autoPicture: true, pictureByWriter: true }), false);
  assert.equal(canAutoPicture({ stickers: [{ id: 'dog', x: 0.5, y: 0.5, size: 1 }] }), false, 'a picture from before automatic pictures');
  assert.equal(canAutoPicture({ stickers: [], scene: 'beach' }), false);
});

test('applyAutoPicture fills an empty page and marks it, without changing the book passed in', () => {
  const book = bookOf('The cat sat in the snow.');
  const next = applyAutoPicture(book, 0, list, 9);
  assert.deepEqual(next.pages[0].stickers.map((s) => s.id), ['cat', 'snow']);
  assert.equal(next.pages[0].scene, 'snow');
  assert.equal(next.pages[0].autoPicture, true);
  assert.equal(next.changed, 9);
  assert.deepEqual(book.pages[0].stickers, []);
  assert.equal(applyAutoPicture(next, 0, list, 10), next, 'the same words: the same book');
});

test('applyAutoPicture leaves a page alone when nothing matches, the list is missing, or the page is not there', () => {
  const book = bookOf('Once upon a time.');
  assert.equal(applyAutoPicture(book, 0, list, 9), book);
  const cat = bookOf('A cat.');
  assert.equal(applyAutoPicture(cat, 0, null, 9), cat);
  assert.equal(applyAutoPicture(cat, 0, [], 9), cat);
  assert.equal(applyAutoPicture(cat, 4, list, 9), cat);
});

test('an auto-made picture follows new words, and goes when no word matches', () => {
  let book = applyAutoPicture(bookOf('A dog.'), 0, list, 2);
  book = applyAutoPicture(setPageText(book, 0, 'A dog and a fish.', 3), 0, list, 4);
  assert.deepEqual(book.pages[0].stickers.map((s) => s.id), ['dog', 'fish']);
  book = applyAutoPicture(setPageText(book, 0, 'Nothing here.', 5), 0, list, 6);
  assert.deepEqual(book.pages[0].stickers, []);
  assert.equal('autoPicture' in book.pages[0], false);
  assert.equal('scene' in book.pages[0], false);
});

test('never over a picture the writer changed, even after the words change', () => {
  let book = applyAutoPicture(bookOf('A dog.'), 0, list, 2);
  const mine = [{ id: 'rocket', x: 0.3, y: 0.3, size: 1 }];
  book = setPageStickers(book, 0, mine, 3);
  assert.equal(book.pages[0].pictureByWriter, true);
  assert.equal('autoPicture' in book.pages[0], false);
  const changed = setPageText(book, 0, 'A cat and a frog at the beach.', 4);
  assert.equal(applyAutoPicture(changed, 0, list, 5), changed);
  // A scene picked by the writer counts too, and so does emptying the picture.
  const scened = setPageScene(applyAutoPicture(bookOf('A cat.'), 0, list, 2), 0, 'space', 3);
  assert.equal(scened.pages[0].pictureByWriter, true);
  assert.equal(applyAutoPicture(scened, 0, list, 4), scened);
  const emptied = setPageStickers(applyAutoPicture(bookOf('A cat.'), 0, list, 2), 0, [], 3);
  assert.equal(applyAutoPicture(emptied, 0, list, 4), emptied);
});

test('applyAutoPictures does every page it may, and keeps the rest', () => {
  let book = bookOf('A dog.', 'A cat.', 'The end.');
  book = setPageStickers(book, 1, [{ id: 'moon', x: 0.5, y: 0.5, size: 1 }], 2);
  const next = applyAutoPictures(book, list, 3);
  assert.deepEqual(next.pages.map((page) => page.stickers.map((s) => s.id).join()), ['dog', 'moon', '']);
  assert.equal(applyAutoPictures(next, list, 4), next);
});

test('upgradeBook keeps pictureByWriter and autoPicture only when exactly true', () => {
  const record = {
    id: 'b-1', changed: 1,
    pages: [
      { id: 'p-1', text: 'a', stickers: [], pictureByWriter: true, autoPicture: true },
      { id: 'p-2', text: 'b', stickers: [], pictureByWriter: 'yes', autoPicture: 1 },
      { id: 'p-3', text: 'c', stickers: [], pictureByWriter: false, autoPicture: null },
      { id: 'p-4', text: 'd', stickers: [] },
    ],
  };
  const pages = upgradeBook(record).pages;
  assert.equal(pages[0].pictureByWriter, true);
  assert.equal(pages[0].autoPicture, true);
  for (const page of pages.slice(1)) {
    assert.equal('pictureByWriter' in page, false, page.id);
    assert.equal('autoPicture' in page, false, page.id);
  }
  // An old page with a hand-made picture and no marks stays the writer's.
  const old = upgradeBook({ id: 'b-2', pages: [{ id: 'p-1', text: 'A dog.', stickers: [{ id: 'cat', x: 0.5, y: 0.5, size: 1 }] }] });
  assert.equal(applyAutoPicture(old, 0, list, 5), old);
});

test('a page made by setPageText is open to an automatic picture', () => {
  assert.equal(canAutoPicture(bookOf('x').pages[0]), true);
});
