// save-lesson-book.mjs: a lesson book is saved from "Let's write together" on, before its first word.
// Lesson 1 through Watch Tadpole and Let's write together, back to the shelf before writing: the book
// is there ("Keep going"), and after a reload its card goes back into the lesson (the story cards).
// Then a word, Finish, and the reading view starts with "🤝 Written with Tadpole".
// Also: backing out of the lesson card with nothing done leaves no book.
// Each tryX returns a problem, or '' when all is well. tests/screens.mjs runs it.

import { evaluate, waitFor, settle, HOME, open, press, tapOn, tapButton, fitProblem, noFields, STORE, shot, page, reachPage, tryItInYourBook } from './lib.mjs';

const SHOWS = (selector) => `document.querySelector(${JSON.stringify(selector)}) !== null`;
const SCREEN = (title) => `document.querySelector('.screen-title')?.textContent === ${JSON.stringify(title)}`;
const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`);
const savedBooks = () => evaluate(`(async () => { ${STORE} await store.saveNow(); return store.loadBooks(); })()`);
const lessonOne = () => evaluate(`fetch('data/lessons.json').then((r) => r.json()).then((d) => d.lessons[0])`);

export async function trySaveLessonBook() {
  await open('', HOME);
  await evaluate(`(async () => { ${STORE} await store.startOver(); })()`);
  await open('', HOME);
  const lesson = await lessonOne();

  // Nothing done: the lesson card, then ← — no book.
  await tapOn('.go');
  if (!await waitFor(SCREEN('Lesson 1'), 3)) return 'Next lesson did not show lesson 1\'s card';
  await tapOn('.back');
  if (!await waitFor(HOME, 3)) return '← on the lesson card did not go back to the shelf';
  if ((await savedBooks()).length || await evaluate(SHOWS('.book-card'))) return 'backing out of the lesson card with nothing done left a book';

  // Watch Tadpole (no book yet), then Let's write together to its end.
  await tapOn('.go');
  await waitFor(SCREEN('Lesson 1'), 3);
  await tapButton('Learn it with Tadpole');
  if (!await waitFor(SCREEN('Watch Tadpole'), 3)) return 'Learn it with Tadpole did not open Watch Tadpole';
  await tapButton('Skip');
  if (!await waitFor(SHOWS('.teach-choice'), 3)) return 'Skip on Watch Tadpole did not open Let\'s write together';
  if ((await savedBooks()).length) return 'Watch Tadpole alone saved a book';
  await tapOn('.teach-choice', 0);
  await tapButton('Now you write');
  await waitFor(SHOWS('.keyboard'), 3);
  await press('l', 'u', 'space', 's', 'a', 'n', 'g');
  await tapButton('✓ Done');
  if (!await waitFor(SHOWS('.line-own'), 3)) return 'Done did not show the end of the story';
  let books = await savedBooks();
  if (books.length !== 1) return `after Let's write together there are ${books.length} saved books, not 1`;
  const want = [...lesson.weDo.story.slice(0, lesson.weDo.gap), lesson.weDo.choices[0].text, ...lesson.weDo.story.slice(lesson.weDo.gap), 'lu sang'];
  const saved = books[0].together;
  if (saved?.lesson !== lesson.id || saved.lines.map((line) => line.text).join('|') !== want.join('|')) return `the saved shared story is ${JSON.stringify(saved)}`;
  if (saved.lines.at(-1).by !== 'writer' || !saved.lines[lesson.weDo.gap].picked || saved.lines[0].by !== 'tadpole') return 'the saved story does not say who wrote each line';
  const { id } = books[0];

  // On to the story cards, then back to the card and the shelf, before any word.
  await tryItInYourBook();
  if (!await waitFor(SHOWS('.kit-rows'), 3)) return '"Try it in your book" did not open the story cards';
  await tapOn('.back');
  if (!await waitFor(SCREEN('Lesson 1'), 3)) return '← on the story cards did not go back to the card';
  await tapOn('.back');
  if (!await waitFor(`${HOME} && document.querySelector('.book-card') !== null`, 3)) return 'the shelf does not show the lesson book';
  if (!(await text('.book-card .card-status'))?.includes('Keep going')) return `the book's card says "${await text('.book-card .card-status')}"`;

  // Reload: still there, and its card goes back into the lesson, to the story cards.
  await page('Page.reload');
  if (!await waitFor(`${HOME} && document.querySelector('.book-card') !== null`, 10)) return 'after a reload the lesson book is gone';
  if (await evaluate(`document.querySelector('.book-card .book-open').getAttribute('href')`) !== `#kit/${id}`) return `the card opens ${await evaluate(`document.querySelector('.book-card .book-open').getAttribute('href')`)}, not the story cards`;
  const fit = await fitProblem();
  if (fit) return `the shelf: ${fit}`;
  await tapOn('.book-card .book-open');
  if (!await waitFor(SHOWS('.kit-rows'), 3)) return 'tapping the card did not open the story cards';

  // Write a word, Finish, then read: the shared story comes first.
  if (!await reachPage()) return 'Start writing did not reach the page';
  await press('h', 'i');
  await tapButton('Finish');
  if (!await waitFor(`location.hash === '#finish/${id}'`, 5)) return 'Finish did not open the finish steps';
  books = await savedBooks();
  if (!books[0].finished || books[0].together?.lines.length !== want.length) return 'after Finish the book lost its shared story or is not finished';
  await open('', `${HOME} && document.querySelector('.book-card.finished') !== null`);
  await tapOn('.book-card .book-open');
  if (!await waitFor(SHOWS('.read-together:not([hidden])'), 3)) return 'the reading view does not start with the shared story';
  await settle();
  if (await text('.together-title') !== '🤝 Written with Tadpole') return `the shared story's title is "${await text('.together-title')}"`;
  if (await text('.read-count') !== '🤝 Together') return `the count says "${await text('.read-count')}"`;
  if (await evaluate(`document.querySelectorAll('.together-line').length`) !== want.length) return 'the shared story does not show every line';
  if (await text('.line-writer .together-words') !== 'lu sang' || !(await text('.line-writer .together-tag'))?.includes('You wrote')) return 'the writer\'s line is not marked with its tag';
  if (await text('.line-chosen .together-words') !== lesson.weDo.choices[0].text) return 'the picked line is not marked';
  if (await evaluate(`document.querySelectorAll('.line-tadpole .together-tag').length`)) return 'Tadpole\'s lines are tagged';
  const look = await evaluate(`(() => { const w = getComputedStyle(document.querySelector('.line-writer')); const t = getComputedStyle(document.querySelector('.line-tadpole')); return w.backgroundColor !== t.backgroundColor; })()`);
  if (!look) return 'the writer\'s line has no color of its own';
  const pageFit = await fitProblem();
  if (pageFit) return `the shared story page: ${pageFit}`;
  if (await evaluate(`parseFloat(document.querySelector('.read-together').style.fontSize || '24') < 20`)) return 'the shared story is smaller than 20px';
  if (!await noFields()) return 'the reading view has a text field';
  await shot('read-together', 375);
  await tapButton('Next');
  if (!await waitFor(`document.querySelector('.read-count')?.textContent === 'Page 1 of 3' && document.querySelector('.read-together').hidden`, 3)) return `Next did not show page 1 (it shows "${await text('.read-count')}")`;
  if (!(await text('.read-text:not([hidden])'))?.startsWith('hi')) return `page 1 reads "${await text('.read-text:not([hidden])')}"`;
  await tapButton('Previous');
  if (!await waitFor(SHOWS('.read-together:not([hidden])'), 3)) return '‹ Previous from page 1 did not show the shared story';

  // The grown-up page lists it.
  await open('#grown-ups', `document.querySelector('.grownups:not([hidden])') !== null`);
  if (!await waitFor(`document.querySelector('.grownups').textContent.includes('hi')`, 5)) return 'the grown-up page does not list the book';
  return '';
}
