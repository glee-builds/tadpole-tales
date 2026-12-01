// lessons-screen.js: the Lessons row on the bookshelf, and the Lessons screen it opens ('#lessons').
//
// The bookshelf keeps to the writer's own books: lessons take one row there,
//   📖 Lessons  ✓ 2 done
//      Lesson 3 of 11 · Where and when                  ›
// and the whole path (src/lesson-path.js) and "Tadpole's books" (the example stories,
// tadpoleBooks in src/lesson-screens.js) are on the Lessons screen, which scrolls inside its list.
// Without lesson files there is no row and no screen. Styles: src/lesson-path.css.

import { make, button } from './ui.js';
import { lessonPath, currentLesson } from './lessons.js';
import { lessonPathNodes, practiceNodes } from './lesson-path.js';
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

/**
 * Draw the Lessons screen into `root`: ← back, "Lessons", then the path and "Tadpole's books" in a
 * list that scrolls inside itself. The next book's lesson is scrolled into view. Returns false without lessons.
 */
export function showLessons(root, { data, progress, learned, practiced, onBack }) {
  if (!data?.lessons.length) return false;
  const top = root.appendChild(make('div', 'screen-top'));
  const back = button('back', '←', onBack);
  back.setAttribute('aria-label', 'Back to the bookshelf');
  top.append(back, make('h1', 'screen-title', 'Lessons'), make('span', 'top-balance'));
  const list = root.appendChild(make('div', 'lessons-list'));
  list.append(...lessonPathNodes(data, progress, learned), ...practiceNodes(data, progress, practiced), ...tadpoleBooks(data, progress));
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
