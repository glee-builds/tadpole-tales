// synced.test.js: what Tadpole Tales syncs, and putting two devices' copies together (src/synced.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forSync, mergeSynced, sharedProgress } from '../src/synced.js';

test('only the lesson path and the sticker book are sent, never lastFinished', () => {
  const sent = forSync({ 'lesson-a': true, 'done-a': true, lastFinished: 12345 }, { stickers: ['0-1'], books: ['b1'], junk: [1] });
  assert.deepEqual(Object.keys(sent).sort(), ['gifts', 'progress']);
  assert.deepEqual(sent.progress, { 'lesson-a': true, 'done-a': true });
  assert.deepEqual(sent.gifts.stickers, ['0-1']);
  assert.equal('junk' in sent.gifts, false);
  assert.deepEqual(sharedProgress(undefined), {});
});

test('a lesson open or done on either device stays so, and every sticker is kept', () => {
  const phone = forSync({ 'lesson-a': true, 'done-a': true, 'lesson-b': true }, { stickers: ['0-1'], lessons: ['a'], books: ['b1'] });
  const ipad = forSync({ 'lesson-a': true, 'done-a': true, 'lesson-b': true, 'done-b': true, 'lesson-c': true }, { stickers: ['0-1', '0-2'], practice: ['a'] });
  const both = mergeSynced(phone, ipad);
  assert.equal(both.progress['done-b'], true);
  assert.equal(both.progress['lesson-c'], true);
  assert.deepEqual(both.gifts.stickers, ['0-1', '0-2']);
  assert.deepEqual(both.gifts.lessons, ['a']);
  assert.deepEqual(both.gifts.practice, ['a']);
  assert.deepEqual(both.gifts.books, ['b1']);
  assert.deepEqual(mergeSynced(both, ipad), both);
  assert.deepEqual(mergeSynced(both, phone), both);
});

test('the old lesson form is turned into ids, and empty copies are fine', () => {
  const old = forSync({ lessonsOpened: 2 }, undefined);
  const both = mergeSynced(old, forSync(undefined, undefined));
  assert.ok(Object.keys(both.progress).some((key) => key.startsWith('done-')));
  assert.doesNotThrow(() => mergeSynced(undefined, undefined));
});
