// lessons.js: the lesson path as plain functions (no screen, no database).
//
// `lessons` is the list from data/lessons.json (in order). A book is as in book.js.
// Progress is saved by store.js as plain entries (a name set to a number or
// true/false). A lesson is known by its id, never by its place in the list, so
// lessons can be added or moved without changing what the writer has opened:
//   lesson-<id>: true   the lesson is open: the writer can read its card again
//                       and its tip can fire.
//   done-<id>: true     the lesson is done: a book was finished while it was the
//                       current lesson, or a grown-up opened the one after it.
//                       A done lesson is always open too.
//   lastFinished        a number made from the id of the book finished last, so
//                       finishing the same book twice opens only one lesson.
// The current lesson (the one the next book teaches) is the first lesson in list
// order that is not done, and it counts as open. When every lesson is done there
// is none, and a new book asks which lesson to keep in mind (pickOptions). If new
// lessons are put in before ones already done, the first of them becomes current,
// so the gaps are taught first. Nothing open ever closes.
//
// Before 2026-11-29 progress was one number, `lessonsOpened` (lessons 1 to N open,
// lesson N current, one more than the last when all were done). It is still read,
// from this device or an old backup, as the first N lessons of COUNTED_ORDER.
// Every change saved from here on is in the id form, without it.
// Nothing here says right or wrong: a tap only lights up a place.

import { splitSentences } from './sentences.js';

// messages.noLessonYet (data/lessons.json) is not shown anywhere yet; it is kept for a later phase.

/**
 * The lesson ids in the order `lessonsOpened` counted them (the 8 lessons as they
 * were on 2026-11-29). Never change this list: an old count always means these
 * lessons, wherever they are in data/lessons.json now.
 */
export const COUNTED_ORDER = Object.freeze([
  'beginning-middle-end', 'wants-something', 'gets-in-the-way', 'three-acts',
  'senses', 'talking', 'show-feelings', 'change-ending',
]);

const OPEN = 'lesson-';
const DONE = 'done-';

/** The open and done lesson ids in a progress (in either form), as two Sets. */
function readIds(progress) {
  const open = new Set();
  const done = new Set();
  const count = Math.floor(progress?.lessonsOpened);
  if (Number.isFinite(count)) { // the old form: the first `count` lessons open, all but the last of them done
    const n = Math.min(Math.max(count, 1), COUNTED_ORDER.length + 1);
    COUNTED_ORDER.slice(0, n).forEach((id) => open.add(id));
    COUNTED_ORDER.slice(0, n - 1).forEach((id) => done.add(id));
  }
  for (const [key, value] of Object.entries(progress ?? {})) {
    if (value !== true) continue;
    if (key.startsWith(OPEN)) open.add(key.slice(OPEN.length));
    if (key.startsWith(DONE)) {
      done.add(key.slice(DONE.length));
      open.add(key.slice(DONE.length));
    }
  }
  return { open, done };
}

/** A copy of `progress` with its lesson entries made from these ids (and no old `lessonsOpened`). */
function withIds(progress, { open, done }) {
  const next = {};
  for (const [key, value] of Object.entries(progress ?? {})) {
    if (key !== 'lessonsOpened' && !key.startsWith(OPEN) && !key.startsWith(DONE)) next[key] = value;
  }
  for (const id of open) next[OPEN + id] = true;
  for (const id of done) next[DONE + id] = true;
  return next;
}

const firstNotDone = (done, lessons) => lessons.find((lesson) => !done.has(lesson.id)) ?? null;

/** The progress in the id form (an old `lessonsOpened` turned into ids). Other entries are kept. */
export const progressByIds = (progress) => withIds(progress, readIds(progress));

/** A number for a book id (a progress entry can't hold text). Two ids sharing one is very unlikely. */
const idNumber = (id) => [...String(id)].reduce((sum, ch) => (Math.imul(sum, 31) + ch.charCodeAt(0)) | 0, 7);

/** The lesson for the next book, or null when every lesson is done (then the writer picks, see pickOptions). */
export const currentLesson = (progress, lessons) => firstNotDone(readIds(progress).done, lessons);

/**
 * The progress with the current lesson done and the next one (the new current
 * lesson) open. With no current lesson it only turns the old form into ids.
 */
function finishCurrent(progress, lessons) {
  const ids = readIds(progress);
  const now = firstNotDone(ids.done, lessons);
  if (now) {
    ids.open.add(now.id);
    ids.done.add(now.id);
    const next = firstNotDone(ids.done, lessons);
    if (next) ids.open.add(next.id);
  }
  return withIds(progress, ids);
}

/**
 * The progress after `bookId` is finished: the current lesson is done and the next
 * one opens. Calling it again for the same book gives the same progress. Without a
 * bookId it always opens one.
 */
export function openLessonAfterFinish(progress, lessons, bookId) {
  if (bookId !== undefined && progress?.lastFinished === idNumber(bookId)) return { ...progress };
  const next = finishCurrent(progress, lessons);
  if (bookId !== undefined) next.lastFinished = idNumber(bookId);
  return next;
}

/**
 * This device's progress with a backup's added (restore): a lesson open or done in
 * either stays so, so moving to a new device never closes a lesson, and the
 * device's own `lastFinished` is kept unless it has none. Other entries: the
 * device's, else the backup's. Either may be undefined, or in the old form.
 */
export function mergeProgress(device = {}, backup = {}) {
  const mine = readIds(device);
  const theirs = readIds(backup);
  const merged = withIds({ ...backup, ...device }, {
    open: new Set([...mine.open, ...theirs.open]),
    done: new Set([...mine.done, ...theirs.done]),
  });
  if (device.lastFinished === undefined && backup.lastFinished !== undefined) merged.lastFinished = backup.lastFinished;
  return merged;
}

/** The lessons the writer can reread, in order: the open ones and the current one. */
export function openedLessons(progress, lessons) {
  const { open, done } = readIds(progress);
  const now = firstNotDone(done, lessons);
  return lessons.filter((lesson) => open.has(lesson.id) || lesson === now);
}

/**
 * Every lesson, in order, as { lesson, state } for the path on the shelf. state is
 * 'current' (the lesson for the next book), 'done' (open, and not the current one)
 * or 'locked' (not open yet). When every lesson is done every one is 'done'.
 */
export function lessonPath(progress, lessons) {
  const { open, done } = readIds(progress);
  const now = firstNotDone(done, lessons);
  return lessons.map((lesson) => ({ lesson, state: lesson === now ? 'current' : open.has(lesson.id) ? 'done' : 'locked' }));
}

/**
 * Each lesson's two parts, for the Lessons screen and the lesson card: 🐸 Learn (Watch Tadpole and
 * Let's write together) and ✏️ Your story (the lesson's book). `learned` holds the lessons whose
 * Learn part gave its sticker (the gifts setting's `lessons`, src/gifts.js); a lesson whose book is
 * done counts as learned too (books finished before the parts were split). Each part is
 * 'done', 'next' (the one to do now), 'open' (can be done, not the next one) or 'locked'.
 * Returns [{ lesson, learn, story }] in lesson order.
 */
export function lessonParts(progress, lessons, learned = []) {
  const { open, done } = readIds(progress);
  const now = firstNotDone(done, lessons);
  return lessons.map((lesson) => {
    if (lesson !== now && !open.has(lesson.id)) return { lesson, learn: 'locked', story: 'locked' };
    const story = done.has(lesson.id);
    const learn = story || learned.includes(lesson.id);
    const isNow = lesson === now;
    return {
      lesson,
      learn: learn ? 'done' : isNow ? 'next' : 'open',
      story: story ? 'done' : isNow && learn ? 'next' : 'open',
    };
  });
}

/**
 * The progress with one more lesson open (the grown-up page's "Open the next lesson"):
 * the current lesson is done and the next one is current. It stops while one lesson
 * is still current (finishing its book ends the path as usual), never closes a
 * lesson and keeps lastFinished.
 */
export function openNextLesson(progress, lessons) {
  const { done } = readIds(progress);
  const left = lessons.filter((lesson) => !done.has(lesson.id));
  return left.length > 1 ? finishCurrent(progress, lessons) : progressByIds(progress);
}

/**
 * The progress with every lesson open (the grown-up page's "Open all lessons"):
 * every lesson done but the last one not done yet, which is current. Never closes
 * a lesson and keeps lastFinished.
 */
export function openAllLessons(progress, lessons) {
  const ids = readIds(progress);
  const left = lessons.filter((lesson) => !ids.done.has(lesson.id));
  for (const lesson of lessons) ids.open.add(lesson.id);
  for (const lesson of left.slice(0, -1)) ids.done.add(lesson.id);
  return withIds(progress, ids);
}

/**
 * After the last lesson (every lesson opened, none current) a new book first asks which
 * lesson to keep in mind: the opened lessons to choose from, or [] when no pick is asked for.
 */
export const pickOptions = (progress, lessons) => (lessons.length && !currentLesson(progress, lessons) ? openedLessons(progress, lessons) : []);

/** The book with the picked lesson id as its `lesson`, or with none (a null id, or an id not in `options`). */
export function withPickedLesson(book, id, options) {
  const { lesson, ...rest } = book;
  return options.some((l) => l.id === id) ? { ...rest, lesson: id } : rest;
}

const hasWords = (page) => page.text.trim() !== '';

/**
 * What the self-check asks: { kind, prompt, secondPrompt, notYet, notYetOffer, pages },
 * where `pages` are the (0-based) pages with words, or null when it can't be done
 * (fewer than two pages with words for "two-pages", no words at all for "sentence").
 */
export function selfCheckFor(lesson, book) {
  const check = lesson?.selfCheck;
  const pages = book.pages.flatMap((page, i) => (hasWords(page) ? [i] : []));
  if (check?.kind === 'two-pages' && pages.length >= 2) return { ...check, pages };
  if (check?.kind === 'sentence' && pages.length >= 1) return { ...check, pages };
  return null;
}

const TIPS = {
  // "and then" three or more times in the whole book (a phrase never runs across two pages).
  'and-then': (book) => book.pages.reduce((n, page) => n + (page.text.match(/\band\s+then\b/gi) ?? []).length, 0) >= 3,
  // No speech marks and none of the speaking words anywhere (a book with no words at all gets no tip).
  'no-talking': (book) => {
    const all = book.pages.map((page) => page.text).join(' ');
    return all.trim() !== '' && !/["\u201C\u201D]|\b(said|says|tells?|told|asked|asks|replied|cried|laughed|shouted|yelled|whispered|called)\b/i.test(all);
  },
  // The last page with words says it was a dream ("it was a dream", "it was all/just/only a dream") or "(and) then ... woke up" (up to 3 words between).
  'dream-ending': (book) => {
    const last = book.pages.filter(hasWords).pop()?.text ?? '';
    return /\bit\s+was\s+(?:(?:(?:all|just|only)\s+)+(?:a\s+)?|a\s+)dream\b|\bthen\s+(?:\w+\s+){0,3}woke\s+up\b/i.test(last);
  },
  'under-three-pages': (book) => book.pages.filter(hasWords).length < 3,
  // "went" three or more times in the whole book (any case, whole words only: not "wentworth").
  went: (book) => book.pages.reduce((n, page) => n + (page.text.match(/\bwent\b/gi) ?? []).length, 0) >= 3,
};

/**
 * The one tip that fires, as { check, job }, or null. Only tips of lessons
 * already opened count (and `lesson`, the book's lesson, must be one of them);
 * if two fire, the newest lesson's wins.
 */
export function tipFor(lesson, book, openedList) {
  if (!openedList.some((l) => l.id === lesson?.id)) return null;
  return [...openedList].reverse().map((l) => l.tip).find((tip) => tip && TIPS[tip.check]?.(book)) ?? null;
}

/** The job after the self-check: the tip's if one fired, else the lesson's. */
export const jobFor = (lesson, book, openedList) => tipFor(lesson, book, openedList)?.job ?? lesson.job;

/** The kind message, with {page} filled from the first tapped page (0-based in, 1-based out). */
export function praiseFor(lesson, tapped) {
  const first = [].concat(tapped)[0];
  return Number.isInteger(first) ? lesson.praise.replace('{page}', first + 1) : null;
}

/** The tappable sentences on a page: [{ start, end, text }]. */
export const sentencesOf = (book, pageIndex) => splitSentences(book.pages[pageIndex]?.text);

/**
 * Whether a tap is on the place an example story points to: a page tap is
 * { page } and a sentence tap is { page, text }. Only lights the place up.
 */
export function checkFind(example, tap) {
  const find = example.find;
  if (tap?.page !== find.page) return false;
  return find.kind === 'page' || tap.text === find.sentence;
}

/** Where a book came from, for its shelf card: "📖 Lesson 3: Where and when", "✏️ My own book", or '' (an older book with neither). */
export function bookFrom(book, lessons) {
  if (book.own) return '✏️ My own book';
  const at = book.lesson ? (lessons?.lessons ?? []).findIndex((one) => one.id === book.lesson) : -1;
  return at >= 0 ? `📖 Lesson ${at + 1}: ${lessons.lessons[at].title}` : '';
}
