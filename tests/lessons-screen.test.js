// The Lessons row's words (src/lessons-screen.js) and the path's unit groups (src/lesson-path.js).
// Run all tests with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessonsSummary, newPractices } from '../src/lessons-screen.js';
import { byUnit, unitName } from '../src/lesson-path.js';

const lessons = [
  { id: 'a', number: 1, title: 'First' },
  { id: 'b', number: 2, title: 'Second' },
  { id: 'c', number: 3, title: 'Third' },
];
const doneWith = (ids) => Object.fromEntries(ids.flatMap((id) => [[`lesson-${id}`, true], [`done-${id}`, true]]));

test('the Lessons row names the next book\'s lesson and how many are done', () => {
  assert.deepEqual(lessonsSummary(undefined, lessons), { line: 'Lesson 1 of 3 · First', done: 0 });
  assert.deepEqual(lessonsSummary(doneWith(['a']), lessons), { line: 'Lesson 2 of 3 · Second', done: 1 });
  assert.deepEqual(lessonsSummary(doneWith(['a', 'b', 'c']), lessons), { line: 'All 3 lessons done', done: 3 });
});

test('the Practice button counts the open practices not done yet', () => {
  assert.equal(newPractices(undefined, lessons, []), 0); // no story done: no practice open
  assert.equal(newPractices(doneWith(['a', 'b']), lessons, []), 2);
  assert.equal(newPractices(doneWith(['a', 'b']), lessons, ['a']), 1);
  assert.equal(newPractices(doneWith(['a', 'b']), lessons, ['a', 'b', 'c']), 0);
});

test('a lesson\'s unit: a name, "Unit 2" for a number, nothing otherwise', () => {
  assert.equal(unitName({ unit: 'Story shape' }), 'Story shape');
  assert.equal(unitName({ unit: 2 }), 'Unit 2');
  assert.equal(unitName({}), '');
  assert.equal(unitName({ unit: null }), '');
});

test('the path is grouped in runs of the same unit, in order; without units, one run', () => {
  const steps = (units) => units.map((unit, i) => ({ lesson: { id: String(i), ...(unit !== undefined && { unit }) }, state: 'locked' }));
  assert.deepEqual(byUnit(steps([undefined, undefined])).map((run) => [run.unit, run.steps.length]), [['', 2]]);
  assert.deepEqual(byUnit(steps([1, 1, 2, 2, 2, 3])).map((run) => [run.unit, run.steps.length]), [['Unit 1', 2], ['Unit 2', 3], ['Unit 3', 1]]);
  assert.deepEqual(byUnit([]), []);
});
