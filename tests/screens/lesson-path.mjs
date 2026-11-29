// lesson-path.mjs: the lesson path on the bookshelf (every lesson shown, opened ones ✓, the next
// book's ★, the rest 🔒 "coming next"), and "Open the next lesson" / "Open all lessons" on the
// grown-up page. Runs with the real data/lessons.json. Each tryX returns a problem, or '' when all is well.

import { evaluate, waitFor, settle, HOME, open, tapOn, tapButton, fitProblem, STORE, shot } from './lib.mjs';

const SHOWS = (selector) => `document.querySelector(${JSON.stringify(selector)}) !== null`;
const fresh = async () => { await open('', HOME); await evaluate(`(async () => { ${STORE} await store.startOver(); })()`); };
const setProgress = (progress) => evaluate(`(async () => { ${STORE} await store.setSetting('progress', ${JSON.stringify(progress)}); })()`);
const getProgress = () => evaluate(`(async () => { ${STORE} return await store.getSetting('progress'); })()`);
/** How many lessons the saved progress has open (one `lesson-<id>: true` entry each). */
const openCount = async () => Object.entries((await getProgress()) ?? {}).filter(([key, value]) => key.startsWith('lesson-') && value === true).length;
const lessonIds = async () => (await evaluate(`fetch('data/lessons.json').then((r) => r.json())`)).lessons.map((l) => l.id);
const lessonCount = async () => (await lessonIds()).length;
/** Progress with these lessons done (and so open), in the id form. */
const doneWith = (ids) => Object.fromEntries(ids.flatMap((id) => [[`lesson-${id}`, true], [`done-${id}`, true]]));

/** The tiles as one letter each (d done, c current, l locked), and what each shows. */
const tiles = () => evaluate(`[...document.querySelectorAll('.path-step')].map((t) => ({
  state: ['done', 'current', 'locked'].find((s) => t.classList.contains('path-' + s))?.[0] ?? '?',
  icon: t.querySelector('.path-icon')?.textContent,
  height: t.getBoundingClientRect().height,
  title: t.querySelector('.path-title')?.textContent,
}))`);
const states = async () => (await tiles()).map((t) => t.state).join('');

/** Open the shelf with `progress` and wait for the path. */
async function shelfWith(progress, count) {
  await setProgress(progress);
  return open('', `${HOME} && document.querySelectorAll('.path-step').length === ${count}`);
}

/** The shelf shows every lesson: at the start, part way, and after the last; locked tiles only wiggle. */
export async function tryLessonPath() {
  await fresh();
  const count = await lessonCount();
  if (!await shelfWith({}, count)) return `the shelf does not show all ${count} lessons`;
  await settle();
  const start = await tiles();
  if (await states() !== 'c' + 'l'.repeat(count - 1)) return `at the start the path is "${await states()}", not lesson 1 current and the rest locked`;
  if (start[0].icon !== '★' || start.slice(1).some((t) => t.icon !== '🔒')) return `the icons are ${start.map((t) => t.icon).join(' ')}`;
  if (start.some((t) => t.height < 48)) return 'a lesson tile is under 48px tall';
  if (start.some((t) => !t.title)) return 'a lesson tile has no title';
  if (!await evaluate(`document.querySelector('.path-hint')?.textContent.includes('Finish a book to open the next lesson')`)) return 'no "Finish a book" hint under the path';
  const problem = await fitProblem();
  if (problem) return `the shelf with the path: ${problem}`;
  // With no books yet the first lesson is on the screen, and the books list scrolls to the last one.
  if (await evaluate(`(() => { const list = document.querySelector('.books'); const box = () => list.getBoundingClientRect(); const first = document.querySelector('.path-step').getBoundingClientRect(); if (first.bottom > box().bottom + 0.5) return true; list.scrollTop = list.scrollHeight; const last = [...document.querySelectorAll('.path-step')].pop().getBoundingClientRect(); list.scrollTop = 0; return last.bottom > box().bottom + 0.5; })()`)) return 'with no books, the first lesson tile is not on the screen, or the last cannot be scrolled to';
  await shot('shelf-lesson-path', await evaluate('innerWidth'));

  // A locked tile: a wiggle and the hint, and nothing opens.
  await tapOn('.path-locked', 0);
  if (!await waitFor(`document.querySelector('.path-locked').classList.contains('wiggle')`, 2)) return 'a locked tile did not wiggle';
  if (await evaluate('location.hash') !== '') return `a locked tile opened ${await evaluate('location.hash')}`;
  // The current tile opens its card; Done comes back to the shelf.
  await tapOn('.path-current');
  if (!await waitFor(`document.querySelector('.screen-title')?.textContent === 'Lesson 1' && document.querySelector('.lesson-card') !== null`, 3)) return 'the current tile did not open the Lesson 1 card';
  await tapButton('Done');
  if (!await waitFor(`${SHOWS('.path-step')} && !document.querySelector('.shelf').hidden`, 3)) return 'Done did not go back to the shelf';

  // Part way: two done (✓), lesson 3 current; a done tile opens its card.
  const ids = await lessonIds();
  if (!await shelfWith(doneWith(ids.slice(0, 2)), count)) return 'the path did not draw with 3 lessons open';
  if (await states() !== 'ddc' + 'l'.repeat(count - 3)) return `with 3 open the path is "${await states()}"`;
  if ((await tiles())[0].icon !== '✓') return 'a done lesson has no ✓';
  await tapOn('.path-done', 1);
  if (!await waitFor(`document.querySelector('.screen-title')?.textContent === 'Lesson 2'`, 3)) return 'a done tile did not open its card';

  // After the last lesson: every tile ✓, no hint.
  if (!await shelfWith(doneWith(ids), count)) return 'the path did not draw after the last lesson';
  if (await states() !== 'd'.repeat(count)) return `after the last lesson the path is "${await states()}"`;
  if (await evaluate(SHOWS('.path-hint'))) return 'the "Finish a book" hint shows with nothing locked';
  const after = await fitProblem();
  return after ? `the shelf after the last lesson: ${after}` : '';
}

/** The grown-up page opens the next lesson, then all of them; the shelf shows it. */
export async function tryOpenLessonsAhead() {
  await fresh();
  const count = await lessonCount();
  if (!await open('#grown-ups', `document.querySelector('.gu-lesson-where')?.textContent.startsWith('Open: 1 of ${count}')`)) return 'the grown-up page does not say 1 lesson is open';
  await tapButton('Open the next lesson');
  if (!await waitFor(`document.querySelector('.gu-lesson-where').textContent.startsWith('Open: 2 of ${count}')`, 3)) return 'Open the next lesson did not open lesson 2';
  if (await openCount() !== 2) return `the saved progress is ${JSON.stringify(await getProgress())}`;
  await tapButton('Open all lessons');
  if (!await waitFor(SHOWS('.gu-lessons .gu-confirm:not([hidden])'), 3)) return 'Open all lessons did not ask first';
  await tapButton('Yes, open all');
  if (!await waitFor(`document.querySelector('.gu-lesson-where').textContent.startsWith('Open: ${count} of ${count}')`, 3)) return 'Open all did not open every lesson';
  if (await openCount() !== count) return `after Open all the saved progress is ${JSON.stringify(await getProgress())}`;
  if (await evaluate(`[...document.querySelectorAll('.gu-lessons button')].some((b) => b.offsetParent !== null)`)) return 'the open buttons still show with every lesson open';
  if (!await open('', `${HOME} && document.querySelectorAll('.path-step').length === ${count}`)) return 'the shelf did not draw the path';
  if (await states() !== 'd'.repeat(count - 1) + 'c') return `after Open all the shelf path is "${await states()}"`;
  if (await evaluate(`document.querySelectorAll('.example-card').length`) < 1) return 'the second shelf is gone';
  return '';
}
