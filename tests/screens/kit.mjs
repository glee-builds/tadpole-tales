// kit.mjs: the story kit book (src/kit.js, src/kit-screen.js), with the real data/lessons.json and
// data/story-cards.json: the "Story cards" screen, the pages made from the kit with their prompt
// and cards, planning only for the writer's own parts, and "Need an idea?" behind 💡 Ideas.
// Each tryX returns a problem, or '' when all is well. tests/screens.mjs runs them.

import { readFileSync } from 'node:fs';
import { evaluate, waitFor, settle, HOME, open, press, typed, tapOn, tapButton, noFields, fitProblem, STORE, saveNow, shot } from './lib.mjs';

const load = (name) => JSON.parse(readFileSync(new URL(`../../data/${name}`, import.meta.url), 'utf8'));
const { lessons } = load('lessons.json');
const cards = load('story-cards.json');
const KIT_LESSONS = lessons.filter((l) => l.kit);
const byId = (id) => lessons.find((l) => l.id === id);

const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`);
const SHOWS = (selector) => `document.querySelector(${JSON.stringify(selector)}) !== null`;
const SCREEN = (title) => `document.querySelector('.screen-title')?.textContent === ${JSON.stringify(title)}`;
const NO_MARKS = `document.body.textContent.match(/wrong|incorrect|try again|not quite/i) === null`;
const width = () => evaluate('innerWidth');
const savedBook = async () => { await saveNow(); return evaluate(`(async () => { ${STORE} return (await store.loadBooks())[0] ?? null; })()`); };
/** Start over with lessons done up to (not including) `id`, so it is the lesson for the next book; then the shelf. */
async function freshAt(id) {
  await open('', HOME);
  const done = Object.fromEntries(lessons.slice(0, lessons.findIndex((l) => l.id === id)).flatMap((l) => [[`lesson-${l.id}`, true], [`done-${l.id}`, true]]));
  await evaluate(`(async () => { ${STORE} await store.startOver(); await store.setSetting('progress', ${JSON.stringify(done)}); })()`);
  await open('', HOME);
}
/** Make a new book and go from the lesson card to the story cards (or, with no cards to pick, on to planning or the book). */
async function toCards() {
  await tapOn('.go');
  if (!await waitFor(SHOWS('.lesson-card'), 3)) return false;
  await tapButton('Try it in your book');
  return waitFor(`${SHOWS('.kit-rows')} || ${SHOWS('.plan-question')} || ${SHOWS('.plan-tiles')} || ${SHOWS('.keyboard')}`, 3);
}
/** The card with the longest words in each deck: the hardest to fit. */
const LONGEST = Object.fromEntries(Object.entries(cards.parts).map(([part, deck]) => [part, deck.cards.reduce((a, c) => (c.words.length > a.words.length ? c : a)).id]));

/** What is wrong with the story cards screen, or ''. */
async function cardsProblem(name) {
  const fit = await fitProblem();
  if (fit) return `${name}: ${fit}`;
  if (!await noFields()) return `${name}: a text field`;
  if (!await evaluate(NO_MARKS)) return `${name} says something is wrong`;
  if (await evaluate(`document.querySelector('.kit-rows').scrollHeight > document.querySelector('.kit-rows').clientHeight + 1`)) return `${name}: the rows need to scroll`;
  if (await evaluate(`[...document.querySelectorAll('.kit-card-words')].some((w) => w.scrollWidth > w.clientWidth + 1)`)) return `${name}: a card's words are cut off`;
  return '';
}

/** What is wrong with the kit line on a page, or '': none of the prompt or the cards' words may be cut off. */
const stripProblem = () => evaluate(`(() => {
  const words = document.querySelector('.kit-prompt-words');
  if (!words) return 'no prompt';
  // Clamped to its lines: the same height as with no clamp means nothing is cut off.
  const clamped = words.getBoundingClientRect().height;
  words.style.display = 'block';
  words.style.webkitLineClamp = 'unset';
  const whole = words.getBoundingClientRect().height;
  words.style.display = '';
  words.style.webkitLineClamp = '';
  if (whole > clamped + 2) return 'the prompt is cut off: ' + words.textContent;
  const cut = [...document.querySelectorAll('.kit-chip-words')].find((w) => w.scrollWidth > w.clientWidth + 1);
  if (cut) return 'a card is cut off: ' + cut.textContent;
  const button = document.querySelector('.kit-strip');
  if (button.scrollHeight > button.clientHeight + 1) return 'the kit line is taller than its button';
  return '';
})()`);

/** Lessons 1, 2, 3 and 8 through the story cards (lesson 8 has none) to the book: cards, picks, pages, planning, ideas. */
export async function tryKitBooks() {
  const w = await width();
  // ---------- Lesson 1: three rows of cards, no planning, three pages ----------
  await freshAt('beginning-middle-end');
  if (!await toCards()) return 'lesson 1: "Try it in your book" did not open the story cards';
  if (!await evaluate(SCREEN(cards.screen.title))) return `the story cards screen is called "${await text('.screen-title')}"`;
  if (await text('.kit-say .say-main') !== cards.screen.say) return 'Tadpole does not say the line';
  const one = byId('beginning-middle-end').kit;
  const titles = await evaluate(`[...document.querySelectorAll('.kit-row-title')].map((t) => t.textContent).join('|')`);
  const wanted = one.cards.map((part) => `${cards.parts[part].icon} ${cards.parts[part].label}`).join('|');
  if (titles !== wanted) return `the rows are "${titles}", not "${wanted}"`;
  if (await evaluate(`[...document.querySelectorAll('.kit-row')].some((row) => row.querySelectorAll('.kit-card').length !== 4)`)) return 'a row does not have 3 cards and Surprise me';
  if (await evaluate(`document.querySelectorAll('.kit-picked').length`) !== 0) return 'a card is picked at the start';
  let problem = await cardsProblem('lesson 1 story cards');
  if (problem) return problem;
  await shot('kit-cards', w);
  // Tap one card, then another in the same row: one ring and one ✓ per row.
  await tapOn('.kit-row:nth-child(1) .kit-card', 0);
  await tapOn('.kit-row:nth-child(1) .kit-card', 2);
  const firstRow = await evaluate(`[...document.querySelectorAll('.kit-row:nth-child(1) .kit-card')].map((c) => c.getAttribute('aria-pressed') + (c.querySelector('.kit-check') ? '✓' : '')).join()`);
  if (firstRow !== 'false,false,true✓,false') return `after two taps the who row is ${firstRow}`;
  const who = await text('.kit-row:nth-child(1) .kit-picked .kit-card-words');
  // Surprise me: a card from the deck in its place, picked; again: another one.
  await tapOn('.kit-row:nth-child(2) .kit-surprise');
  const surprise = await text('.kit-row:nth-child(2) .kit-surprise .kit-card-words');
  if (!cards.parts.where.cards.some((c) => c.words === surprise) || !await evaluate(`document.querySelector('.kit-row:nth-child(2) .kit-surprise').classList.contains('kit-picked')`)) return `Surprise me shows "${surprise}", not a picked where card`;
  if (await evaluate(`[...document.querySelectorAll('.kit-row:nth-child(2) .kit-card:not(.kit-surprise) .kit-card-words')].some((c) => c.textContent === ${JSON.stringify(surprise)})`)) return 'Surprise me picked a card already on show';
  await tapOn('.kit-row:nth-child(2) .kit-surprise');
  const again = await text('.kit-row:nth-child(2) .kit-surprise .kit-card-words');
  if (again === surprise) return 'Surprise me again gave the same card';
  problem = await cardsProblem('the story cards with picks');
  if (problem) return problem;
  // ← goes back to the card; the picks are kept.
  await tapOn('.back');
  if (!await waitFor(SCREEN('Lesson 1'), 3)) return '← on the story cards did not go back to the lesson card';
  await tapButton('Try it in your book');
  await waitFor(SHOWS('.kit-rows'), 3);
  if (await text('.kit-row:nth-child(1) .kit-picked .kit-card-words') !== who || await text('.kit-row:nth-child(2) .kit-picked .kit-card-words') !== again) return 'the picks were lost going back to the lesson card';
  // Start writing: the row left empty gets a card, no planning, three pages made from the kit.
  await tapButton('Start writing');
  if (!await waitFor(`document.querySelector('.keyboard') !== null && /^#book\\/[^/]+\\/0$/.test(location.hash)`, 3)) return `lesson 1: Start writing did not open page 1 (the address is ${await evaluate('location.hash')})`;
  const book = await savedBook();
  if (!book) return 'the kit book was not saved';
  const whoCard = cards.parts.who.cards.find((c) => c.words === who);
  const whereCard = cards.parts.where.cards.find((c) => c.words === again);
  if (book.kit?.who !== whoCard.id || book.kit?.where !== whereCard.id || !book.kit?.happens) return `the book's kit is ${JSON.stringify(book.kit)}`;
  if (book.pages.map((p) => p.part).join() !== 'beginning,middle,end') return `the pages are ${book.pages.map((p) => p.part).join()}`;
  if (book.pages.some((p) => p.text !== '' || p.scene !== whereCard.scene || p.stickers.map((s) => s.id).join() !== whoCard.sticker)) return 'a kit page is not empty with the who sticker and the where scene';
  if (await text('.screen-title') !== 'Page 1 of 3') return `the page says "${await text('.screen-title')}"`;
  if (!await evaluate(`document.querySelector('.kit-strip').classList.contains('kit-focus')`)) return 'lesson 1\'s first page is not marked as the focus';
  if (await evaluate(SHOWS('.bar-words'))) return 'a kit page shows the plain reminder too';
  if (await text('.kit-prompt-words') !== one.pages[0].prompt) return `the prompt says "${await text('.kit-prompt-words')}"`;
  if (await text('.kit-prompt-icon') !== '⭐') return 'the focus prompt has no ⭐';
  const chips = await evaluate(`[...document.querySelectorAll('.kit-chip')].map((c) => c.textContent).join('|')`);
  if (chips !== `${whoCard.emoji}${whoCard.words}|${whereCard.emoji}${whereCard.words}`) return `page 1's cards say "${chips}"`;
  if (await evaluate(`document.querySelectorAll('.picture-slot .sticker').length !== 1 || !document.querySelector('.picture-slot .scene-${whereCard.scene}')`)) return 'page 1\'s picture lacks the card\'s sticker and scene';
  if (await evaluate(`document.querySelector('.ideas-button') !== null`)) return 'lesson 1 offers ideas (it has no own parts and no plan)';
  problem = await fitProblem() || await stripProblem();
  if (problem) return `lesson 1 page 1: ${problem}`;
  await settle();
  await shot('kit-page', w);
  await press('h', 'i');
  await tapButton('Next ›');
  if (!await waitFor(`document.querySelector('.screen-title')?.textContent === 'Page 2 of 3'`, 3)) return 'Next did not go to page 2';
  const left = (await savedBook()).pages[0]; // leaving page 1 made its automatic picture: the who card's sticker first, then the words' ("hi": the waving hand)
  if (left.scene !== whereCard.scene || left.stickers[0]?.id !== whoCard.sticker || left.stickers.length !== 2 || left.autoPicture !== true) return `leaving page 1 made its picture ${JSON.stringify(left)}`;
  const happens = cards.parts.happens.cards.find((c) => c.id === book.kit.happens);
  if (await evaluate(`[...document.querySelectorAll('.kit-chip')].map((c) => c.textContent).join('|')`) !== `${happens.emoji}${happens.words}`) return 'page 2 does not show the what-happens card';
  if (await text('.kit-prompt-words') !== one.pages[1].prompt) return 'page 2 has the wrong prompt';
  // The kit line opens the lesson card, as the reminder does; "Try it in your book" comes back to the page.
  await tapOn('.kit-strip');
  if (!await waitFor(SCREEN('Lesson 1'), 3)) return 'the kit line did not open the lesson card';
  await tapButton('Try it in your book');
  if (!await waitFor(SHOWS('.kit-strip') + ` && document.querySelector('.screen-title')?.textContent === 'Page 2 of 3'`, 3)) return 'Try it did not return to page 2';
  // Back to the shelf and in again: the words and the kit line are still there.
  await tapOn('.back');
  if (!await waitFor(SHOWS('.book-card.unfinished .book-open'), 5)) return 'the kit book is not on the shelf';
  await tapOn('.book-card.unfinished .book-open');
  if (!await waitFor(SHOWS('.kit-strip'), 3) || await typed() !== 'hi') return 'the kit book did not open again as it was';

  // ---------- Lesson 2: who is the writer's job; planning asks only who ----------
  await freshAt('who-is-in-it');
  if (!await toCards()) return 'lesson 2: no story cards';
  const two = byId('who-is-in-it').kit;
  if (await evaluate(`document.querySelectorAll('.kit-row').length`) !== two.cards.length) return 'lesson 2 shows the wrong rows';
  await tapButton('Start writing');
  if (!await waitFor(`document.querySelector('.plan-count')?.textContent === 'Idea 1 of 1'`, 3)) return `lesson 2: planning did not ask just one question (${await text('.plan-count')})`;
  if (!(await text('.plan-question')).startsWith('Who is in your story')) return `lesson 2 asks "${await text('.plan-question')}"`;
  await press('b', 'o');
  await tapButton('Start writing');
  if (!await waitFor(SHOWS('.kit-strip'), 3)) return 'lesson 2: no kit line on the page';
  if (await text('.kit-prompt-words') !== two.pages[0].prompt || await text('.kit-prompt-icon') !== '⭐') return 'lesson 2: page 1 is not the focus with its prompt';
  if (await evaluate(`document.querySelectorAll('.kit-chip').length`) !== 1) return 'lesson 2: page 1 should show only the where card (who is the writer\'s own)';
  await tapOn('.ideas-button');
  if (await evaluate(`[...document.querySelectorAll('.idea-card')].map((c) => c.textContent).join('|')`) !== '🐸 Whobo') return 'lesson 2: the plan answer is not in Ideas';
  if (await evaluate(`document.querySelector('.ideas-heading') !== null`)) return 'lesson 2 offers "Need an idea?" for who (it is the lesson\'s job)';
  problem = await fitProblem();
  if (problem) return `lesson 2 page 1: ${problem}`;

  // ---------- Lesson 3: who is the writer's own, with "Need an idea?" cards ----------
  await freshAt('where-and-when');
  if (!await toCards()) return 'lesson 3: no story cards';
  await tapButton('Start writing');
  if (!await waitFor(`document.querySelector('.plan-count')?.textContent === 'Idea 1 of 2'`, 3)) return `lesson 3: planning should ask 2 questions (${await text('.plan-count')})`;
  await tapButton('Skip planning');
  if (!await waitFor(SHOWS('.kit-strip'), 3)) return 'lesson 3: no kit line on the page';
  if (await evaluate(`document.querySelectorAll('.kit-chip').length`) !== 0) return 'lesson 3: page 1 shows a card, but who and where are the writer\'s';
  await tapOn('.ideas-button');
  if (await text('.ideas-heading') !== `💡 ${cards.screen.ideas}`) return `lesson 3: the Ideas panel says "${await text('.ideas-heading')}"`;
  const ideas = await evaluate(`[...document.querySelectorAll('.idea-card')].map((c) => c.textContent)`);
  if (ideas.length !== 3 || !ideas.every((idea) => idea.startsWith('🐸 Who'))) return `lesson 3's idea cards are ${JSON.stringify(ideas)}`;
  if (await evaluate(`document.querySelector('.ideas-panel').getBoundingClientRect().bottom > document.querySelector('.keyboard').getBoundingClientRect().top + 1`)) return 'lesson 3: the idea cards cover the keys';
  problem = await fitProblem();
  if (problem) return `lesson 3 page 1 with ideas open: ${problem}`;
  await shot('kit-ideas', w);
  await tapOn('.ideas-button'); // closed again, so it no longer covers the page buttons
  await tapButton('Next ›');
  if (!await waitFor(`document.querySelector('.screen-title')?.textContent === 'Page 2 of 3'`, 3)) return 'lesson 3: Next did not go to page 2';
  if (await evaluate(`document.querySelector('.kit-strip').classList.contains('kit-focus')`)) return 'lesson 3: page 2 is marked as the focus';
  if (await text('.kit-prompt-icon') !== '🐸') return 'lesson 3: page 2\'s prompt has no 🐸';

  // ---------- Lesson 8: every part is the writer's own, so no story cards: straight to planning ----------
  const eight = byId('solves-it');
  await freshAt(eight.id);
  if (!await toCards()) return 'lesson 8: "Try it in your book" went nowhere';
  if (await evaluate(SHOWS('.kit-rows'))) return 'lesson 8 shows story cards, but it has none';
  if (!await waitFor(`document.querySelector('.plan-count')?.textContent === 'Idea 1 of 4'`, 3)) return `lesson 8: planning should ask 4 questions (${await text('.plan-count')}, at ${await evaluate('location.hash')})`;
  await tapButton('Skip planning');
  if (!await waitFor(SHOWS('.kit-strip'), 3)) return 'lesson 8: no kit line on the page';
  if (await text('.screen-title') !== `Page 1 of ${eight.kit.pages.length}`) return `lesson 8: the page says "${await text('.screen-title')}"`;
  if (await evaluate(`document.querySelectorAll('.kit-chip').length`) !== 0) return 'lesson 8: a page shows a card';
  await tapOn('.ideas-button');
  const eightIdeas = await evaluate(`[...document.querySelectorAll('.idea-card')].map((c) => c.textContent.slice(0, 4))`);
  if (eightIdeas.length !== 9) return `lesson 8 page 1 should have 3 ideas each for who, where and wants: ${JSON.stringify(eightIdeas)}`;
  problem = await fitProblem();
  if (problem) return `lesson 8 page 1 with ideas open: ${problem}`;
  return '';
}

/**
 * The story cards screen and a kit book's pages fit at this size for every kit lesson: the
 * longest cards picked by surprise, a full page, Ideas open.
 */
export async function tryKitFits() {
  for (const lesson of KIT_LESSONS) {
    await freshAt(lesson.id);
    if (!await toCards()) return `${lesson.id}: no story cards`;
    let problem = '';
    if (lesson.kit.cards.length) {
      problem = await cardsProblem(`${lesson.id} story cards`);
      if (problem) return problem;
      for (let row = 1; row <= lesson.kit.cards.length; row++) await tapOn(`.kit-row:nth-child(${row}) .kit-surprise`);
      problem = await cardsProblem(`${lesson.id} story cards with surprises`);
      if (problem) return problem;
      await tapButton('Start writing');
    } else if (await evaluate(SHOWS('.kit-rows'))) return `${lesson.id}: story cards with no rows`;
    if (!await waitFor(SHOWS('.plan-question') + ' || ' + SHOWS('.plan-tiles') + ' || ' + SHOWS('.keyboard'), 3)) return `${lesson.id}: Start writing went nowhere`;
    if (await evaluate(SHOWS('.plan-question'))) await tapButton('Skip planning');
    if (await evaluate(SHOWS('.plan-tiles'))) await tapButton('Start writing'); // "Plan your own way" (lessons 20 to 24)
    if (!await waitFor(SHOWS('.kit-strip'), 3)) return `${lesson.id}: no kit line on the page`;
    // Every kit page, full of words; the longest card words on it.
    await press('h', 'i'); // a book with no cards picked is only saved once it has words
    await saveNow();
    const id = await evaluate('location.hash.split("/")[1]');
    await evaluate(`(async () => { ${STORE}
      let b = (await store.loadBooks()).find((one) => one.id === ${JSON.stringify(id)});
      const long = 'The frog hops to the big rock, and sees a tiny fish! "Hello," says the frog. '.repeat(5).slice(0, 300);
      const longest = ${JSON.stringify(LONGEST)};
      if (b.kit) b = { ...b, kit: Object.fromEntries(Object.keys(b.kit).map((part) => [part, longest[part]])) };
      for (let i = 0; i < b.pages.length; i++) b = book.setPageText(b, i, long, 2000);
      await store.saveBook(b);
    })()`);
    for (let i = 0; i < lesson.kit.pages.length; i++) {
      if (!await open(`#book/${id}/${i}`, SHOWS('.kit-strip') + ' && ' + SHOWS('.keyboard'))) return `${lesson.id} page ${i + 1} did not draw`;
      await settle();
      problem = await fitProblem() || await stripProblem();
      if (problem) return `${lesson.id} page ${i + 1}: ${problem}`;
      if (await evaluate(SHOWS('.ideas-button'))) {
        await tapOn('.ideas-button');
        if (await evaluate(`document.querySelector('.ideas-panel').getBoundingClientRect().bottom > innerHeight`)) return `${lesson.id} page ${i + 1}: the ideas panel runs off the screen`;
        problem = await fitProblem();
        if (problem) return `${lesson.id} page ${i + 1} with Ideas open: ${problem}`;
      }
    }
  }
  return '';
}
