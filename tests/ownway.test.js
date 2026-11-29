// Tests for src/ownway.js (lessons 20 to 24: "Plan your own way" and "Pick one thing to add"),
// with the real wording in data/lessons.json. Run all tests with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { choosesPlan, choosesFix, allQuestions, planTiles, moveOf, fixMoves } from '../src/ownway.js';
import { setPlanAnswer, ideaCards, planOf } from '../src/plan.js';
import { lessonPlan, stepsFor } from '../src/finish.js';
import { openAllLessons } from '../src/lessons.js';

const data = JSON.parse(readFileSync(new URL('../data/lessons.json', import.meta.url), 'utf8'));
const { lessons, planning, planningMore, ownWay } = data;
const byId = (id) => lessons.find((l) => l.id === id);
const questions = allQuestions(planning, planningMore);
const book = (lesson, ...texts) => ({ id: 'b1', lesson, finished: true, pages: texts.map((text) => ({ text, stickers: [] })) });
/** Progress with every lesson before `id` done and `id` done too (as after finishing its book). */
const doneThrough = (id) => Object.fromEntries(lessons.slice(0, lessons.findIndex((l) => l.id === id) + 1).flatMap((l) => [[`lesson-${l.id}`, true], [`done-${l.id}`, true]]));

test('lessons 20 to 24, and only those, choose their planning and their fix', () => {
  assert.deepEqual(lessons.filter(choosesPlan).map((l) => l.number), [20, 21, 22, 23, 24]);
  assert.deepEqual(lessons.filter(choosesFix).map((l) => l.number), [20, 21, 22, 23, 24]);
  assert.equal(choosesPlan(undefined), false);
  assert.equal(choosesFix({ fix: 'yes' }), false);
});

test('every question: the planning list, then the extra ones, each id once; odd entries left out', () => {
  assert.deepEqual(questions.map((q) => q.id), ['who', 'where', 'want', 'problem', 'ending', 'tries', 'solved', 'change']);
  assert.deepEqual(allQuestions(undefined, undefined), []);
  const odd = allQuestions([{ id: 'who', question: 'A?' }, null, { id: '', question: 'B?' }], [{ id: 'who', question: 'again' }, { id: 'x' }]);
  assert.deepEqual(odd.map((q) => q.question), ['A?']);
});

test('the tiles: Who, Where, Wants, In the way, Tries, Solved, Change, with the existing wording where there is one', () => {
  const tiles = planTiles(questions, ownWay.planTiles, book('your-own-book', ''));
  assert.deepEqual(tiles.map((t) => `${t.icon} ${t.label}`), ['🐸 Who', '📍 Where', '⭐ Wants', '🚧 In the way', '💪 Tries', '🔑 Solved', '🦋 Change']);
  for (const id of ['who', 'where', 'want', 'problem']) assert.equal(tiles.find((t) => t.id === id).question, planning.find((q) => q.id === id).question);
  assert.ok(tiles.every((t) => t.answer === '' && t.hint !== ''));
});

test('the tiles show the plan answers, and an unknown id has no tile', () => {
  let b = book('your-own-book', '');
  b = setPlanAnswer(b, 'tries', 'a big jump', 5);
  b = setPlanAnswer(b, 'who', 'Pip', 6);
  const tiles = planTiles(questions, [...ownWay.planTiles, 'nothing'], b);
  assert.equal(tiles.length, 7);
  assert.equal(tiles.find((t) => t.id === 'tries').answer, 'a big jump');
  assert.equal(tiles.find((t) => t.id === 'who').answer, 'Pip');
  assert.equal(tiles.find((t) => t.id === 'change').answer, '');
  assert.deepEqual(planTiles(questions, undefined, b).map((t) => t.id), questions.map((q) => q.id), 'no order: every question');
});

test('saving: a tile\'s answer goes in the book\'s plan, in any order, and shows in 💡 Ideas', () => {
  let b = book('review-bigger-1', '');
  b = setPlanAnswer(b, 'change', 'Pip is brave', 1); // planned last part first
  b = setPlanAnswer(b, 'problem', 'no wings', 2);
  assert.deepEqual(planOf(b), { change: 'Pip is brave', problem: 'no wings' });
  assert.deepEqual(ideaCards(questions, b).map((c) => `${c.icon} ${c.label}: ${c.text}`), ['🚧 In the way: no wings', '🦋 Change: Pip is brave']);
  b = setPlanAnswer(b, 'change', '  ', 3); // emptied: out of the plan again
  assert.deepEqual(Object.keys(planOf(b)), ['problem']);
  assert.deepEqual(planOf(book('review-bigger-1', '')), {}, 'planning nothing is fine');
});

test('a move: emoji, words and job, or nothing', () => {
  assert.deepEqual(moveOf(byId('senses')), { lesson: 'senses', ...byId('senses').move });
  assert.equal(moveOf(byId('beginning-middle-end')), null);
  assert.equal(moveOf({ id: 'x', move: { emoji: '👂', words: '', job: 'Add.' } }), null);
});

test('the moves: one for each open lesson before the book\'s own, in order', () => {
  const moves = fixMoves(lessons, book('your-own-book', 'Pip said "hi".', 'Pip hid.', 'Pip won.'), doneThrough('your-own-book')); // no tip fires
  const earlier = lessons.slice(0, 23).filter((l) => l.move).map((l) => l.id);
  assert.deepEqual(moves.map((m) => m.lesson), earlier);
  assert.ok(moves.length >= 10 && moves.length <= 12, `${moves.length} moves: they must fit two across on a phone`);
  assert.equal(moves.find((m) => m.lesson === 'talking').job, byId('talking').move.job);
  // Lesson 20 offers only moves from lessons 1 to 19 (never its own or a later one).
  const twenty = fixMoves(lessons, book('review-bigger-1', 'x'), openAllLessons({}, lessons));
  assert.ok(twenty.every((m) => lessons.findIndex((l) => l.id === m.lesson) < 19));
  assert.ok(!twenty.some((m) => m.lesson === 'tell-it-as-i'));
});

test('the moves: a lesson not open yet gives none', () => {
  const progress = { 'lesson-senses': true, 'done-senses': true, 'lesson-talking': true }; // only these two opened (by a grown-up, say)
  assert.deepEqual(fixMoves(lessons, book('review-bigger-1', 'Pip said "hi".'), progress).map((m) => m.lesson), ['senses', 'talking']);
  assert.deepEqual(fixMoves(lessons, book('review-bigger-1', 'x'), undefined), []);
});

test('the moves: a tip that fires puts its lesson\'s move first, with the tip\'s job', () => {
  const went = book('title-fits', 'Pip went up. Pip went down.', 'Pip went home.', '"Bye," said Pip.') // 3 pages: only the "went" tip fires;
  const moves = fixMoves(lessons, went, doneThrough('title-fits'));
  assert.equal(moves[0].lesson, 'action-words');
  assert.equal(moves[0].job, byId('action-words').tip.job);
  assert.equal(moves.filter((m) => m.lesson === 'action-words').length, 1);
});

test('the moves: none for a lesson that does not choose its fix, or a book with no lesson', () => {
  assert.deepEqual(fixMoves(lessons, book('surprise-clue', 'x'), doneThrough('surprise-clue')), []);
  assert.deepEqual(fixMoves(lessons, book(undefined, 'x'), doneThrough('surprise-clue')), []);
});

test('Finish: with moves, Hear your book comes after the checks, then Pick one thing to add in the job\'s place', () => {
  const b = book('tell-it-as-i', 'I ran. I hid.', '"Go!" I said.', 'I won!');
  const plan = lessonPlan(lessons, b, doneThrough('tell-it-as-i'));
  assert.ok(plan.moves.length > 0);
  assert.deepEqual(stepsFor('pip', data, plan), ['title', 'pictures', 'cover', 'check', 'spiral', 'hear', 'fix', 'polish', 'kind']);
  // No earlier lesson open: the lesson's own job, as before.
  const none = lessonPlan(lessons, b, undefined);
  assert.deepEqual(none.moves, []);
  assert.equal(none.job, byId('tell-it-as-i').job);
  assert.deepEqual(stepsFor('pip', data, none), ['title', 'pictures', 'cover', 'hear', 'check', 'spiral', 'job', 'polish', 'kind']);
  // A lesson before 20: unchanged.
  const nineteen = lessonPlan(lessons, book('surprise-clue', 'a', 'b'), doneThrough('surprise-clue'));
  assert.deepEqual(stepsFor('pip', data, nineteen), ['title', 'pictures', 'cover', 'hear', 'check', 'spiral', 'job', 'polish', 'kind']);
});
