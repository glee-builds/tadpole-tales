// Tests for the plain functions in src/finish.js (the steps after Finish). Run all tests with: node --test
// The lesson data is the real wording in data/.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { finishLesson, lessonPlan, kindWords, stepsFor, firstPicture } from '../src/finish.js';
import { currentLesson, openedLessons, openAllLessons, openLessonAfterFinish } from '../src/lessons.js';

const data = JSON.parse(readFileSync(new URL('../data/lessons.json', import.meta.url), 'utf8'));
const { lessons } = data;
const book = (id, ...texts) => ({ id, finished: false, pages: texts.map((text) => ({ text, stickers: [] })) });

test('finishing a book gives it the current lesson and opens the next', () => {
  const done = finishLesson(book('a', 'x'), undefined, lessons);
  assert.equal(done.lesson, lessons[0].id);
  assert.equal(currentLesson(done.progress, lessons).id, lessons[1].id);
});

test('a book that already has a lesson keeps it', () => {
  const done = finishLesson({ ...book('a', 'x'), lesson: lessons[2].id }, { lessonsOpened: 1 }, lessons);
  assert.equal(done.lesson, lessons[2].id);
  assert.equal(openedLessons(done.progress, lessons).length, 2);
  assert.equal(currentLesson(done.progress, lessons).id, lessons[1].id);
});

test('a finished book finished again (after Edit) opens no lesson, even after another book', () => {
  let progress;
  const a = finishLesson(book('a', 'x'), progress, lessons);
  progress = a.progress;
  progress = finishLesson(book('b', 'y'), progress, lessons).progress; // b is finished last
  const again = finishLesson({ ...book('a', 'x'), finished: true, lesson: a.lesson }, progress, lessons);
  assert.equal(again.progress, progress);
  assert.equal(again.lesson, lessons[0].id);
  assert.equal(openedLessons(progress, lessons).length, 3);
});

test("the writer's own book gets no lesson and moves no lesson on", () => {
  const progress = { 'lesson-beginning-middle-end': true };
  const own = { ...book('own-1', 'x'), own: true };
  const done = finishLesson(own, progress, lessons);
  assert.equal(done.lesson, null);
  assert.equal(done.progress, progress); // the same progress: nothing to save
  assert.equal(currentLesson(done.progress, lessons).id, lessons[0].id);
  assert.equal(finishLesson(own, undefined, lessons).progress, undefined);
  assert.ok(!Object.keys(finishLesson(own, progress, lessons).progress).some((key) => key.startsWith('done-')));
});

test("the writer's own book has no self-check, spiral or job, even with a lesson field from a damaged backup", () => {
  const own = { ...book('own-2', 'one', 'two', 'three'), own: true, lesson: lessons[1].id };
  const plan = lessonPlan(lessons, own);
  assert.deepEqual(plan, { lesson: null, check: null, spiral: null, job: null, moves: [] });
  assert.deepEqual(stepsFor('pip', data, plan), ['title', 'pictures', 'cover', 'hear', 'polish', 'kind']);
  assert.deepEqual(stepsFor('', data, plan), ['title', 'pictures', 'name', 'cover', 'hear', 'polish', 'kind']);
  assert.equal(kindWords(data, plan.lesson, []), data.messages.finished);
});

test('after the last lesson a book gets no lesson and nothing more opens', () => {
  const all = openLessonAfterFinish(openAllLessons({}, lessons), lessons, 'last'); // every lesson done
  const done = finishLesson(book('z', 'x'), all, lessons);
  assert.equal(done.lesson, null);
  assert.equal(currentLesson(done.progress, lessons), null);
  assert.equal(openedLessons(done.progress, lessons).length, lessons.length);
});

test('the plan: lesson 1 on a 3-page book has the two-page check and its own job', () => {
  const plan = lessonPlan(lessons, { ...book('a', 'one', 'two', 'three'), lesson: lessons[0].id });
  assert.equal(plan.lesson.id, lessons[0].id);
  assert.equal(plan.check.kind, 'two-pages');
  assert.deepEqual(plan.check.pages, [0, 1, 2]);
  assert.equal(plan.job, lessons[0].job);
});

test('the plan: a one-page book has no two-page check', () => {
  const plan = lessonPlan(lessons, { ...book('a', 'one'), lesson: lessons[0].id });
  assert.equal(plan.check, null);
  assert.equal(plan.job, lessons[0].job);
});

test('the plan: a tip from a lesson after the book\'s own never picks the job', () => {
  const inTheWay = lessons.find((l) => l.id === 'gets-in-the-way');
  const twoPages = { ...book('a', 'one', 'two'), lesson: inTheWay.id }; // under 3 pages: three-acts' tip, a later lesson's
  assert.equal(lessonPlan(lessons, twoPages).job, inTheWay.job);
  const thens = { ...book('a', 'and then and then', 'and then'), lesson: inTheWay.id }; // its own tip fires
  assert.equal(lessonPlan(lessons, thens).job, inTheWay.tip.job);
});

test('the plan: no lesson (or one the wording no longer has) means no check, no job and no moves', () => {
  for (const lesson of [undefined, null, 'gone']) {
    assert.deepEqual(lessonPlan(lessons, { ...book('a', 'x', 'y'), lesson }), { lesson: null, check: null, spiral: null, job: null, moves: [] });
  }
});

test('the kind message names the first tapped page, else says the book is finished', () => {
  assert.equal(kindWords(data, lessons[0], [2, 4]), lessons[0].praise.replace('{page}', 3));
  assert.equal(kindWords(data, lessons[1], [0]), lessons[1].praise.replace('{page}', 1));
  assert.equal(kindWords(data, lessons[0], []), data.messages.finished);
  assert.equal(kindWords(data, null, [1]), data.messages.finished);
});

test('the steps: as before lessons without the wording; then hear, check, job, polish, kind', () => {
  assert.deepEqual(stepsFor('', null, null), ['title', 'pictures', 'name', 'cover']);
  assert.deepEqual(stepsFor('pip', null, null), ['title', 'pictures', 'cover']);
  assert.deepEqual(stepsFor('pip', data, { check: {}, job: 'x' }), ['title', 'pictures', 'cover', 'hear', 'check', 'job', 'polish', 'kind']);
  assert.deepEqual(stepsFor('pip', data, { check: null, job: null }), ['title', 'pictures', 'cover', 'hear', 'polish', 'kind']);
});

test('"Fix up your pictures" comes straight after the title, before the author name and the cover', () => {
  for (const steps of [stepsFor('', null, null), stepsFor('pip', data, { check: {}, job: 'x' })]) {
    assert.equal(steps.indexOf('pictures'), steps.indexOf('title') + 1);
    assert.ok(steps.indexOf('pictures') < steps.indexOf('cover'));
  }
});

test('a new cover starts with the first page picture that has stickers or a scene', () => {
  const frog = [{ id: 'frog', x: 0.5, y: 0.55, size: 2 }];
  const page = (stickers, scene) => ({ id: 'p', text: 'x', stickers, ...(scene && { scene }) });
  assert.equal(firstPicture({ pages: [page([]), page([])] }), null);
  assert.deepEqual(firstPicture({ pages: [page(frog)] }), { stickers: frog, scene: null });
  assert.deepEqual(firstPicture({ pages: [page([]), page([], 'beach'), page(frog)] }), { stickers: [], scene: 'beach' });
});
