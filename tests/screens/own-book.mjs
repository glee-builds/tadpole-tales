// own-book.mjs: "✏️ My own book" on the shelf. It opens straight to page 1 (no lesson card, story
// cards or planning), its page screen has "🎨 Picture" to make the page's picture while writing,
// and its Finish has no lesson steps and moves no lesson on. Runs with the real data/lessons.json.
// Each tryX returns a problem, or '' when all is well.

import {
  evaluate, waitFor, settle, HOME, open, tapOn, press, middleOf, touch, fitProblem, shelfScrollProblem, noFields, STORE, saveNow, shot, lessonFiles,
} from './lib.mjs';

const SHOWS = (selector) => `document.querySelector(${JSON.stringify(selector)}) !== null`;
const SHELF = `${HOME} && document.querySelector('.lessons-row') !== null && !document.querySelector('.own-book').hidden`;
const fresh = async () => { await open('', HOME); await evaluate(`(async () => { ${STORE} await store.startOver(); })()`); };
const getProgress = () => evaluate(`(async () => { ${STORE} return (await store.getSetting('progress')) ?? null; })()`);
const savedBook = () => evaluate(`(async () => { ${STORE} return (await store.loadBooks())[0] ?? null; })()`);
const stickersOnShow = () => evaluate(`document.querySelectorAll('.picture .sticker').length`);
const ON_PICTURE = `location.hash.endsWith('/picture') && document.querySelector('.page-picture .tray-tab') !== null && document.querySelector('.keyboard') === null`;
const ON_WORDS = (id) => `location.hash === '#book/${id}/0' && document.querySelector('.keyboard') !== null`;

/** The shelf's two buttons, a book of the writer's own made from them, its picture screen, and its Finish. */
export async function tryOwnBook() {
  await fresh();
  const width = await evaluate('innerWidth');
  if (!await open('', SHELF)) return 'the shelf did not draw both "Next lesson" and "My own book"';
  await settle();
  const shelfProblem = await shelfScrollProblem();
  if (shelfProblem) return `the shelf: ${shelfProblem}`;
  const words = await evaluate(`[...document.querySelectorAll('.make-row .pill')].map((b) => b.textContent.trim())`);
  if (words.join('|') !== '📖 Next lesson|✏️ My own book') return `the shelf's buttons say ${JSON.stringify(words)}`;
  await shot('own book shelf', width);
  const progress = await getProgress();

  // Straight to page 1: no lesson card, no story cards, no planning, no lesson row.
  await tapOn('.own-book');
  if (!await waitFor(`/^#book\\/[\\w-]+\\/0$/.test(location.hash) && ${SHOWS('.keyboard')}`, 3)) return `"My own book" did not open page 1 (the address is ${await evaluate('location.hash')})`;
  if (await evaluate(`${SHOWS('.lesson-card')} || ${SHOWS('.lesson-bar')} || ${SHOWS('.kit-rows')} || ${SHOWS('.plan-question')}`)) return 'a lesson part shows in the writer\'s own book';
  if (!await evaluate(SHOWS('.screen-top .picture-button'))) return 'no 🎨 Picture button on the page screen';
  const id = await evaluate(`location.hash.split('/')[1]`);
  await settle();
  let problem = await fitProblem();
  if (problem) return `the page screen: ${problem}`;
  if (await savedBook()) return 'an empty book was saved before a word';
  await press('a', 'space', 'c', 'a', 't');
  await shot('own book page', width);

  // 🎨 Picture: the page's picture with the sticker tray; it starts from the words ("cat").
  await tapOn('.picture-button');
  if (!await waitFor(ON_PICTURE, 3)) return '🎨 Picture did not open the picture with the sticker tray';
  if (await evaluate(`document.querySelector('.page-picture h1')?.textContent`) !== 'Picture for page 1') return `the picture screen is called "${await evaluate(`document.querySelector('.page-picture h1')?.textContent`)}"`;
  if (!await waitFor(`document.querySelector('.picture-words')?.textContent.toLowerCase() === 'a cat'`, 2)) return 'the page\'s words do not show under the picture';
  if (!await waitFor(SHOWS('.tray-sticker .emoji'), 3)) return 'the tray has no stickers';
  const started = await stickersOnShow();
  if (started < 1) return 'the picture did not start from the words (a cat)';
  await settle();
  problem = await fitProblem();
  if (problem) return `the picture screen: ${problem}`;
  if (!await noFields()) return 'the picture screen has a text field';
  const tray = await middleOf('.tray-sticker');
  await touch(tray.x, tray.y);
  if (await stickersOnShow() !== started + 1) return 'a tap on the tray did not add a sticker';
  await shot('own book picture', width);
  await saveNow();
  let saved = await savedBook();
  if (saved?.own !== true || 'lesson' in saved) return `the saved book is not the writer's own: ${JSON.stringify({ own: saved?.own, lesson: saved?.lesson })}`;
  if (saved.pages[0].pictureByWriter !== true || 'autoPicture' in saved.pages[0]) return 'the picture changed by hand is not marked as the writer\'s';

  // ✓ Done goes back to the words; the small picture shows the stickers, and a tap on it opens the picture again.
  await tapOn('.page-picture .pill-go');
  if (!await waitFor(ON_WORDS(id), 3)) return '✓ Done did not go back to the words';
  if (!await waitFor(`document.querySelectorAll('.picture-slot .sticker').length === ${started + 1}`, 2)) return 'the small picture does not show the new sticker';
  await tapOn('.picture-slot');
  if (!await waitFor(ON_PICTURE, 3)) return 'a tap on the small picture did not open the picture';
  await tapOn('.page-picture .back');
  if (!await waitFor(ON_WORDS(id), 3)) return '← did not go back to the words';
  // New words never change a picture the writer made.
  await press('space', 'd', 'o', 'g');
  await tapOn('.page-tools .pill:last-child'); // Next: a new page 2, and page 1's picture is kept
  if (!await waitFor(`location.hash === '#book/${id}/1'`, 3)) return 'Next did not open page 2';
  await saveNow();
  saved = await savedBook();
  if (saved.pages[0].stickers.length !== started + 1) return 'leaving the page changed the writer\'s own picture';

  // Finish: title, pictures, author name, cover, then no self-check or job, and no lesson moved on.
  await tapOn('.screen-top .pill-go');
  if (!await waitFor(`location.hash === '#finish/${id}'`, 4)) return 'Finish did not open';
  const seen = [];
  for (let i = 0; i < 12 && await evaluate(`location.hash.startsWith('#finish/')`); i++) {
    if (!await waitFor(SHOWS('.finish-top .pill'), 3)) break;
    const step = await evaluate(`document.querySelector('.finish-top h1')?.textContent ?? ''`);
    seen.push(step);
    if (await evaluate(`${SHOWS('.finish-not-yet')} || ${SHOWS('.finish-page')} || /Do it/.test(document.body.textContent)`)) return `a lesson step showed in the writer's own book ("${step}")`;
    await tapOn('.finish-top .pill');
    await waitFor(`!location.hash.startsWith('#finish/') || (document.querySelector('.finish-top h1')?.textContent ?? '') !== ${JSON.stringify(step)}`, 3);
  }
  if (!await waitFor(`location.hash === '' && ${SHOWS('.book-card')}`, 3)) return `Finish did not end on the shelf (steps: ${seen.join(' › ')})`;
  const expected = ['What\'s your book called?', 'Fix up your pictures (optional)', 'What\'s your author name?', 'Add stickers to your cover'];
  if (expected.some((step, i) => seen[i] !== step)) return `the steps were ${seen.join(' › ')}`;
  saved = await savedBook();
  if (!saved.finished || saved.lesson != null) return `the finished book is ${JSON.stringify({ finished: saved.finished, lesson: saved.lesson })}`;
  if (JSON.stringify(await getProgress()) !== JSON.stringify(progress)) return `finishing the writer's own book changed the lesson progress to ${JSON.stringify(await getProgress())}`;
  // The shelf still offers the same lesson next.
  if (!await waitFor(`document.querySelector('.lessons-row-next')?.textContent.startsWith('Lesson 1 of')`, 2)) return 'the Lessons row moved on';
  return '';
}

/** A lesson book's page screen has no 🎨 Picture, and its picture address goes back to the words. */
export async function tryLessonBookNoPicture() {
  await fresh();
  await evaluate(`(async () => { ${STORE}
    const one = { ...book.setPageText(book.newBook('made-up-lesson-pic', 1000), 0, 'a cat', 1000), lesson: 'beginning-middle-end' };
    await store.saveBook(one);
  })()`);
  if (!await open('#book/made-up-lesson-pic/0/picture', SHOWS('.keyboard'))) return 'a lesson book\'s picture address did not open the words';
  if (await evaluate(`location.hash`) !== '#book/made-up-lesson-pic/0') return `the address is ${await evaluate('location.hash')}`;
  if (await evaluate(`${SHOWS('.picture-button')} || ${SHOWS('.sticker-tray')}`)) return 'a lesson book has a way to make pictures while writing';
  return '';
}

/** Without lesson files there is one button, "✏️ My own book", and it makes the writer's own book. */
export async function tryOwnBookNoLessons() {
  lessonFiles.missing = true;
  try {
    await fresh();
    if (!await open('', `${HOME} && document.querySelector('.own-book').hidden`)) return 'without lessons the second button still shows';
    if (await evaluate(`document.querySelector('.go').textContent.trim()`) !== '✏️ My own book') return `without lessons the button says "${await evaluate(`document.querySelector('.go').textContent.trim()`)}"`;
    await tapOn('.go');
    if (!await waitFor(`${SHOWS('.keyboard')} && ${SHOWS('.picture-button')}`, 3)) return 'without lessons the button did not open the writer\'s own book';
    return '';
  } finally { lessonFiles.missing = false; }
}

/** The picture screen of the writer's own book fits, with 12 stickers and with none. */
export async function tryOwnPictureFits() {
  await fresh();
  await evaluate(`(async () => { ${STORE}
    const ids = (await (await fetch('/data/stickers.json')).json()).slice(0, 12).map((s) => s.id);
    let one = book.setPageText(book.newOwnBook('made-up-own-fit', 1000), 0, 'The frog hops to the big rock, and sees a tiny fish! '.repeat(5).slice(0, 300), 1000);
    one = book.setPageStickers(one, 0, ids.map((id, i) => ({ id, x: 0.12 + (i % 4) * 0.25, y: 0.2 + Math.floor(i / 4) * 0.3, size: 1 })), 1000);
    await store.saveBook(book.addPage(one, 0, 1000));
  })()`);
  const width = await evaluate('innerWidth');
  for (const [name, address] of [['the full page', '#book/made-up-own-fit/0'], ['12 stickers', '#book/made-up-own-fit/0/picture'], ['no stickers', '#book/made-up-own-fit/1/picture']]) {
    if (!await open(address, name === 'the full page' ? SHOWS('.keyboard') : ON_PICTURE)) return `${name} did not draw`;
    if (name !== 'the full page' && !await waitFor(SHOWS('.tray-sticker .emoji'), 3)) return `${name}: the tray has no stickers`;
    await settle();
    const problem = await fitProblem();
    if (problem) return `${name}: ${problem}`;
    await shot(`own book ${name}`, width);
  }
  return '';
}
