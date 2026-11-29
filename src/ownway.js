// ownway.js: the writer's own way, for lessons 20 to 24, as plain functions (no screen, no database).
//
// From lesson 20 the help moves from giving ideas to the writer choosing. Two lesson flags in
// data/lessons.json turn it on:
//   "planning": "choose"   "Plan your own way": the story-part tiles (ownWay.planTiles), and the
//                          writer picks which to plan, in any order, or none. A tile opens that
//                          part's one question; the answer is saved in the book's plan as before,
//                          so 💡 Ideas still shows it.
//   "fix": "choose"        At Finish, "Pick one thing to add": a tile for the `move` of each open
//                          lesson before this one; tapping one shows that lesson's job line.
// A lesson's `move` is { emoji, words, job }: a few words for its tile and the job line.
// The questions are the planning list (`planning`) and the extra ones only tiles ask (`planningMore`).
// Nothing here says right or wrong.

import { cardFor, planOf } from './plan.js';
import { openedLessons, tipFor } from './lessons.js';

const isWords = (value) => typeof value === 'string' && value.trim() !== '';

/** Whether the lesson lets the writer pick what to plan. */
export const choosesPlan = (lesson) => lesson?.planning === 'choose';

/** Whether the lesson lets the writer pick the "make it better" move at Finish. */
export const choosesFix = (lesson) => lesson?.fix === 'choose';

/** Every planning question: the fixed list, then the extra ones (an id only once; odd entries left out). */
export function allQuestions(planning, more) {
  const seen = new Set();
  return [...(Array.isArray(planning) ? planning : []), ...(Array.isArray(more) ? more : [])].filter((q) => {
    if (!q || !isWords(q.id) || !isWords(q.question) || seen.has(q.id)) return false;
    seen.add(q.id);
    return true;
  });
}

/**
 * The tiles for "Plan your own way", in `order` (ids): [{ id, icon, label, question, hint, answer }].
 * `answer` is the book's plan answer for it ('' when not planned yet). An id with no question is left out.
 */
export function planTiles(questions, order, book) {
  const plan = planOf(book);
  const ids = Array.isArray(order) && order.length ? order : questions.map((q) => q.id);
  return ids.flatMap((id) => {
    const q = questions.find((one) => one.id === id);
    if (!q) return [];
    const { icon, label } = cardFor(id);
    return [{ id, icon, label, question: q.question, hint: q.hint ?? '', answer: plan[id] ?? '' }];
  });
}

/** The lesson's move as { lesson, emoji, words, job }, or null when it has none (or an odd one). */
export function moveOf(lesson) {
  const move = lesson?.move;
  if (!move || !isWords(move.emoji) || !isWords(move.words) || !isWords(move.job)) return null;
  return { lesson: lesson.id, emoji: move.emoji, words: move.words, job: move.job };
}

/**
 * The moves to pick from at Finish for this book: one for each lesson before the book's own that
 * is open (in `progress`) and has a move, in lesson order. If a tip fires for the book (tipFor) and
 * its lesson has a move, that move comes first, with the tip's job (it fits this book best).
 * [] when the book's lesson does not choose its fix, or no earlier lesson is open.
 */
export function fixMoves(lessons, book, progress) {
  const at = lessons.findIndex((one) => one.id === book?.lesson);
  if (at < 0 || !choosesFix(lessons[at])) return [];
  const open = new Set(openedLessons(progress, lessons).map((one) => one.id));
  const moves = lessons.slice(0, at).filter((one) => open.has(one.id)).map(moveOf).filter(Boolean);
  const tip = tipFor(lessons[at], book, lessons.slice(0, at + 1)); // as the job step's tip (lessonPlan in finish.js)
  const tipped = tip && moves.find((move) => lessons.find((one) => one.id === move.lesson)?.tip === tip);
  if (!tipped) return moves;
  return [{ ...tipped, job: tip.job }, ...moves.filter((move) => move !== tipped)];
}
