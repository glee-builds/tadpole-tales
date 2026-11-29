// finish.js: what comes after "Finish". The book's title, "Fix up your
// pictures" (optional: each page's picture, made from its words, can be
// changed here with the sticker tray), the author name (only the first time)
// and the cover (it starts with the first page's picture); then, once the lesson wording
// (data/lessons.json) is there, the steps that teach: "Hear your book", the
// self-check, one "make it better" job, an optional spelling check, and a kind message. Without the
// wording it stops after the cover, as before lessons. A lesson with "fix": "choose" (20 to 24,
// src/ownway.js) has the writer pick the job instead: "Hear your book" comes after the checks, then
// "Pick one thing to add" shows a tile for each earlier open lesson's move.
//
// The page screen's Finish button calls startFinish, which opens the next
// lesson and saves it; then the book is saved as finished; only then does
// this screen open. `lessons` is loadLessonData() (lesson-screens.js), null without the files. Every step saves as it goes (through onBook and onAuthor),
// so closing the app at any step loses nothing. Each step can be skipped.
// Nothing here says right or wrong: a self-check tap is only marked.
// The writer's own book (isOwnBook in book.js) has no lesson: after the cover it has
// "Hear your book", the spelling check and the kind message, and no self-check or job.
// The kind message brings a sticker gift the first time a book reaches it (src/gifts.js): a tap
// opens it, and "Add to my sticker book" shows it in the book (#gifts/<page>). A book gives one gift,
// ever: finishing it again (Edit, then Finish) gives none. The gift is kept even if Done is tapped first.
//
//   showFinish(screen, { book, author, lessons, progress, onBook(book), onAuthor(name), onWrite(), onDone() })

import { make, button } from './ui.js';
import { mountWriter } from './keyboard.js';
import { mountPicture } from './stickers.js';
import { showReading } from './reading.js';
import { showPolish, namesFrom } from './polish-screen.js';
import { canSpeak, voiceMissing } from './voice.js';
import { getSetting, setSetting, saveNow } from './store.js';
import { TITLE_LIMIT, isOwnBook, setTitle, setCoverStickers, setCoverScene, setPageStickers, setPageScene, movePage } from './book.js';
import { currentLesson, openLessonAfterFinish, selfCheckFor, jobFor, praiseFor, sentencesOf } from './lessons.js';
import { fixMoves } from './ownway.js';
import { giftFor, keepGift, collectionOf } from './gifts.js';
import { drawGift } from './gift-book.js';

export const NAME_LIMIT = 20;
const MARKED = 700; // ms a marked self-check tap stays on show before the next step
const HAS_SOUND = /[\p{L}\p{N}]/u; // a "sentence" that is only "..." can't be tapped

/**
 * At "Finish": the book's lesson id (kept if it has one, else the current
 * lesson's; null when every lesson is done) and the progress with the next
 * lesson open. A book finished before (opened again with Edit) opens none, and so
 * does the writer's own book (isOwnBook): it has no lesson and never moves the lessons on.
 */
export function finishLesson(book, progress, lessons) {
  if (isOwnBook(book)) return { lesson: null, progress };
  if (book.finished) return { lesson: book.lesson ?? null, progress };
  return {
    lesson: book.lesson ?? currentLesson(progress, lessons)?.id ?? null,
    progress: openLessonAfterFinish(progress ?? {}, lessons, book.id),
  };
}

/**
 * "Finish" was tapped: open the next lesson and save that first. Returns the
 * fields to add to the book ({ lesson }, or nothing without the lesson files).
 * Throws if the progress can't be saved.
 */
export async function startFinish(book, data) {
  if (!data || isOwnBook(book)) return {}; // the writer's own book: no lesson, and the progress is not read or saved
  const progress = await getSetting('progress');
  const done = finishLesson(book, progress, data.lessons);
  if (done.progress !== progress) await setSetting('progress', done.progress);
  return { lesson: done.lesson };
}

/**
 * What the steps after the cover need: the book's lesson (null if it has none),
 * its self-check, the spiral check and its one job (each null when left out), and
 * `moves`: for a lesson that lets the writer pick the job, the moves to pick from
 * (fixMoves in ownway.js, with `progress`; [] otherwise, and then the job is the lesson's as before).
 * The self-check asks about the lesson's own idea; the spiral check (the lesson's
 * `spiral`, from lesson 2 on) asks the self-check of an earlier lesson, so old
 * ideas come back. Only tips of lessons up to the book's own can choose the job.
 * The writer's own book has none of them.
 */
export function lessonPlan(lessons, book, progress) {
  const at = isOwnBook(book) ? -1 : lessons.findIndex((one) => one.id === book.lesson);
  const lesson = lessons[at] ?? null;
  const back = lesson && lessons.slice(0, at).find((one) => one.id === lesson.spiral); // only an earlier lesson
  return {
    lesson,
    check: lesson && selfCheckFor(lesson, book),
    spiral: (back && selfCheckFor(back, book)) || null,
    job: (lesson && jobFor(lesson, book, lessons.slice(0, at + 1))) || null,
    moves: lesson ? fixMoves(lessons, book, progress) : [],
  };
}

/** The picture a new cover starts with: the first page's picture that has stickers or a scene, else null. */
export function firstPicture(book) {
  const page = book.pages.find((one) => one.stickers?.length || one.scene);
  return page ? { stickers: page.stickers, scene: page.scene ?? null } : null;
}

/** The kind message: the lesson's praise for the tapped page(s), else the plain "you finished" one. */
export const kindWords = (data, lesson, tapped) => (lesson && praiseFor(lesson, tapped)) || data.messages.finished;

/**
 * The steps, in order. Without the lesson wording, only the first four (three once the author name is known).
 * With moves to pick from, "Hear your book" comes just before "Pick one thing to add" (fix), in the job's place.
 */
export function stepsFor(author, data, plan) {
  const steps = ['title', 'pictures', ...(author ? [] : ['name']), 'cover'];
  if (!data) return steps;
  const checks = [...(plan.check ? ['check'] : []), ...(plan.spiral ? ['spiral'] : [])];
  if (plan.moves?.length) return [...steps, ...checks, 'hear', 'fix', 'polish', 'kind'];
  return [...steps, 'hear', ...checks, ...(plan.job ? ['job'] : []), 'polish', 'kind'];
}

export function showFinish(screen, { book, author, lessons, progress, onBook, onAuthor, onWrite, onDone }) {
  if (!lessons?.messages) lessons = null; // no kind message to end on: the steps stop after the cover
  let writer = null;
  let picture = null;
  let reading = null;
  let polish = null;
  let at = 0;
  let tapped = []; // the self-check's marked page(s), 0-based (the kind message names the first)
  let pictureAt = 0; // the page on show in "Fix up your pictures"
  let pictured = false; // something was changed there: its button says "Done", not "Skip"
  let moved = false; // a page was moved there: the self-check's pages are worked out again after it
  let plan = lessons ? lessonPlan(lessons.lessons, book, progress) : null;
  let move = null; // the move tapped in "Pick one thing to add", while its job line shows
  let noVoice = !canSpeak();
  let gift = null; // the sticker the kind message offers, until it is kept
  const allSteps = () => stepsFor(author, lessons, plan).filter((step) => !(noVoice && step === 'hear'));
  let steps = allSteps();
  if (!noVoice) {
    voiceMissing().then((missing) => { // no English voice: "Hear your book" is left out, unless already on show
      const hear = steps.indexOf('hear');
      if (missing && hear > at) { noVoice = true; steps.splice(hear, 1); }
    });
  }

  /** Draw step `at`: a heading and its button on top, then the step itself. */
  function draw() {
    clear();
    const step = steps[at];
    if (step === 'polish') { // draws its own title and Skip, or nothing when there is nothing to ask
      polish = showPolish(screen, {
        book, names: namesFrom(book, author), onExit: next,
        onBook: async (changed) => { book = changed; onBook(book); await saveNow(); }, // saved before the next word
      });
      return;
    }
    const top = screen.appendChild(make('div', 'screen-top finish-top'));
    const heading = top.appendChild(make('h1', 'screen-title', {
      title: 'What\'s your book called?',
      pictures: 'Fix up your pictures',
      name: 'What\'s your author name?',
      cover: 'Add stickers to your cover',
      hear: 'Hear your book',
      check: plan?.check?.prompt,
      spiral: plan?.spiral?.prompt,
      job: 'Make it better',
      fix: lessons?.ownWay?.fixTitle ?? 'Pick one thing to add',
      kind: book.title.trim() || 'My book',
    }[step]));
    const go = top.appendChild(button('pill', 'Skip', next));
    /** One button: "Skip" while empty, then "Next" or "Done". */
    const label = (has) => {
      go.textContent = has ? (at === steps.length - 1 ? '✓ Done' : 'Next ›') : 'Skip';
      go.classList.toggle('pill-go', has);
    };
    heading.setAttribute('tabindex', '-1');

    if (step === 'title') {
      label(Boolean(book.title));
      writer = mountWriter(screen, {
        text: book.title, limit: TITLE_LIMIT, label: 'Your book\'s title',
        onChange: (text) => { book = setTitle(book, text, Date.now()); onBook(book); label(Boolean(text.trim())); },
      });
    } else if (step === 'name') {
      label(false);
      writer = mountWriter(screen, {
        text: '', limit: NAME_LIMIT, label: 'Your author name',
        onChange: (text) => { author = text.trim(); onAuthor(author); label(Boolean(author)); },
      });
    } else if (step === 'pictures') {
      heading.append(make('span', 'finish-optional', ' (optional)'));
      drawPictures(go);
    } else if (step === 'cover') {
      const start = book.cover ? null : firstPicture(book); // a new cover starts with the first page's picture
      if (start) {
        book = setCoverStickers(book, start.stickers, Date.now());
        if (start.scene) book = setCoverScene(book, start.scene, Date.now());
        onBook(book);
      }
      const madeCover = () => (book.cover?.stickers ?? []).length > 0 || Boolean(book.cover?.scene); // "Next" once there is something on it
      const cover = screen.appendChild(make('div', 'finish-cover'));
      cover.append(make('p', 'finish-title', book.title.trim() || 'My book'));
      picture = mountPicture(cover, {
        stickers: book.cover?.stickers ?? [],
        scene: book.cover?.scene,
        editable: true,
        onChange: (stickers) => { book = setCoverStickers(book, stickers, Date.now()); onBook(book); label(madeCover()); },
        onScene: (scene) => { book = setCoverScene(book, scene, Date.now()); onBook(book); label(madeCover()); },
      });
      if (author) picture.node.after(make('p', 'finish-by', `by ${author}`));
      label(madeCover());
    } else if (step === 'hear') {
      label(false);
      const area = screen.appendChild(make('div', 'finish-hear'));
      reading = showReading(area, book, {}); // from page 1, with no top row of its own
      area.querySelector('.read-voice').addEventListener('click', () => label(true));
    } else if (step === 'check') {
      tapped = [];
      drawCheck(heading, plan.check, tapped);
    } else if (step === 'spiral') { // an earlier lesson's check; the kind message still names the first one's tap
      drawCheck(heading, plan.spiral, []);
    } else if (step === 'fix') {
      go.remove(); // "Not this time" is this step's Skip
      drawFix(top);
    } else if (step === 'job') {
      go.remove(); // "Not now" is this step's Skip
      card('✨', plan.job, [button('pill', 'Not now ›', next), button('pill pill-go', '✏️ Do it', onWrite)]);
    } else {
      label(true);
      card('🎉', kindWords(lessons, plan.lesson, tapped), []).append(make('p', 'finish-card-more', `📖 ${lessons.messages.readItToSomeone}`));
      offerGift();
    }
  }

  /** Under the kind message: this book's sticker gift, if it hasn't given one yet. */
  function offerGift() {
    const here = at;
    const slot = screen.appendChild(make('div', 'gb-gift-slot'));
    getSetting('gifts').catch(() => undefined).then((saved) => {
      gift = at === here && slot.isConnected ? giftFor(collectionOf(saved), book.id) : null;
      if (!gift) { slot.remove(); return; } // given already (or every sticker is rainbow): no gift, and nothing is said
      const sticker = gift;
      drawGift(slot, sticker, {
        onOpen: keepSticker,
        onBook: async () => { await keepSticker(); await saveNow(); location.hash = `gifts/${sticker.page}`; },
      });
    });
  }

  /** Put the offered sticker in the sticker book, and mark this book as having given its gift (once). */
  let keeping = Promise.resolve();
  function keepSticker() {
    if (gift) {
      const sticker = gift;
      gift = null;
      keeping = getSetting('gifts')
        .then((saved) => setSetting('gifts', keepGift(saved, book.id, sticker)))
        .catch(() => { /* not kept: the book offers its gift again next time */ });
    }
    return keeping;
  }

  /**
   * "Fix up your pictures": one page at a time, with the same picture and sticker tray as
   * the page screen's Picture mode had, the page's Move buttons, and Prev and Next. The top button says
   * "Skip" (the pictures made from the words stay) until something changes, then "Done".
   */
  function drawPictures(go) {
    screen.classList.add('picture-mode'); // an iPad held sideways puts the tray beside the picture (styles.css)
    const index = Math.min(pictureAt, book.pages.length - 1);
    const done = (has) => {
      go.textContent = has ? '✓ Done' : 'Skip';
      go.classList.toggle('pill-go', has);
    };
    done(pictured);
    const fixed = () => { pictured = true; done(true); };
    const head = screen.appendChild(make('div', 'page-head'));
    const title = make('h2', 'page-label', `Page ${index + 1} of ${book.pages.length}`);
    // "Move" buttons, tinted, so they are not read as Prev and Next (which only go to another page).
    const [earlier, later] = [['◀ Move', 'Move this page earlier', -1], ['Move ▶', 'Move this page later', 1]].map(([words, label, step]) => {
      const moveButton = button('pill move-page', words, () => {
        book = movePage(book, index, index + step, Date.now());
        onBook(book);
        moved = true;
        pictureAt = index + step;
        fixed();
        draw();
      });
      moveButton.setAttribute('aria-label', label);
      moveButton.disabled = index + step < 0 || index + step >= book.pages.length;
      return moveButton;
    });
    head.append(earlier, title, later);
    picture = mountPicture(screen, {
      stickers: book.pages[index].stickers,
      scene: book.pages[index].scene,
      editable: true,
      words: book.pages[index].text.trim(),
      onChange: (stickers) => { book = setPageStickers(book, index, stickers, Date.now()); onBook(book); fixed(); },
      onScene: (scene) => { book = setPageScene(book, index, scene, Date.now()); onBook(book); fixed(); },
    });
    picture.node.classList.add('fix-picture');
    const tools = screen.appendChild(make('div', 'page-tools'));
    const previous = tools.appendChild(button('pill', '‹ Prev', () => { pictureAt = index - 1; draw(); }));
    previous.setAttribute('aria-label', 'Previous page');
    previous.disabled = index === 0;
    const following = tools.appendChild(button('pill', 'Next ›', () => { pictureAt = index + 1; draw(); }));
    following.setAttribute('aria-label', 'Next page');
    following.disabled = index === book.pages.length - 1;
  }

  /**
   * "Pick one thing to add": a tile for each move; a tap shows that move's job line with
   * "Add it" (back to the book's pages) and "Not this time". ← goes back to the tiles. Nothing is marked.
   */
  function drawFix(top) {
    const words = lessons.ownWay ?? {};
    const skip = `${words.notThisTime ?? 'Not this time'} ›`;
    if (move) {
      const back = button('back', '←', () => { move = null; draw(); });
      back.setAttribute('aria-label', 'Back to the moves');
      top.prepend(back);
      top.append(make('span', 'top-balance'));
      card(move.emoji, move.job, [button('pill', skip, next), button('pill pill-go', `✏️ ${words.addIt ?? 'Add it'}`, onWrite)]);
      return;
    }
    if (words.fixSay) screen.append(make('p', 'fix-say', words.fixSay));
    const grid = screen.appendChild(make('div', 'fix-moves'));
    for (const one of plan.moves) {
      const tile = grid.appendChild(button('fix-move', '', () => { move = one; draw(); }));
      tile.append(make('span', 'fix-move-emoji', one.emoji), make('span', 'fix-move-words', one.words));
      tile.firstChild.setAttribute('aria-hidden', 'true');
    }
    screen.appendChild(make('div', 'finish-choices')).append(button('pill fix-skip', skip, next));
  }

  /** A big card: an icon, words, and buttons under them. */
  function card(icon, words, buttons) {
    const box = screen.appendChild(make('div', 'finish-card'));
    box.append(make('p', 'finish-card-icon', icon), make('p', 'finish-card-words', words));
    box.firstChild.setAttribute('aria-hidden', 'true');
    if (buttons.length) box.appendChild(make('div', 'finish-choices')).append(...buttons);
    return box;
  }

  /**
   * A self-check (`check`): tap a page then a second one, or tap a sentence. A tap is marked
   * (into `marks`), then the next step comes.
   */
  function drawCheck(heading, check, marks) {
    let done = false;
    const mark = (node, page) => {
      if (done) return;
      node.classList.add('finish-picked');
      node.setAttribute('aria-pressed', 'true');
      marks.push(page);
      if (check.kind === 'two-pages' && marks.length === 1) { heading.textContent = check.secondPrompt; return; }
      done = true;
      const here = at;
      setTimeout(() => { if (at === here && screen.isConnected) next(); }, MARKED);
    };

    if (check.kind === 'two-pages') {
      const grid = screen.appendChild(make('div', `finish-pages${check.pages.length > 4 ? ' finish-pages-many' : ''}`));
      for (const page of check.pages) {
        const tile = grid.appendChild(button('finish-page', '', () => mark(tile, page)));
        tile.append(make('span', 'finish-page-number', `Page ${page + 1}`), make('span', 'finish-page-words', book.pages[page].text));
      }
    } else {
      // One page of sentences at a time, each one a button.
      const list = screen.appendChild(make('div', 'finish-sentences'));
      const nav = make('div', 'read-nav');
      const previous = nav.appendChild(button('pill', '‹ Previous', () => showPage(shown - 1)));
      const count = nav.appendChild(make('p', 'read-count'));
      const following = nav.appendChild(button('pill', 'Next ›', () => showPage(shown + 1)));
      let shown = 0;
      const showPage = (to) => {
        shown = to;
        const page = check.pages[shown];
        list.replaceChildren(...sentencesOf(book, page).filter((one) => HAS_SOUND.test(one.text)).map((one) => {
          const choice = button('finish-sentence', one.text.trim(), () => mark(choice, page));
          return choice;
        }));
        count.textContent = `Page ${page + 1}`;
        previous.disabled = shown === 0;
        following.disabled = shown === check.pages.length - 1;
      };
      showPage(0);
      if (check.pages.length > 1) screen.append(nav);
    }

    // "I don't have one yet": a kind offer to go back and add it, or carry on. A first tap
    // already made (a two-page check) is kept, so the kind message can still name it.
    screen.appendChild(button('pill finish-not-yet', `✋ ${check.notYet}`, () => {
      if (done) return;
      clear();
      screen.appendChild(make('div', 'screen-top finish-top')).append(make('h1', 'screen-title', check.prompt));
      card('🌱', check.notYetOffer, [button('pill', 'Carry on ›', next), button('pill pill-go', '✏️ Go back and add it', onWrite)]);
    }));
  }

  function clear() {
    writer?.remove();
    picture?.remove();
    reading?.stop();
    polish?.remove();
    writer = picture = reading = polish = null;
    screen.replaceChildren();
    screen.classList.remove('picture-mode');
  }

  function next() {
    move = null;
    if (steps[at] === 'pictures' && moved && lessons) { // pages moved: the self-check's pages follow them
      plan = lessonPlan(lessons.lessons, book, progress);
      steps = [...steps.slice(0, at + 1), ...allSteps().slice(at + 1)];
    }
    if (at < steps.length - 1) { at++; draw(); } else keepSticker().then(onDone); // Done before opening the gift still keeps it
  }

  draw();
  return { remove: clear };
}
