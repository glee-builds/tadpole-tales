// Tests for src/lessons.js. Run all tests with: node --test
// The lesson data is the real wording in data/.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  currentLesson, openLessonAfterFinish, openedLessons, selfCheckFor, tipFor, jobFor, praiseFor, sentencesOf, checkFind, pickOptions, withPickedLesson,
  lessonPath, lessonParts, openNextLesson, openAllLessons, mergeProgress, progressByIds, COUNTED_ORDER, bookFrom,
} from '../src/lessons.js';
import { readBackup, makeBackup } from '../src/book.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const lessons = load('lessons.json').lessons;
const examples = load('examples.json');
const book = (...texts) => ({ pages: texts.map((text) => ({ text, stickers: [] })) });
const ids = (list) => list.map((l) => l.number);
const byId = (id) => lessons.find((l) => l.id === id);
// The 8 lessons the old `lessonsOpened` count counted, in that order (renumbered 1 to 8, as they were):
// the tests of the old count use these, wherever the lessons are in data/lessons.json now.
const counted = COUNTED_ORDER.map((id, i) => ({ ...byId(id), number: i + 1 }));
/** Progress with every real lesson done (none current). */
const allDoneOf = (list) => openLessonAfterFinish(openAllLessons({}, list), list, 'last-book');

test('no progress yet: lesson 1 is current and the only one open', () => {
  assert.equal(currentLesson({}, lessons).number, 1);
  assert.equal(currentLesson(undefined, lessons).number, 1);
  assert.deepEqual(ids(openedLessons({}, lessons)), [1]);
});

test('each finished book opens the next lesson, and the last one ends the path', () => {
  let progress = {};
  for (let n = 1; n < lessons.length; n++) {
    progress = openLessonAfterFinish(progress, lessons, `book-${n}`);
    assert.equal(currentLesson(progress, lessons).number, n + 1);
  }
  progress = openLessonAfterFinish(progress, lessons, 'last');
  assert.equal(currentLesson(progress, lessons), null);
  assert.deepEqual(ids(openedLessons(progress, lessons)), lessons.map((l) => l.number));
  progress = openLessonAfterFinish(progress, lessons, 'more'); // never goes past "all done"
  assert.equal(currentLesson(progress, lessons), null);
  assert.ok(lessons.every((l) => progress[`done-${l.id}`] === true), 'every lesson is done');
});

test('finishing the same book twice opens one lesson, and another book opens the next', () => {
  const once = openLessonAfterFinish({}, lessons, 'abc');
  const twice = openLessonAfterFinish(once, lessons, 'abc');
  assert.deepEqual(twice, once);
  assert.equal(currentLesson(twice, lessons).number, 2);
  assert.equal(currentLesson(openLessonAfterFinish(twice, lessons, 'def'), lessons).number, 3);
});

test('progress passed in is not changed, and what is stored survives a backup', () => {
  const before = { lessonsOpened: 2 };
  openLessonAfterFinish(before, lessons, 'abc');
  assert.deepEqual(before, { lessonsOpened: 2 });
  const progress = openLessonAfterFinish({}, lessons, 'a-uuid-like-id');
  const back = readBackup(JSON.stringify(makeBackup({ books: [], progress }, 0))).progress;
  assert.deepEqual(back, progress);
});

test('odd saved values count as the start', () => {
  assert.equal(currentLesson({ lessonsOpened: 0 }, counted).number, 1);
  assert.equal(currentLesson({ lessonsOpened: -3 }, counted).number, 1);
  assert.equal(currentLesson({ lessonsOpened: 99 }, counted), null);
});

test('self-check: two pages need two pages with words', () => {
  const one = lessons.find((l) => l.selfCheck.kind === 'two-pages');
  assert.equal(selfCheckFor(one, book('Only page.')), null);
  assert.equal(selfCheckFor(one, book('Words.', '', '   ')), null);
  assert.deepEqual(selfCheckFor(one, book('A.', '', 'B.')).pages, [0, 2]);
  assert.equal(selfCheckFor(one, book('A.', 'B.')).prompt, one.selfCheck.prompt);
});

test('self-check: a sentence check needs some words', () => {
  const sentence = lessons.find((l) => l.selfCheck.kind === 'sentence');
  assert.equal(selfCheckFor(sentence, book('', '  ')), null);
  assert.deepEqual(selfCheckFor(sentence, book('', 'Hi.')).pages, [1]);
});

const [one, two, three, four] = counted; // with their tips: gets-in-the-way's and-then, three-acts' under-three-pages

test('tip: three "and then" across pages, any case', () => {
  const opened = [one, two, three];
  const b = book('Pip hopped and then ran.', 'AND THEN Pip sat.', 'Pip slept. And then it rained.');
  assert.equal(tipFor(three, b, opened).check, 'and-then');
  assert.equal(jobFor(three, b, opened), three.tip.job);
  assert.equal(tipFor(three, book('and then and then', 'x', 'y'), opened), null); // only two
  assert.equal(tipFor(three, book('and', 'then and', 'then and then x'), opened), null); // not across pages
});

test('tip: under three pages with words, only once lesson 4 is open', () => {
  const short = book('One.', '', 'Two.');
  assert.equal(tipFor(three, short, [one, two, three]), null); // lesson 4 not opened yet
  assert.equal(tipFor(four, short, [one, two, three, four]).check, 'under-three-pages');
  assert.equal(tipFor(four, book('a', 'b', 'c'), [one, two, three, four]), null);
});

test('tip: none for a lesson not opened, and the newest lesson wins', () => {
  const both = book('and then and then and then', 'x');
  assert.equal(tipFor(four, both, [one, two, three]), null);
  assert.equal(tipFor(four, both, [one, two, three, four]).check, 'under-three-pages');
  assert.equal(jobFor(two, book('a', 'b', 'c'), [one, two]), two.job); // no tip: the lesson's job
});

test('praise fills {page} from the first tap, counting from 1', () => {
  assert.equal(praiseFor(one, [0, 2]), 'You gave your story a beginning on page 1.');
  assert.equal(praiseFor(two, 3), 'Your character wanted something on page 4.');
  assert.equal(praiseFor(one, []), null);
});

test('sentencesOf splits one page, and a missing page has none', () => {
  const b = book('Hi. Bye!', '');
  assert.deepEqual(sentencesOf(b, 0).map((s) => s.text), ['Hi.', 'Bye!']);
  assert.deepEqual(sentencesOf(b, 1), []);
  assert.deepEqual(sentencesOf(b, 9), []);
});

test('checkFind matches a page or an exact sentence in every example', () => {
  for (const example of examples) {
    const { find } = example;
    const text = find.kind === 'sentence' ? find.sentence : undefined;
    if (text) assert.ok(sentencesOf(example, find.page).some((s) => s.text === text), `${example.lesson} sentence is on its page`);
    assert.equal(checkFind(example, { page: find.page, text }), true);
    assert.equal(checkFind(example, { page: find.page + 1, text }), false);
    if (text) assert.equal(checkFind(example, { page: find.page, text: 'Something else.' }), false);
  }
});

test('restore merges lesson progress: every lesson open in either, the device\'s own lastFinished unless it has none', async () => {
  const count = (progress) => openedLessons(progress, counted).length;
  // A new device that opened one lesson gets the backup's three.
  const three = mergeProgress({ lessonsOpened: 1 }, { lessonsOpened: 3, lastFinished: 42 });
  assert.equal(count(three), 3);
  assert.equal(currentLesson(three, counted).number, 3);
  assert.equal(three.lastFinished, 42);
  assert.equal('lessonsOpened' in three, false); // saved in the id form
  // A device further along keeps its counted and its own last book.
  const four = mergeProgress({ lessonsOpened: 4, lastFinished: 7 }, { lessonsOpened: 2, lastFinished: 42 });
  assert.deepEqual([count(four), currentLesson(four, counted).number, four.lastFinished], [4, 4, 7]);
  const five = mergeProgress({ lessonsOpened: 2, lastFinished: 7 }, { lessonsOpened: 5, lastFinished: 42 });
  assert.deepEqual([count(five), currentLesson(five, counted).number, five.lastFinished], [5, 5, 7]);
  // No progress on the device: the backup's, whole; other entries are kept, the device's first.
  const whole = mergeProgress(undefined, { lessonsOpened: 2, other: true });
  assert.deepEqual([count(whole), whole.other], [2, true]);
  assert.deepEqual(mergeProgress({ other: 1 }, { other: 2 }), { other: 1 });
  // The merge comes out of a real backup file unchanged by readBackup.
  const { progress } = readBackup(JSON.stringify(makeBackup({ books: [], progress: { lessonsOpened: 3, lastFinished: -5 } }, 0)));
  const merged = mergeProgress({ lessonsOpened: 1 }, progress);
  assert.deepEqual([count(merged), merged.lastFinished], [3, -5]);
});

// Tip checks and the picker use made-up lessons, so they pass with any number of real ones.
const made = (id, check) => ({ id, tip: check && { check, job: `job ${id}` }, job: 'plain' });
const talk = made('talk', 'no-talking');
const dream = made('dream', 'dream-ending');

test('tip went: three "went" across the book, any case, whole words only', () => {
  const went = made('went', 'went');
  const opened = [made('a'), went];
  assert.equal(tipFor(went, book('Pip went out.', 'Bo went in. Lu WENT up.'), opened).check, 'went');
  assert.equal(tipFor(went, book('Pip went out.', 'Bo went in.'), opened), null); // only two
  assert.equal(tipFor(went, book('Wentworth went to the went-away tree.', 'Unwent'), opened), null); // "went-away" counts once: two in all
  assert.equal(tipFor(went, book('went went went'), [made('a')]), null); // not opened yet
  // The real lesson: "Strong action words" has it.
  assert.equal(byId('action-words').tip.check, 'went');
});

test('tip no-talking: fires with no speech marks and no speaking words, in any case', () => {
  const opened = [made('a'), talk];
  assert.equal(tipFor(talk, book('Pip sat.', 'Pip slept.'), opened).check, 'no-talking');
  assert.equal(tipFor(talk, book('"Hi," Pip said.'), opened), null);
  assert.equal(tipFor(talk, book('Pip sat.', '\u201CHi!\u201D'), opened), null); // curly marks
  for (const w of ['said', 'ASKED', 'Shouted', 'yelled', 'whispered', 'called']) assert.equal(tipFor(talk, book(`Pip ${w} hello`), opened), null, w);
  assert.equal(tipFor(talk, book('Pip sat. Salad.'), opened).check, 'no-talking'); // a word only has to not be one of them
  assert.equal(tipFor(talk, book('', ' '), opened), null); // nothing written yet
});

test('tip no-talking: says, told, replied and the like count as talking', () => {
  for (const w of ['Pip says hi.', 'Mom told Pip.', 'Pip replied.', 'Pip cried.', 'Pip laughed.', 'Pip whispers. Pip tells Mom.'])
    assert.equal(tipFor(talk, book(w), [talk]), null, w);
});

test('tip dream-ending: not fooled by "it was dream" or "a dreamy day"', () => {
  for (const end of ['it was dream', 'It was a dreamy day.']) assert.equal(tipFor(dream, book(end), [dream]), null, end);
});

test('tip dream-ending: looks only at the last page with words', () => {
  const opened = [dream];
  for (const end of ['It was a dream.', 'It was all a dream.', 'It was just a dream!', 'it was only a dream', 'It was all just a dream.', 'And then I woke up.', 'Then Pip woke up in bed.', 'and then Pip suddenly woke up'])
    assert.equal(tipFor(dream, book('Pip hopped.', end, ''), opened).check, 'dream-ending', end);
  assert.equal(tipFor(dream, book('It was all a dream.', 'Pip hopped home.'), opened), null); // not the last page
  assert.equal(tipFor(dream, book('Pip woke up.', 'Pip ate.'), opened), null);
  assert.equal(tipFor(dream, book('Pip had a dream about frogs.'), opened), null);
});

test('new tips fire only for lessons already opened, and the newest lesson wins', () => {
  const b = book('Pip sat. It was all a dream.');
  assert.equal(tipFor(made('a'), b, [made('a')]), null);
  assert.equal(tipFor(dream, b, [made('a'), talk]), null); // dream not opened: book's lesson not in the list
  assert.equal(tipFor(talk, b, [made('a'), talk]).check, 'no-talking');
  assert.equal(tipFor(talk, b, [made('a'), talk, dream]).check, 'dream-ending');
  assert.equal(jobFor(talk, b, [talk, dream]), 'job dream');
});

test('picker: asked only when every lesson is open and none is current', () => {
  const all = counted.length + 1;
  assert.deepEqual(pickOptions({}, counted), []);
  assert.deepEqual(pickOptions({ lessonsOpened: counted.length }, counted), []);
  assert.deepEqual(ids(pickOptions({ lessonsOpened: all }, counted)), counted.map((l) => l.number));
  assert.deepEqual(pickOptions({ lessonsOpened: all }, []), []);
});

test('picker: the choice becomes book.lesson, None leaves it off, an unknown id is none', () => {
  const options = openedLessons({ lessonsOpened: lessons.length + 1 }, lessons);
  const blank = { id: 'b', pages: [] };
  assert.equal(withPickedLesson(blank, options[1].id, options).lesson, options[1].id);
  assert.equal(withPickedLesson({ ...blank, lesson: options[0].id }, null, options).lesson, undefined);
  assert.equal('lesson' in withPickedLesson(blank, 'nope', options), false);
  assert.equal(withPickedLesson(blank, options[0].id, options).id, 'b');
  assert.equal(blank.lesson, undefined); // the book passed in is not changed
});

const states = (progress) => lessonPath(progress, lessons).map((step) => step.state[0]).join('');

test('path: every lesson is on it, in order; lesson 1 is current and the rest are locked at the start', () => {
  const path = lessonPath({}, lessons);
  assert.deepEqual(path.map((step) => step.lesson.number), lessons.map((l) => l.number));
  assert.equal(states({}), 'c' + 'l'.repeat(lessons.length - 1));
  assert.equal(states({ lessonsOpened: 'odd' }), states({}));
});

test('path: a finished book marks its lesson done and makes the next one current', () => {
  const progress = openLessonAfterFinish({}, lessons, 'book-1');
  assert.equal(states(progress), 'dc' + 'l'.repeat(lessons.length - 2));
  assert.equal(lessonPath(progress, lessons).find((step) => step.state === 'current').lesson, currentLesson(progress, lessons));
});

test('path: after the last lesson every one is done, none current or locked', () => {
  assert.equal(statesIn({ lessonsOpened: counted.length + 1 }, counted), 'd'.repeat(counted.length));
  assert.equal(statesIn({ lessonsOpened: 99 }, counted), 'd'.repeat(counted.length));
  assert.equal(states(allDoneOf(lessons)), 'd'.repeat(lessons.length));
});

test('grown-up: Open the next lesson opens one, stops with the last one current, and never closes one', () => {
  let progress = { lastFinished: 5 };
  for (let n = 2; n <= lessons.length; n++) {
    progress = openNextLesson(progress, lessons);
    assert.equal(openedLessons(progress, lessons).length, n);
    assert.equal(currentLesson(progress, lessons).number, n);
  }
  assert.deepEqual(openNextLesson(progress, lessons), progress); // already the last: stays
  const done = allDoneOf(lessons);
  assert.equal(currentLesson(openNextLesson(done, lessons), lessons), null); // all done stays all done
  assert.equal(progress.lastFinished, 5);
});

test('grown-up: Open all lessons opens every lesson with the last current, and keeps the other entries', () => {
  const before = { lessonsOpened: 2, lastFinished: 9 };
  const after = openAllLessons(before, lessons);
  const expected = { lastFinished: 9 };
  for (const l of lessons) expected[`lesson-${l.id}`] = true;
  for (const l of lessons.slice(0, -1)) expected[`done-${l.id}`] = true;
  assert.deepEqual(after, expected);
  assert.deepEqual(before, { lessonsOpened: 2, lastFinished: 9 }); // not changed in place
  assert.equal(states(after), 'd'.repeat(lessons.length - 1) + 'c');
  assert.deepEqual(ids(openedLessons(after, lessons)), lessons.map((l) => l.number));
  assert.equal(currentLesson(openAllLessons(allDoneOf(lessons), lessons), lessons), null);
  // A book finished afterwards ends the path as usual.
  assert.equal(currentLesson(openLessonAfterFinish(after, lessons, 'x'), lessons), null);
});

test('grown-up: what it saves passes the backup rules for progress', () => {
  const progress = openAllLessons({}, lessons);
  const back = readBackup(JSON.stringify(makeBackup({ books: [], progress }, 1000)));
  assert.deepEqual(back.progress, progress);
});

// ---------- Progress by lesson id (2026-11-29) ----------

// The course as it may grow: 24 lessons, today's 8 at places 1, 5, 6, 16, 10, 11, 12 and 17.
const MOVED_TO = [1, 5, 6, 16, 10, 11, 12, 17];
const grown = Array.from({ length: 24 }, (_, i) => {
  const old = MOVED_TO.indexOf(i + 1);
  return { id: old >= 0 ? COUNTED_ORDER[old] : `new-${i + 1}`, number: i + 1 };
});
function statesIn(progress, list) { return lessonPath(progress, list).map((step) => step.state[0]).join(''); }
const idsOf = (list) => list.map((l) => l.id);

test('the old count\'s lesson ids are all still in data/lessons.json', () => {
  for (const id of COUNTED_ORDER) assert.ok(lessons.some((l) => l.id === id), id);
  assert.equal(new Set(idsOf(grown)).size, 24);
});

test('migration: an old lessonsOpened count gives the same path and current lesson in the id form', () => {
  for (const n of [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 99, 'odd']) {
    const old = { lessonsOpened: n, lastFinished: 3 };
    const byIds = progressByIds(old);
    assert.equal('lessonsOpened' in byIds, false, `${n}: the count is gone`);
    assert.equal(byIds.lastFinished, 3);
    const k = Math.min(Math.max(Math.floor(n) || 1, 1), counted.length + 1); // what the old count meant
    const expected = 'd'.repeat(k - 1) + (k <= counted.length ? 'c' + 'l'.repeat(counted.length - k) : '');
    assert.equal(statesIn(old, counted), expected, `${n}: read as the count said`);
    assert.equal(statesIn(byIds, counted), expected, `${n}: saved as the count said`);
    assert.equal(currentLesson(byIds, counted)?.id ?? null, counted[k - 1]?.id ?? null);
    assert.deepEqual(byIds, progressByIds(byIds), `${n}: migrating twice changes nothing`);
  }
  // The first change saved after an old count is in the id form, with the count gone.
  const next = openLessonAfterFinish({ lessonsOpened: 2 }, counted, 'book');
  assert.equal('lessonsOpened' in next, false);
  assert.equal(currentLesson(next, counted).number, 3);
});

test('migration: an old count always means today\'s 8 lessons, wherever they moved', () => {
  const progress = { lessonsOpened: 3 }; // lessons 1 and 2 done, lesson 3 current, before the course grew
  assert.equal(statesIn(progress, grown), 'dcllddl' + 'l'.repeat(17));
  assert.deepEqual(idsOf(openedLessons(progress, grown)), [COUNTED_ORDER[0], 'new-2', COUNTED_ORDER[1], COUNTED_ORDER[2]]);
});

test('new counted put in earlier are taught first, and no open lesson closes', () => {
  // Three books finished on today's course: counted 1 to 3 done, lesson 4 current.
  let progress = {};
  for (const id of ['a', 'b', 'c']) progress = openLessonAfterFinish(progress, counted, id);
  assert.equal(currentLesson(progress, counted).id, COUNTED_ORDER[3]);
  const before = idsOf(openedLessons(progress, counted));
  // The course grows: the first gap (place 2) is next; counted 1 to 4 stay open.
  assert.equal(currentLesson(progress, grown).id, 'new-2');
  assert.equal(statesIn(progress, grown), 'dcllddllllllllldllllllll');
  // Each finished book fills the next gap, then the path goes on in order.
  const taught = [];
  for (let n = 0; n < 30 && currentLesson(progress, grown); n++) {
    taught.push(currentLesson(progress, grown).number);
    progress = openLessonAfterFinish(progress, grown, `more-${n}`);
    for (const id of before) assert.ok(openedLessons(progress, grown).some((l) => l.id === id), `${id} never closes`);
  }
  assert.deepEqual(taught, [2, 3, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]);
  assert.equal(statesIn(progress, grown), 'd'.repeat(24));
  assert.deepEqual(ids(pickOptions(progress, grown)), ids(grown));
});

test('lessons added after every one is done: the first new one is current', () => {
  const allDone = openLessonAfterFinish(openAllLessons({}, lessons), lessons, 'last');
  assert.equal(currentLesson(allDone, lessons), null);
  assert.equal(currentLesson(allDone, grown).id, 'new-2');
  assert.deepEqual(pickOptions(allDone, grown), []);
  // A grown-up's Open all on the bigger course leaves the last lesson not done current.
  const opened = openAllLessons(allDone, grown);
  assert.equal(statesIn(opened, grown), 'd'.repeat(23) + 'c');
  assert.deepEqual(openNextLesson(opened, grown), opened);
});

test('finishing the same book twice opens one lesson, in the id form and after the course grows', () => {
  const once = openLessonAfterFinish({ lessonsOpened: 4 }, grown, 'abc');
  assert.deepEqual(openLessonAfterFinish(once, grown, 'abc'), once);
  // Lesson 4 was current under the count; the first gap was taught, and the next gap is current.
  assert.equal(once['done-new-2'], true);
  assert.equal(once[`done-${COUNTED_ORDER[3]}`], undefined);
  assert.equal(once[`lesson-${COUNTED_ORDER[3]}`], true);
  assert.equal(currentLesson(once, grown).id, 'new-3');
  const later = openLessonAfterFinish(once, grown, 'def');
  assert.equal(currentLesson(later, grown).id, 'new-4');
  assert.deepEqual(openLessonAfterFinish(later, grown, 'def'), later);
});

test('restore: open and done lessons are joined by id, in either form, and pass the backup rules', () => {
  const device = { 'lesson-new-2': true, 'done-new-2': true, lastFinished: 7, other: 1 };
  const file = readBackup(JSON.stringify(makeBackup({ books: [], progress: { lessonsOpened: 3, lastFinished: 42 } }, 0))).progress;
  const merged = mergeProgress(device, file);
  assert.equal('lessonsOpened' in merged, false);
  assert.deepEqual([merged.lastFinished, merged.other], [7, 1]);
  assert.deepEqual(idsOf(openedLessons(merged, grown)), [COUNTED_ORDER[0], 'new-2', 'new-3', COUNTED_ORDER[1], COUNTED_ORDER[2]]);
  assert.equal(currentLesson(merged, grown).id, 'new-3');
  // Merging again, or the other way round, opens nothing more and closes nothing.
  assert.equal(statesIn(mergeProgress(merged, file), grown), statesIn(merged, grown));
  assert.equal(statesIn(mergeProgress(file, device), grown), statesIn(merged, grown));
  // An id no list has (a lesson taken out) is kept, so it is open again if the lesson comes back.
  assert.equal(mergeProgress({}, { 'lesson-gone': true })['lesson-gone'], true);
  // Only true counts: false or a number is not open or done.
  assert.equal(statesIn({ 'done-beginning-middle-end': false, 'lesson-wants-something': 1 }, lessons), 'c' + 'l'.repeat(lessons.length - 1));
  // The id form for every lesson of a big course passes the backup rules unchanged.
  const big = openAllLessons({ lastFinished: 1 }, grown);
  assert.deepEqual(readBackup(JSON.stringify(makeBackup({ books: [], progress: big }, 0))).progress, big);
});

// The course in its order (the approved 24-lesson spiral, added one unit at a time). Lesson ids never change.
const COURSE = [
  'beginning-middle-end', 'who-is-in-it', 'where-and-when', 'review-shape-1', // unit 1: the shape of a story
  'wants-something', 'gets-in-the-way', 'try-try-again', 'solves-it', 'review-go-1', // unit 2: what makes it go
  'senses', 'talking', 'show-feelings', 'action-words', 'first-line', 'review-life-1', // unit 3: bring it to life
  'three-acts', 'change-ending', 'two-characters', 'surprise-clue', 'review-bigger-1', // unit 4: bigger stories
  'title-fits', 'tell-it-as-i', 'letter-or-diary', 'your-own-book', // unit 5: author's choices
];

test('the real course: new lessons go in around the old 8, and every writer keeps their place', () => {
  assert.deepEqual(idsOf(lessons), COURSE);
  // A new writer starts at lesson 1, then meets the new lessons in order.
  assert.equal(currentLesson({}, lessons).id, 'beginning-middle-end');
  // A writer who finished lesson 1 (before or after the course grew) goes on to "Who is in it".
  for (const progress of [{ lessonsOpened: 2 }, progressByIds({ lessonsOpened: 2 })]) {
    assert.equal(currentLesson(progress, lessons).id, 'who-is-in-it');
    assert.deepEqual(idsOf(openedLessons(progress, lessons)), ['beginning-middle-end', 'who-is-in-it', 'wants-something'], 'wants-something stays open');
  }
  // Further along (3 books on the old course): the new lessons come first, nothing open closes.
  let progress = { lessonsOpened: 4, lastFinished: 1 }; // three-acts was current
  const done = ['beginning-middle-end', 'wants-something', 'gets-in-the-way'];
  const expected = lessons.map((l) => (l.id === 'who-is-in-it' ? 'c' : done.includes(l.id) || l.id === 'three-acts' ? 'd' : 'l')).join('');
  assert.equal(statesIn(progress, lessons), expected, 'the new lessons are next; three-acts stays open (✓)');
  const before = idsOf(openedLessons(progress, lessons));
  const taught = [];
  for (let n = 0; n < 40 && currentLesson(progress, lessons); n++) {
    taught.push(currentLesson(progress, lessons).id);
    progress = openLessonAfterFinish(progress, lessons, `book-${n}`);
    for (const id of before) assert.ok(openedLessons(progress, lessons).some((l) => l.id === id), `${id} never closes`);
  }
  assert.deepEqual(taught, COURSE.filter((id) => !done.includes(id)), 'every lesson not done is taught once, in order (three-acts in its new place)');
});

test('bookFrom: a shelf card says which lesson a book was written for, or that it is the writer\'s own', () => {
  const lessons = { lessons: [{ id: 'one', title: 'First' }, { id: 'two', title: 'Where and when' }] };
  assert.equal(bookFrom({ lesson: 'two' }, lessons), '📖 Lesson 2: Where and when');
  assert.equal(bookFrom({ own: true }, lessons), '✏️ My own book');
  assert.equal(bookFrom({ own: true, lesson: 'one' }, lessons), '✏️ My own book');
  assert.equal(bookFrom({ lesson: 'gone' }, lessons), '', 'a lesson no longer in the list: no tag');
  assert.equal(bookFrom({}, lessons), '', 'an older book with neither: no tag');
  assert.equal(bookFrom({ lesson: 'one' }, null), '', 'no lesson files: no tag');
});

test('each lesson has two parts: Learn, then Your story', () => {
  const [first, second, third] = lessons;
  const parts = (progress, learned) => lessonParts(progress, lessons, learned).slice(0, 3).map((p) => `${p.learn}/${p.story}`);
  // Nothing done: lesson 1 is next to learn; its story waits; the rest are locked.
  assert.deepEqual(parts({}, []), ['next/open', 'locked/locked', 'locked/locked']);
  // Lesson 1 learned: its story is next.
  assert.deepEqual(parts({}, [first.id]), ['done/next', 'locked/locked', 'locked/locked']);
  // Lesson 1's book finished: both done (even without the Learn sticker), lesson 2 next to learn.
  const after = openLessonAfterFinish({}, lessons, 'b-1');
  assert.deepEqual(parts(after, []), ['done/done', 'next/open', 'locked/locked']);
  // A learned id for a locked lesson doesn't open it.
  assert.deepEqual(parts(after, [third.id]), ['done/done', 'next/open', 'locked/locked']);
  assert.equal(lessonParts(after, lessons, [])[1].lesson, second);
});
