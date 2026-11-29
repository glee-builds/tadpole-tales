// teach.js: "I do, we do, you do" for a lesson, as plain functions (no screen).
//
// The wording is data:
//   data/examples.json  an example's `think`: Tadpole's stops while the story is read (I do),
//                       [{ page, sentence, say }]: `sentence` is one sentence of that page, exactly
//   data/lessons.json   a lesson's `weDo`: a short story written together (we do),
//                       { prompt, story, gap, choices: [{ text, reply }], write, hint, done }
//                       `gap` is where the missing line goes in `story` (0 is before the first line)
// You do is the book itself ("Try it in your book", then "Plan your story").
// The shared story, as it is at the end, is kept on the book (togetherOf, book.js `together`).
// Anything missing or odd is left out, and the lesson works as it did before these parts.
// Nothing here says right or wrong: every choice is fine.

import { splitSentences } from './sentences.js';

const isWords = (value) => typeof value === 'string' && value.trim() !== '';

/**
 * Tadpole's think-aloud stops for an example, in page order, each as
 * { page, sentence, say, start, end } (start and end: where the sentence sits in the page's text).
 * A stop that names no page, no single sentence on that page, or has nothing to say is left out,
 * and so is a second stop on the same page.
 */
export function thinkStops(example) {
  if (!Array.isArray(example?.think) || !Array.isArray(example.pages)) return [];
  const pages = new Set();
  const stops = [];
  for (const stop of example.think) {
    const page = example.pages[stop?.page];
    if (!Number.isInteger(stop?.page) || !page || pages.has(stop.page) || !isWords(stop.say)) continue;
    const found = splitSentences(page.text).filter((s) => s.text === stop.sentence);
    if (found.length !== 1) continue;
    pages.add(stop.page);
    stops.push({ page: stop.page, sentence: stop.sentence, say: stop.say, start: found[0].start, end: found[0].end });
  }
  return stops.sort((a, b) => a.page - b.page);
}

/** The stop on page `index`, or null. */
export const stopOn = (stops, index) => stops.find((stop) => stop.page === index) ?? null;

/**
 * The lesson's shared story, tidied: { prompt, story, gap, choices, write, hint, done },
 * or null when a part the screen needs is missing (then there is no "we do" step).
 * Choices without both words and a reply are left out; it needs at least two.
 */
export function weDoOf(lesson) {
  const w = lesson?.weDo;
  if (!w || !isWords(w.prompt) || !isWords(w.write) || !isWords(w.done)) return null;
  if (!Array.isArray(w.story) || !w.story.length || !w.story.every(isWords)) return null;
  if (!Number.isInteger(w.gap) || w.gap < 0 || w.gap > w.story.length) return null;
  const choices = Array.isArray(w.choices) ? w.choices.filter((c) => isWords(c?.text) && isWords(c?.reply)) : [];
  if (choices.length < 2) return null;
  return { prompt: w.prompt, story: w.story, gap: w.gap, choices, write: w.write, hint: isWords(w.hint) ? w.hint : null, done: w.done };
}

/** The teaching steps a lesson has before the book: 'watch' (I do) and 'together' (we do), in order. */
export function stepsFor(lesson, example) {
  const steps = [];
  if (thinkStops(example).length) steps.push('watch');
  if (weDoOf(lesson)) steps.push('together');
  return steps;
}

/** The step after `step` ('card' is before the first), or null when the next thing is the book. */
export function stepAfter(steps, step) {
  const at = step === 'card' ? -1 : steps.indexOf(step);
  return steps[at + 1] ?? null;
}

/** The step before `step`, or 'card'. */
export function stepBefore(steps, step) {
  const at = steps.indexOf(step);
  return at > 0 ? steps[at - 1] : 'card';
}

/**
 * The shared story's lines to show, as [{ text, kind }]: kind is 'given' (Tadpole's),
 * 'gap' (not picked yet: text is ''), 'picked' (the writer's choice) or 'own' (the writer's
 * own sentence, last, only when it has words).
 */
export function sharedLines(weDo, choice = null, own = '') {
  const lines = weDo.story.map((text) => ({ text, kind: 'given' }));
  lines.splice(weDo.gap, 0, choice ? { text: choice.text, kind: 'picked' } : { text: '', kind: 'gap' });
  if (isWords(own)) lines.push({ text: own.trim(), kind: 'own' });
  return lines;
}

/**
 * What a book keeps of "Let's write together" (its `together`, see book.js): the lesson's id and the
 * story's lines as the end shows them, [{ text, by, picked? }]. Tadpole's lines and the picked one are
 * by 'tadpole' (the picked one also `picked: true`); the writer's own sentence is by 'writer'.
 * A gap (nothing picked yet) is left out.
 */
export function togetherOf(lessonId, lines) {
  return {
    lesson: lessonId,
    lines: lines.filter((line) => line.kind !== 'gap' && isWords(line.text)).map((line) => ({
      text: line.text,
      by: line.kind === 'own' ? 'writer' : 'tadpole',
      ...(line.kind === 'picked' && { picked: true }),
    })),
  };
}
