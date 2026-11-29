// teach.mjs: "Watch Tadpole" (I do) and "Let's write together" (we do), between the lesson card
// and the book, with the real data/lessons.json and data/examples.json; and the lesson files
// without those parts (the lesson works as it did before them).
// Each tryX returns a problem, or '' when all is well. tests/screens.mjs runs them.

import { evaluate, waitFor, settle, HOME, open, press, typed, tapOn, tapButton, noFields, fitProblem, STORE, shot, lessonFiles, tryItInYourBook } from './lib.mjs';

const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`);
const SHOWS = (selector) => `document.querySelector(${JSON.stringify(selector)}) !== null`;
const SCREEN = (title) => `document.querySelector('.screen-title')?.textContent === ${JSON.stringify(title)}`;
const hasButton = (label) => evaluate(`[...document.querySelectorAll('button')].some((b) => b.offsetParent !== null && b.textContent.includes(${JSON.stringify(label)}))`);
const NO_MARKS = `document.body.textContent.match(/wrong|incorrect|try again|not quite/i) === null`;
const fresh = async () => { await open('', HOME); await evaluate(`(async () => { ${STORE} await store.startOver(); })()`); await open('', HOME); };
const lessonData = () => evaluate(`Promise.all([fetch('data/lessons.json').then((r) => r.json()), fetch('data/examples.json').then((r) => r.json())])`);

/** Everything a teaching screen must be: fits, no text field, nothing marked wrong. */
async function screenProblem(name) {
  const fit = await fitProblem();
  if (fit) return `${name}: ${fit}`;
  if (!await noFields()) return `${name} has a text field`;
  if (!await evaluate(NO_MARKS)) return `${name} says something is wrong`;
  return '';
}

/**
 * On lesson 1's card for a new book: Learn it with Tadpole, every page of Watch Tadpole, back,
 * Let's write together (pick, back, pick again, write, back, done), then "Try it in your book".
 * Ends on the story cards (lesson 1 makes a story kit book). `w` is the screen width, for screenshots.
 */
export async function tryTeachPath(w) {
  const [{ lessons }, examples] = await lessonData();
  const lesson = lessons[0];
  const example = examples[0];
  await tapButton('Learn it with Tadpole');
  if (!await waitFor(`${SCREEN('Watch Tadpole')} && location.hash.endsWith('/new/watch')`, 3)) return 'Learn it with Tadpole did not open Watch Tadpole';
  if (await text('.read-count') !== `Page 1 of ${example.pages.length}`) return `Watch Tadpole starts on "${await text('.read-count')}"`;
  // A drawn page (assets/stories/) shows its drawing; any other page its stickers.
  const pictured = example.pages[0].drawing
    ? `document.querySelector('.teach-art img.drawing')?.naturalWidth > 0`
    : `document.querySelectorAll('.teach-art .sticker').length > 0`;
  if (!await waitFor(pictured, 3)) return 'Watch Tadpole shows no picture';
  if (await text('.think-mark') !== example.think[0].sentence) return `the marked sentence is "${await text('.think-mark')}"`;
  if (await text('.say-main') !== example.think[0].say) return `Tadpole says "${await text('.say-main')}"`;
  if (!await evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Prev')).disabled`)) return '‹ Prev works on page 1';
  if (!await hasButton('Skip')) return 'Watch Tadpole has no Skip';
  if (!await evaluate(`document.querySelector('.teach-voice') !== null`)) return 'Watch Tadpole has no 🔊';
  const problem = await screenProblem('Watch Tadpole');
  if (problem) return problem;
  await shot('teach-watch', w);
  // ← goes back to the card; Learn again starts on page 1.
  await tapOn('.back');
  if (!await waitFor(SCREEN('Lesson 1'), 3)) return '← on Watch Tadpole did not go back to the card';
  await tapButton('Learn it with Tadpole');
  await waitFor(SCREEN('Watch Tadpole'), 3);
  for (let i = 1; i < example.pages.length; i++) {
    await tapButton('Next');
    if (!await waitFor(`document.querySelector('.read-count')?.textContent === 'Page ${i + 1} of ${example.pages.length}'`, 3)) return `Next did not show page ${i + 1}`;
    const stop = example.think.find((t) => t.page === i);
    if (stop && await text('.think-mark') !== stop.sentence) return `page ${i + 1} marks "${await text('.think-mark')}"`;
    if (!stop && await evaluate(`document.querySelector('.think-mark') !== null || !document.querySelector('.teach-say-row').hidden`)) return `page ${i + 1} has no stop but shows one`;
    const fit = await screenProblem(`Watch Tadpole page ${i + 1}`);
    if (fit) return fit;
  }
  await tapButton('Next'); // the last page: on to writing together
  if (!await waitFor(`${SCREEN("Let's write together")} && location.hash.endsWith('/new/together')`, 3)) return 'Next on the last page did not open Let\'s write together';

  // Pick: the story with a gap and three lines. Every one gets a kind reply.
  const weDo = lesson.weDo;
  if (await text('.say-main') !== weDo.prompt) return `the prompt is "${await text('.say-main')}"`;
  if (await evaluate(`document.querySelectorAll('.line-gap').length`) !== 1) return 'the shared story shows no gap';
  if (await evaluate(`[...document.querySelectorAll('.teach-choice')].map((b) => b.textContent).join('|')`) !== weDo.choices.map((c) => c.text).join('|')) return 'the three lines are not the lesson\'s choices';
  let fit = await screenProblem('Let\'s write together (pick)');
  if (fit) return fit;
  await shot('teach-pick', w);
  await tapOn('.teach-choice', 1);
  if (!await waitFor(`document.querySelector('.say-main')?.textContent === ${JSON.stringify(weDo.choices[1].reply)}`, 3)) return 'picking a line gave no kind reply';
  if (await text('.line-picked') !== weDo.choices[1].text || await evaluate(SHOWS('.line-gap'))) return 'the picked line is not in the gap';
  if (!await evaluate(NO_MARKS)) return 'a pick was marked';
  await tapOn('.back'); // back to the three lines, to pick again
  if (!await waitFor(`document.querySelectorAll('.teach-choice').length === 3`, 3)) return '← after a pick did not show the three lines again';
  await tapOn('.teach-choice', 0);
  await waitFor(SHOWS('.line-picked'), 3);
  fit = await screenProblem('Let\'s write together (picked)');
  if (fit) return fit;
  await tapButton('Now you write');

  // Write: one sentence on the app's keys.
  if (!await waitFor(`${SHOWS('.keyboard')} && document.querySelector('.say-main')?.textContent === ${JSON.stringify(weDo.write)}`, 3)) return 'Now you write did not show the keys and the prompt';
  if (!(await text('.say-small')).includes(weDo.hint)) return 'the writing step has no "Like:" hint';
  if (!await hasButton('Skip ›')) return 'an empty sentence should offer Skip ›';
  await press('l', 'u', 'space', 's', 'a', 'n', 'g');
  if (await typed() !== 'lu sang') return `the writing area holds "${await typed()}"`;
  if (!await hasButton('✓ Done')) return 'with words, the button should say Done';
  fit = await screenProblem('Let\'s write together (write)');
  if (fit) return fit;
  await shot('teach-write', w);
  await tapButton('✓ Done');

  // The end: the whole story, with the writer's line, and on to the book.
  if (!await waitFor(`document.querySelector('.say-main')?.textContent === ${JSON.stringify(weDo.done)}`, 3)) return 'Done did not show the end';
  if (await text('.line-own') !== 'lu sang') return `the writer's line shows as "${await text('.line-own')}"`;
  if (await evaluate(`document.querySelectorAll('.story-line').length`) !== weDo.story.length + 2) return 'the whole story is not shown';
  fit = await screenProblem('Let\'s write together (end)');
  if (fit) return fit;
  await shot('teach-end', w);
  await tapOn('.back'); // back to the writing: the sentence is kept
  if (!await waitFor(SHOWS('.keyboard'), 3) || await typed() !== 'lu sang') return '← from the end lost the writer\'s sentence';
  await tapButton('✓ Done');
  await waitFor(SHOWS('.line-own'), 3);
  await tryItInYourBook();
  if (!await waitFor(SHOWS('.kit-rows'), 3)) return '"Try it in your book" at the end did not open the story cards';
  return '';
}

/** Skip on each step; the shelf's card ends with Done; an address for a step a lesson lacks shows the card. */
export async function tryTeachSkips() {
  await fresh();
  await evaluate(`(async () => { ${STORE} await store.setSetting('progress', { lessonsOpened: 2 }); })()`);
  // A new book: Learn, Skip, Skip: the story cards (lesson 2 makes a story kit book).
  await open('', HOME);
  await tapOn('.go');
  if (!await waitFor(SCREEN('Lesson 2'), 3)) return 'Make a new book did not show lesson 2\'s card';
  await tapButton('Learn it with Tadpole');
  await waitFor(SCREEN('Watch Tadpole'), 3);
  await tapButton('Skip');
  if (!await waitFor(SCREEN("Let's write together"), 3)) return 'Skip on Watch Tadpole did not go on to Let\'s write together';
  await tapButton('Skip');
  if (!await waitFor(SHOWS('.kit-rows'), 3)) return 'Skip on Let\'s write together did not go on to the story cards';

  // From the Lessons screen: the card says Done, and so does the end of writing together; both go back there.
  await open('#lesson/-/wants-something/shelf', SHOWS('.lesson-card'));
  if (await hasButton('Try it')) return 'a lesson reread from the shelf offers "Try it in your book"';
  if (!await hasButton('Learn it with Tadpole') || !await hasButton('✓ Done')) return 'the shelf\'s card lacks Learn it with Tadpole or Done';
  await tapButton('Learn it with Tadpole');
  await waitFor(SCREEN('Watch Tadpole'), 3);
  await tapButton('Skip');
  await waitFor(SHOWS('.teach-choice'), 3);
  await tapOn('.teach-choice', 2);
  await tapButton('Now you write');
  await waitFor(SHOWS('.keyboard'), 3);
  if (await text('.teach-actions .pill') !== 'Skip ›') return 'an empty sentence should offer Skip ›';
  await tapOn('.teach-actions .pill'); // nothing written: the end shows the story without a line of the writer's
  if (!await waitFor(SHOWS('.teach-actions .pill-go'), 3)) return 'Skip on the writing did not show the end';
  if (await evaluate(SHOWS('.line-own'))) return 'an empty sentence was added to the story';
  if (await evaluate(`document.querySelector('.teach-skip').offsetParent !== null`)) return 'the end still shows Skip';
  await tapButton('✓ Done');
  if (!await waitFor(`location.hash === '#lessons' && document.querySelector('.lessons-screen .path-step') !== null`, 3)) return 'Done at the end did not go back to the Lessons screen';

  // A broken step address shows the lesson card.
  if (!await open('#lesson/-/wants-something/shelf/nonsense', SHOWS('.lesson-card'))) return 'an unknown step did not show the card';
  return '';
}

/** Every lesson's Watch Tadpole pages and every part of Let's write together fit, with the real wording. */
export async function tryTeachFits() {
  await fresh();
  const [{ lessons }, examples] = await lessonData();
  for (const lesson of lessons) {
    const example = examples.find((e) => e.lesson === lesson.id);
    if (!await open(`#lesson/-/${lesson.id}/shelf/watch`, SCREEN('Watch Tadpole'))) return `lesson ${lesson.number}: Watch Tadpole did not draw`;
    await settle();
    for (let i = 0; i < example.pages.length; i++) {
      if (i) { await tapButton('Next'); await waitFor(`document.querySelector('.read-count')?.textContent === 'Page ${i + 1} of ${example.pages.length}'`, 3); }
      const problem = await screenProblem(`lesson ${lesson.number} Watch Tadpole page ${i + 1}`);
      if (problem) return problem;
      if (await evaluate(`(() => { const t = document.querySelector('.teach-text'); return parseFloat(getComputedStyle(t).fontSize) < 20 || document.querySelector('.teach-page').scrollHeight > document.querySelector('.teach-page').clientHeight + 1; })()`)) return `lesson ${lesson.number} Watch Tadpole page ${i + 1}: the words are under 20px or do not fit`;
    }
    if (!await open(`#lesson/-/${lesson.id}/shelf/together`, SHOWS('.teach-choice'))) return `lesson ${lesson.number}: Let's write together did not draw`;
    await settle();
    const longest = lesson.weDo.choices.reduce((best, c, i, all) => (c.text.length > all[best].text.length ? i : best), 0);
    for (const part of ['pick', 'picked', 'write', 'full', 'end']) {
      if (part === 'picked') await tapOn('.teach-choice', longest);
      if (part === 'write') { await tapButton('Now you write'); await waitFor(SHOWS('.keyboard'), 3); }
      if (part === 'full') await press(...'the frog and the duck sang a song by the pond and then they swam home to bed at last yes it was fun ok'.split('').map((c) => (c === ' ' ? 'space' : c)));
      if (part === 'end') { await tapButton('✓ Done'); await waitFor(SHOWS('.line-own'), 3); }
      await settle();
      const problem = await screenProblem(`lesson ${lesson.number} Let's write together (${part})`);
      if (problem) return problem;
      if (await evaluate(`(() => { const s = document.querySelector('.teach-story'); return s.clientHeight < 40; })()`)) return `lesson ${lesson.number} Let's write together (${part}): the story has no room`;
    }
  }
  return '';
}

/** The lesson files without `think` and `weDo`: the card is as before (example, then Try it), and a step address shows the card. */
export async function tryTeachMissing() {
  lessonFiles.plain = true;
  try {
    await fresh();
    await tapOn('.go');
    if (!await waitFor(SHOWS('.lesson-card'), 3)) return 'without the new parts, Make a new book did not show the card';
    if (await hasButton('Learn it with Tadpole') || await evaluate(SHOWS('.lesson-steps'))) return 'without the new parts, the card offers Learn it with Tadpole';
    if (!await hasButton('Look at an example') || !await hasButton('Try it in your book')) return 'without the new parts, the card lacks its old buttons';
    await tapButton('Look at an example');
    if (!await waitFor(`document.querySelector('.read-page') !== null`, 3)) return 'without the new parts, the example did not open';
    if (!await open('#lesson/-/beginning-middle-end/shelf/watch', SHOWS('.lesson-card'))) return 'without the new parts, a Watch address did not show the card';
    if (!await open('#lesson/-/beginning-middle-end/shelf/together', SHOWS('.lesson-card'))) return 'without the new parts, a Together address did not show the card';
    return '';
  } finally {
    lessonFiles.plain = false;
  }
}
