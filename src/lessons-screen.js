// lessons-screen.js: the Lessons row on the bookshelf and the two buttons under it, and the three
// screens they open, each a list that scrolls inside itself:
//   📖 Lessons  ✓ 2 done                    | 🔁 ⁽¹⁾   | 🐸            '#lessons': the whole path (src/lesson-path.js);
//      Lesson 3 of 11 · Where and when      | Practice | Books           '#practice' and '#library' (1: practices not done yet)
// The Practice pond is practiceNodes (src/lesson-path.js); Tadpole's books are the example stories
// (tadpoleBooks in src/lesson-screens.js). Without lesson files there is no row, no buttons and no screens.
// Styles: src/lesson-path.css.

import { make, button } from './ui.js';
import { lessonPath, currentLesson } from './lessons.js';
import { lessonPathNodes, practiceNodes } from './lesson-path.js';
import { practiceLessons } from './practice.js';
import { tadpoleBooks } from './lesson-screens.js';

/** What the row says: { line, done } for `progress`, e.g. { line: 'Lesson 3 of 11 · Where and when', done: 2 }. */
export function lessonsSummary(progress, lessons) {
  const done = lessonPath(progress, lessons).filter((step) => step.state === 'done').length;
  const now = currentLesson(progress, lessons);
  const line = now ? `Lesson ${now.number} of ${lessons.length} · ${now.title}` : `All ${lessons.length} lessons done`;
  return { line, done };
}

/** The bookshelf's one Lessons row (a button that opens '#lessons'), or null without lessons. */
export function lessonsRow(data, progress) {
  if (!data?.lessons.length) return null;
  const { line, done } = lessonsSummary(progress, data.lessons);
  const row = button('lessons-row', '', () => { location.hash = 'lessons'; });
  row.append(make('span', 'lessons-row-icon', '📖'));
  const words = row.appendChild(make('span', 'lessons-row-words'));
  const top = words.appendChild(make('span', 'lessons-row-top'));
  top.append(make('span', 'lessons-row-title', 'Lessons'));
  if (done) top.append(make('span', 'lessons-row-done', `✓ ${done} done`));
  words.append(make('span', 'lessons-row-next', line));
  row.append(make('span', 'lessons-row-go', '›'));
  row.setAttribute('aria-label', `Lessons. ${line}.${done ? ` ${done} done.` : ''}`);
  return row;
}

/** How many open practices are not done yet (the "new" on the Practice button). */
export const newPractices = (progress, lessons, practiced = []) =>
  practiceLessons(progress, lessons).filter((lesson) => !practiced.includes(lesson.id)).length;

/**
 * The two buttons beside the Lessons row: 🔁 Practice ('#practice', with a number badge while some
 * open practice is not done) and 🐸 Books, Tadpole's books ('#library'). Null without lessons.
 */
export function shelfLinks(data, progress, practiced) {
  if (!data?.lessons.length) return null;
  const row = make('div', 'shelf-links');
  const fresh = newPractices(progress, data.lessons, practiced);
  const practice = row.appendChild(button('pill shelf-link practice-link', '', () => { location.hash = 'practice'; }));
  practice.append(make('span', 'shelf-link-icon', '🔁'), make('span', 'shelf-link-name', 'Practice'));
  if (fresh) practice.append(make('span', 'shelf-link-new', String(fresh)));
  practice.setAttribute('aria-label', `Practice pond${fresh ? `, ${fresh} new` : ''}`);
  const library = row.appendChild(button('pill shelf-link library-link', '', () => { location.hash = 'library'; }));
  library.append(make('span', 'shelf-link-icon', '🐸'), make('span', 'shelf-link-name', 'Books'));
  library.setAttribute('aria-label', 'Tadpole\'s books');
  for (const one of [practice, library]) one.querySelector('.shelf-link-icon').setAttribute('aria-hidden', 'true');
  return row;
}

/** ← back to the bookshelf, the title, then the list that scrolls inside itself (returned). */
function listScreen(root, title, onBack) {
  const top = root.appendChild(make('div', 'screen-top'));
  const back = button('back', '←', onBack);
  back.setAttribute('aria-label', 'Back to the bookshelf');
  top.append(back, make('h1', 'screen-title', title), make('span', 'top-balance'));
  return root.appendChild(make('div', 'lessons-list'));
}

/**
 * Draw the Lessons screen into `root`: ← back, "Lessons", then the path in a list that scrolls
 * inside itself. The next book's lesson is scrolled into view. Returns false without lessons.
 */
export function showLessons(root, { data, progress, learned, onBack }) {
  if (!data?.lessons.length) return false;
  listScreen(root, 'Lessons', onBack).append(...lessonPathNodes(data, progress, learned));
  return true;
}

/** The Practice pond screen ('#practice'): a practice for each lesson whose story is done. False without lessons. */
export function showPracticePond(root, { data, progress, practiced, onBack }) {
  if (!data?.lessons.length) return false;
  listScreen(root, '🔁 Practice', onBack).append(...practiceNodes(data, progress, practiced));
  return true;
}

/** Tadpole's books ('#library'): the example story of each opened lesson. False without lessons. */
export function showLibrary(root, { data, progress, onBack }) {
  if (!data?.lessons.length) return false;
  const list = listScreen(root, '🐸 Tadpole\'s books', onBack);
  const books = tadpoleBooks(data, progress).slice(1); // without its heading: the title says it
  list.append(...(books.length ? books : [make('p', 'books-note', 'Tadpole\'s books open as the lessons do.')]));
  return true;
}

/** After the screen is on the page: scroll the list so the next book's lesson shows. */
export function showCurrent(root) {
  const list = root.querySelector('.lessons-list');
  const current = root.querySelector('.path-current');
  if (!list || !current) return;
  const below = current.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom;
  if (below > 0) list.scrollTop += below + 8;
}
