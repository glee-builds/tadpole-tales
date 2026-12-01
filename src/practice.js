// practice.js: the Practice pond as plain functions (drawn by src/practice-screen.js).
//
// Each lesson gets a practice once its story is done (Part 2, src/lessons.js lessonParts), so
// practices open one by one as the writer goes. A practice is three quick taps on ideas already
// learned, and never right or wrong: any tap shows where the idea is, then on to the next.
//   1. Which one?   the lesson's Before and After sentences; a tap shows the After ("✨ This one").
//   2. Find it      Tadpole's example story for the lesson, with its "Find it" prompt.
//   3. Which one?   the same for an earlier done lesson, so older ideas come back (the spiral).
//                   The first lesson's practice has no earlier lesson, so it has two rounds.
// The first time a practice is finished it gives a sticker (src/gifts.js, `practice`).

import { lessonParts } from './lessons.js';

/** The lessons with a practice open: those whose story is done, in lesson order. */
export const practiceLessons = (progress, lessons) =>
  lessonParts(progress, lessons).filter((part) => part.story === 'done').map((part) => part.lesson);

/** A "Which one?" round for `lesson`: its two sentences, the After first on odd lesson numbers. */
function pickRound(lesson) {
  const cards = [{ text: lesson.before, best: false }, { text: lesson.after, best: true }];
  if (lesson.number % 2) cards.reverse();
  return { kind: 'pick', lesson, cards };
}

/**
 * The rounds of `lesson`'s practice. `open` is practiceLessons(...); the earlier lesson is the
 * nearest done one before this lesson. A round whose data is missing is left out.
 */
export function practiceRounds(lesson, open, examples) {
  const rounds = [];
  if (lesson.before && lesson.after) rounds.push(pickRound(lesson));
  const example = (examples ?? []).find((one) => one.lesson === lesson.id);
  if (example?.find && example.pages?.length) rounds.push({ kind: 'find', lesson, example });
  const earlier = open.filter((one) => one.number < lesson.number && one.before && one.after).pop();
  if (earlier) rounds.push(pickRound(earlier));
  return rounds;
}
