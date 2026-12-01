// lesson-path.mjs: the bookshelf's one Lessons row, the Lessons screen it opens (every lesson shown,
// opened ones ✓, the next book's ★, the rest 🔒 "coming next"), the 🔁 Practice and 🐸 Tadpole's books
// buttons under it and the screens they open, "Open the next
// lesson" / "Open all lessons" on the grown-up page, and a shelf that does not scroll with 0 or 4 books.
// Runs with the real data/lessons.json. Each tryX returns a problem, or '' when all is well.

import { evaluate, waitFor, settle, HOME, LESSONS, open, tapOn, tapButton, fitProblem, shelfScrollProblem, STORE, shot } from './lib.mjs';

const POND = 'document.querySelector(".pond-screen .practice-pond") !== null';
const LIBRARY = 'document.querySelector(".library-screen .lessons-list") !== null';
const SHOWS = (selector) => `document.querySelector(${JSON.stringify(selector)}) !== null`;
const fresh = async () => { await open('', HOME); await evaluate(`(async () => { ${STORE} await store.startOver(); })()`); };
const setProgress = (progress) => evaluate(`(async () => { ${STORE} await store.setSetting('progress', ${JSON.stringify(progress)}); })()`);
const getProgress = () => evaluate(`(async () => { ${STORE} return await store.getSetting('progress'); })()`);
/** How many lessons the saved progress has open (one `lesson-<id>: true` entry each). */
const openCount = async () => Object.entries((await getProgress()) ?? {}).filter(([key, value]) => key.startsWith('lesson-') && value === true).length;
const lessonList = async () => (await evaluate(`fetch('data/lessons.json').then((r) => r.json())`)).lessons;
const lessonCount = async () => (await lessonList()).length;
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

/** The shelf's Lessons row: { title, next, done, height }, or null when there is none. */
const row = () => evaluate(`(() => {
  const row = document.querySelector('.shelf .lessons-row');
  return row && {
    title: row.querySelector('.lessons-row-title')?.textContent,
    next: row.querySelector('.lessons-row-next')?.textContent,
    done: row.querySelector('.lessons-row-done')?.textContent ?? '',
    height: row.getBoundingClientRect().height,
  };
})()`);

/** Open the Lessons screen with `progress` and wait for the path. */
async function pondWith(progress) {
  await setProgress(progress);
  return open('#practice', POND);
}
async function lessonsWith(progress, count) {
  await setProgress(progress);
  return open('#lessons', `${LESSONS} && document.querySelectorAll('.path-step').length === ${count}`);
}

/**
 * The shelf has one Lessons row, which opens the Lessons screen, and under it 🔁 Practice and
 * 🐸 Tadpole's books. The Lessons screen shows every lesson (at the start, part way, and after
 * the last); locked tiles only wiggle. Tadpole's books has its own screen.
 */
export async function tryLessonPath() {
  await fresh();
  const lessons = await lessonList();
  const count = lessons.length;
  const ids = lessons.map((lesson) => lesson.id);

  // The shelf: one row, and no tiles or example books.
  if (!await open('', `${HOME} && document.querySelector('.shelf .lessons-row') !== null`)) return 'the shelf has no Lessons row';
  const first = await row();
  if (first.title !== 'Lessons' || first.next !== `Lesson 1 of ${count} · ${lessons[0].title}` || first.done) return `the Lessons row says ${JSON.stringify(first)}`;
  if (first.height < 48) return 'the Lessons row is under 48px tall';
  if (await evaluate(SHOWS('.shelf .path-step, .shelf .example-card'))) return 'the shelf still shows lesson tiles or Tadpole\'s books';
  // The two buttons beside the row: 48px tall, no "new" badge before any practice is open.
  const links = await evaluate(`[...document.querySelectorAll('.shelf .shelf-link')].map((b) => ({ text: b.textContent, height: b.getBoundingClientRect().height }))`);
  if (links.length !== 2 || !links[0].text.includes('Practice') || !links[1].text.includes('Books')) return `the buttons under the Lessons row are ${JSON.stringify(links)}`;
  if (links.some((one) => one.height < 48)) return 'a button under the Lessons row is under 48px tall';
  if (await evaluate(SHOWS('.shelf-link-new'))) return 'the Practice button says "new" before any practice is open';
  // Tadpole's books: its own screen, lesson 1's story, and ← back to the shelf; the story's Close comes back to it.
  await tapOn('.library-link');
  if (!await waitFor(`location.hash === '#library' && ${LIBRARY} && document.querySelectorAll('.library-screen .example-card').length === 1`, 3)) return 'Tadpole\'s books did not open its screen with lesson 1\'s story';
  if (await evaluate(`document.querySelector('.library-screen .screen-title')?.textContent`) !== '🐸 Tadpole\'s books') return 'Tadpole\'s books has no title';
  await settle();
  const fit = await fitProblem();
  if (fit) return `Tadpole's books: ${fit}`;
  await shot('tadpole-books', await evaluate('innerWidth'));
  await tapOn('.library-screen .book-open');
  if (!await waitFor(`location.hash.startsWith('#example/')`, 3)) return 'a book in Tadpole\'s books did not open';
  await waitFor(SHOWS('[aria-label="Close the book"]'), 3);
  await tapOn('[aria-label="Close the book"]');
  if (!await waitFor(`location.hash === '#library' && ${LIBRARY}`, 3)) return 'Close on a book from Tadpole\'s books did not go back there';
  await tapOn('.library-screen .back');
  if (!await waitFor(`location.hash === '' && ${HOME}`, 3)) return '← on Tadpole\'s books did not go back to the shelf';
  await tapOn('.lessons-row');
  if (!await waitFor(`location.hash === '#lessons' && ${LESSONS} && document.querySelectorAll('.path-step').length === ${count}`, 3)) return `the Lessons row did not open the Lessons screen with all ${count} lessons`;
  await settle();

  const start = await tiles();
  if (await states() !== 'c' + 'l'.repeat(count - 1)) return `at the start the path is "${await states()}", not lesson 1 current and the rest locked`;
  if (start[0].icon !== '★' || start.slice(1).some((t) => t.icon !== '🔒')) return `the icons are ${start.map((t) => t.icon).join(' ')}`;
  if (start.some((t) => t.height < 48)) return 'a lesson tile is under 48px tall';
  if (start.some((t) => !t.title)) return 'a lesson tile has no title';
  if (!await evaluate(`document.querySelector('.path-hint')?.textContent.includes('Finish a book to open the next lesson')`)) return 'no "Finish a book" hint under the path';
  if (!await evaluate(`document.querySelector('.lessons-screen .back') !== null && document.querySelector('.lessons-screen .screen-title')?.textContent === 'Lessons'`)) return 'the Lessons screen lacks ← or its title';
  const problem = await fitProblem();
  if (problem) return `the Lessons screen: ${problem}`;
  // The first lesson is on the screen; the list scrolls to the last card, and the ← stays put.
  if (await evaluate(`(() => {
    const list = document.querySelector('.lessons-list');
    const box = () => list.getBoundingClientRect();
    if (document.querySelector('.path-step').getBoundingClientRect().bottom > box().bottom + 0.5) return true;
    const back = document.querySelector('.back').getBoundingClientRect().top;
    list.scrollTop = list.scrollHeight;
    const last = [...document.querySelectorAll('.path-step')].pop().getBoundingClientRect();
    const moved = document.querySelector('.back').getBoundingClientRect().top !== back;
    list.scrollTop = 0;
    return moved || last.bottom > box().bottom + 0.5;
  })()`)) return 'the first lesson tile is not on the screen, the last card cannot be scrolled to, or the ← moved';
  if (await evaluate(SHOWS('.lessons-list .example-card, .lessons-list .practice-pond'))) return 'the Lessons screen still shows Tadpole\'s books or the Practice pond';
  await shot('lessons-screen', await evaluate('innerWidth'));

  // A locked tile: a wiggle and the hint, and nothing opens.
  await tapOn('.path-locked', 0);
  if (!await waitFor(`document.querySelector('.path-locked').classList.contains('wiggle')`, 2)) return 'a locked tile did not wiggle';
  if (await evaluate('location.hash') !== '#lessons') return `a locked tile opened ${await evaluate('location.hash')}`;
  // The current tile opens its card; Done comes back to the Lessons screen, and ← from there to the shelf.
  await tapOn('.path-current');
  if (!await waitFor(`document.querySelector('.screen-title')?.textContent === 'Lesson 1' && document.querySelector('.lesson-card') !== null`, 3)) return 'the current tile did not open the Lesson 1 card';
  await tapButton('Done');
  if (!await waitFor(`location.hash === '#lessons' && ${LESSONS} && document.querySelector('.shelf').hidden`, 3)) return 'Done did not go back to the Lessons screen';
  await tapOn('.lessons-screen .back');
  if (!await waitFor(`location.hash === '' && ${HOME} && !document.querySelector('.shelf').hidden`, 3)) return '← on the Lessons screen did not go back to the shelf';

  // Part way: two done (✓), lesson 3 current, and the row says so; a done tile opens its card, and ← comes back.
  await setProgress(doneWith(ids.slice(0, 2)));
  if (!await open('', `${HOME} && document.querySelector('.lessons-row-done') !== null`)) return 'the Lessons row shows no "done" with 2 lessons done';
  const part = await row();
  if (part.next !== `Lesson 3 of ${count} · ${lessons[2].title}` || part.done !== '✓ 2 done') return `with 2 done the Lessons row says ${JSON.stringify(part)}`;
  if (!await lessonsWith(doneWith(ids.slice(0, 2)), count)) return 'the path did not draw with 3 lessons open';
  if (await states() !== 'ddc' + 'l'.repeat(count - 3)) return `with 3 open the path is "${await states()}"`;
  if ((await tiles())[0].icon !== '✓') return 'a done lesson has no ✓';
  await tapOn('.path-done', 1);
  if (!await waitFor(`document.querySelector('.screen-title')?.textContent === 'Lesson 2'`, 3)) return 'a done tile did not open its card';
  await tapOn('.back');
  if (!await waitFor(`location.hash === '#lessons' && ${LESSONS}`, 3)) return '← on a lesson card from the Lessons screen did not go back there';

  // After the last lesson: every tile ✓, no hint, and the row says all are done.
  await setProgress(doneWith(ids));
  if (!await open('', `${HOME} && document.querySelector('.lessons-row') !== null`)) return 'no Lessons row after the last lesson';
  const end = await row();
  if (end.next !== `All ${count} lessons done` || end.done !== `✓ ${count} done`) return `after the last lesson the Lessons row says ${JSON.stringify(end)}`;
  if (!await lessonsWith(doneWith(ids), count)) return 'the path did not draw after the last lesson';
  if (await states() !== 'd'.repeat(count)) return `after the last lesson the path is "${await states()}"`;
  if (await evaluate(SHOWS('.path-hint'))) return 'the "Finish a book" hint shows with nothing locked';
  const after = await fitProblem();
  return after ? `the Lessons screen after the last lesson: ${after}` : '';
}

/** The shelf does not scroll with no books, or with 4 finished books (each with its Edit button). */
export async function tryShelfNoScroll() {
  await fresh();
  const width = await evaluate('innerWidth');
  if (!await open('', `${HOME} && document.querySelector('.lessons-row') !== null`)) return 'the shelf did not draw its Lessons row';
  await settle();
  const empty = await shelfScrollProblem();
  if (empty) return `with no books: ${empty}`;
  await shot('shelf-no-books', width);
  await evaluate(`(async () => { ${STORE}
    for (let i = 1; i <= 4; i++) {
      const one = book.setPageText(book.newBook('made-up-four-' + i, 1000 + i), 0, 'Story ' + i + ' is here.', 1000 + i);
      await store.saveBook({ ...one, finished: true });
    }
  })()`);
  if (!await open('', `document.querySelectorAll('.book-card').length === 4 && document.querySelector('.lessons-row') !== null`)) return 'the shelf did not draw 4 books';
  await settle();
  const four = await shelfScrollProblem();
  if (four) return `with 4 books: ${four}`;
  await shot('shelf-four-books', width);
  return '';
}

/** The grown-up page opens the next lesson, then all of them; the Lessons screen shows it. */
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
  if (!await open('#lessons', `${LESSONS} && document.querySelectorAll('.path-step').length === ${count}`)) return 'the Lessons screen did not draw the path';
  if (await states() !== 'd'.repeat(count - 1) + 'c') return `after Open all the path is "${await states()}"`;
  if (!await open('#library', `document.querySelectorAll('.library-screen .example-card').length === ${count}`)) return `with every lesson open, Tadpole's books does not show ${count} books`;
  return '';
}

/** The two parts of a lesson: pads on each tile (★ next, ✓ done); with Learn done, the card offers "Write your story" and a new book goes straight to it. */
export async function tryLessonParts() {
  await fresh();
  const lessons = await lessonList();
  const count = lessons.length;
  const pads = () => evaluate(`[...document.querySelectorAll('.path-step')].slice(0, 2).map((t) => [...t.querySelectorAll('.path-pad')].map((p) => p.textContent).join(' ')).join(' | ')`);
  if (!await lessonsWith({}, count)) return 'the Lessons screen did not draw';
  if (await pads() !== '🐸Learn★ ✏️Story | ') return `at the start the pads are "${await pads()}"`;
  // Learn done (its sticker given): Learn ✓, Story ★.
  await evaluate(`(async () => { ${STORE} await store.setSetting('gifts', { lessons: [${JSON.stringify(lessons[0].id)}] }); })()`);
  if (!await lessonsWith({}, count)) return 'the Lessons screen did not draw a second time';
  if (await pads() !== '🐸Learn✓ ✏️Story★ | ') return `with lesson 1 learned the pads are "${await pads()}"`;
  await settle();
  let problem = await fitProblem();
  if (problem) return `the Lessons screen with pads: ${problem}`;
  if (await evaluate(`[...document.querySelectorAll('.path-step')].some((t) => t.getBoundingClientRect().height < 48)`)) return 'a lesson tile is under 48px tall';
  await shot('lessons-parts', await evaluate('innerWidth'));
  // The card: Part 1 ✓, and "Write your story" starts the book.
  await tapOn('.path-current');
  if (!await waitFor(SHOWS('.lesson-card'), 3)) return 'the current tile did not open its card';
  const steps = await evaluate(`[...document.querySelectorAll('.lesson-step')].map((s) => s.textContent).join('|')`);
  if (steps !== 'Part 1 🐸 Learn ✓|Part 2 ✏️ Your story') return `the card's parts say "${steps}"`;
  if (!await evaluate(`[...document.querySelectorAll('button')].some((b) => b.textContent.includes('Learn it again'))`)) return 'a learned lesson\'s card lacks "Learn it again"';
  await settle();
  problem = await fitProblem();
  if (problem) return `a learned lesson's card: ${problem}`;
  await tapButton('Write your story');
  if (!await waitFor(`location.hash.endsWith('/new') && ${SHOWS('.lesson-card')}`, 3)) return `"Write your story" went to ${await evaluate('location.hash')}`;
  if (!await evaluate(`document.querySelector('.lesson-actions .pill-go')?.textContent === '✏️ Write your story'`)) return 'a new book for a learned lesson does not lead with "Write your story"';
  problem = await fitProblem();
  if (problem) return `a new book's card for a learned lesson: ${problem}`;
  await tapButton('Write your story');
  if (!await waitFor(SHOWS('.kit-rows'), 3)) return '"Write your story" on the new book\'s card did not open the story cards';
  return '';
}

/** The Practice pond: none open at the start; a done lesson's practice opens, plays its rounds, gives a sticker once, and comes back. */
export async function tryPractice() {
  await fresh();
  const lessons = await lessonList();
  const count = lessons.length;
  const wide = await evaluate('innerWidth');
  if (!await pondWith({})) return 'the Practice pond did not draw';
  if (await evaluate(SHOWS('.practice-tile'))) return 'a practice is open before any story is done';
  if (!await evaluate(`document.querySelector('.practice-pond .path-hint')?.textContent.includes('first lesson')`)) return 'the Practice pond does not say how a practice opens';
  // Lessons 1 and 2 done: the shelf's Practice button says "2 new" and opens two practices.
  await setProgress(doneWith([lessons[0].id, lessons[1].id]));
  if (!await open('', `${HOME} && document.querySelector('.shelf-link-new') !== null`)) return 'with 2 stories done the Practice button shows no "new"';
  if (await evaluate(`document.querySelector('.shelf-link-new').textContent + '|' + document.querySelector('.practice-link').getAttribute('aria-label')`) !== '2|Practice pond, 2 new') return 'the Practice button\'s badge does not say 2 new';
  await settle();
  const shelfFit = await fitProblem();
  if (shelfFit) return `the shelf with the Practice badge: ${shelfFit}`;
  await shot('shelf-practice-badge', wide);
  await tapOn('.practice-link');
  if (!await waitFor(`location.hash === '#practice' && ${POND}`, 3)) return 'the Practice button did not open the Practice pond';
  if (await evaluate(`document.querySelectorAll('.practice-tile').length`) !== 2) return 'two done lessons do not open two practices';
  await evaluate(`document.querySelector('.practice-tile').scrollIntoView()`);
  await settle();
  let problem = await fitProblem();
  if (problem) return `the Practice pond: ${problem}`;
  if (wide === 375) await shot('practice-pond', wide);
  await tapOn('.practice-tile', 1); // lesson 2: Which one, Find it, then lesson 1's Which one
  if (!await waitFor(`location.hash === '#practice/${lessons[1].id}' && ${SHOWS('.practice-card')}`, 3)) return 'a practice tile did not open its practice';
  if (await evaluate(`document.querySelector('.practice-count')?.textContent`) !== '1 of 3') return 'the practice does not say "1 of 3"';
  await settle();
  problem = await fitProblem();
  if (problem) return `a practice's Which one: ${problem}`;
  if (wide === 375) await shot('practice-pick', wide);
  await tapOn('.practice-card');
  if (!await waitFor(SHOWS('.practice-card.found .found-badge'), 2)) return 'a tap did not show which one does it';
  problem = await fitProblem();
  if (problem) return `a practice's Which one, shown: ${problem}`;
  await tapButton('Next ›');
  if (!await waitFor(SHOWS('.find-prompt'), 3)) return 'the second round is not Find it';
  await tapButton('Skip');
  if (!await waitFor(`document.querySelector('.practice-count')?.textContent === '3 of 3'`, 3)) return 'Skip on Find it did not go on to round 3';
  if (!await evaluate(`document.querySelector('.say-small')?.textContent.startsWith('Lesson 1:')`)) return 'round 3 is not lesson 1\'s idea';
  await tapOn('.practice-card', 1);
  await tapButton('Next ›');
  if (!await waitFor(SHOWS('.teach-gift .gb-gift'), 3)) return 'no sticker gift at the end of the practice';
  problem = await fitProblem();
  if (problem) return `the end of a practice: ${problem}`;
  if (wide === 375) await shot('practice-end', wide);
  await tapButton('✓ Done');
  if (!await waitFor(`location.hash === '#practice' && ${SHOWS('.practice-done')}`, 3)) return 'Done did not come back to the Practice pond with the practice ✓';
  await tapOn('.pond-screen .back');
  if (!await waitFor(`location.hash === '' && document.querySelector('.shelf-link-new')?.textContent === '1'`, 3)) return '← did not go back to the shelf with 1 on the Practice badge';
  const gifts = await evaluate(`(async () => { ${STORE} return await store.getSetting('gifts'); })()`);
  if (JSON.stringify(gifts?.practice) !== JSON.stringify([lessons[1].id]) || gifts.stickers.length !== 1) return `the practice's gift was kept as ${JSON.stringify(gifts)}`;
  // Again: no second gift. A practice not open yet goes back to the Practice pond.
  if (!await open(`#practice/${lessons[1].id}`, SHOWS('.practice-card'))) return 'the practice did not open again';
  await tapOn('.practice-card');
  await tapButton('Next ›');
  await waitFor(SHOWS('.find-prompt'), 3);
  await tapButton('Skip');
  await waitFor(`document.querySelector('.practice-count')?.textContent === '3 of 3'`, 3);
  await tapOn('.practice-card');
  await tapButton('Next ›');
  if (!await waitFor(`document.querySelector('.say-main')?.textContent === '🎉 Practice done!'`, 3)) return 'the practice did not end a second time';
  if (await waitFor(SHOWS('.gb-gift'), 1)) return 'the same practice gave a second gift';
  if (!await open(`#practice/${lessons[5].id}`, `location.hash === '#practice' && ${POND}`)) return 'a practice not open yet did not go back to the Practice pond';
  return '';
}
