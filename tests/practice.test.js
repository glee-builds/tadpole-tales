// practice.test.js: the Practice pond's plain functions (src/practice.js), with the real lesson files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { practiceLessons, practiceRounds } from '../src/practice.js';
import { openLessonAfterFinish } from '../src/lessons.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const lessons = load('lessons.json').lessons;
const examples = load('examples.json');
const doneWith = (ids) => Object.fromEntries(ids.flatMap((id) => [[`lesson-${id}`, true], [`done-${id}`, true]]));

test('a practice opens when its lesson\'s story is done', () => {
  assert.deepEqual(practiceLessons({}, lessons), []);
  assert.deepEqual(practiceLessons(openLessonAfterFinish({}, lessons, 'b-1'), lessons).map((l) => l.id), [lessons[0].id]);
  assert.equal(practiceLessons(doneWith(lessons.map((l) => l.id)), lessons).length, lessons.length);
});

test('every lesson\'s practice: Which one, Find it, then an earlier lesson\'s Which one', () => {
  const open = practiceLessons(doneWith(lessons.map((l) => l.id)), lessons);
  for (const lesson of open) {
    const rounds = practiceRounds(lesson, open, examples);
    const kinds = rounds.map((r) => r.kind).join(' ');
    assert.equal(kinds, lesson === lessons[0] ? 'pick find' : 'pick find pick', `lesson ${lesson.number}`);
    for (const round of rounds.filter((r) => r.kind === 'pick')) {
      assert.equal(round.cards.length, 2);
      assert.equal(round.cards.filter((c) => c.best).length, 1);
      assert.equal(round.cards.find((c) => c.best).text, round.lesson.after);
    }
    if (rounds[2]) assert.ok(rounds[2].lesson.number < lesson.number, `lesson ${lesson.number}: the third round is an earlier lesson`);
  }
});

test('the earlier lesson is the nearest done one before it', () => {
  const open = practiceLessons(doneWith([lessons[0].id, lessons[2].id, lessons[4].id]), lessons);
  assert.equal(practiceRounds(lessons[4], open, examples)[2].lesson, lessons[2]);
  assert.equal(practiceRounds(lessons[2], open, examples)[2].lesson, lessons[0]);
});

test('the best sentence is not always in the same place', () => {
  const places = lessons.slice(0, 4).map((l) => practiceRounds(l, [], examples)[0].cards.findIndex((c) => c.best));
  assert.ok(places.includes(0) && places.includes(1));
});
