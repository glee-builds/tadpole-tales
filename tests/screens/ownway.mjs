// ownway.mjs: the writer's own way, lessons 20 to 24 (src/ownway.js), with the real data/lessons.json:
// "Plan your own way" (the story-part tiles, any order, or none) and, at Finish, "Hear your book"
// then "Pick one thing to add" (a tile for each earlier lesson's move, its job line, Add it, Not this time).
// Each tryX returns a problem, or '' when all is well. tests/screens.mjs runs them.
// With OWN_WAY_SHOTS=<folder>, the phone runs save tadpole-plan-choose.png and tadpole-pick-fix.png
// there at 375 x 667, one pixel to a point.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  page, evaluate, waitFor, settle, HOME, open, press, tapOn, tapButton, noFields, fitProblem, STORE, saveNow, tryItInYourBook,
} from './lib.mjs';

const load = (name) => JSON.parse(readFileSync(new URL(`../../data/${name}`, import.meta.url), 'utf8'));
const { lessons, planning, planningMore, ownWay } = load('lessons.json');
const byId = (id) => lessons.find((l) => l.id === id);
const questions = [...planning, ...planningMore];
const TILES = ['🐸 Who', '📍 Where', '⭐ Wants', '🚧 In the way', '💪 Tries', '🔑 Solved', '🦋 Change'];

const SHOWS = (selector) => `document.querySelector(${JSON.stringify(selector)}) !== null`;
const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`);
const NO_MARKS = `document.body.textContent.match(/wrong|incorrect|try again|not quite/i) === null`;
const width = () => evaluate('innerWidth');
const savedBook = async () => { await saveNow(); return evaluate(`(async () => { ${STORE} return (await store.loadBooks())[0] ?? null; })()`); };
/** Progress with every lesson before `id` done (so `id` is the next book's lesson); `through` also marks `id` done. */
const progressAt = (id, through = false) => Object.fromEntries(lessons.slice(0, lessons.findIndex((l) => l.id === id) + (through ? 1 : 0)).flatMap((l) => [[`lesson-${l.id}`, true], [`done-${l.id}`, true]]));

/** With OWN_WAY_SHOTS, at phone width: the screen as it is, at one pixel to a point. */
async function ownShot(name) {
  if (!process.env.OWN_WAY_SHOTS || await width() !== 375) return;
  await page('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true });
  await settle();
  const { data } = await page('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(process.env.OWN_WAY_SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
  await page('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 2, mobile: true });
  await settle();
}

/** What is wrong with the screen on show, or '': it fits (48px buttons), has no text field and nothing sounds like a mark. */
async function looksRight(name) {
  const fit = await fitProblem();
  if (fit) return `${name}: ${fit}`;
  if (!await noFields()) return `${name}: a text field`;
  if (!await evaluate(NO_MARKS)) return `${name} says something is wrong`;
  return '';
}

/** Start over at lesson `id` and go from Make a new book, through its card, to planning. True when the tiles show. */
async function toTiles(id) {
  await open('', HOME);
  await evaluate(`(async () => { ${STORE} await store.startOver(); await store.setSetting('progress', ${JSON.stringify(progressAt(id))}); })()`);
  await open('', HOME);
  await tapOn('.go');
  if (!await waitFor(SHOWS('.lesson-card'), 3)) return false;
  await tryItInYourBook();
  return waitFor(SHOWS('.plan-tiles'), 3);
}

const tileNames = () => evaluate(`[...document.querySelectorAll('.plan-tile-name')].map((t) => t.textContent)`);
const tileFor = (label) => TILES.findIndex((t) => t.endsWith(label));

/** "Plan your own way": the tiles, plan two parts out of order, change one, back, Start writing, Ideas; and planning nothing. */
export async function tryPlanChoose() {
  const lesson = byId('your-own-book');
  if (!await toTiles(lesson.id)) return `lesson 24: no "Plan your own way" tiles (at ${await evaluate('location.hash')})`;
  if (await text('.screen-title') !== ownWay.planTitle) return `the tiles screen is called "${await text('.screen-title')}"`;
  if (await text('.kit-say .say-main') !== ownWay.planSay) return 'Tadpole does not say the plan line';
  if ((await tileNames()).join('|') !== TILES.join('|')) return `the tiles are ${JSON.stringify(await tileNames())}`;
  if (await evaluate(`document.querySelectorAll('.plan-done').length`) !== 0) return 'a tile is marked planned at the start';
  if (!await evaluate(`[...document.querySelectorAll('button')].some((b) => b.textContent.includes('Start writing') && b.offsetParent !== null)`)) return 'no Start writing on the tiles';
  let problem = await looksRight('the plan tiles');
  if (problem) return problem;

  // Tries first (out of order): its question, then Done back to the tiles, marked with ✓ and the answer.
  await tapOn('.plan-tile', tileFor('Tries'));
  const tries = questions.find((q) => q.id === 'tries');
  if (!await waitFor(`document.querySelector('.plan-question')?.textContent === ${JSON.stringify(tries.question)}`, 3)) return `the Tries tile asks "${await text('.plan-question')}"`;
  if (await text('.plan-hint') !== `Like: ${tries.hint}`) return 'the Tries question has no hint';
  problem = await looksRight('a tile\'s question');
  if (problem) return problem;
  await press('j', 'u', 'm', 'p');
  await tapButton('Done');
  if (!await waitFor(SHOWS('.plan-tiles'), 3)) return 'Done did not go back to the tiles';
  const done = await evaluate(`[...document.querySelectorAll('.plan-tile')].map((t) => t.classList.contains('plan-done') ? t.querySelector('.plan-tile-answer')?.textContent + (t.querySelector('.kit-check') ? '✓' : '') : '-').join('|')`);
  if (done !== '-|-|-|-|jump✓|-|-') return `after planning Tries the tiles are ${done}`;
  // Then Who, and ← back (it saves as it goes, like Done).
  await tapOn('.plan-tile', tileFor('Who'));
  if (!await waitFor(`document.querySelector('.plan-question')?.textContent === ${JSON.stringify(planning[0].question)}`, 3)) return 'the Who tile does not ask the planning question';
  await press('p', 'i', 'p');
  await tapOn('.back');
  if (!await waitFor(`document.querySelectorAll('.plan-done').length === 2`, 3)) return '← from a question did not keep the answer';
  // Open Tries again: the answer is there to change.
  await tapOn('.plan-tile', tileFor('Tries'));
  if (!await waitFor(`[...document.querySelectorAll('.writing .ch')].map((s) => s.textContent).join('') === 'jump'`, 3)) return 'Tries opened again without its answer';
  await tapButton('Done');
  await waitFor(SHOWS('.plan-tiles'), 3);
  await ownShot('tadpole-plan-choose');
  problem = await looksRight('the plan tiles with two planned');
  if (problem) return problem;

  // Start writing: the book, its plan saved, and both answers in 💡 Ideas.
  await tapButton('Start writing');
  if (!await waitFor(`${SHOWS('.keyboard')} && /^#book\\/[^/]+\\/0$/.test(location.hash)`, 3)) return `Start writing did not open page 1 (at ${await evaluate('location.hash')})`;
  const book = await savedBook();
  if (JSON.stringify(book?.plan) !== JSON.stringify({ tries: 'jump', who: 'pip' })) return `the plan saved is ${JSON.stringify(book?.plan)}`;
  await tapOn('.ideas-button');
  const ideas = await evaluate(`[...document.querySelectorAll('.idea-card')].map((c) => c.textContent).join('|')`);
  if (ideas !== '🐸 Whopip|💪 Triesjump') return `the idea cards are "${ideas}"`;
  problem = await fitProblem();
  if (problem) return `the page with Ideas open: ${problem}`;

  // Planning nothing is fine: Start writing at once, no idea cards.
  if (!await toTiles('review-bigger-1')) return 'lesson 20: no "Plan your own way" tiles';
  await tapButton('Start writing');
  if (!await waitFor(SHOWS('.keyboard'), 3)) return 'lesson 20: Start writing with nothing planned did not open the book';
  if (await evaluate(SHOWS('.ideas-button'))) return 'nothing planned, but Ideas shows';
  // An address for a tile that is not there lands on the shelf.
  const id = await evaluate('location.hash.split("/")[1]');
  await press('h', 'i');
  await saveNow();
  await open(`#plan/${id}/nothing`, 'true');
  if (!await waitFor(`location.hash === '' && ${SHOWS('.go')}`, 3)) return 'an unknown tile did not land on the shelf';
  return '';
}

// A pretend voice (headless Chrome cannot speak): each sentence "ends" after 100 ms.
const FAKE_VOICE = `(() => {
  window.__spoken = [];
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  let timer = 0;
  const synth = {
    getVoices: () => [{ name: 'Ava', lang: 'en-US', localService: true, voiceURI: 'Ava' }],
    cancel() { clearTimeout(timer); },
    speak(u) { window.__spoken.push(u.text); timer = setTimeout(() => u.onend?.(), 100); },
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
})()`;

const STORY = ['I saw a big dog in the park.', 'The dog ran off with my hat. "Stop!" I said.', 'I got my hat back. The end.']; // no tip fires
const onStep = (words) => waitFor(`document.querySelector('.finish-top h1')?.textContent.startsWith(${JSON.stringify(words)})`, 4);
const topText = () => text('.finish-top h1');
const tapTop = () => tapOn('.finish-top .pill');

/** A finished-to-be book of lesson `id` (its earlier lessons done), opened at Finish's title step. */
async function finishAt(id) {
  await open('', HOME);
  await evaluate(`(async () => { ${STORE} await store.startOver();
    const texts = ${JSON.stringify(STORY)};
    let b = book.setPageText(book.newBook('made-up-own', 1000), 0, texts[0], 1000);
    for (let i = 1; i < texts.length; i++) b = book.setPageText(book.addPage(b, i - 1, 1000), i, texts[i], 1000);
    await store.saveBook({ ...b, lesson: ${JSON.stringify(id)} });
    await store.setSetting('author', 'pip');
    await store.setSetting('progress', ${JSON.stringify(progressAt(id))});
  })()`);
  if (!await open('#book/made-up-own/0', SHOWS('.keyboard'))) return false;
  await tapButton('Finish');
  return onStep('What\'s your book called?');
}

/** From the title to "Pick one thing to add": skip title, pictures, cover, both checks; hear the book. Returns a problem or ''. */
async function toPick(id) {
  const lesson = byId(id);
  const spiral = byId(lesson.spiral);
  for (const step of ['What\'s your book called?', 'Fix up your pictures', 'Add stickers to your cover', lesson.selfCheck.prompt, spiral.selfCheck.prompt]) {
    if (!await onStep(step)) return `expected "${step}", on "${await topText()}"`;
    await tapTop();
  }
  // "Hear your book" now comes after the checks, just before picking.
  if (!await onStep('Hear your book')) return `no "Hear your book" after the checks (on "${await topText()}")`;
  let problem = await looksRight('hear your book');
  if (problem) return problem;
  await tapOn('.read-voice');
  if (!await waitFor('window.__spoken.length >= 1', 3)) return 'Read to me did not read';
  await tapTop();
  if (!await onStep(ownWay.fixTitle)) return `no "${ownWay.fixTitle}" after hearing the book (on "${await topText()}")`;
  return '';
}

/** "Pick one thing to add": every earlier move as a tile, its job line, ← back, Add it, then Finish again and Not this time. */
export async function tryPickFix() {
  const { identifier } = await page('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_VOICE });
  try {
    for (const id of ['your-own-book', 'review-bigger-1']) {
      if (!await finishAt(id)) return `${id}: Finish did not open`;
      let problem = await toPick(id);
      if (problem) return `${id}: ${problem}`;
      const at = lessons.findIndex((l) => l.id === id);
      const moves = lessons.slice(0, at).filter((l) => l.move);
      const shown = await evaluate(`[...document.querySelectorAll('.fix-move')].map((t) => t.textContent).join('|')`);
      if (shown !== moves.map((l) => `${l.move.emoji}${l.move.words}`).join('|')) return `${id}: the moves are "${shown}"`;
      if (await text('.fix-say') !== ownWay.fixSay) return `${id}: Tadpole's line is "${await text('.fix-say')}"`;
      if (await evaluate(SHOWS('.finish-top .pill'))) return `${id}: the top row has a Skip (Not this time is the skip)`;
      problem = await looksRight(`${id}: the moves`);
      if (problem) return problem;
      if (await evaluate(`document.querySelector('.fix-moves').scrollHeight > document.querySelector('.fix-moves').clientHeight + 1`)) return `${id}: the moves need to scroll`;
      if (id === 'your-own-book') await ownShot('tadpole-pick-fix');

      // A tile: its job line, Add it and Not this time; ← back to the tiles.
      const talking = moves.findIndex((l) => l.id === 'talking');
      await tapOn('.fix-move', talking);
      if (!await waitFor(`document.querySelector('.finish-card-words')?.textContent === ${JSON.stringify(byId('talking').move.job)}`, 3)) return `${id}: the talking tile shows "${await text('.finish-card-words')}"`;
      const buttons = await evaluate(`[...document.querySelectorAll('.finish-choices .pill')].map((b) => b.textContent).join('|')`);
      if (buttons !== `${ownWay.notThisTime} ›|✏️ ${ownWay.addIt}`) return `${id}: the job's buttons are "${buttons}"`;
      problem = await looksRight(`${id}: a move's job`);
      if (problem) return problem;
      await tapOn('.finish-top .back');
      if (!await waitFor(`document.querySelectorAll('.fix-move').length === ${moves.length}`, 3)) return `${id}: ← did not go back to the moves`;
      if (id !== 'your-own-book') continue;

      // Add it: the book's pages to write; Finish again, and this time Not this time goes on to the end.
      await tapOn('.fix-move', 0);
      await waitFor(SHOWS('.finish-card'), 3);
      await tapButton(ownWay.addIt);
      if (!await waitFor(`location.hash === '#book/made-up-own/0' && ${SHOWS('.keyboard')}`, 3)) return '"Add it" did not open the book to write';
      await tapButton('Finish');
      if (!await onStep('What\'s your book called?')) return 'Finish again did not open';
      problem = await toPick(id);
      if (problem) return `finish again: ${problem}`;
      await tapButton(ownWay.notThisTime);
      if (!await waitFor(SHOWS('.finish-card-more'), 5)) return `"Not this time" did not go on to the kind message (on "${await topText()}")`;
      problem = await looksRight('the kind message');
      if (problem) return problem;
    }
    return '';
  } finally {
    await page('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  }
}
