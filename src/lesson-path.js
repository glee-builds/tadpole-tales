// lesson-path.js: the lesson path on the Lessons screen (src/lessons-screen.js), and its part of the grown-up page.
//
// The Lessons screen shows every lesson, so the writer can see what is coming:
//   ✓ an opened lesson     tap to read its card again
//   ★ the current lesson   the one the next book teaches; tap to read its card
//   🔒 a lesson to come     tap: a small wiggle and "Finish a book to open the next lesson."
// Each tile also shows the lesson's two parts as two small pads, 🐸 Learn and ✏️ Story (lessonParts):
// ✓ done (each gave a sticker), ★ the one to do next, and nothing yet for the rest.
// Lessons with a `unit` (a name, or a number shown as "Unit 2") are grouped under a heading per unit.
// Which lesson is which comes from lessonPath (src/lessons.js). Styles: src/lesson-path.css.

import { make, button } from './ui.js';
import { lessonPath, lessonParts, currentLesson, openNextLesson, openAllLessons } from './lessons.js';
import { practiceLessons } from './practice.js';

const HINT = '🔒 Finish a book to open the next lesson.';
const ICONS = { done: '✓', current: '★', locked: '🔒' };
const SAYS = { done: 'open', current: 'next book', locked: 'coming next' }; // for a screen reader
export const PARTS = [['learn', '🐸', 'Learn'], ['story', '✏️', 'Story']]; // a lesson's two parts, in order
const PART_MARKS = { done: '✓', next: '★' };
const PART_SAYS = { done: 'done', next: 'next', open: 'not yet', locked: 'not yet' };

/** Play the "not yet" wiggle on `node` (styles in src/stickers.css), even if it just played. */
function wiggle(node) {
  node.classList.remove('wiggle');
  void node.offsetWidth;
  node.classList.add('wiggle');
}

/** A lesson's unit heading: its `unit` name, "Unit 2" for a number, or '' for none. */
export const unitName = (lesson) => (typeof lesson.unit === 'number' ? `Unit ${lesson.unit}` : typeof lesson.unit === 'string' ? lesson.unit.trim() : '');

/** The steps in runs that share a unit, in order: [{ unit, steps }]. Without units, one run with unit ''. */
export function byUnit(steps) {
  const runs = [];
  for (const step of steps) {
    const unit = unitName(step.lesson);
    const last = runs[runs.length - 1];
    if (last && last.unit === unit) last.steps.push(step);
    else runs.push({ unit, steps: [step] });
  }
  return runs;
}

/**
 * The path for the Lessons screen's grid: one section with a tile per lesson (none without lessons),
 * grouped by unit when the lessons have units. `data` is from loadLessonData(); `progress` the saved lesson progress;
 * `learned` the lessons whose Learn part gave its sticker (the gifts setting's `lessons`).
 */
export function lessonPathNodes(data, progress, learned = []) {
  const parts = lessonParts(progress, data.lessons, learned);
  const steps = lessonPath(progress, data.lessons).map((step, i) => ({ ...step, parts: parts[i] }));
  if (!steps.length) return [];
  const section = make('section', 'lesson-path');
  section.setAttribute('aria-label', 'Lessons');
  const hint = make('p', 'path-hint');
  hint.setAttribute('role', 'status');
  for (const run of byUnit(steps)) {
    if (run.unit) section.append(make('h2', 'path-heading', run.unit));
    const list = section.appendChild(make('ol', 'path-list'));
    for (const step of run.steps) list.append(pathTile(step, hint));
  }
  if (steps.some((step) => step.state === 'locked')) {
    hint.textContent = HINT;
    section.append(hint);
  }
  return [section];
}

/** One lesson's tile: open ones open their card (and come back to the Lessons screen), locked ones wiggle. */
function pathTile({ lesson, state, parts }, hint) {
  const item = make('li', 'path-item');
  const tile = item.appendChild(button(`path-step path-${state}`, ''));
  const head = tile.appendChild(make('span', 'path-head'));
  head.append(make('span', 'path-icon', ICONS[state]));
  const words = head.appendChild(make('span', 'path-words'));
  words.append(make('span', 'path-number', state === 'current' ? `Lesson ${lesson.number} · Next` : `Lesson ${lesson.number}`), make('span', 'path-title', lesson.title));
  let said = `Lesson ${lesson.number}: ${lesson.title}, ${SAYS[state]}`;
  if (state !== 'locked') { // the two parts, each with its mark
    const pads = tile.appendChild(make('span', 'path-pads'));
    for (const [part, icon, name] of PARTS) {
      const now = parts[part];
      const pad = pads.appendChild(make('span', `path-pad pad-${now}`));
      pad.append(make('span', 'pad-icon', icon), make('span', 'pad-name', name));
      if (PART_MARKS[now]) pad.append(make('span', 'pad-mark', PART_MARKS[now]));
      said += `. ${name}: ${PART_SAYS[now]}`;
    }
  }
  tile.setAttribute('aria-label', said);
  if (state === 'locked') {
    tile.setAttribute('aria-disabled', 'true');
    tile.addEventListener('click', () => {
      wiggle(tile);
      hint.textContent = ''; // said again, so a screen reader hears it on every tap
      hint.textContent = HINT;
      wiggle(hint);
    });
  } else {
    tile.addEventListener('click', () => { location.hash = `lesson/-/${lesson.id}/shelf`; }); // 'shelf': Done comes back to #lessons
  }
  return item;
}

// ---------- The Practice pond ----------

/**
 * The Practice pond, under the path: a tile for each lesson whose story is done (practiceLessons),
 * opening '#practice/<id>'; ✓ on one already practiced (its sticker given; `practiced` is the gifts
 * setting's `practice`). With some lessons not done, a line says how more open.
 */
export function practiceNodes(data, progress, practiced = []) {
  const open = practiceLessons(progress, data.lessons);
  const section = make('section', 'lesson-path practice-pond');
  section.setAttribute('aria-label', 'Practice pond');
  section.append(make('h2', 'path-heading', '🔁 Practice pond'));
  if (open.length) {
    const list = section.appendChild(make('ol', 'path-list'));
    for (const lesson of open) {
      const done = practiced.includes(lesson.id);
      const tile = list.appendChild(make('li', 'path-item')).appendChild(button(`path-step practice-tile${done ? ' practice-done' : ''}`, ''));
      const head = tile.appendChild(make('span', 'path-head'));
      head.append(make('span', 'path-icon', done ? '✓' : '🔁'));
      const words = head.appendChild(make('span', 'path-words'));
      words.append(make('span', 'path-number', `Lesson ${lesson.number}`), make('span', 'path-title', lesson.title));
      tile.setAttribute('aria-label', `Practice lesson ${lesson.number}: ${lesson.title}${done ? ', done' : ''}`);
      tile.addEventListener('click', () => { location.hash = `practice/${lesson.id}`; });
    }
  }
  if (open.length < data.lessons.length) section.append(make('p', 'path-hint', open.length ? '🔁 Write a lesson\'s story to open its practice.' : '🔁 Write your first lesson\'s story to open a practice here.'));
  return [section];
}

// ---------- The grown-up page ----------

/**
 * The grown-up page's Lessons section: how far the path is, "Open the next lesson" and
 * "Open all lessons…". `store` has getSetting and setSetting (src/store.js), `load` is
 * loadLessonData, and `askFirst` is the grown-up page's ask-twice button.
 * Returns { read }, which shows the saved progress again (after a restore or start over).
 */
export function drawLessonOpener(root, { store, load, askFirst }) {
  const box = root.appendChild(make('div', 'gu-lessons'));
  box.append(
    make('h2', '', 'Lessons'),
    make('p', 'gu-note', 'A new lesson opens each time the writer finishes a book. You can open lessons ahead here. The next new book teaches the earliest lesson not done yet. An open lesson stays open.'),
  );
  const where = box.appendChild(make('p', 'gu-note gu-lesson-where'));
  const next = box.appendChild(button('pill plain-button', 'Open the next lesson', () => change(openNextLesson, 'The next lesson is open.')));
  const all = box.appendChild(make('div'));
  const said = box.appendChild(make('p', 'gu-note'));
  said.setAttribute('role', 'status');
  let lessons = null;

  async function change(open, done) {
    next.disabled = true;
    try {
      await store.setSetting('progress', open(await store.getSetting('progress'), lessons));
      said.textContent = `✓ ${done}`;
    } catch {
      said.textContent = '⚠ Couldn\'t open it. Try again.';
    }
    await read();
  }

  async function read() {
    const data = await load();
    lessons = data?.lessons ?? null;
    let progress;
    try { progress = await store.getSetting('progress'); } catch { progress = undefined; }
    if (!lessons) {
      where.textContent = 'The lessons couldn\'t be loaded on this device.';
      next.hidden = true;
      all.replaceChildren();
      return;
    }
    const path = lessonPath(progress, lessons);
    const open = path.filter((step) => step.state !== 'locked').length;
    const now = currentLesson(progress, lessons);
    where.textContent = now
      ? `Open: ${open} of ${lessons.length} lessons. The next new book teaches Lesson ${now.number}, ${now.title}.`
      : `Every lesson is done. A new book asks which lesson to keep in mind.`;
    const more = path.some((step) => step.state === 'locked');
    next.hidden = !more;
    next.disabled = false;
    all.replaceChildren(...(more ? [askFirst(
      'Open all lessons…',
      `This opens all ${lessons.length} lessons. The next new book teaches Lesson ${currentLesson(openAllLessons(progress, lessons), lessons)?.number}. Only Start over closes them again.`,
      'Yes, open all',
      () => change(openAllLessons, 'Every lesson is open.'),
    )] : []));
  }

  read();
  return { read };
}
