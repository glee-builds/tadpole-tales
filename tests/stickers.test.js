// Tests for data/stickers.json: stickers are the device's own emoji.
// Run all tests with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const stickers = JSON.parse(readFileSync(new URL('../data/stickers.json', import.meta.url), 'utf8'));
const GROUPS = ['characters', 'fantasy', 'animals', 'sea', 'plants', 'food', 'vehicles', 'home', 'play', 'places', 'things', 'weather', 'feelings'];

// The first 88 stickers (2026-11-27). Saved books use these ids, so they must never go away or change.
const FIRST = `baby girl boy child woman man grandma grandpa older-person princess prince fairy wizard mermaid robot ghost dragon
  unicorn frog duck turtle fish snail swan dog cat rabbit fox bear owl butterfly bee ladybug bird horse lion elephant whale house
  castle tent tree evergreen palm-tree mountain volcano island beach-umbrella school flower sunflower key gem treasure crown book
  balloon gift ball map lantern candle rocket boat car cake train airplane sun sun-and-cloud moon star shooting-star sparkles cloud
  rain snow rainbow lightning wind earth happy sad scared surprised angry sleepy love`.split(/\s+/);

test('ids are unique kebab-case', () => {
  const ids = stickers.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  ids.forEach((id) => assert.match(id, /^[a-z]+(-[a-z]+)*$/));
});

test('every sticker from the first set is still there with the same emoji', () => {
  const byId = new Map(stickers.map((s) => [s.id, s]));
  for (const id of FIRST) assert.ok(byId.has(id), `${id} is missing`);
  assert.equal(byId.get('frog').emoji, '🐸');
  assert.equal(byId.get('girl').emoji, '👧🏻');
});

test('about 300 stickers, and no emoji twice', () => {
  assert.ok(stickers.length >= 280 && stickers.length <= 320, `${stickers.length} stickers`);
  const emoji = stickers.map((s) => s.emoji);
  assert.equal(new Set(emoji).size, emoji.length);
});

test('every sticker has id, group, label and emoji (and words for the automatic picture), and no src', () => {
  for (const s of stickers) {
    assert.deepEqual(Object.keys(s).filter((key) => key !== 'words').sort(), ['emoji', 'group', 'id', 'label']);
    for (const key of ['id', 'group', 'label', 'emoji']) assert.ok(s[key] && typeof s[key] === 'string', `${s.id}.${key}`);
  }
});

test('sticker words: plain lowercase words (one or two), never on two stickers, on most stickers', () => {
  const seen = new Map();
  for (const s of stickers.filter((one) => 'words' in one)) {
    assert.ok(Array.isArray(s.words) && s.words.length > 0, `${s.id}.words`);
    for (const word of s.words) {
      assert.match(word, /^[a-z]+( [a-z]+)?$/, `${s.id}: "${word}"`);
      assert.ok(!seen.has(word), `"${word}" is on ${seen.get(word)} and ${s.id}`);
      seen.set(word, s.id);
    }
  }
  assert.ok(stickers.filter((s) => s.words).length >= 250, 'most stickers have words');
  for (const id of ['dog', 'cat', 'fish', 'rain', 'sun', 'tree', 'house', 'frog', 'dragon', 'rocket']) {
    assert.ok(stickers.find((s) => s.id === id).words.includes(id), `${id} is matched by its own name`);
  }
});

test('groups are allowed and appear in order, each with a handful of stickers', () => {
  const seen = [...new Set(stickers.map((s) => s.group))];
  assert.deepEqual(seen, GROUPS);
  for (const group of GROUPS) {
    const count = stickers.filter((s) => s.group === group).length;
    assert.ok(count >= 10 && count <= 50, `${group} has ${count}`);
  }
});

test('each emoji is a single grapheme', { skip: typeof Intl.Segmenter !== 'function' }, () => {
  const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
  for (const s of stickers) assert.equal([...seg.segment(s.emoji)].length, 1, s.id);
});

// Emoji 12.0 (2019) and later, in the blocks this list draws from. An old iPad would show these as a box.
// (Each new sticker was also checked against Unicode's own ages when it was added: all 11.0 or older.)
const NEWER = [
  [0x1f6d5, 0x1f6df], [0x1f6fa, 0x1f6ff], [0x1f7e0, 0x1f7ff], [0x1f90c, 0x1f90f], [0x1f93f, 0x1f93f],
  [0x1f971, 0x1f972], [0x1f977, 0x1f979], [0x1f97b, 0x1f97b], [0x1f9a3, 0x1f9af], [0x1f9ba, 0x1f9bf],
  [0x1f9c3, 0x1f9cf], [0x1fa00, 0x1faff],
];

test('only Emoji 11.0 or older: nothing from 2019 on, and no joined (ZWJ) sequences', () => {
  for (const s of stickers) {
    assert.ok(!s.emoji.includes('‍'), `${s.id} is a joined sequence`);
    for (const char of s.emoji) {
      const code = char.codePointAt(0);
      assert.ok(!NEWER.some(([from, to]) => code >= from && code <= to), `${s.id} uses U+${code.toString(16)}, newer than Emoji 11.0`);
    }
  }
});

test('nothing scary, violent or for grown-ups', () => {
  // Weapons, alcohol, smoking, scary creatures and the like (by code point).
  const banned = ['🔪', '🗡', '⚔', '🔫', '🏹', '💣', '🍺', '🍻', '🍷', '🍸', '🍹', '🥂', '🥃', '🍶', '🚬', '💀', '☠', '🧟', '🧛', '👹', '👺', '🤡', '🕷', '🦂', '💉', '💊', '🩸'];
  for (const s of stickers) for (const bad of banned) assert.ok(!s.emoji.includes(bad), `${s.id} is ${bad}`);
});
