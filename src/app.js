// app.js: starts Tadpole Tales and shows the screen the address asks for.
//
// Screens, by location.hash:
//   ''                    the bookshelf
//   '#book/<id>/<page>'   the page screen: words first, with a small picture made from them; <page> counts from 0
//   '#book/<id>/<page>/picture'   the writer's own book only: that page's picture, with the sticker tray (🎨 Picture)
//   '#read/<id>'          the reading view
//   '#finish/<id>'        after "Finish": title, fix up the pictures, author name, cover, then the lesson steps (finish.js)
//   '#pick/<id>'          pick a lesson to keep in mind, once every lesson is done
//   '#grown-ups'          the grown-up page
//   '#lessons'            the Lessons screen: the lesson path (src/lessons-screen.js)
//   '#practice'           the Practice pond; '#practice/<lesson id>' one practice (src/practice-screen.js)
//   '#library'            Tadpole's books: each opened lesson's example story
//   '#gifts', '#gifts/<page>'   the sticker book: its covers, or one page (src/gift-book.js)
//   '#lesson/...', '#kit/...', '#plan/...', '#example/...'   the lesson screens (src/lesson-screens.js)

import { make, button, saveMark, plural } from './ui.js';
import { mountWriter } from './keyboard.js';
import { LIMIT, isFull } from './typing.js';
import {
  newBook, newOwnBook, isOwnBook, newId, addPage, removePage, putBackPage, setPageText, setPageStickers, setPageScene, canAddPage, isBlank, isNewer, bookTitle,
  hasWork, resumeStep, setTogether,
} from './book.js';
import { loadBooks, saveSoon, saveNow, onSaveState, getSetting, setSetting, deleteRecordings } from './store.js';
import { holdToOpen, showGrownup, isInstalled, INSTALL_NOTE } from './grownup.js';
import { mountPicture, loadStickerList } from './stickers.js';
import { applyAutoPicture, applyAutoPictures } from './autopicture.js';
import { showReading } from './reading.js';
import { showFinish, startFinish } from './finish.js';
import { loadLessonData, drawLessonRoute, lessonBar, kitFor, questionsOf, planningOf } from './lesson-screens.js';
import { pickCard, pickTheRest, applyKit, kitStrip, ownIdeas, kitSeed } from './kit.js';
import { isScene } from './scenes.js';
import { lessonsRow, shelfLinks, showLessons, showPracticePond, showLibrary, showCurrent } from './lessons-screen.js';
import { practiceLessons, practiceRounds } from './practice.js';
import { showPractice } from './practice-screen.js';
import { currentLesson, pickOptions, withPickedLesson, bookFrom } from './lessons.js';
import { setPlanAnswer, ideaCards } from './plan.js';
import { tellItOn, mountTellIt } from './record.js';
import { collectionOf, giftFrom, keepGiftFrom } from './gifts.js';
import { showGiftBook, drawGift } from './gift-book.js';
import { sync, onArrived } from './synced.js';

// The service worker (sw.js) saves the app's files so it opens without
// internet. If the phone can't run one, the app works as before, online.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((error) => console.warn('Offline mode is off:', error));
}

const shelf = document.querySelector('.shelf');
const grownups = document.querySelector('.grownups');
const booksBox = shelf.querySelector('.books');
const lessonsSlot = shelf.querySelector('.lessons-slot');
const lessonButton = shelf.querySelector('.go'); // the next lesson's book (without lesson files: the writer's own)
const ownButton = shelf.querySelector('.own-book'); // the writer's own book

// What the last save said, so Refresh and Finish know whether it worked.
let saveState = 'saved';
onSaveState((state) => { saveState = state; });

// The "not saved" mark on the shelf.
const shelfMark = saveMark();
shelf.querySelector('.shelf-top').append(shelfMark.node);
onSaveState(shelfMark.update);

// ---------- The bookshelf ----------

/**
 * Where an unfinished book's card opens: page 1, or, for a lesson book with nothing written yet, back
 * into its lesson (its story cards, or planning; see resumeStep in book.js). `lessons` may be null.
 */
function resumeAddress(book, lessons) {
  const kit = lessons ? kitFor(lessons, book) : null;
  const planning = lessons ? planningOf(lessons, book).length : 0;
  const step = resumeStep(book, { kit, planning });
  return step === 'kit' ? `#kit/${book.id}` : step === 'plan' ? `#plan/${book.id}/0` : `#book/${book.id}/0`;
}

function bookCard(book, lessons) {
  if (isNewer(book)) { // made by a newer version of the app: shown, but never opened or edited here
    const card = make('div', 'book-card finished');
    const inside = card.appendChild(make('div', 'book-open'));
    inside.append(make('div', 'cover cover-0'), make('div', 'card-info'));
    inside.firstChild.append(make('span', 'cover-title', 'A book'));
    inside.lastChild.append(make('span', 'card-status', 'Made with a newer version — tap Refresh'));
    return card;
  }
  const card = make('div', `book-card ${book.finished ? 'finished' : 'unfinished'}`);
  const open = card.appendChild(make('a', 'book-open'));
  open.href = book.finished ? `#read/${book.id}` : resumeAddress(book, lessons);
  // A cover color from the id, so a book keeps its color.
  const color = [...book.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4;
  const cover = open.appendChild(make('div', `cover cover-${color}`));
  cover.append(make('span', 'cover-title', bookTitle(book, 50) || 'A new book'));
  if (book.cover?.stickers.length || book.cover?.scene) mountPicture(cover, { stickers: book.cover.stickers, scene: book.cover.scene }); // read-only
  const info = open.appendChild(make('div', 'card-info'));
  info.append(book.finished
    ? make('span', 'card-status', '✓ Finished')
    : make('span', 'card-status keep-going', '✎ Keep going'));
  info.append(make('span', 'card-pages', plural(book.pages.length, 'page')));
  const from = bookFrom(book, lessons);
  if (from) info.append(make('span', 'card-from', from));
  // A finished book opens to read; "Edit" opens its pages to change (Finish then asks for the title and cover again).
  if (book.finished) card.append(button('pill card-edit', '✎ Edit', () => { location.hash = `book/${book.id}/0`; }));
  return card;
}

/** A book's card, or none if it can't be drawn: one damaged book never hides the others. */
function safeCard(book, lessons) {
  try {
    return [bookCard(book, lessons)];
  } catch (error) {
    console.warn('A book could not be drawn:', error);
    return [];
  }
}

const getProgress = () => getSetting('progress').catch(() => undefined); // lesson progress (src/lessons.js)

let shelfMessage = ''; // a kind message for the shelf, set when a book is finished

async function showShelf(token) {
  await saveNow(); // coming back from a book: what was typed is saved before the shelf reads it
  if (token !== shown) return;
  shelf.hidden = false;
  let books;
  let author;
  try {
    books = await loadBooks();
  } catch {
    booksBox.replaceChildren(make('p', 'books-note books-problem', '⚠ Couldn\'t open your books on this device.'));
    return;
  }
  try { author = await getSetting('author'); } catch { /* the heading just says "Your books" */ }
  const lessons = await loadLessonData(); // null without lessons: no Lessons row
  const progress = lessons && await getProgress();
  const practiced = lessons ? await practicedLessons() : [];
  if (token !== shown) return;
  // The Lessons row (the path), then 🔁 Practice and 🐸 Tadpole's books, each opening its own screen.
  lessonsSlot.replaceChildren(...[lessonsRow(lessons, progress), shelfLinks(lessons, progress, practiced)].filter(Boolean));
  // Two buttons: the next lesson's book and the writer's own. Without lessons there is only one, and it makes the writer's own.
  const hasLessons = Boolean(lessons?.lessons.length);
  ownButton.hidden = !hasLessons;
  lessonButton.classList.toggle('pill-go', !hasLessons);
  lessonButton.replaceChildren(make('span', '', hasLessons ? '📖' : '✏️'), hasLessons
    ? (currentLesson(progress, lessons.lessons) ? ' Next lesson' : ' Pick a lesson')
    : ' My own book');
  lessonButton.firstChild.setAttribute('aria-hidden', 'true');
  shelf.querySelector('h1').textContent = author ? `Books by ${author}` : 'Your books';
  // Unfinished books first, then the most recently changed.
  books.sort((a, b) => Number(a.finished) - Number(b.finished) || b.changed - a.changed);
  booksBox.replaceChildren(...(books.length
    ? books.flatMap((book) => safeCard(book, lessons))
    : [make('p', 'books-note', 'No books yet. Make your first one!')]));
  if (shelfMessage) booksBox.prepend(make('p', 'books-note shelf-message', `🎉 ${shelfMessage}`));
  shelfMessage = '';
}

/** "✏️ My own book": no lesson card, story cards or planning, straight to page 1 (saved at the first word or sticker). */
function startOwnBook() {
  const book = newOwnBook(newId(), Date.now());
  open = { book, removed: [], stored: false };
  location.hash = `book/${book.id}/0`;
}

ownButton.addEventListener('click', startOwnBook);

/** The learned lessons: those whose Learn part gave its sticker (the gifts setting's `lessons`). */
async function learnedLessons() {
  try { return collectionOf(await getSetting('gifts')).lessons; } catch { return []; }
}

/** The practiced lessons: those whose practice gave its sticker (the gifts setting's `practice`). */
async function practicedLessons() {
  try { return collectionOf(await getSetting('gifts')).practice; } catch { return []; }
}

/** "📖 Next lesson" (and a lesson card's "✏️ Write your story"): a new book for the current lesson. */
async function startLessonBook() {
  const lessons = await loadLessonData();
  if (!lessons?.lessons.length) { startOwnBook(); return; } // the only button: the writer's own book
  const progress = await getProgress();
  const lesson = currentLesson(progress, lessons.lessons);
  const book = { ...newBook(newId(), Date.now()), ...(lesson && { lesson: lesson.id }) }; // a book remembers its lesson
  open = { book, removed: [], stored: false }; // saved once the writer does something (hasWork), so backing out leaves no empty book
  // The lesson card (while lessons remain), then planning; every lesson book is offered planning.
  const pick = !lesson && pickOptions(progress, lessons.lessons).length > 0; // after the last lesson: pick one first
  location.hash = lesson ? `lesson/${book.id}/${lesson.id}/new` : pick ? `pick/${book.id}` : `plan/${book.id}/0`;
}

lessonButton.addEventListener('click', startLessonBook);

// "📒 Stickers" in the shelf's top row opens the sticker book.
shelf.querySelector('.gb-shelf-button').addEventListener('click', () => { location.hash = 'gifts'; });

// Not opened from the Home Screen: tell a grown-up the books may not be safe.
if (!isInstalled()) shelf.querySelector('.install-note').textContent = INSTALL_NOTE;

// The grown-up page opens when its button is held for 2 seconds.
holdToOpen(shelf.querySelector('.hold-button'), () => { location.hash = 'grown-ups'; });

// Refresh: save first, and only then load the app again (which gets the newest version).
const refresh = shelf.querySelector('.refresh-button');
refresh.addEventListener('click', async () => {
  refresh.disabled = true;
  refresh.textContent = 'Refreshing…';
  await saveNow();
  if (saveState === 'not-saved') { // never reload with words that are not saved
    shelfMark.update('not-saved');
    refresh.disabled = false;
    refresh.textContent = '↻ Refresh';
    return;
  }
  try {
    // Ask for the newest service worker too, so the offline copy is up to date.
    await (await navigator.serviceWorker?.getRegistration())?.update();
  } catch { /* offline, or no service worker: loading again still works */ }
  location.replace(location.pathname);
});

// ---------- The page screen ----------
//
// Writing comes first: the page screen has the words, the keys and a small
// picture that only shows. The picture is made from the words when the writer
// leaves the page (autopicture.js); changing it by hand comes at the end, in
// Finish's "Fix up your pictures" step (finish.js).
// The writer's own book (isOwnBook) can also change a page's picture while writing:
// "🎨 Picture" in the top row (or a tap on the small picture) opens that page's
// picture with the sticker tray ('#book/<id>/<page>/picture'), and "✓ Done" goes back
// to the words. Leaving the words first makes the picture from them, so it starts
// from that; once the writer changes it, it is the writer's (pictureByWriter).

let stickerList = null; // data/stickers.json, for the automatic pictures
loadStickerList().then((all) => { stickerList = all; }).catch(() => { /* no automatic pictures */ });
let storyCards = null; // data/story-cards.json: a kit page's picture starts from its who and where cards
loadLessonData().then((data) => { storyCards = data?.cards ?? null; });
const seedOf = (book) => (page) => kitSeed(storyCards, book, page);

let open = null; // { book, removed, stored }: the book being written; `removed` is a stack of pages that can be put back, the latest last
let screen = null; // the writer screen on show, if any
let writer = null;
let picture = null; // the small picture on show
let tell = null; // the Tell it row on show, if any
let onPage = null; // { bookId, pageId }: the page on show, so leaving it can make its picture
let stopWatching = null;
let shown = 0; // counts screens drawn, so a slow load for an old screen is ignored

function clearScreen() {
  writer?.remove();
  writer = null;
  picture?.remove();
  picture = null;
  tell?.remove(); // turns the microphone off
  tell = null;
  stopWatching?.();
  stopWatching = null;
  screen?.remove();
  screen = null;
}

/** The writer is leaving the page on show: make its picture from its words (unless the writer made it). */
function leavePage() {
  const here = onPage;
  onPage = null;
  if (!here || !open || open.book.id !== here.bookId || isNewer(open.book)) return;
  const index = open.book.pages.findIndex((page) => page.id === here.pageId); // gone after a Remove
  if (index < 0) return;
  const next = applyAutoPicture(open.book, index, stickerList, Date.now(), seedOf(open.book)(open.book.pages[index]));
  if (next !== open.book) changed(next);
}

/** Go to a page. Draws again even if the address is the same. */
function go(index) {
  const target = `#book/${open.book.id}/${index}`;
  if (location.hash === target) show();
  else location.hash = target;
}

/** The book changed: keep it, and save it (but never an empty book nobody did anything in). */
function changed(next) {
  open.book = next;
  if (open.stored || hasWork(next)) { // a plan answer, a story card or "Let's write together" is saved too
    open.stored = true;
    saveSoon(next);
  }
}

/**
 * The saved book with this id that this app can open, or undefined (the caller goes back to the shelf).
 * Saves what is waiting first: a back-swipe from Finish within a second of typing would otherwise read the book without its last letters.
 */
async function findBook(id) {
  await saveNow();
  try { return (await loadBooks()).find((one) => one.id === id && !isNewer(one)); } catch { return undefined; }
}

async function showPage(id, wanted, token, pictureMode = false) {
  if (!open || open.book.id !== id) {
    let book;
    book = await findBook(id);
    if (token !== shown) return;
    if (!book) { location.hash = ''; return; }
    open = { book, removed: [], stored: true };
  }
  const { book } = open;
  const index = Math.min(Math.max(wanted, 0), book.pages.length - 1);
  const drawPicture = pictureMode && isOwnBook(book); // a lesson book's pictures wait for Finish
  if (index !== wanted || !Number.isInteger(wanted) || pictureMode !== drawPicture) history.replaceState(null, '', `#book/${id}/${index}${drawPicture ? '/picture' : ''}`);
  const tellOn = await tellItOn();
  const lessons = await loadLessonData();
  if (token !== shown) return;
  screen = make('main', 'screen page-screen');
  if (drawPicture) drawPictureMode(book, index);
  else {
    drawTopRow(isOwnBook(book) ? index : null);
    const title = make('h1', 'screen-title', `Page ${index + 1} of ${book.pages.length}`);
    drawWriteMode(book, index, title, lessons, tellOn);
  }
  const mark = saveMark();
  stopWatching = onSaveState(mark.update);
  screen.append(mark.node);
  onPage = { bookId: id, pageId: book.pages[index].id };
  shelf.hidden = true;
  document.body.append(screen);
}

/** Open page `index`'s picture (the writer's own book). Replaces the address, so going back never stacks words and picture. */
const openPicture = (index) => location.replace(`#book/${open.book.id}/${index}/picture`);

/** The top row: back and Finish, and in the writer's own book "🎨 Picture" for page `pictureIndex` (null: none). */
function drawTopRow(pictureIndex = null) {
  const top = screen.appendChild(make('div', 'screen-top'));
  const back = top.appendChild(button('back', '←', () => { location.hash = ''; }));
  back.setAttribute('aria-label', 'Back to the bookshelf');
  top.append(make('span', 'top-gap'));
  if (pictureIndex !== null) {
    const art = top.appendChild(button('pill picture-button', '', () => openPicture(pictureIndex)));
    art.append(make('span', '', '🎨'), ' Picture');
    art.firstChild.setAttribute('aria-hidden', 'true');
    art.setAttribute('aria-label', `Make the picture for page ${pictureIndex + 1}`);
  }
  const finish = top.appendChild(button('pill pill-go', '✓ Finish', async () => {
    if (isBlank(open.book)) { location.hash = ''; return; }
    const { id } = open.book;
    // Every page the writer hasn't made a picture for gets one from its words, so "Fix up your pictures" has them.
    try { stickerList ??= await loadStickerList(); } catch { /* no automatic pictures */ }
    if (open?.book.id !== id) return;
    const pictured = applyAutoPictures(open.book, stickerList, Date.now(), seedOf(open.book));
    if (pictured !== open.book) changed(pictured);
    let lesson;
    try {
      lesson = await startFinish(open.book, await loadLessonData()); // the next lesson opens and saves first
    } catch {
      screen?.querySelector('.save-mark')?.removeAttribute('hidden'); // it didn't save: stay and show the mark
      return;
    }
    if (open?.book.id !== id) return; // left the book meanwhile
    changed({ ...open.book, ...lesson, finished: true, changed: Date.now() });
    await saveNow();
    if (saveState !== 'not-saved') location.hash = `finish/${open.book.id}`; // if it didn't save, stay and show the mark
  }));
  finish.setAttribute('aria-label', 'Finish the book');
}

/** A short side-to-side wiggle (styles in src/stickers.css), restarted if it is still going. */
function wiggle(node) {
  node.classList.remove('wiggle');
  void node.offsetWidth;
  node.classList.add('wiggle');
}

/** Prev, Add page, Remove, (after a Remove) put back, Next. Returns the "Add page" button so it can light up on a full page. */
function drawPageTools(book, index, chip) {
  const tools = screen.appendChild(make('div', 'page-tools'));
  if (chip) tools.append(chip); // "Page 2 of 3" sits here, so a squeezed picture can never clip it
  const previous = tools.appendChild(button('pill', '‹ Prev', () => go(index - 1)));
  previous.setAttribute('aria-label', 'Previous page');
  previous.disabled = index === 0;
  const add = tools.appendChild(button('pill', '+ Add page', () => {
    changed(addPage(open.book, index, Date.now()));
    go(index + 1);
  }));
  add.disabled = !canAddPage(book);
  const remove = tools.appendChild(button('pill', '✕ Remove', () => {
    const result = removePage(open.book, index, Date.now());
    if (!result.removed) return;
    open.removed.push(result.removed);
    changed(result.book);
    go(Math.min(index, result.book.pages.length - 1));
  }));
  remove.setAttribute('aria-label', 'Remove this page');
  remove.disabled = book.pages.length <= 1;
  if (open.removed.length) { // after a Remove: brings back the latest removed page, until the writer leaves the book
    const putBack = tools.appendChild(button('pill put-back', '↩', () => {
      const removed = open.removed.pop();
      changed(putBackPage(open.book, removed, Date.now()));
      go(Math.min(removed.index, open.book.pages.length - 1));
    }));
    putBack.append(make('span', 'sr-only', ' Put page back')); // the button is only an arrow, so the room stays for the words
    putBack.setAttribute('aria-label', 'Put page back');
    putBack.disabled = !canAddPage(book);
  }
  // On the last page, Next makes a new page (as "+ Add page" does), so keeping going never meets a dead button.
  // From a page with no words, stickers or scene it only wiggles, so a row of empty pages can't pile up.
  const last = index === book.pages.length - 1;
  const next = tools.appendChild(button('pill', 'Next ›', () => {
    if (!last) { go(index + 1); return; }
    const page = open.book.pages[index];
    if (!page.text.trim() && !page.stickers?.length && !page.scene) { wiggle(next); return; }
    changed(addPage(open.book, index, Date.now()));
    go(index + 1);
  }));
  next.setAttribute('aria-label', last ? 'Next page (a new one)' : 'Next page');
  next.disabled = last && !canAddPage(book);
  return add;
}

/** The page: a small picture (it only shows; it is made from the words), the page tools, the writing area and keys. */
function drawWriteMode(book, index, title, lessons, tellOn) {
  title.classList.add('page-label');
  const lesson = lessons?.lessons.find((one) => one.id === book.lesson);
  const cards = ideaCards(questionsOf(lessons), book); // "Plan your own way" can ask a few more
  const kit = kitFor(lessons, book); // a story kit book: this page's prompt and cards, and "Need an idea?" cards
  const strip = kit && kitStrip(kit, lessons.cards, book, index);
  const own = kit ? ownIdeas(kit, lessons.cards, book, index) : [];
  if (lesson || cards.length || own.length) screen.classList.add('has-lesson');
  const lessonRow = lesson || cards.length || own.length
    ? screen.appendChild(lessonBar({
      lesson, cards, strip, ownIdeas: own, ideasHeading: lessons?.cards?.screen?.ideas,
      onLesson: () => { location.hash = `lesson/${book.id}/${lesson.id}/${index}`; },
    }))
    : null;
  const slot = screen.appendChild(make('div', 'picture-slot'));
  // Under 24px tall the picture is a useless sliver: hide it (the slot stays, so the layout doesn't move).
  new ResizeObserver(() => slot.classList.toggle('slot-tiny', slot.clientHeight < 24)).observe(slot);
  picture = mountPicture(slot, { stickers: book.pages[index].stickers, scene: book.pages[index].scene }); // read-only
  if (isOwnBook(book)) { // the writer's own book: a tap on the small picture opens it too (as "🎨 Picture" does)
    slot.classList.add('picture-opens');
    slot.addEventListener('click', () => openPicture(index));
  }
  if (tellOn) {
    const here = open;
    // A recording keeps the book, even before it has words.
    const onSaved = () => { if (!here.stored) { here.stored = true; saveSoon(here.book); } };
    tell = mountTellIt(lessonRow?.querySelector('.lesson-row') ?? screen, { inRow: Boolean(lessonRow), bookId: book.id, pageId: book.pages[index].id, onSaved });
    screen.classList.add('has-tell');
  }

  const add = drawPageTools(book, index, title);
  const showFull = (text) => {
    const full = isFull({ text, limit: LIMIT }) && canAddPage(open.book);
    add.classList.toggle('pill-go', full); // a full page: "Add page" turns orange
    add.textContent = '+ Add page';
  };
  showFull(book.pages[index].text);

  writer = mountWriter(screen, {
    text: book.pages[index].text,
    label: `Words for page ${index + 1}`,
    fullNote: canAddPage(book) ? '✋ Page full! Tap + Add page.' : '✋ This page is full.',
    onFull: () => {
      if (add.disabled) return;
      wiggle(add);
    },
    onChange: (text) => {
      changed(setPageText(open.book, index, text, Date.now()));
      showFull(text);
    },
  });
}

/**
 * The writer's own book: page `index`'s picture, to change while writing. ← and "✓ Done" go back to
 * the words. The same picture and sticker tray as Finish's "Fix up your pictures", with the page's words
 * under it, so the picture can follow them.
 */
function drawPictureMode(book, index) {
  screen.classList.add('picture-mode', 'page-picture'); // an iPad held sideways puts the tray beside the picture (styles.css)
  const words = () => location.replace(`#book/${book.id}/${index}`);
  const top = screen.appendChild(make('div', 'screen-top'));
  const back = top.appendChild(button('back', '←', words));
  back.setAttribute('aria-label', 'Back to the words');
  top.append(make('h1', 'screen-title', `Picture for page ${index + 1}`));
  const done = top.appendChild(button('pill pill-go', '✓ Done', words));
  done.setAttribute('aria-label', 'Done: back to the words');
  picture = mountPicture(screen, {
    stickers: book.pages[index].stickers,
    scene: book.pages[index].scene,
    editable: true,
    words: book.pages[index].text.trim(),
    onChange: (stickers) => changed(setPageStickers(open.book, index, stickers, Date.now())),
    onScene: (scene) => changed(setPageScene(open.book, index, scene, Date.now())),
  });
  picture.node.classList.add('fix-picture');
}

// ---------- The reading view ----------

async function showRead(id, token) {
  let book;
  book = await findBook(id);
  if (token !== shown) return;
  if (!book) { location.hash = ''; return; }
  screen = make('main', 'screen reading');
  showReading(screen, book, { onClose: () => { location.hash = ''; }, together: true }); // a lesson book's "Let's write together" first
  shelf.hidden = true;
  document.body.append(screen);
}

// ---------- After Finish: title, author name, cover, lesson steps ----------

async function showFinishScreen(id, token) {
  let book;
  let author;
  book = await findBook(id);
  try { author = await getSetting('author'); } catch { /* asked for again */ }
  const lessons = await loadLessonData();
  const progress = lessons ? await getProgress() : undefined; // which earlier lessons' moves "Pick one thing to add" offers
  if (token !== shown) return;
  if (!book) { location.hash = ''; return; }
  screen = make('main', 'screen finish-screen');
  const mark = saveMark();
  stopWatching = onSaveState(mark.update);
  screen.append(mark.node);
  const body = screen.appendChild(make('div', 'finish-body'));
  showFinish(body, {
    book,
    author,
    lessons,
    progress,
    onBook: saveSoon,
    onAuthor: (name) => setSetting('author', name).catch(() => mark.update('not-saved')), // the name didn't save: show the mark
    onDone: async () => {
      await saveNow();
      if (saveState === 'not-saved') return; // stay and show the mark
      shelfMessage = 'Your book is on the shelf!';
      location.hash = '';
    },
    onWrite: async () => { await saveNow(); location.hash = `book/${id}/0`; }, // "Do it", "Add it" or "Go back and add it"
  });
  shelf.hidden = true;
  document.body.append(screen);
}

// ---------- The lesson screens ----------

/**
 * The lesson part's sticker gift, drawn in `slot` at the end of "Let's write together":
 * once per lesson, ever (src/gifts.js). A practice's gift is the same, with giver { practice: id }. Tapping it opens it; "Add to my sticker book" keeps it
 * and says so, without leaving the lesson (the lesson's book comes next). Returns a function
 * that keeps the gift if it hasn't been kept yet (the lesson's last button calls it).
 */
function lessonGift(slot, lessonId, giver = { lesson: lessonId }) {
  let gift = null;
  let keeping = null;
  const keep = () => {
    if (gift) {
      const sticker = gift;
      gift = null;
      keeping = getSetting('gifts')
        .then((saved) => setSetting('gifts', keepGiftFrom(saved, giver, sticker)))
        .catch(() => { /* not kept: the lesson offers its gift again next time */ });
    }
    return keeping;
  };
  getSetting('gifts').catch(() => undefined).then((saved) => {
    gift = slot.isConnected ? giftFrom(collectionOf(saved), giver) : null;
    if (!gift) { slot.remove(); return; } // given already (or every sticker is rainbow): nothing is said
    const sticker = gift;
    drawGift(slot, sticker, {
      onOpen: () => { keep(); }, // opened is kept, as at the end of Finish
      onBook: async () => {
        await keep();
        slot.querySelector('.gb-gift-add')?.replaceWith(make('span', 'gb-gift-kept', '📒 In your sticker book!'));
      },
    });
  });
  return keep;
}

async function showLessonRoute(parts, token) {
  const [kind, bookId] = parts;
  const data = await loadLessonData();
  if (data && bookId !== '-' && (!open || open.book.id !== bookId)) {
    const book = await findBook(bookId);
    if (book) open = { book, removed: [], stored: true };
  }
  const progress = data ? await getProgress() : undefined;
  const learned = data ? await learnedLessons() : [];
  if (token !== shown) return;
  const book = open?.book.id === bookId ? open.book : null;
  screen = make('main', `screen ${kind}-screen`);
  const drawn = data && drawLessonRoute(screen, parts, {
    data,
    book,
    progress,
    onPick: (id) => { open.book = withPickedLesson(open.book, id, data.lessons); },
    onAnswer: (id, text) => changed(setPlanAnswer(open.book, id, text, Date.now())),
    onCard: (part, id) => changed(pickCard(open.book, data.cards, part, id, Date.now())),
    onKitDone: () => { // a surprise card for any row left empty, then the pages from the kit (only while no page has words)
      const kit = kitFor(data, open.book);
      const picked = pickTheRest(open.book, kit, data.cards, Date.now());
      changed(applyKit(picked, kit, data.cards, Date.now(), newId, isScene));
    },
    onTogether: (together) => { if (open?.book.id === bookId) changed(setTogether(open.book, together, Date.now())); },
    lessonGift,
    learned,
    onStory: startLessonBook,
    go: (hash, replace) => (replace ? location.replace(`#${hash}`) : (location.hash = hash)),
  });
  if (drawn === false || !data) { screen.remove(); screen = null; location.hash = ''; return; }
  if (drawn) writer = drawn; // the planning answer's writing area
  shelf.hidden = true;
  document.body.append(screen);
}

// ---------- A practice (the Practice pond) ----------

async function showPracticeScreen(lessonId, token) {
  const data = await loadLessonData();
  const progress = data && await getProgress();
  if (token !== shown) return;
  const open = data ? practiceLessons(progress, data.lessons) : [];
  const lesson = open.find((one) => one.id === lessonId);
  const rounds = lesson ? practiceRounds(lesson, open, data.examples) : [];
  if (!rounds.length) { location.hash = data ? 'practice' : ''; return; } // not open yet (or no lessons): back to where it can be
  screen = make('main', 'screen practice-screen');
  const back = () => { location.hash = 'practice'; };
  showPractice(screen, { lesson, rounds, onBack: back, onDone: back, offerGift: (slot) => lessonGift(slot, lesson.id, { practice: lesson.id }) });
  shelf.hidden = true;
  document.body.append(screen);
}

// ---------- The Lessons screen ----------

async function showLessonsScreen(token) {
  const data = await loadLessonData();
  const progress = data && await getProgress();
  const learned = data ? await learnedLessons() : [];
  if (token !== shown) return;
  screen = make('main', 'screen lessons-screen');
  if (!showLessons(screen, { data, progress, learned, onBack: () => { location.hash = ''; } })) { screen = null; location.hash = ''; return; }
  shelf.hidden = true;
  document.body.append(screen);
  showCurrent(screen);
}

// ---------- The Practice pond and Tadpole's books (the two buttons under the Lessons row) ----------

async function showListScreen(kind, token) {
  const data = await loadLessonData();
  const progress = data && await getProgress();
  const practiced = data ? await practicedLessons() : [];
  if (token !== shown) return;
  screen = make('main', `screen lessons-screen ${kind === 'practice' ? 'pond-screen' : 'library-screen'}`);
  const draw = kind === 'practice' ? showPracticePond : showLibrary;
  if (!draw(screen, { data, progress, practiced, onBack: () => { location.hash = ''; } })) { screen = null; location.hash = ''; return; }
  shelf.hidden = true;
  document.body.append(screen);
}

// ---------- The sticker book ----------

async function showGiftsScreen(page, token) {
  let collection;
  try { collection = collectionOf(await getSetting('gifts')); } catch { collection = collectionOf(); } // can't be read: shown empty
  if (token !== shown) return;
  screen = make('main', 'screen gifts-screen');
  const at = /^\d+$/.test(page ?? '') ? Number(page) : null; // '#gifts/3': page 4; anything else: the covers
  showGiftBook(screen, { collection, page: at, onBack: () => { location.hash = ''; } });
  shelf.hidden = true;
  document.body.append(screen);
}

// ---------- Choosing the screen ----------

async function show() {
  const token = ++shown;
  const parts = location.hash.slice(1).split('/');
  const [kind, id, page] = parts;
  leavePage(); // before the book can be let go, so the picture is saved with it
  clearScreen();
  const lessonScreen = ['lesson', 'kit', 'plan', 'example', 'pick'].includes(kind); // these keep the book that is open
  if (!(kind === 'book' || lessonScreen) || (open && open.book.id !== id)) { // leaving the book: the put-back is gone, and so are removed pages' recordings
    if (open) deleteRecordings(open.book.id, open.book.pages.map((one) => one.id)).catch(() => {});
    open = null;
  }
  const grownupsOpen = location.hash === '#grown-ups';
  grownups.hidden = !grownupsOpen;
  if (grownupsOpen) {
    shelf.hidden = true;
    showGrownup(grownups, { onBack: () => { location.hash = ''; } });
    return;
  }
  grownups.replaceChildren();
  if (kind === 'book' && id) await showPage(id, Number(page) || 0, token, parts[3] === 'picture');
  else if (kind === 'read' && id) await showRead(id, token);
  else if (kind === 'finish' && id) await showFinishScreen(id, token);
  else if (lessonScreen && id) await showLessonRoute(parts, token);
  else if (kind === 'lessons') await showLessonsScreen(token);
  else if (kind === 'practice' && id) await showPracticeScreen(id, token);
  else if (kind === 'practice' || kind === 'library') await showListScreen(kind, token);
  else if (kind === 'gifts') await showGiftsScreen(id, token);
  else {
    shelf.hidden = true; // until the books are read, so an old shelf is never shown
    await showShelf(token);
  }
}

addEventListener('hashchange', show);
show();

// Sync (src/synced.js): off until a grown-up turns it on. It runs when the app opens,
// when it comes back on screen, and when the connection returns. Lessons or stickers
// from another device draw the shelf and its screens again, never a page being written.
sync.syncNow();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync.syncNow(); });
addEventListener('online', () => sync.syncNow());
onArrived(() => {
  const [kind, id] = location.hash.slice(1).split('/');
  if (['', 'lessons', 'library', 'gifts'].includes(kind) || (kind === 'practice' && !id)) show();
});
