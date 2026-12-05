// sync.test.js: sync codes, and two devices syncing through a stand-in for the service.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, newCode, cleanCode, createSync } from '../src/sync.js';
import { mergeSynced } from '../src/synced.js';

// Tadpole's synced data (src/synced.js): the lesson path and the sticker book.
const empty = () => ({ progress: {}, gifts: { stickers: [], shiny: [], rainbow: [], books: [], lessons: [], practice: [] } });
const finishLesson = (data, id) => ({ ...data, progress: { ...data.progress, [`lesson-${id}`]: true, [`done-${id}`]: true } });
const giveSticker = (data, sticker, book) => ({ ...data, gifts: { ...data.gifts, stickers: [...data.gifts.stickers, sticker], books: [...data.gifts.books, book] } });

test('there are 256 different words, each easy to type', () => {
  assert.equal(WORDS.length, 256);
  assert.equal(new Set(WORDS).size, 256);
  for (const word of WORDS) assert.match(word, /^[a-z]{2,10}$/);
});

test('a code is four words, and typing it loosely still works', () => {
  const code = newCode(new Uint8Array([0, 1, 2, 255]));
  assert.equal(code, `acorn-apple-arrow-${WORDS[255]}`);
  assert.equal(cleanCode(code), code);
  assert.equal(cleanCode('  Acorn apple, ARROW - zinnia '), 'acorn-apple-arrow-zinnia');
  assert.equal(cleanCode('acorn apple arrow'), null);
  assert.equal(cleanCode('acorn apple arrow zinnia moon'), null);
  assert.equal(cleanCode(''), null);
  assert.match(newCode(), /^[a-z]+(-[a-z]+){3}$/);
});

/** The service, in memory: GET and PUT of { data }. `down` makes every call fail. */
function fakeService() {
  const copies = new Map();
  const service = {
    copies,
    down: false,
    calls: 0,
    async fetch(url, { method = 'GET', body } = {}) {
      service.calls += 1;
      if (service.down) throw new TypeError('Failed to fetch');
      const key = new URL(url).pathname;
      if (method === 'GET') {
        return copies.has(key)
          ? { status: 200, ok: true, json: async () => JSON.parse(copies.get(key)) }
          : { status: 200, ok: true, json: async () => ({ data: null, saved: null }) };
      }
      copies.set(key, JSON.stringify({ data: JSON.parse(body).data, saved: 'now' }));
      return { status: 200, ok: true, json: async () => ({ saved: 'now' }) };
    },
  };
  return service;
}

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

/** A device: its own progress and storage, syncing through `service`. */
function device(service, progress = empty()) {
  const me = { progress, writes: 0 };
  me.sync = createSync({
    app: 'tadpole-tales',
    key: 'tadpole-tales.sync',
    read: () => me.progress,
    write: (data) => { me.progress = data; me.writes += 1; },
    merge: mergeSynced,
    fetch: service.fetch,
    storage: memoryStorage(),
    url: 'https://sync.test',
  });
  return me;
}

test('sync is off until turned on, and sends nothing', async () => {
  const service = fakeService();
  const phone = device(service);
  assert.equal(phone.sync.code(), null);
  assert.equal(await phone.sync.syncNow(), 'off');
  assert.equal(service.calls, 0);
});

test('a new device gets back everything with the code', async () => {
  const service = fakeService();
  const ipad = device(service, giveSticker(finishLesson(empty(), 'beginning'), '0-3', 'book-1'));
  assert.equal(await ipad.sync.turnOn('maple-otter-cloud-river'), 'synced');
  assert.equal(ipad.writes, 0); // nothing came back that it didn't have
  assert.ok(ipad.sync.lastSynced());

  const fresh = device(service); // the home-screen app deleted and added again
  assert.equal(await fresh.sync.turnOn(cleanCode('Maple otter cloud river')), 'synced');
  assert.deepEqual(fresh.progress, ipad.progress);
});

test('two devices that played offline both keep everything', async () => {
  const service = fakeService();
  const phone = device(service);
  const ipad = device(service);
  await phone.sync.turnOn('maple-otter-cloud-river');
  await ipad.sync.turnOn('maple-otter-cloud-river');

  service.down = true;
  phone.progress = giveSticker(finishLesson(phone.progress, 'beginning'), '0-1', 'book-1');
  ipad.progress = giveSticker(finishLesson(ipad.progress, 'middle'), '0-2', 'book-2');
  assert.equal(await phone.sync.syncNow(), 'offline');
  assert.equal(phone.sync.state(), 'offline');

  service.down = false;
  await phone.sync.syncNow();
  await ipad.sync.syncNow();
  await phone.sync.syncNow();
  assert.deepEqual(phone.progress, ipad.progress);
  assert.equal(phone.progress.progress['done-beginning'], true);
  assert.equal(phone.progress.progress['done-middle'], true);
  assert.deepEqual([...phone.progress.gifts.stickers].sort(), ['0-1', '0-2']);
  assert.deepEqual([...phone.progress.gifts.books].sort(), ['book-1', 'book-2']);
});

test('different codes are kept apart, and turning off keeps the progress', async () => {
  const service = fakeService();
  const one = device(service, finishLesson(empty(), 'beginning'));
  const two = device(service);
  await one.sync.turnOn('maple-otter-cloud-river');
  await two.sync.turnOn('acorn-apple-arrow-zinnia');
  assert.deepEqual(two.progress, empty());
  one.sync.turnOff();
  assert.equal(one.sync.code(), null);
  assert.equal(one.progress.progress['done-beginning'], true);
  assert.equal(await one.sync.syncNow(), 'off');
});

test('a sync asked for during a sync runs once more after it', async () => {
  const service = fakeService();
  const phone = device(service);
  await phone.sync.turnOn('maple-otter-cloud-river');
  const before = service.calls;
  const first = phone.sync.syncNow();
  phone.progress = finishLesson(phone.progress, 'end');
  phone.sync.syncNow();
  await first;
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.ok(service.calls >= before + 3);
  const saved = JSON.parse(service.copies.get('/v1/tadpole-tales/maple-otter-cloud-river'));
  assert.equal(saved.data.progress['done-end'], true);
});
