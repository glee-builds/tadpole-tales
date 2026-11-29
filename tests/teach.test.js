// Tests for src/teach.js (I do, we do). Run all tests with: node --test
// A lesson with odd or missing new parts must still work as it did before them.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { thinkStops, stopOn, weDoOf, stepsFor, stepAfter, stepBefore, sharedLines } from '../src/teach.js';

const example = {
  pages: [{ text: 'Bo sat. Bo wanted a fish.' }, { text: 'A log! Bo jumped.' }, { text: 'The end.' }],
  think: [
    { page: 1, sentence: 'A log!', say: 'Something is in the way.' },
    { page: 0, sentence: 'Bo wanted a fish.', say: 'Bo wants something.' },
  ],
};
const weDo = {
  prompt: 'Pick one.', story: ['Lu had a boat.', 'Lu went home.'], gap: 1, write: 'Now you!', hint: 'Lu sang.', done: 'Done!',
  choices: [{ text: 'A frog hopped in.', reply: 'A frog!' }, { text: 'It rained.', reply: 'Rain!' }, { text: 'Wind blew.', reply: 'Whoosh!' }],
};

test('think stops: in page order, with where the sentence sits', () => {
  const stops = thinkStops(example);
  assert.deepEqual(stops.map((s) => s.page), [0, 1]);
  assert.deepEqual([stops[0].start, stops[0].end], [8, 25]);
  assert.equal(example.pages[0].text.slice(stops[0].start, stops[0].end), 'Bo wanted a fish.');
  assert.equal(stopOn(stops, 1).say, 'Something is in the way.');
  assert.equal(stopOn(stops, 2), null);
});

test('think stops: odd ones are left out, and none at all is fine', () => {
  assert.deepEqual(thinkStops(undefined), []);
  assert.deepEqual(thinkStops({ pages: [] }), []);
  assert.deepEqual(thinkStops({ ...example, think: 'no' }), []);
  const odd = thinkStops({
    ...example,
    think: [
      { page: 5, sentence: 'Bo sat.', say: 'x' }, // no such page
      { page: 0, sentence: 'Bo sat', say: 'x' }, // not a whole sentence
      { page: 0, sentence: 'Bo sat.', say: '  ' }, // nothing to say
      { page: '1', sentence: 'A log!', say: 'x' }, // page is not a number
      { page: 1, sentence: 'A log!', say: 'first' },
      { page: 1, sentence: 'Bo jumped.', say: 'second on the same page' },
      null,
    ],
  });
  assert.deepEqual(odd.map((s) => s.say), ['first']);
});

test('we do: tidied, and null when a part is missing', () => {
  assert.deepEqual(weDoOf({ weDo }), weDo);
  assert.equal(weDoOf({}), null);
  assert.equal(weDoOf(null), null);
  for (const broken of [
    { prompt: '' }, { write: undefined }, { done: 3 }, { story: [] }, { story: ['ok', ''] }, { story: 'Lu' },
    { gap: 3 }, { gap: -1 }, { gap: 1.5 }, { choices: [weDo.choices[0]] }, { choices: [{ text: 'a' }, { reply: 'b' }] },
  ]) assert.equal(weDoOf({ weDo: { ...weDo, ...broken } }), null, JSON.stringify(broken));
  const two = weDoOf({ weDo: { ...weDo, hint: '', choices: [...weDo.choices.slice(0, 2), { text: 'no reply' }] } });
  assert.equal(two.choices.length, 2);
  assert.equal(two.hint, null);
});

test('steps: watch and together when there, in order; then the book', () => {
  assert.deepEqual(stepsFor({ weDo }, example), ['watch', 'together']);
  assert.deepEqual(stepsFor({}, example), ['watch']);
  assert.deepEqual(stepsFor({ weDo }, undefined), ['together']);
  assert.deepEqual(stepsFor({}, { pages: [] }), []);
  const both = ['watch', 'together'];
  assert.equal(stepAfter(both, 'card'), 'watch');
  assert.equal(stepAfter(both, 'watch'), 'together');
  assert.equal(stepAfter(both, 'together'), null);
  assert.equal(stepAfter(['together'], 'card'), 'together');
  assert.equal(stepAfter([], 'card'), null);
  assert.equal(stepBefore(both, 'together'), 'watch');
  assert.equal(stepBefore(['together'], 'together'), 'card');
  assert.equal(stepBefore(both, 'watch'), 'card');
});

test('the shared story: the gap, then the pick in its place, then the writer\'s own line last', () => {
  assert.deepEqual(sharedLines(weDo).map((l) => l.kind), ['given', 'gap', 'given']);
  const picked = sharedLines(weDo, weDo.choices[1]);
  assert.deepEqual(picked.map((l) => l.text), ['Lu had a boat.', 'It rained.', 'Lu went home.']);
  assert.deepEqual(sharedLines(weDo, weDo.choices[1], '   ').length, 3);
  const own = sharedLines({ ...weDo, gap: 2 }, weDo.choices[0], ' Lu sang a song. ');
  assert.deepEqual(own.map((l) => `${l.kind}:${l.text}`), ['given:Lu had a boat.', 'given:Lu went home.', 'picked:A frog hopped in.', 'own:Lu sang a song.']);
});
