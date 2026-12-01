// gifts.mjs: the sticker gifts and the sticker book (src/gifts.js, src/gift-book.js).
// Finishing a book shows a gift at the kind message; a tap opens it, and "Add to my sticker book"
// shows it in the book. Finishing the same book again gives nothing. The shelf's "📒 Stickers"
// button opens the book, and every page of it fits. Runs with the real data/lessons.json.
// Each tryX returns a problem, or '' when all is well. tests/screens.mjs runs them.

import {
  evaluate, waitFor, settle, HOME, open, tapOn, tapButton, fitProblem, shelfScrollProblem, noFields, STORE, shot, press,
} from './lib.mjs';

const SHOWS = (selector) => `document.querySelector(${JSON.stringify(selector)}) !== null`;
const ON_KIND = `document.querySelector('.finish-card-icon')?.textContent === '🎉'`;
const collection = () => evaluate(`(async () => { ${STORE} return (await store.getSetting('gifts')) ?? null; })()`);
const width = () => evaluate('innerWidth');
const PAGE_COUNT = 16; // the sticker book's pages (PAGES in src/gifts.js)

/** Start over with the writer's own books (`ids`, two pages each) and an author name, so Finish has no lesson steps. */
async function fresh(ids, gifts) {
  await open('', HOME);
  await evaluate(`(async () => { ${STORE} await store.startOver();
    for (const id of ${JSON.stringify(ids)}) {
      const one = book.setPageText(book.newOwnBook(id, 1000), 0, 'A frog sat on a log.', 1000);
      await store.saveBook(book.setPageText(book.addPage(one, 0, 1000), 1, 'Then it hopped home.', 1000));
    }
    await store.setSetting('author', 'Pip');
    ${gifts ? `await store.setSetting('gifts', ${JSON.stringify(gifts)});` : ''}
  })()`);
}

/** Open book `id`, tap Finish, and Skip (or Next) each step until the kind message shows. True when it does. */
async function toKindMessage(id) {
  if (!await open(`#book/${id}/0`, SHOWS('.keyboard'))) return false;
  await tapButton('Finish');
  for (let i = 0; i < 12; i++) {
    if (await waitFor(`${ON_KIND} || ${SHOWS('.finish-top .pill')}`, 4) && await evaluate(ON_KIND)) return true;
    const step = await evaluate(`document.querySelector('.finish-top h1')?.textContent ?? ''`);
    await tapOn('.finish-top .pill');
    await waitFor(`${ON_KIND} || (document.querySelector('.finish-top h1')?.textContent ?? '') !== ${JSON.stringify(step)}`, 3);
  }
  return evaluate(ON_KIND);
}

/** Finish a book: a gift; open it; Add to my sticker book; the page, the covers; finish it again: no gift; Done before opening keeps it. */
export async function tryGifts() {
  await fresh(['made-up-gift', 'made-up-gift-2']);
  const wide = await width();
  if (!await toKindMessage('made-up-gift')) return 'Finish did not reach the kind message';
  if (!await waitFor(SHOWS('.gb-gift'), 3)) return 'no gift at the kind message';
  if (await collection() !== null) return 'the gift was kept before it was opened';
  await settle();
  let problem = await fitProblem();
  if (problem) return `the kind message with its gift: ${problem}`;
  if (!await noFields()) return 'the gift step has a text field';
  if (wide === 375) await shot('gift wrapped', wide);

  // A tap opens it: the sticker shows with its name, and it is kept.
  await tapOn('.gb-gift');
  if (!await waitFor(SHOWS('.gb-gift-open .gb-art'), 2)) return 'tapping the gift did not open it';
  const words = await evaluate(`document.querySelector('.gb-gift-name').textContent`);
  if (!/^A new sticker: .+!$/.test(words)) return `the opened gift says "${words}"`;
  if (!await waitFor(`(async () => { ${STORE} return (await store.getSetting('gifts'))?.stickers.length === 1; })()`, 3)) return 'the opened gift was not kept';
  const kept = await collection();
  if (JSON.stringify(kept.books) !== '["made-up-gift"]') return `the book is not marked as having given its gift: ${JSON.stringify(kept)}`;
  await settle();
  problem = await fitProblem();
  if (problem) return `the opened gift: ${problem}`;
  if (wide === 375) await shot('gift', wide);

  // "Add to my sticker book": the book opens at the sticker's page, with the new sticker in its place.
  await tapButton('Add to my sticker book');
  const [page] = kept.stickers[0].split('-');
  if (!await waitFor(`location.hash === '#gifts/${page}' && ${SHOWS('.gb-album .gb-sticker')}`, 3)) return `Add to my sticker book did not open its page (the address is ${await evaluate('location.hash')})`;
  const newest = await evaluate(`(() => { const n = document.querySelectorAll('.gb-new'); return n.length === 1 && !n[0].matches('.gb-empty') ? n[0].getAttribute('aria-label') : ''; })()`);
  if (newest !== words.slice('A new sticker: '.length, -1)) return `the new sticker on its page is "${newest}", not the one in the gift`;
  if (await evaluate(`document.querySelectorAll('.gb-sticker:not(.gb-empty)').length`) !== 1) return 'the page shows more than the one sticker';
  await settle();
  problem = await fitProblem();
  if (problem) return `the sticker book's page: ${problem}`;
  if (wide === 375) await shot('gift book page', wide);

  // ← goes to the covers (the newest sticker's page has the gold ring), and ← again to the shelf.
  await tapOn('.gifts-screen .back');
  if (!await waitFor(`location.hash === '#gifts' && document.querySelectorAll('.gb-cover').length === ${PAGE_COUNT}`, 3)) return '← on a page did not open the covers';
  if (await evaluate(`[...document.querySelectorAll('.gb-cover')].findIndex((c) => c.matches('.gb-cover-new'))`) !== Number(page)) return 'the newest sticker\'s page has no gold ring';
  await settle();
  problem = await fitProblem();
  if (problem) return `the sticker book's covers: ${problem}`;
  if (wide === 375) await shot('gift book', wide);
  await tapOn('.gifts-screen .back');
  if (!await waitFor(`location.hash === '' && ${HOME}`, 3)) return '← on the covers did not go back to the shelf';

  // Finishing the same book again (Edit, then Finish): no gift, and nothing new is kept.
  if (!await toKindMessage('made-up-gift')) return 'finishing again did not reach the kind message';
  if (await waitFor(SHOWS('.gb-gift'), 1)) return 'finishing the same book again gave a second gift';
  await tapOn('.finish-top .pill'); // ✓ Done
  if (!await waitFor(`location.hash === '' && ${SHOWS('.book-card')}`, 3)) return 'Done did not go back to the shelf';
  if (JSON.stringify(await collection()) !== JSON.stringify(kept)) return `finishing again changed the sticker book: ${JSON.stringify(await collection())}`;

  // Another book: Done before the gift is opened still keeps its sticker.
  if (!await toKindMessage('made-up-gift-2')) return 'the second book did not reach the kind message';
  if (!await waitFor(SHOWS('.gb-gift'), 3)) return 'the second book has no gift';
  await tapOn('.finish-top .pill'); // ✓ Done
  if (!await waitFor(`location.hash === '' && ${SHOWS('.book-card')}`, 3)) return 'Done with an unopened gift did not go back to the shelf';
  const after = await collection();
  if (after?.stickers.length !== 2 || after.stickers[0] === after.stickers[1] || JSON.stringify(after.books) !== '["made-up-gift","made-up-gift-2"]') return `Done before opening the gift left ${JSON.stringify(after)}`;
  return '';
}

/** Go through lesson `id`'s Let's write together (from the Lessons screen) to its end. True when the end shows. */
async function toTogetherEnd(id) {
  if (!await open(`#lesson/-/${id}/shelf/together`, SHOWS('.teach-choice'))) return false;
  await tapOn('.teach-choice');
  await tapButton('Now you write');
  if (!await waitFor(SHOWS('.keyboard'), 3)) return false;
  await press('a', 'space', 'f', 'r', 'o', 'g');
  await tapButton('✓ Done');
  return waitFor(SHOWS('.line-own'), 3);
}

/** The lesson part's gift: at the end of Let's write together; open it; Add keeps it without leaving; once per lesson; Done keeps an unopened one. */
export async function tryLessonGift() {
  await fresh([]);
  const wide = await width();
  if (!await toTogetherEnd('beginning-middle-end')) return 'Let\'s write together did not reach its end';
  if (!await waitFor(SHOWS('.teach-gift .gb-gift'), 3)) return 'no gift at the end of Let\'s write together';
  if (await collection() !== null) return 'the lesson\'s gift was kept before it was opened';
  await settle();
  let problem = await fitProblem();
  if (problem) return `the end of Let's write together with its gift: ${problem}`;
  if (await evaluate(`document.querySelector('.teach-story').clientHeight < 40`)) return 'the gift leaves the story no room';
  if (wide === 375) await shot('lesson gift wrapped', wide);

  await tapOn('.gb-gift');
  if (!await waitFor(SHOWS('.gb-gift-open .gb-art'), 2)) return 'tapping the lesson\'s gift did not open it';
  await settle();
  problem = await fitProblem();
  if (problem) return `the opened lesson gift: ${problem}`;
  if (wide === 375) await shot('lesson gift', wide);
  await tapButton('Add to my sticker book');
  if (!await waitFor(SHOWS('.gb-gift-kept'), 3)) return 'Add to my sticker book did not say the sticker is in the book';
  if (await evaluate('location.hash') !== '#lesson/-/beginning-middle-end/shelf/together') return 'Add to my sticker book left the lesson';
  const kept = await collection();
  if (JSON.stringify(kept?.lessons) !== '["beginning-middle-end"]' || kept.stickers.length !== 1 || kept.books.length) return `the lesson's gift was kept as ${JSON.stringify(kept)}`;

  // The same lesson again: no second gift.
  if (!await toTogetherEnd('beginning-middle-end')) return 'Let\'s write together did not reach its end a second time';
  if (await waitFor(SHOWS('.gb-gift'), 1)) return 'the same lesson gave a second gift';

  // Another lesson: ✓ Done before the gift is opened still keeps it.
  if (!await toTogetherEnd('who-is-in-it')) return 'lesson 2\'s Let\'s write together did not reach its end';
  if (!await waitFor(SHOWS('.teach-gift .gb-gift'), 3)) return 'lesson 2 has no gift';
  await tapButton('✓ Done');
  if (!await waitFor(`location.hash === '#lessons'`, 3)) return `✓ Done with an unopened gift went to ${await evaluate('location.hash')}`;
  const after = await collection();
  if (JSON.stringify(after?.lessons) !== '["beginning-middle-end","who-is-in-it"]' || after.stickers.length !== 2 || after.stickers[0] === after.stickers[1]) return `Done before opening the lesson's gift left ${JSON.stringify(after)}`;
  return '';
}

/** The shelf's "📒 Stickers" button: in the top row, the shelf still fits with a long author name, and it opens the covers. */
export async function tryStickersButton() {
  await fresh([]);
  await evaluate(`(async () => { ${STORE} await store.setSetting('author', 'Abcdefghij Klmnopqrs'); })()`); // 20 letters, the most a name can have
  if (!await open('', `${HOME} && ${SHOWS('.lessons-row')}`)) return 'the shelf did not draw';
  await settle();
  const problem = await shelfScrollProblem();
  if (problem) return `the shelf with a long author name: ${problem}`;
  const inTop = await evaluate(`document.querySelector('.shelf-top .gb-shelf-button')?.textContent.trim()`);
  if (inTop !== '📒 Stickers') return `the top row's button says "${inTop}"`;
  await tapOn('.gb-shelf-button');
  if (!await waitFor(`location.hash === '#gifts' && document.querySelectorAll('.gb-cover').length === ${PAGE_COUNT}`, 3)) return '📒 Stickers did not open the sticker book\'s covers';
  // An empty book: every page "0 of 15", every sticker pale, and no count of stickers or books.
  if (await evaluate(`[...document.querySelectorAll('.gb-have')].every((n) => n.textContent === '0 of 15')`) !== true) return 'an empty book does not say 0 of 15 on every page';
  if (await evaluate(SHOWS('.gb-note'))) return 'an empty book shows a note';
  return '';
}

/** Every page of the sticker book fits: empty, half full, full with shiny and rainbow copies; a page address that isn't there shows the covers. */
export async function tryGiftBookFits() {
  const ids = (from, to) => Array.from({ length: PAGE_COUNT * 15 }, (_, i) => `${Math.floor(i / 15)}-${i % 15}`).slice(from, to);
  const books = { empty: null, half: { stickers: ids(0, 60).filter((_, i) => i % 2 === 0), shiny: [], rainbow: [], books: ['b'] },
    full: { stickers: ids(0, PAGE_COUNT * 15), shiny: ids(0, PAGE_COUNT * 15), rainbow: ids(0, 40), books: ['b'] } };
  const wide = await width();
  for (const [name, gifts] of Object.entries(books)) {
    await fresh([], gifts);
    for (const address of ['#gifts', ...Array.from({ length: PAGE_COUNT }, (_, p) => `#gifts/${p}`)]) {
      const ready = address === '#gifts' ? `document.querySelectorAll('.gb-cover').length === ${PAGE_COUNT}` : SHOWS('.gb-album .gb-sticker');
      if (!await open(address, ready)) return `${name}: ${address} did not draw`;
      await settle();
      const problem = await fitProblem();
      if (problem) return `${name}, ${address}: ${problem}`;
      if (name === 'full' && address === '#gifts/0' && wide === 375) await shot('gift book full', wide);
    }
    if (name === 'full') {
      if (!await open('#gifts/1', SHOWS('.gb-album .gb-sticker'))) return 'the full book\'s page 2 did not draw';
      if (!await evaluate(`document.querySelectorAll('.gb-rainbow-art').length === 15 && getComputedStyle(document.querySelector('.gb-rainbow-art')).backgroundImage.startsWith('url("data:image/svg+xml')`)) return 'a rainbow sticker is not drawn with its rainbow edge';
      if (!await evaluate(`document.querySelector('.gb-note')?.textContent.includes('Every sticker is shiny')`)) return 'a book with every sticker shiny does not say so';
      if (!await open('#gifts/5', SHOWS('.gb-album .gb-sticker'))) return 'the full book\'s page 6 did not draw';
      if (await evaluate(`document.querySelectorAll('.gb-shiny').length`) !== 15) return 'shiny stickers are not drawn as shiny';
    }
  }
  for (const address of ['#gifts/99', '#gifts/x']) {
    if (!await open(address, `document.querySelectorAll('.gb-cover').length === ${PAGE_COUNT}`)) return `${address} did not show the covers`;
  }
  return '';
}
