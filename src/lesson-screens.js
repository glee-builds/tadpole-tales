// lesson-screens.js: the lesson screens and the pieces of the other screens that come from lessons.
//
// The wording is data (data/lessons.json and data/examples.json). If either file can't be
// loaded (not there yet, or offline and never saved), loadLessonData() gives null and the
// app does what it did before lessons: no card, no planning, no Lessons row on the shelf.
//
// Screens, by location.hash (the book id is '-' when no book is open):
//   lesson/<book>/<lesson>/<from>   the lesson card. <from> is where it was opened:
//                                   'new' (a new book: "Try it" goes on to planning), 'shelf' (the Lessons screen,
//                                   which Done and ← go back to), or a page number
//   pick/<book>                     after the last lesson: which lesson to keep in mind (then its card, or planning)
//   kit/<book>                      "Story cards": the story kit book's cards for the book's lesson (src/kit-screen.js)
//   plan/<book>/<n>                 "Plan your story", question n (from 0) of the questions for this book (planningFor)
//   plan/<book>/0, plan/<book>/<id>  for a lesson with "planning": "choose" (20 to 24, src/ownway.js): "Plan your own way",
//                                   the story-part tiles, and the one question of the tile with that id
//   lesson/<book>/<lesson>/<from>/watch     I do: "Watch Tadpole" (src/teach-screens.js)
//   lesson/<book>/<lesson>/<from>/together  we do: "Let's write together", then on to the book (you do)
//   example/<book>/<lesson>/<from>  the example story, then "Find it"; <from> as above, or 'direct' from Tadpole's books ('#library')
//                                   on the Lessons screen (Close goes back there)
// The end of "Let's write together" is kept on the book (onTogether), so a lesson book is saved before its first word.
// A lesson without `think` stops (examples.json) or a `weDo` block (lessons.json) skips that step.
// A lesson with a `kit` (and data/story-cards.json there) makes a story kit book (src/kit.js):
// "Try it in your book" goes to the story cards, then planning only for the writer's own parts
// (none: straight to the book), then the book with its pages made from the kit.
// Nothing here says right or wrong: a tap only lights up a place.

import { make, button } from './ui.js';
import { mountWriter } from './keyboard.js';
import { mountPicture } from './stickers.js';
import { showReading } from './reading.js';
import { sentencesOf, openedLessons, checkFind, pickOptions, lessonParts } from './lessons.js';
import { PLAN_LIMIT, planOf } from './plan.js';
import { thinkStops, weDoOf, stepsFor, stepAfter, stepBefore } from './teach.js';
import { showWatch, showTogether } from './teach-screens.js';
import { kitOf, planningFor } from './kit.js';
import { showKit } from './kit-screen.js';
import { choosesPlan, allQuestions, planTiles } from './ownway.js';

let loaded; // the one load of the lesson files, for this visit to the app

/**
 * { lessons, planning, planningMore, ownWay, messages, examples, cards } from the lesson files, or null if they are missing or odd.
 * `planningMore` (questions only "Plan your own way" asks) and `ownWay` (its words) may be missing: then [] and {}.
 * `cards` (data/story-cards.json, the story card decks) is null when that file can't be loaded: then no lesson has a kit.
 */
export function loadLessonData() {
  loaded ??= (async () => {
    try {
      const [lessons, examples, cards] = await Promise.all([
        fetch(new URL('../data/lessons.json', import.meta.url)).then((r) => (r.ok ? r.json() : null)),
        fetch(new URL('../data/examples.json', import.meta.url)).then((r) => (r.ok ? r.json() : null)),
        fetch(new URL('../data/story-cards.json', import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (!Array.isArray(lessons?.lessons) || !lessons.lessons.length || !Array.isArray(lessons.planning) || !Array.isArray(examples)) return null;
      const decks = cards?.parts && typeof cards.parts === 'object' ? cards : null;
      return {
        lessons: lessons.lessons,
        planning: lessons.planning,
        planningMore: Array.isArray(lessons.planningMore) ? lessons.planningMore : [],
        ownWay: lessons.ownWay && typeof lessons.ownWay === 'object' ? lessons.ownWay : {},
        messages: lessons.messages,
        examples,
        cards: decks,
      };
    } catch {
      return null; // offline and never saved: just no lessons
    }
  })();
  return loaded;
}

const exampleOf = (data, lesson) => data.examples.find((one) => one.lesson === lesson.id);

/** The story kit of the book's lesson (kitOf in kit.js), or null. */
export const kitFor = (data, book) => kitOf(data?.lessons.find((one) => one.id === book?.lesson), data?.cards);

const lessonOf = (data, book) => data?.lessons.find((one) => one.id === book?.lesson) ?? null;

/** Every planning question (for the idea cards): the fixed ones and those only "Plan your own way" asks. */
export const questionsOf = (data) => allQuestions(data?.planning, data?.planningMore);

/** The tiles of "Plan your own way" for this book (planTiles in ownway.js). */
const tilesOf = (data, book) => planTiles(questionsOf(data), data.ownWay?.planTiles, book);

/**
 * The "Plan your story" questions for this book: with a kit, only the writer's own parts. A lesson
 * that lets the writer choose has its tiles' questions ("Plan your own way").
 */
export const planningOf = (data, book) => (choosesPlan(lessonOf(data, book)) ? tilesOf(data, book) : planningFor(data.planning, kitFor(data, book)));

const backButton = (onClick, label) => {
  const back = button('back', '←', onClick);
  back.setAttribute('aria-label', label);
  return back;
};

/**
 * Draw the screen for a lesson address into `root`. `host` has { data, book, onAnswer(id, text),
 * onPick(lessonId), onCard(part, cardId), onKitDone(), onTogether(together), lessonGift(slot, lessonId), learned (lesson ids), onStory(), go(hash, replace) }. onKitDone makes the
 * book's pages from its kit; onTogether keeps the end of "Let's write together" on the book (only when one is open). Returns false if the address names nothing that can be drawn,
 * else an object with remove() (or null).
 */
export function drawLessonRoute(root, [kind, bookId, extra, from, step], { data, book, progress, onAnswer, onPick, onCard, onKitDone, onTogether, lessonGift, learned = [], onStory, go }) {
  if (kind === 'pick') {
    const options = pickOptions(progress, data.lessons);
    if (!book || !options.length) return false;
    showPick(root, { options, messages: data.messages, onPick: (lesson) => { onPick(lesson?.id ?? null); go(lesson ? `lesson/${bookId}/${lesson.id}/new` : `plan/${bookId}/0`, true); }, onBack: () => go('') });
    return null;
  }
  if (kind === 'kit') {
    const kit = kitFor(data, book);
    if (!kit) return false;
    const onStart = () => {
      onKitDone();
      go(planningOf(data, book).length ? `plan/${bookId}/0` : `book/${bookId}/0`, true);
    };
    if (!kit.cards.length) { // every part is the writer's own (lesson 8 on): no cards to pick, so straight on
      onStart();
      return null;
    }
    showKit(root, {
      kit, cards: data.cards, book,
      onPick: onCard,
      onBack: () => go(`lesson/${bookId}/${book.lesson}/new`, true),
      onStart,
    });
    return null;
  }
  const lesson = data.lessons.find((one) => one.id === extra);
  if (kind === 'plan' && book && choosesPlan(lessonOf(data, book))) { // "Plan your own way": the tiles, or one tile's question
    const tiles = tilesOf(data, book);
    if (!tiles.length) return false;
    const words = data.ownWay ?? {};
    if (extra === '0') return showPlanTiles(root, { tiles, words, go, bookId });
    const tile = tiles.find((one) => one.id === extra);
    if (!tile) return false;
    return showPlanTile(root, { tile, book, words, onAnswer, go, bookId });
  }
  if (kind === 'plan') {
    const index = Number(extra) || 0;
    const planning = book ? planningOf(data, book) : [];
    if (!book || index < 0 || index >= planning.length) return false;
    return showPlanning(root, { planning, book, index, onAnswer, go, bookId });
  }
  if (!lesson) return false;
  const lessonsScreen = from === 'shelf' ? 'lessons' : from === 'direct' ? 'library' : null; // opened from the Lessons screen or Tadpole's books: going back goes there
  const example = exampleOf(data, lesson);
  const card = `lesson/${bookId}/${lesson.id}/${from}`;
  if (kind === 'example') {
    if (!example) return false;
    showExample(root, example, { onClose: () => go(from === 'direct' ? 'library' : card) });
    return null;
  }
  const page = /^\d+$/.test(from) ? from : null; // opened from a page of the book
  // A new book: its story cards when the lesson has a kit, else planning.
  const newBook = () => (book && book.lesson === lesson.id && kitOf(lesson, data.cards) ? `kit/${bookId}` : `plan/${bookId}/0`);
  const onTry = () => go(from === 'new' ? newBook() : page !== null ? `book/${bookId}/${page}` : lessonsScreen ?? '', true);
  // I do and we do: each step goes on to the next, and the last one on to the book (you do).
  const steps = stepsFor(lesson, example);
  // The lesson's two parts (🐸 Learn, ✏️ Your story): with Learn done, a new book goes straight to the story.
  const parts = lessonParts(progress, data.lessons, learned).find((one) => one.lesson === lesson) ?? null;
  const toStep = (to) => (to === 'card' ? go(card, true) : to ? go(`${card}/${to}`, true) : onTry());
  if (step === 'watch' && steps.includes('watch')) {
    return showWatch(root, { example, stops: thinkStops(example), onBack: () => toStep('card'), onNext: () => toStep(stepAfter(steps, 'watch')) });
  }
  if (step === 'together' && steps.includes('together')) {
    return showTogether(root, {
      weDo: weDoOf(lesson),
      lessonId: lesson.id,
      onFinish: book && book.lesson === lesson.id ? onTogether : null, // from the Lessons screen there is no book
      offerGift: lessonGift ? (slot) => lessonGift(slot, lesson.id) : null, // the lesson part's sticker, from any route
      doneLabel: from === 'shelf' ? '✓ Done' : from === 'new' ? '✏️ Now write your story' : '✏️ Try it in your book',
      onBack: () => toStep(stepBefore(steps, 'together')),
      onDone: onTry,
    });
  }
  showLessonCard(root, {
    lesson,
    example: steps.includes('watch') ? null : example, // "Watch Tadpole" already shows the example
    steps,
    done: from === 'shelf' ? 'Done' : null,
    parts,
    learnFirst: from === 'new' && parts?.learn !== 'done', // a new book: the story comes after Learn (Watch and Together), unless Learn is done
    storyFirst: from === 'new' && parts?.learn === 'done',
    onStory: from === 'shelf' && parts?.story === 'next' && onStory ? onStory : null, // from the Lessons screen: start this lesson's story
    onBack: () => go(page !== null ? `book/${bookId}/${page}` : lessonsScreen ?? ''),
    onExample: () => go(`example/${bookId}/${lesson.id}/${from}`),
    onLearn: () => toStep(stepAfter(steps, 'card')),
    onTry,
  });
  return null;
}

// ---------- Pick a lesson (after the last lesson) ----------

function showPick(root, { options, messages, onPick, onBack }) {
  const top = root.appendChild(make('div', 'screen-top'));
  top.append(backButton(onBack, 'Back to the bookshelf'), make('h1', 'screen-title', 'Your new book'), make('span', 'top-balance'));
  root.append(make('h2', 'plan-question', messages?.pickLesson ?? 'Pick a lesson to keep in mind'));
  // Every lesson and None can be taller than a phone, so the list scrolls inside itself.
  const list = root.appendChild(make('div', 'lesson-actions pick-list'));
  for (const lesson of options) list.append(button('pill pick-lesson', `📖 ${lesson.title}`, () => onPick(lesson)));
  list.append(button('pill pick-none', `🚫 ${messages?.pickNone ?? 'No lesson this time'}`, () => onPick(null)));
}

// ---------- The lesson card ----------

// A lesson's two parts, shown on its card: Part 1 🐸 Learn (Watch Tadpole and Let's write together),
// Part 2 ✏️ Your story (the lesson's book). Each gives a sticker; a done part has a ✓.
const PART_NAMES = { learn: '🐸 Learn', story: '✏️ Your story' };

function showLessonCard(root, { lesson, example, steps = [], done, parts, learnFirst = false, storyFirst = false, onBack, onExample, onLearn, onTry, onStory }) {
  const top = root.appendChild(make('div', 'screen-top'));
  top.append(backButton(onBack, 'Back'), make('h1', 'screen-title', `Lesson ${lesson.number}`), make('span', 'top-balance')); // the spacer keeps the title in the middle

  const card = root.appendChild(make('section', 'lesson-card'));
  const head = card.appendChild(make('div', 'lesson-head'));
  const mascot = head.appendChild(make('img', 'lesson-mascot'));
  mascot.src = 'assets/tadpole.svg';
  mascot.alt = '';
  head.append(make('h2', 'lesson-title', lesson.title));
  card.append(make('p', 'lesson-idea', lesson.idea));
  const pair = card.appendChild(make('div', 'lesson-pair'));
  for (const [cls, tag, words] of [['before', '✏️ Before', lesson.before], ['after', '✨ After', lesson.after]]) {
    const box = pair.appendChild(make('div', `lesson-line ${cls}`));
    box.append(make('span', 'lesson-tag', tag), make('p', 'lesson-sentence', words));
  }

  if (steps.length) { // the two parts: learn (watch, together), then the writer's own story
    const path = card.appendChild(make('ol', 'lesson-steps'));
    path.setAttribute('aria-label', 'The two parts');
    for (const [i, part] of ['learn', 'story'].entries()) {
      const state = parts?.[part];
      const step = path.appendChild(make('li', `lesson-step${state === 'done' ? ' lesson-step-done' : state === 'next' ? ' lesson-step-next' : ''}`, `Part ${i + 1} ${PART_NAMES[part]}${state === 'done' ? ' ✓' : ''}`));
      if (state === 'done') step.setAttribute('aria-label', `Part ${i + 1}, ${PART_NAMES[part].slice(3)}: done`);
    }
  }

  const actions = root.appendChild(make('div', 'lesson-actions'));
  if (example) actions.append(button('pill', '👀 Look at an example', onExample));
  if (steps.length) {
    if (storyFirst) { // a new book whose lesson is learned: Part 2 first, Part 1 again if wanted
      actions.append(button('pill pill-go', '✏️ Write your story', onTry), button('pill', '🐸 Learn it again', onLearn));
      return;
    }
    actions.append(button(`pill${onStory ? '' : ' pill-go'}`, parts?.learn === 'done' ? '🐸 Learn it again' : '🐸 Learn it with Tadpole', onLearn));
    if (onStory) actions.append(button('pill pill-go', '✏️ Write your story', onStory));
    if (!learnFirst) actions.append(button('pill', done ? `✓ ${done}` : '✏️ Try it in your book', onTry)); // a new book is reached at the end of Together
    return;
  }
  actions.append(button('pill pill-go', done ? `✓ ${done}` : '✏️ Try it in your book', onTry));
}

// ---------- Plan your story ----------

function showPlanning(root, { planning, book, index, onAnswer, go, bookId }) {
  const question = planning[index];
  const last = index === planning.length - 1;
  const write = () => go(`book/${bookId}/0`, true);
  const top = root.appendChild(make('div', 'screen-top'));
  top.append(backButton(() => go(''), 'Back to the bookshelf'), make('h1', 'screen-title', 'Plan your story'));
  top.append(button('pill plan-skip', 'Skip planning', write));

  const ask = root.appendChild(make('div', 'plan-ask'));
  ask.append(make('p', 'plan-count', `Idea ${index + 1} of ${planning.length}`), make('h2', 'plan-question', question.question));
  if (question.hint) ask.append(make('p', 'plan-hint', `Like: ${question.hint}`));

  const next = button('pill', '', () => (last ? write() : go(`plan/${bookId}/${index + 1}`, true)));
  const label = (text) => {
    const has = text.trim() !== '';
    next.textContent = last ? '✏️ Start writing' : has ? 'Next ›' : 'Skip ›';
    next.classList.toggle('pill-go', last || has);
  };
  const writer = mountWriter(root, {
    text: planOf(book)[question.id] ?? '',
    limit: PLAN_LIMIT,
    label: question.question,
    onChange: (text) => { onAnswer(question.id, text); label(text); },
  });
  label(writer.getText());
  const actions = root.appendChild(make('div', 'plan-actions'));
  actions.append(next);
  return writer;
}

// ---------- Plan your own way (lessons with "planning": "choose") ----------

/** The story-part tiles: tap one to plan it, in any order; "Start writing" is always there. */
function showPlanTiles(root, { tiles, words, go, bookId }) {
  const top = root.appendChild(make('div', 'screen-top'));
  top.append(backButton(() => go(''), 'Back to the bookshelf'), make('h1', 'screen-title', words.planTitle ?? 'Plan your own way'), make('span', 'top-balance'));
  const say = root.appendChild(make('div', 'teach-say kit-say'));
  const face = say.appendChild(make('img', 'teach-face'));
  face.src = 'assets/tadpole.svg';
  face.alt = '';
  say.appendChild(make('div', 'say-words')).append(make('p', 'say-main', words.planSay ?? 'Pick what to plan, in any order.'));
  const grid = root.appendChild(make('div', 'plan-tiles'));
  for (const tile of tiles) {
    const planned = tile.answer !== '';
    const one = grid.appendChild(button(`plan-tile${planned ? ' plan-done' : ''}`, '', () => go(`plan/${bookId}/${tile.id}`, true)));
    one.append(make('span', 'plan-tile-name', `${tile.icon} ${tile.label}`));
    if (planned) {
      one.append(make('span', 'plan-tile-answer', tile.answer), make('span', 'kit-check', '✓'));
      one.setAttribute('aria-label', `${tile.label}: ${tile.answer}. Tap to change it.`);
    } else one.setAttribute('aria-label', `Plan ${tile.label}`);
  }
  const actions = root.appendChild(make('div', 'lesson-actions kit-actions'));
  actions.append(button('pill pill-go', '✏️ Start writing', () => go(`book/${bookId}/0`, true)));
  return null;
}

/** One tile's question, with the keyboard. Done goes back to the tiles; Start writing to the book. */
function showPlanTile(root, { tile, book, words, onAnswer, go, bookId }) {
  const tiles = () => go(`plan/${bookId}/0`, true);
  const top = root.appendChild(make('div', 'screen-top'));
  top.append(backButton(tiles, 'Back to the plan'), make('h1', 'screen-title', words.planTitle ?? 'Plan your own way'), make('span', 'top-balance'));
  const ask = root.appendChild(make('div', 'plan-ask'));
  ask.append(make('p', 'plan-count', `${tile.icon} ${tile.label}`), make('h2', 'plan-question', tile.question));
  if (tile.hint) ask.append(make('p', 'plan-hint', `Like: ${tile.hint}`));
  const done = button('pill', '✓ Done', tiles);
  const writer = mountWriter(root, {
    text: planOf(book)[tile.id] ?? '',
    limit: PLAN_LIMIT,
    label: tile.question,
    onChange: (text) => { onAnswer(tile.id, text); done.classList.toggle('pill-go', text.trim() !== ''); },
  });
  done.classList.toggle('pill-go', writer.getText().trim() !== '');
  const actions = root.appendChild(make('div', 'plan-actions plan-actions-two'));
  actions.append(done, button('pill', '✏️ Start writing', () => go(`book/${bookId}/0`, true)));
  return writer;
}

// ---------- The example story ----------

function showExample(root, example, { onClose }) {
  const story = { title: example.title, pages: example.pages.map((p) => ({ text: p.text, stickers: p.stickers ?? [], ...(p.scene && { scene: p.scene }), ...(p.drawing && { drawing: p.drawing }) })) };
  const find = () => showFind(root, example, { onStory: () => showExample(root, example, { onClose }), onClose });
  showReading(root, story, { onClose, action: { label: '🔍 Find it', onClick: find } });
}

/**
 * A practice's "Find it" round (src/practice-screen.js): the find step for `example`; "‹ Story" reads
 * the story and comes back to it, and Skip or Done goes on with `onNext`.
 */
export function showFindRound(root, example, onNext) {
  const again = () => showFind(root, example, { onStory: () => showExample(root, example, { onClose: again }), onClose: onNext });
  again();
}

/** The find step: the lesson's prompt, then any tap lights up where the idea is. Never right or wrong. */
function showFind(root, example, { onStory, onClose }) {
  const { find } = example;
  const story = example.pages;
  root.replaceChildren();
  const top = root.appendChild(make('div', 'screen-top'));
  top.append(button('pill', '‹ Story', onStory)); // to read it again, on the left
  top.append(make('h1', 'screen-title', 'Find it'));
  const skip = top.appendChild(button('pill', '✕ Skip', onClose)); // Done once the place is shown, on the right
  const message = root.appendChild(make('p', 'find-prompt', find.prompt));
  message.setAttribute('role', 'status');
  const stage = root.appendChild(make('div', 'find-stage'));
  let tapped = false;

  const reveal = () => {
    tapped = true;
    message.textContent = '👀 Here\'s where I see it.';
    message.classList.add('find-answer');
    skip.textContent = '✓ Done';
    skip.classList.add('pill-go');
  };

  if (find.kind === 'page') {
    const grid = stage.appendChild(make('div', 'find-pages'));
    story.forEach((page, i) => {
      const tile = grid.appendChild(button('find-tile', ''));
      tile.setAttribute('aria-label', `Page ${i + 1}`);
      const art = tile.appendChild(make('div', 'find-art'));
      if (page.stickers?.length || page.scene || page.drawing) mountPicture(art, { stickers: page.stickers ?? [], scene: page.scene, drawing: page.drawing });
      tile.append(make('span', 'find-label', `Page ${i + 1}`));
      tile.addEventListener('click', () => {
        if (tapped) return;
        reveal();
        tile.classList.add('tapped');
        const target = grid.children[find.page];
        target?.classList.add('found');
        target?.append(make('span', 'found-badge', '👀 Here'));
        target?.setAttribute('aria-label', `Page ${find.page + 1}: here`);
      });
    });
    return;
  }

  // A sentence: one page at a time, each sentence a button.
  let at = 0;
  let mark = null; // the sentence the writer tapped: { page, text }
  const nav = root.appendChild(make('div', 'read-nav'));
  const previous = nav.appendChild(button('pill', '‹ Previous', () => draw(at - 1)));
  const count = nav.appendChild(make('p', 'read-count'));
  const next = nav.appendChild(button('pill', 'Next ›', () => draw(at + 1)));
  function draw(to) {
    at = Math.min(Math.max(to, 0), story.length - 1);
    stage.replaceChildren();
    const list = stage.appendChild(make('div', 'find-sentences'));
    for (const sentence of sentencesOf({ pages: story }, at)) {
      const line = list.appendChild(button('find-sentence', sentence.text));
      if (tapped && checkFind(example, { page: at, text: sentence.text })) { line.classList.add('found'); line.append(make('span', 'found-badge', '👀 Here')); }
      if (mark && mark.page === at && mark.text === sentence.text && !line.classList.contains('found')) line.classList.add('tapped');
      line.addEventListener('click', () => {
        if (tapped) return;
        mark = { page: at, text: sentence.text };
        reveal();
        draw(find.page); // the place is lit up, on its own page
      });
    }
    count.textContent = `Page ${at + 1} of ${story.length}`;
    previous.disabled = at === 0;
    next.disabled = at === story.length - 1;
  }
  draw(0);
}

// ---------- On the page screen: the reminder and the idea cards ----------

/**
 * A row for the top of the page screen: the lesson's reminder (tap to open its card) and
 * "Ideas" (the plan answers as small cards, over the picture, so the keys never move).
 * `cards` is ideaCards(...); either part is left out when it has nothing to show.
 * On a story kit page, `strip` (kitStrip in kit.js) takes the reminder's place, in the same
 * 48px button (a phone has no room for another line above a full page): Tadpole's prompt for
 * this page (⭐ and an orange edge on the lesson's focus, 🐸 on the others) and, under it, the
 * story cards picked for this page. `ownIdeas` (ownIdeas in kit.js) go in the Ideas panel under
 * `ideasHeading` ("Need an idea?").
 */
export function lessonBar({ lesson, cards, onLesson, strip = null, ownIdeas = [], ideasHeading = '' }) {
  const bar = make('div', 'lesson-bar');
  const row = bar.appendChild(make('div', 'lesson-row'));
  if (lesson && strip) row.append(kitButton(strip, onLesson));
  else if (lesson) {
    const reminder = row.appendChild(button('pill lesson-reminder', '', onLesson));
    reminder.append(make('span', 'bar-icon', '📖'), make('span', 'bar-words', lesson.reminder));
    reminder.setAttribute('aria-label', `Lesson reminder: ${lesson.reminder}. Open the lesson.`);
  }
  if (cards.length || ownIdeas.length) {
    const panel = bar.appendChild(make('div', 'ideas-panel'));
    panel.hidden = true;
    const addCard = (card) => {
      const one = panel.appendChild(make('div', 'idea-card'));
      one.append(make('span', 'idea-label', `${card.icon} ${card.label}`), make('span', 'idea-text', card.text));
    };
    cards.forEach(addCard);
    if (ownIdeas.length) {
      panel.append(make('p', 'ideas-heading', `💡 ${ideasHeading || 'Need an idea?'}`));
      ownIdeas.forEach(addCard);
    }
    const ideas = row.appendChild(button('pill ideas-button', '💡 Ideas', () => {
      panel.hidden = !panel.hidden;
      ideas.setAttribute('aria-expanded', String(!panel.hidden));
    }));
    ideas.setAttribute('aria-expanded', 'false');
  }
  return bar;
}

/** The story kit line on a page, as the reminder button: the prompt, then the picked cards (one line each). */
function kitButton(strip, onLesson) {
  const box = button(`pill lesson-reminder kit-strip${strip.focus ? ' kit-focus' : ''}${strip.cards.length ? ' kit-has-cards' : ''}`, '', onLesson);
  const prompt = box.appendChild(make('span', 'kit-prompt'));
  prompt.append(make('span', 'kit-prompt-icon', strip.focus ? '⭐' : '🐸'), make('span', 'kit-prompt-words', strip.prompt));
  if (strip.cards.length) {
    const chips = box.appendChild(make('span', 'kit-chips'));
    for (const card of strip.cards) {
      const chip = chips.appendChild(make('span', 'kit-chip'));
      chip.append(make('span', 'kit-chip-emoji', card.emoji), make('span', 'kit-chip-words', card.words));
    }
  }
  const said = strip.cards.map((card) => `${card.label} card: ${card.words}.`).join(' ');
  box.setAttribute('aria-label', `${strip.focus ? 'Your job: ' : ''}${strip.prompt} ${said} Open the lesson.`.replace(/\s+/g, ' '));
  return box;
}

// ---------- Tadpole's books (on the Lessons screen) ----------

/**
 * The cards for "Tadpole's books": the example stories of the lessons opened so far, each
 * with a button for its lesson. Returns a list of nodes for the Lessons screen's grid (none if there are none).
 */
export function tadpoleBooks(data, progress) {
  const cards = openedLessons(progress, data.lessons).flatMap((lesson) => {
    const example = exampleOf(data, lesson);
    if (!example) return [];
    const card = make('div', 'book-card example-card');
    const open = card.appendChild(make('a', 'book-open'));
    open.href = `#example/-/${lesson.id}/direct`;
    const cover = open.appendChild(make('div', `cover cover-${lesson.number % 4}`));
    cover.append(make('span', 'cover-title', example.title));
    const first = example.pages[0];
    if (first?.stickers?.length || first?.scene || first?.drawing) mountPicture(cover, { stickers: first.stickers ?? [], scene: first.scene, drawing: first.drawing });
    const info = open.appendChild(make('div', 'card-info'));
    info.append(make('span', 'card-status', '📖 Read it'), make('span', 'card-pages', `Lesson ${lesson.number}`));
    const lessonLink = card.appendChild(button('pill card-edit', '💡 Lesson', () => { location.hash = `lesson/-/${lesson.id}/shelf`; }));
    lessonLink.setAttribute('aria-label', `Lesson ${lesson.number}: ${lesson.title}`);
    return [card];
  });
  return cards.length ? [make('h2', 'shelf-heading', '🐸 Tadpole\'s books'), ...cards] : [];
}
