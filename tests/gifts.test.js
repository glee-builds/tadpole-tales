// Tests for src/gifts.js: the sticker gifts and the sticker book. Run all tests with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PAGES, STICKERS, TIERS, emptyCollection, collectionOf, nextSticker, giftFor, keepGift, giftFrom, keepGiftFrom, mergeCollections, newestOf, known, stickerById,
} from '../src/gifts.js';
import { tooNew, bannedIn } from './emoji.js';

// The first 16 pages (the first 8 on 2026-11-29, the next 8 on 2026-12-01). A sticker is saved by its page and place ("0-3"), so these
// must never move or change: new pages go at the end.
const FIRST = [
  '🐸 🦆 🐢 🐟 🦢 🐌 🦎 🌸 🌾 🍃 🐿️ 🦝 🐊 🌼 🌿',
  '🐶 🐱 🐰 🦊 🐻 🐼 🐨 🦁 🐯 🐘 🦒 🦓 🐵 🦘 🦔',
  '🐳 🐬 🦈 🐙 🦀 🦞 🐠 🐡 🦑 🐚 🦐 🐧 🐋 ⚓ ⛵',
  '🦋 🐝 🐞 🐛 🐜 🦗 🕊️ 🦉 🦜 🦅 🐦 🦚 🐥 🥚 🐓',
  '🍎 🍌 🍓 🍉 🍇 🍊 🍍 🥕 🌽 🍕 🥞 🧁 🍪 🍦 🥨',
  '☀️ 🌙 ⭐ 🌈 ☁️ ⚡ ❄️ 🌍 🌠 🚀 🛰️ ☄️ 🔭 🌋 🌊',
  '🚲 🛴 🚗 🚌 🚂 🚜 🚒 🚁 ✈️ 🎈 🛶 🚤 🛷 🚠 🛹',
  '⚽ 🏀 🎯 🎨 🎸 🥁 🎺 🧩 🎻 🎲 🧸 🎪 🏰 👑 🏆',
  // Pages 9 to 16 (2026-12-01).
  '🐮 🐷 🐑 🐐 🐴 🦃 🐭 🦙 🐂 🐔 🥛 🧀 🍯 🍞 🧺',
  '🦕 🦖 🐉 🦄 🧚 🧜 🧙 🧞 🦇 🐍 🗝️ 💎 🔮 🛡️ 🧪',
  '🔨 🔧 🧰 ✂️ 🖍️ ✏️ 📏 🧵 🧶 🧲 🔦 💡 🧱 📎 🖌️',
  '🎉 🎁 🎀 🎊 🎃 ⛄ 🎆 🎇 🕯️ 🎭 🎟️ 🎠 🎡 🎢 🎩',
  '🏔️ 🏝️ 🏜️ 🏕️ 🏠 🏫 🗼 🗽 🌉 ⛲ 🧭 🗺️ 🎒 🧳 🏖️',
  '👕 👖 🧦 🧤 🧣 🧢 👒 👟 👢 🥾 👗 🧥 👓 🕶️ ☂️',
  '📚 📖 📓 🖊️ 📐 🧮 🔬 🌡️ 🔍 📌 📅 ⏰ 🖥️ 🎓 🔖',
  '🏡 🏢 🏥 🏦 🏪 🏨 🏭 🏛️ 🏟️ 🚏 🏗️ 🌆 🛒 📮 🛤️',
];

/** Give one gift for each of `count` made-up books, from `start`. */
function giveBooks(collection, count, from = 0) {
  let now = collection;
  for (let i = from; i < from + count; i++) now = keepGift(now, `book-${i}`, giftFor(now, `book-${i}`));
  return now;
}

test('the first pages never change: stickers are saved by page and place', () => {
  FIRST.forEach((emoji, p) => assert.equal(PAGES[p].stickers.map(([picture]) => picture).join(' '), emoji, `page ${p} (${PAGES[p].name})`));
});

test('pages of 15, each with a name; every sticker has a picture and a name, and no emoji twice', () => {
  for (const page of PAGES) {
    assert.ok(page.name.trim(), 'a page has a name');
    assert.equal(page.stickers.length, 15, page.name);
    for (const [picture, name] of page.stickers) assert.ok(picture && name.trim(), `${page.name}: ${name}`);
  }
  const all = STICKERS.map((s) => s.picture);
  assert.equal(new Set(all).size, all.length);
  assert.equal(stickerById('0-0').name, 'frog');
  assert.equal(stickerById('7-14').picture, '🏆');
});

test('only Emoji 11.0 or older, no joined sequences, nothing scary (the same checks as data/stickers.json)', () => {
  for (const s of STICKERS) {
    assert.equal(tooNew(s.picture), '', `${s.id} ${s.name}`);
    assert.equal(bannedIn(s.picture), undefined, `${s.id} ${s.name}`);
  }
});

test('each sticker is a single grapheme', { skip: typeof Intl.Segmenter !== 'function' }, () => {
  const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
  for (const s of STICKERS) assert.equal([...seg.segment(s.picture)].length, 1, s.name);
});

test('a gift is never a repeat until the book is full, and the gifts come from all over the book', () => {
  let now = emptyCollection();
  const seen = new Set();
  for (let i = 0; i < STICKERS.length; i++) {
    const sticker = giftFor(now, `book-${i}`);
    assert.equal(sticker.tier, undefined, 'a plain sticker while the book is not full');
    assert.ok(!seen.has(sticker.id), `gift ${i + 1} (${sticker.id}) is a repeat`);
    seen.add(sticker.id);
    now = keepGift(now, `book-${i}`, sticker);
  }
  assert.equal(now.stickers.length, STICKERS.length);
  const firstPages = new Set(giveBooks(emptyCollection(), 8).stickers.map((id) => id.split('-')[0]));
  assert.ok(firstPages.size >= 4, `the first 8 gifts are from only ${firstPages.size} pages`);
});

test('the order is the same on every device', () => {
  assert.equal(nextSticker(emptyCollection()).id, nextSticker({}).id);
  assert.deepEqual(giveBooks(emptyCollection(), 10).stickers, giveBooks(collectionOf(undefined), 10).stickers);
});

test('one gift per book: finishing it again gives nothing new', () => {
  const once = keepGift(emptyCollection(), 'book-a', giftFor(emptyCollection(), 'book-a'));
  assert.equal(once.stickers.length, 1);
  assert.deepEqual(once.books, ['book-a']);
  assert.equal(giftFor(once, 'book-a'), null);
  assert.deepEqual(keepGift(once, 'book-a', nextSticker(once)), once, 'keeping again changes nothing');
  assert.notEqual(giftFor(once, 'book-b'), null, 'another book still has its gift');
});

test('with a full book, gifts are shiny copies, then rainbow ones, then none', () => {
  const total = STICKERS.length;
  let now = giveBooks(emptyCollection(), total);
  const shiny = giftFor(now, 'next');
  assert.equal(shiny.tier, 'shiny');
  now = giveBooks(now, total, total);
  assert.equal(now.shiny.length, total);
  assert.equal(new Set(now.shiny).size, total, 'no shiny copy twice');
  assert.equal(giftFor(now, 'next').tier, 'rainbow');
  now = giveBooks(now, total, 2 * total);
  assert.equal(now.rainbow.length, total);
  assert.equal(giftFor(now, 'last'), null, 'every sticker is rainbow: no gift');
  assert.deepEqual(TIERS, ['shiny', 'rainbow']);
  // A book finished then still counts as having given its gift.
  assert.ok(keepGift(now, 'last', null).books.includes('last'));
});

test('the newest sticker is the last one given, in its copy', () => {
  assert.equal(newestOf(emptyCollection()), undefined);
  const two = giveBooks(emptyCollection(), 2);
  assert.equal(newestOf(two), two.stickers[1]);
  const full = giveBooks(emptyCollection(), STICKERS.length + 1);
  assert.equal(newestOf(full), full.shiny[0]);
});

test('a damaged or missing collection is read as empty, and bad entries are left out', () => {
  for (const bad of [undefined, null, 'x', 5, [], { stickers: 'no' }]) assert.deepEqual(collectionOf(bad), emptyCollection());
  assert.deepEqual(collectionOf({ stickers: ['0-1', '0-1', 7, '../x', '99-2'], shiny: ['1-1'], rainbow: [null], books: ['b-1', 'has/slash', 'b-1'] }), {
    stickers: ['0-1', '99-2'], shiny: ['1-1'], rainbow: [], books: ['b-1'], lessons: [], practice: [],
  });
  assert.equal(known(['0-1', '99-2']), 1, 'a sticker from a newer version is kept but not counted');
});

test('a backup\'s collection merges with the device\'s: nothing is lost, nothing twice', () => {
  const device = { stickers: ['0-1', '2-3'], shiny: [], rainbow: [], books: ['b-1'] };
  const backup = { stickers: ['2-3', '5-5'], shiny: ['0-1'], rainbow: [], books: ['b-1', 'b-2'] };
  assert.deepEqual(mergeCollections(device, backup), { stickers: ['0-1', '2-3', '5-5'], shiny: ['0-1'], rainbow: [], books: ['b-1', 'b-2'], lessons: [], practice: [] });
  assert.deepEqual(mergeCollections({ lessons: ['who-is-in-it'] }, { lessons: ['where-and-when', 'who-is-in-it'] }).lessons, ['who-is-in-it', 'where-and-when']);
  assert.deepEqual(mergeCollections(undefined, backup), collectionOf(backup));
  assert.deepEqual(mergeCollections(device, undefined), collectionOf(device));
});

test('a lesson gives one gift, apart from the books', () => {
  const lesson = { lesson: 'who-is-in-it' };
  const first = giftFrom(emptyCollection(), lesson);
  assert.ok(first);
  const after = keepGiftFrom(emptyCollection(), lesson, first);
  assert.deepEqual(after.lessons, ['who-is-in-it']);
  assert.deepEqual(after.books, []);
  assert.deepEqual(after.stickers, [first.id]);
  assert.equal(giftFrom(after, lesson), null, 'the same lesson gives no second gift');
  assert.deepEqual(keepGiftFrom(after, lesson, nextSticker(after)), after, 'keeping it again changes nothing');
  // The lesson's book still gives its own gift, and it is a different sticker.
  const book = giftFor(after, 'book-1');
  assert.ok(book);
  assert.notEqual(book.id, first.id);
  // A book and a lesson with the same id don't block each other.
  assert.ok(giftFrom(keepGift(emptyCollection(), 'who-is-in-it', first), lesson));
});

test('a collection saved before lesson gifts reads with no lessons', () => {
  assert.deepEqual(collectionOf({ stickers: ['0-1'], books: ['b-1'] }).lessons, []);
});

test('a practice gives one gift, apart from its lesson', () => {
  const learned = keepGiftFrom(emptyCollection(), { lesson: 'senses' }, giftFrom(emptyCollection(), { lesson: 'senses' }));
  const gift = giftFrom(learned, { practice: 'senses' });
  assert.ok(gift, 'the lesson\'s Learn sticker does not block its practice sticker');
  const after = keepGiftFrom(learned, { practice: 'senses' }, gift);
  assert.deepEqual(after.practice, ['senses']);
  assert.deepEqual(after.lessons, ['senses']);
  assert.equal(giftFrom(after, { practice: 'senses' }), null);
});
