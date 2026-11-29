// page-keyboard-pictures.mjs: the page screen: the app's own keyboard, the picture made from the words,
// the picture area and its stickers (in Finish's "Fix up your pictures"), and that every screen fits at the current size.
// Each tryX returns a problem, or '' when all is well. tests/screens.mjs runs them.

import { writeFileSync } from 'node:fs';
import {
  reachPage,
  page, outside, evaluate, waitFor, frame, settle,
  HOME, open, touch, holdUntil, middleOf, press,
  typed, cursorAt, tapOn, tapButton, drag, noFields,
  isDisabled, fitProblem, STORE, saveNow, shot, openPictures,
} from './lib.mjs';

/** Open the keyboard from the home screen and try it with real taps. Returns a problem, or ''. */
export async function tryKeyboard() {
  if (!await open('', HOME)) return 'home did not draw';
  const go = await middleOf('.go');
  await touch(go.x, go.y);
  if (!await reachPage()) return 'the keyboard did not open';
  if (await evaluate('document.querySelectorAll("input, textarea, [contenteditable]").length')) return 'a text field is on the screen';

  await press('shift', 'd', 'o', 't', 'space', 's', 'w', 'a', 'm');
  if (await typed() !== 'Dot swam') return `typing "Dot swam" gave "${await typed()}"`;
  if (await evaluate('document.querySelector(".writing").textContent.replace(/\\u200b/g, "")') !== 'Dot swam') return 'the words are not in the writing area for a screen reader';

  // Tap just right of the "t": the cursor goes after it.
  const t = await evaluate(`(() => { const box = document.querySelectorAll('.writing .ch')[2].getBoundingClientRect(); return { x: box.right - 2, y: box.top + box.height / 2 }; })()`);
  await touch(t.x, t.y);
  await press('s');
  if (await typed() !== 'Dots swam') return `tapping after "Dot" then "s" gave "${await typed()}"`;
  // Tap the left part of the "D": the cursor goes before it.
  const d = await evaluate(`(() => { const box = document.querySelector('.writing .ch').getBoundingClientRect(); return { x: box.left + box.width * 0.3, y: box.top + box.height / 2 }; })()`);
  await touch(d.x, d.y);
  if (await cursorAt() !== 0) return `tapping the left of the first letter put the cursor at ${await cursorAt()}`;
  // Tap the empty space below the words: the cursor goes to the end.
  const below = await evaluate(`(() => { const box = document.querySelector('.writing').getBoundingClientRect(); return { x: box.left + box.width - 10, y: box.bottom - 10 }; })()`);
  await touch(below.x, below.y);
  if (await cursorAt() !== 9) return `tapping below the words put the cursor at ${await cursorAt()}, not the end`;

  // One short tap on backspace deletes one letter; holding it keeps deleting.
  await press('backspace');
  if (await typed() !== 'Dots swa') return `one tap on backspace gave "${await typed()}"`;
  const back = await middleOf('[data-key="backspace"]');
  await holdUntil(back.x, back.y, `document.querySelectorAll('.writing .ch').length === 0`); // it stops when everything is deleted
  if (await typed() !== '') return `holding backspace left "${await typed()}"`;

  // Fast typing: the second finger lands before the first lifts. Both letters count, once each.
  const a = await middleOf('[data-key="a"]');
  const b = await middleOf('[data-key="b"]');
  await page('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
  await page('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a, b] });
  await page('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [b] });
  await page('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await frame();
  if (await typed() !== 'ab') return `two overlapping taps typed "${await typed()}", not "ab"`;
  // A hardware keyboard (or switch control): Enter on a focused key types it once.
  await evaluate(`document.querySelector('[data-key="c"]').focus()`);
  await page('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  await page('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await frame();
  if (await typed() !== 'abc') return `Enter on the focused "c" key gave "${await typed()}"`;
  await evaluate(`for (let i = 0; i < 3; i++) document.querySelector('[data-key="backspace"]').click()`);
  if (await typed() !== '') return `three keyboard presses of backspace left "${await typed()}"`;

  // The cursor stands out from the white writing area (3:1 or more).
  const contrast = await evaluate(`(() => {
    const rgb = (color) => color.match(/[\\d.]+/g).slice(0, 3).map(Number);
    const light = (color) => { const [r, g, b] = rgb(color).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const one = light(getComputedStyle(document.querySelector('.writing .cursor')).backgroundColor);
    const two = light(getComputedStyle(document.querySelector('.writing')).backgroundColor);
    return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
  })()`);
  if (contrast < 3) return `the cursor is only ${contrast.toFixed(1)}:1 against the writing area`;

  // Restored words with an emoji: tapping before the letter after it, then typing, keeps the emoji whole.
  await evaluate(`(async () => {
    const { mountWriter } = await import('/src/keyboard.js');
    const box = document.createElement('div');
    box.className = 'emoji-test';
    box.style.cssText = 'position: fixed; left: 0; top: 0; width: 300px; height: 400px; display: flex; flex-direction: column; background: #fff; z-index: 9';
    document.body.append(box);
    window.__writer = mountWriter(box, { text: '😀b' });
  })()`);
  const letterB = await evaluate(`(() => { const box = [...document.querySelectorAll('.emoji-test .ch')][1].getBoundingClientRect(); return { x: box.left + 1, y: box.top + box.height / 2 }; })()`);
  await touch(letterB.x, letterB.y);
  const withEmoji = await evaluate(`(() => { document.querySelector('.emoji-test [data-key="x"]').click(); const text = window.__writer.getText(); window.__writer.remove(); document.querySelector('.emoji-test').remove(); return text; })()`);
  if (withEmoji !== '😀xb') return `typing x before the b in "😀b" gave ${JSON.stringify(withEmoji)}`;

  // A full page (300 characters) fits in the writing area without scrolling.
  await evaluate(`(() => {
    const words = 'The frog hops to the big rock, and sees a tiny fish! "Hello," says the frog. ';
    for (const char of words.repeat(5).slice(0, 305)) {
      const key = char === ' ' ? 'space' : /[A-Z]/.test(char) ? 'shift' : char;
      document.querySelector('[data-key="' + (key === '"' ? '\\\\"' : key) + '"]').click();
      if (key === 'shift') document.querySelector('[data-key="' + char.toLowerCase() + '"]').click();
    }
  })()`);
  if ((await typed()).length !== 300) return `the 300 limit let ${(await typed()).length} characters in`;
  // A key pressed on the full page says so, instead of doing nothing.
  const fullNote = await evaluate(`(() => { const note = document.querySelector('.full-note'); return note && !note.hidden ? note.textContent : ''; })()`);
  if (!/full/i.test(fullNote)) return 'a key on a full page showed no "page full" line';
  // Tap the left edge of letter 150, in the middle of the page: the cursor goes before it.
  const mid = await evaluate(`(() => { const box = document.querySelectorAll('.writing .ch')[150].getBoundingClientRect(); return { x: box.left + 1, y: box.top + box.height / 2 }; })()`);
  await touch(mid.x, mid.y);
  if (await cursorAt() !== 150) return `tapping letter 150 put the cursor at ${await cursorAt()}`;

  const fit = await evaluate(`(() => {
    const writing = document.querySelector('.writing');
    const keys = [...document.querySelectorAll('.key')];
    const bottom = document.querySelector('.keyboard').getBoundingClientRect().bottom;
    return {
      scrolls: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth,
      offScreen: bottom > innerHeight + 0.5,
      short: keys.filter((key) => key.offsetHeight < 48).length,
      overflow: writing.scrollHeight > writing.clientHeight + 1,
    };
  })()`);
  if (fit.scrolls) return 'the page scrolls';
  if (fit.offScreen) return 'the keyboard goes off the bottom of the screen';
  if (fit.short) return `${fit.short} keys are less than 48px tall`;
  if (fit.overflow) return '300 characters do not fit in the writing area';
  return '';
}


/** Every placed sticker: its middle and width on screen, and as parts of the picture. */
const placed = () => evaluate(`(() => {
  const pic = document.querySelector('.picture').getBoundingClientRect();
  return [...document.querySelectorAll('.picture .sticker')].map((node) => {
    const box = node.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width,
      fx: (box.left + box.width / 2 - pic.left) / pic.width, fy: (box.top + box.height / 2 - pic.top) / pic.height,
      inside: box.left >= pic.left - 1 && box.right <= pic.right + 1 && box.top >= pic.top - 1 && box.bottom <= pic.bottom + 1 };
  });
})()`);
const toolsShow = () => evaluate(`getComputedStyle(document.querySelector('.sticker-tools')).visibility !== 'hidden'`);

/** Add, drag, size and remove stickers in "Fix up your pictures", with real touches. Returns a problem, or ''. */
export async function tryStickers() {
  await open('', HOME);
  await evaluate(`(async () => { ${STORE} await store.startOver();
    let one = book.setPageText(book.newBook('made-up-pic-1', 1000), 0, 'page a', 1000);
    one = book.setPageText(book.addPage(one, 0, 1000), 1, 'page b', 1000);
    await store.saveBook(book.setPageText(book.addPage(one, 1, 1000), 2, 'page c', 1000));
  })()`);
  if (!await open('#book/made-up-pic-1/0', 'document.querySelector(".keyboard") !== null')) return 'the page screen did not draw';
  // The page screen is for writing: no Write | Picture switch, and the small picture is not a button.
  if (await evaluate('document.querySelector(".mode-switch, .mode-choice, .sticker-tray") !== null')) return 'the page screen still has a way into Picture mode';
  if (await evaluate(`document.querySelector('.picture-slot .picture').getAttribute('role')`) !== 'img') return 'the small picture is not just a picture';
  await tapOn('.picture-slot');
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (await evaluate('document.querySelector(".tray-sticker") !== null || location.hash !== "#book/made-up-pic-1/0"')) return 'tapping the small picture opened something';
  // "Fix up your pictures", after the title in Finish: the sticker tray, with no keyboard.
  if (!await openPictures('made-up-pic-1')) return '"Fix up your pictures" did not open after the title';
  if (!await waitFor('document.querySelector(".tray-sticker .emoji") !== null', 3)) return '"Fix up your pictures" has no stickers in its tray';
  if (await evaluate('document.querySelector(".keyboard") !== null')) return 'the keyboard shows in "Fix up your pictures"';
  if (await evaluate(`document.querySelector('.finish-top .pill').textContent`) !== 'Skip') return 'an untouched "Fix up your pictures" should offer Skip';
  await settle();
  if (await evaluate('document.querySelectorAll("input, textarea, [contenteditable]").length')) return 'a text field is on the screen';
  const shape = await evaluate(`(() => { const box = document.querySelector('.picture').getBoundingClientRect(); return box.width / box.height; })()`);
  if (Math.abs(shape - 4 / 3) > 0.02) return `the picture is ${shape.toFixed(2)}:1, not 4:3`;

  // Tap the tray three times: three stickers, and the newest one shows its buttons.
  const tray = await middleOf('.tray-sticker');
  for (let i = 0; i < 3; i++) await touch(tray.x, tray.y);
  if ((await placed()).length !== 3) return `three taps on the tray placed ${(await placed()).length} stickers`;
  if (!await toolsShow()) return 'a new sticker does not show its buttons';
  if (await evaluate(`document.querySelector('.finish-top .pill').textContent`) !== '✓ Done') return 'a changed picture should turn Skip into Done';

  // Drag the top sticker 60px right and 30px down: it follows the finger (this checks the tablet zoom sums).
  const before = (await placed())[2];
  await drag({ x: before.x, y: before.y }, { x: before.x + 60, y: before.y + 30 });
  const after = (await placed())[2];
  if (Math.abs(after.x - before.x - 60) > 2 || Math.abs(after.y - before.y - 30) > 2) {
    return `a 60, 30 drag moved the sticker ${Math.round(after.x - before.x)}, ${Math.round(after.y - before.y)}`;
  }

  // Two taps move a sticker: it is selected now, so tap an empty spot in the picture.
  const spot = await evaluate(`(() => { const box = document.querySelector('.picture').getBoundingClientRect(); return { x: box.left + box.width * 0.15, y: box.top + box.height * 0.85 }; })()`);
  await touch(spot.x, spot.y);
  const tapped = (await placed())[2];
  if (Math.abs(tapped.x - spot.x) > 3 || Math.abs(tapped.y - spot.y) > 3) return `the second tap put the sticker at ${Math.round(tapped.x)}, ${Math.round(tapped.y)}, not ${Math.round(spot.x)}, ${Math.round(spot.y)}`;
  if (!await toolsShow()) return 'the sticker lost its buttons after a two-tap move';
  // Tap the sticker again: it is let go and the buttons hide. Tap once more: they show.
  await touch(tapped.x, tapped.y);
  if (await toolsShow()) return 'tapping the selected sticker did not hide the buttons';
  await touch(tapped.x, tapped.y);
  if (!await toolsShow()) return 'tapping a sticker did not show its buttons';
  // Bigger, then remove.
  const tools = await evaluate(`[...document.querySelectorAll('.sticker-tool')].map((b) => ({ words: b.textContent, tall: b.offsetHeight }))`);
  if (tools.some((tool) => tool.tall < 48)) return `a sticker button is less than 48px tall: ${JSON.stringify(tools)}`;
  const bigger = await evaluate(`(() => { const box = [...document.querySelectorAll('.sticker-tool')].find((b) => b.textContent.includes('Bigger')).getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()`);
  await touch(bigger.x, bigger.y);
  const grown = (await placed())[2];
  if (Math.abs(grown.width / after.width - 1.5) > 0.05) return `"Bigger" made the sticker ${(grown.width / after.width).toFixed(2)} times as wide, not 1.5`;
  const remove = await evaluate(`(() => { const box = [...document.querySelectorAll('.sticker-tool')].find((b) => b.textContent.includes('Remove')).getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()`);
  await touch(remove.x, remove.y);
  if ((await placed()).length !== 2) return `"Remove" left ${(await placed()).length} stickers, not 2`;
  if (await toolsShow()) return 'the buttons still show after the sticker was removed';

  // Up to 12, and no more.
  for (let i = 0; i < 11; i++) await touch(tray.x, tray.y);
  if ((await placed()).length !== 12) return `the tray let ${(await placed()).length} stickers on, not 12`;
  if (await evaluate('document.querySelector(".sticker-full").hidden')) return 'no "12 is the most" note at 12 stickers';

  // Drag one far past the bottom right: it stops at the edge. Nothing spills outside the picture.
  const last = (await placed())[11];
  await drag({ x: last.x, y: last.y }, { x: await evaluate('innerWidth - 2'), y: await evaluate('innerHeight - 2') });
  const end = await placed();
  if (end.some((s) => !s.inside)) return 'a sticker spills outside the picture';
  if (end[11].fx < 0.85 || end[11].fy < 0.8) return `dragging past the corner left the sticker at ${end[11].fx.toFixed(2)}, ${end[11].fy.toFixed(2)}`;

  const beforeReload = await placed();
  // Saved on the page, as the writer's own picture: reload and see them, in the page screen's small picture and in "Fix up your pictures".
  await saveNow();
  if (await evaluate(`(async () => { ${STORE} const [one] = await store.loadBooks(); return one.pages[0].pictureByWriter === true && !('autoPicture' in one.pages[0]); })()`) !== true) return "a picture changed by hand is not marked as the writer's";
  await open('#book/made-up-pic-1/0', 'document.querySelector(".keyboard") !== null');
  if (!await waitFor(`document.querySelectorAll('.picture .sticker').length === 12`, 3)) return `after a reload the page's picture has ${await evaluate(`document.querySelectorAll('.picture .sticker').length`)} stickers, not 12`;
  if (await evaluate(`document.querySelectorAll('.picture button').length`)) return "the page screen's small picture has buttons";
  if (!await openPictures('made-up-pic-1')) return '"Fix up your pictures" did not open again';
  await waitFor(`document.querySelectorAll('.picture .sticker').length === 12`, 3);
  const kept = await placed();
  if (kept.some((k, i) => Math.abs(k.x - beforeReload[i].x) > 2 || Math.abs(k.y - beforeReload[i].y) > 2)) return 'the stickers are not where they were after a reload';
  if (await evaluate(`document.querySelectorAll('.picture .sticker').length`) !== 12) return 'the stickers did not come back';

  // Move page: page 1 later puts it second, and the stickers go with it. The ends are off.
  if (!await isDisabled('◀ Move')) return 'Move earlier should be off on page 1';
  await tapButton('Move ▶');
  if (!await waitFor(`document.querySelector('.page-label')?.textContent === 'Page 2 of 3'`, 3)) return 'Move later did not go to page 2';
  if ((await placed()).length !== 12) return 'the stickers did not move with the page';
  await tapButton('Move ▶');
  await waitFor(`document.querySelector('.page-label')?.textContent === 'Page 3 of 3'`, 3);
  if (!await isDisabled('Move ▶')) return 'Move later should be off on the last page';
  // Prev and Next go through the pages; their ends are off.
  if (!await isDisabled('Next')) return 'Next should be off on the last page';
  await tapButton('Prev');
  if (!await waitFor(`document.querySelector('.page-label')?.textContent === 'Page 2 of 3' && document.querySelectorAll('.picture .sticker').length === 0`, 3)) return 'Prev did not show page 2';
  if (await evaluate(`document.querySelector('.finish-top .pill').textContent`) !== '✓ Done') return 'another page lost the "Done"';
  await saveNow();
  await open('#book/made-up-pic-1/2', 'document.querySelector(".keyboard") !== null');
  const order = await evaluate(`(async () => { ${STORE} const [one] = await store.loadBooks(); return one.pages.map((p) => p.text + ':' + p.stickers.length).join(); })()`);
  if (order !== 'page b:0,page c:0,page a:12') return `after moving page 1 to the end and a reload the pages are "${order}"`;
  // On the last page, Next makes a new page; on that empty new page, Next only wiggles. Remove takes it away again.
  await tapButton('Next');
  if (!await waitFor(`document.querySelector('.screen-title')?.textContent === 'Page 4 of 4'`, 3)) return 'Next on the last page did not make a new page';
  await tapButton('Next');
  await new Promise((resolve) => setTimeout(resolve, 300)); // a wrong second page would be drawn by now
  if (!await evaluate(`document.querySelector('.screen-title')?.textContent === 'Page 4 of 4'`)) return 'Next on an empty last page made another page';
  await tapButton('Remove');
  if (!await waitFor(`document.querySelector('.screen-title')?.textContent === 'Page 3 of 3'`, 3)) return 'Remove did not take the new empty page away';
  if (!await openPictures('made-up-pic-1')) return '"Fix up your pictures" did not open a third time';
  await waitFor('document.querySelector(".tray-sticker") !== null', 3);

  const fit = await evaluate(`(() => ({
    scrolls: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth,
    small: [...document.querySelectorAll('.tray-sticker, .pill')].filter((b) => b.offsetParent !== null && (b.offsetWidth < 48 || b.offsetHeight < 48)).map((b) => b.textContent + b.offsetWidth + 'x' + b.offsetHeight).join(),
  }))()`);
  if (fit.scrolls) return 'the page scrolls';
  if (fit.small) return `${fit.small} buttons are smaller than 48px`;

  // The read-only picture puts a sticker in the same place.
  const reading = await evaluate(`(async () => {
    const { mountPicture, loadStickerList } = await import('/src/stickers.js');
    const [first] = await loadStickerList();
    const box = document.createElement('div');
    box.style.cssText = 'position: fixed; left: 0; top: 0; width: 200px';
    document.body.append(box);
    mountPicture(box, { stickers: [{ id: first.id, x: 0.25, y: 0.6, size: 1 }] });
    await new Promise((resolve) => setTimeout(resolve, 300));
    const pic = box.querySelector('.picture').getBoundingClientRect();
    const s = box.querySelector('.sticker').getBoundingClientRect();
    const result = { buttons: box.querySelectorAll('button').length, fx: (s.left + s.width / 2 - pic.left) / pic.width, fy: (s.top + s.height / 2 - pic.top) / pic.height };
    box.remove();
    return result;
  })()`);
  if (reading.buttons) return 'the read-only picture has buttons';
  if (Math.abs(reading.fx - 0.25) > 0.02 || Math.abs(reading.fy - 0.6) > 0.02) return `the read-only picture put 0.25, 0.6 at ${reading.fx.toFixed(2)}, ${reading.fy.toFixed(2)}`;
  return '';
}


/** Every screen fits at this size: the shelf, a full page, a page, the reading view. Returns a problem, or ''. */
export async function tryFits() {
  await open('', HOME);
  await evaluate(`(async () => { ${STORE} await store.startOver();
    const long = 'The frog hops to the big rock, and sees a tiny fish! "Hello," says the frog. '.repeat(5).slice(0, 300);
    const ids = (await (await fetch('/data/stickers.json')).json()).slice(0, 12).map((s) => s.id);
    let one = book.setPageText(book.newBook('made-up-fit-1', 1000), 0, long, 1000);
    one.pages[0].stickers = ids.map((id, i) => ({ id, x: 0.12 + (i % 4) * 0.25, y: 0.2 + Math.floor(i / 4) * 0.3, size: 1 }));
    one = book.setPageText(book.addPage(one, 0, 1000), 1, 'Two fish had a party.', 1000);
    await store.saveBook(one);
    await store.saveBook({ ...book.setPageText(book.newBook('made-up-fit-2', 2000), 0, 'A snail raced a leaf.', 2000), finished: true, title: 'The Big Rock' });
    await store.saveBook(book.setPageText(book.newBook('made-up-fit-3', 3000), 0, 'The moon fell in the pond and made a splash.', 3000));
  })()`);
  const width = await evaluate('innerWidth');
  for (const [name, address, ready] of [
    ['the shelf', '', '[...document.querySelectorAll(".book-card:not(.example-card)")].length === 3'],
    ['a full page', '#book/made-up-fit-1/0', 'document.querySelector(".keyboard") !== null'],
    ['a short page', '#book/made-up-fit-1/1', 'document.querySelector(".keyboard") !== null'],
    ['the reading view', '#read/made-up-fit-1', 'document.querySelector(".read-page") !== null'],
  ]) {
    if (!await open(address, ready)) return `${name} did not draw`;
    await settle();
    const problem = await fitProblem();
    if (problem) return `${name}: ${problem}`;
    if (name === 'the reading view') {
      await waitFor('document.querySelectorAll(".read-art .sticker").length === 12', 3);
      if (await evaluate('document.querySelectorAll(".read-art .sticker").length') !== 12) return 'the reading view does not show the 12 stickers';
      if (!await evaluate('document.querySelector(".read-voice").offsetHeight >= 48 || document.querySelector(".read-voice").hidden')) return 'Read to me is shorter than 48px';
      const problem2 = await fitProblem();
      if (problem2) return `${name} with its stickers: ${problem2}`;
    }
    if (name !== 'the shelf' && !await noFields()) return `${name} has a text field`;
    if (name === 'a full page') { // the picture keeps a sensible size even on a full page, with a put-back bar showing
      const size = await evaluate(`(() => { const box = document.querySelector('.picture').getBoundingClientRect(); return { w: box.width, h: box.height }; })()`);
      if (size.h < 50 || size.w < 66) return `the picture on a full page is only ${Math.round(size.w)} x ${Math.round(size.h)}`;
    }
    await shot(name, width);
  }
  // A page with a put-back bar: still fits.
  if (!await open('#book/made-up-fit-1/1', 'document.querySelector(".keyboard") !== null')) return 'the put-back page did not draw';
  await tapButton('Remove');
  await waitFor(`[...document.querySelectorAll('button')].some((b) => b.textContent.includes('Put page back'))`, 3);
  await settle();
  const barProblem = await fitProblem();
  if (barProblem) return `with the put-back bar: ${barProblem}`;
  await shot('put-back bar', width);
  // "Fix up your pictures", on a page with 12 stickers (and the "12 is the most" line) and on a page with none.
  for (const [name, id] of [['fix up pictures', 'made-up-fit-1'], ['fix up pictures, no stickers', 'made-up-fit-3']]) {
    if (!await openPictures(id)) return `${name} did not draw`;
    if (!await waitFor(`document.querySelector(".tray-sticker .emoji") !== null`, 3)) return `${name} did not open`;
    await settle();
    const problem = await fitProblem();
    if (problem) return `${name}: ${problem}`;
    if (!await noFields()) return `${name} has a text field`;
    await shot(name, width);
  }
  return '';
}



/** Scenes and the tray's tabs: pick a scene, see it everywhere, take it away. Returns a problem, or ''. */
export async function tryScenes() {
  await open('', HOME);
  await evaluate(`(async () => { ${STORE} await store.startOver();
    let one = book.setPageText(book.newBook('made-up-scene-1', 1000), 0, 'At the beach.', 1000);
    one = book.setPageText(book.addPage(one, 0, 1000), 1, 'At home.', 1000);
    await store.saveBook({ ...one, finished: true, title: 'Sea day', cover: { stickers: [], scene: 'space' } });
  })()`);
  const pageOf = (n) => `(async () => { ${STORE} const [one] = await store.loadBooks(); return one.pages[${n}]; })()`;
  // The shelf cover shows the cover's scene.
  if (!await open('', 'document.querySelector(".book-card") !== null')) return 'the shelf did not draw';
  if (!await waitFor('document.querySelector(".cover .picture .scene-space") !== null', 3)) return 'the shelf cover does not show its scene';
  if (!await openPictures('made-up-scene-1')) return '"Fix up your pictures" did not open';
  if (!await waitFor('document.querySelector(".tray-sticker .emoji") !== null', 3)) return '"Fix up your pictures" has no sticker tray';
  const tabs = await evaluate(`[...document.querySelectorAll('.tray-tab')].map((tab) => ({ id: tab.dataset.tab, tall: tab.offsetHeight, on: tab.getAttribute('aria-pressed') }))`);
  if (tabs.length !== 14 || tabs[0].id !== 'scenes') return `the tray has ${tabs.length} tabs (${tabs.map((tab) => tab.id).join()}), not Scenes and 13 sticker groups`;
  if (tabs.some((tab) => tab.tall < 48)) return 'a tray tab is shorter than 48px';
  if (tabs.find((tab) => tab.on === 'true')?.id !== 'characters') return 'the tray does not open on People';
  // A tab shows only its own stickers.
  await tapOn('[data-tab="sea"]');
  if (!await waitFor('document.querySelector(".tray-sticker[data-sticker=octopus]") !== null', 2)) return 'the Sea tab does not show the octopus';
  if (await evaluate('document.querySelector(".tray-sticker[data-sticker=baby]") !== null')) return 'the Sea tab also shows People';
  await tapOn('.tray-sticker[data-sticker=octopus]');
  if (await evaluate('document.querySelectorAll(".picture .sticker").length') !== 1) return 'tapping the octopus did not add it';
  // Scenes: "No scene" first and chosen, then 12 scenes.
  await tapOn('[data-tab="scenes"]');
  if (!await waitFor('document.querySelectorAll(".tray-scene").length === 13', 2)) return `the Scenes tab has ${await evaluate('document.querySelectorAll(".tray-scene").length')} choices, not 13`;
  if (await evaluate('document.querySelector(".tray-scene[aria-pressed=true]").dataset.scene') !== '') return '"No scene" is not marked on a page with no scene';
  if (await evaluate('[...document.querySelectorAll(".tray-scene")].some((tile) => tile.offsetHeight < 48 || tile.offsetWidth < 48)')) return 'a scene choice is smaller than 48px';
  await tapOn('.tray-scene[data-scene=beach]');
  if (!await waitFor('document.querySelector(".picture .scene-beach") !== null', 2)) return 'picking Beach did not draw it';
  if (await evaluate('document.querySelector(".tray-scene[aria-pressed=true]").dataset.scene') !== 'beach') return 'Beach is not marked as chosen';
  // The sticker stays on top of the scene, and can still be tapped.
  const onTop = await evaluate(`(() => { const box = document.querySelector('.picture .sticker').getBoundingClientRect(); return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest('.sticker') !== null; })()`);
  if (!onTop) return 'the scene covers the sticker';
  const shape = await evaluate(`(() => { const a = document.querySelector('.picture').getBoundingClientRect(); const b = document.querySelector('.picture .scene').getBoundingClientRect(); return Math.abs(a.width - b.width - 4) < 1.5 && Math.abs(a.height - b.height - 4) < 1.5; })()`);
  if (!shape) return 'the scene does not fill the picture';
  await settle();
  const problem = await fitProblem();
  if (problem) return `the Scenes tab: ${problem}`;
  await shot('fix up pictures, scenes', await evaluate('innerWidth'));
  await saveNow();
  const saved = await evaluate(pageOf(0));
  if (saved.scene !== 'beach' || saved.stickers.length !== 1) return `the page saved ${JSON.stringify(saved.scene)} with ${saved.stickers.length} stickers`;
  if ('scene' in await evaluate(pageOf(1))) return 'the scene was saved on page 2 too';
  // After a reload: the page screen's small picture and the reading view show it.
  await open('#book/made-up-scene-1/0', 'document.querySelector(".keyboard") !== null');
  if (!await waitFor('document.querySelector(".picture-slot .scene-beach") !== null', 3)) return "the page screen's small picture does not show the scene";
  await open('#read/made-up-scene-1', 'document.querySelector(".read-page") !== null');
  if (!await waitFor('document.querySelector(".read-art .scene-beach") !== null', 3)) return 'the reading view does not show the scene';
  // "No scene" takes it away.
  if (!await openPictures('made-up-scene-1')) return '"Fix up your pictures" did not open again';
  await tapOn('[data-tab="scenes"]');
  await waitFor('document.querySelector(".tray-scene") !== null', 2);
  await tapOn('.tray-scene[data-scene=""]');
  if (!await waitFor('document.querySelector(".picture .scene") === null', 2)) return '"No scene" did not take the scene away';
  await saveNow();
  if ('scene' in await evaluate(pageOf(0))) return '"No scene" left a scene in the saved page';
  return '';
}



/** The names in the page screen's small picture, as its label says them ("Picture: cat, fish"). */
const smallPicture = () => evaluate(`document.querySelector('.picture-slot .picture')?.getAttribute('aria-label') ?? ''`);
/** The test book's saved page `n`. */
const savedPage = (n) => evaluate(`(async () => { ${STORE} const [one] = await store.loadBooks(); return one.pages[${n}]; })()`);
const stickerIds = (one) => one.stickers.map((s) => s.id).join();

/**
 * Pictures from the words: typing on a page and leaving it (Next, Prev, back to the shelf, Finish)
 * gives it stickers and a scene from its words; new words make it again; a picture the writer
 * changed in "Fix up your pictures" is never made again. Returns a problem, or ''.
 */
export async function tryAutoPictures() {
  await open('', HOME);
  await evaluate(`(async () => { ${STORE} await store.startOver();
    await store.saveBook(book.addPage(book.newBook('made-up-auto', 1000), 0, 1000));
  })()`);
  if (!await open('#book/made-up-auto/0', 'document.querySelector(".keyboard") !== null')) return 'the page screen did not draw';
  await press('a', 'space', 'c', 'a', 't', 'space', 'a', 't', 'space', 't', 'h', 'e', 'space', 'b', 'e', 'a', 'c', 'h');
  if (await smallPicture() !== 'Picture: empty') return 'the picture changed while typing (it should wait until the page is left)';
  await tapButton('Next');
  if (!await waitFor(`document.querySelector('.screen-title')?.textContent === 'Page 2 of 2'`, 3)) return 'Next did not go to page 2';
  await tapButton('Prev');
  if (!await waitFor(`document.querySelector('.screen-title')?.textContent === 'Page 1 of 2'`, 3)) return 'Prev did not go back to page 1';
  if (!await waitFor(`document.querySelector('.picture-slot .scene-beach') !== null && document.querySelectorAll('.picture-slot .sticker').length === 2`, 3)) return `after leaving the page its picture is "${await smallPicture()}", not a cat and a beach umbrella at the beach`;
  if (await smallPicture() !== 'Picture: Beach, cat, beach umbrella') return `the picture is "${await smallPicture()}"`;
  await saveNow();
  let saved = await savedPage(0);
  if (saved.autoPicture !== true || saved.pictureByWriter || saved.scene !== 'beach') return `the page saved ${JSON.stringify(saved)}`;
  // The stickers sit apart, inside the picture.
  const boxes = await evaluate(`[...document.querySelectorAll('.picture-slot .sticker')].map((node) => { const b = node.getBoundingClientRect(); return [b.left, b.right, b.top, b.bottom]; })`);
  const pic = await evaluate(`(() => { const b = document.querySelector('.picture-slot .picture').getBoundingClientRect(); return [b.left, b.right, b.top, b.bottom]; })()`);
  if (boxes.some(([l, r, t, b]) => l < pic[0] - 1 || r > pic[1] + 1 || t < pic[2] - 1 || b > pic[3] + 1)) return 'an automatic sticker spills outside the picture';
  if (boxes[0][1] > boxes[1][0] + 1) return 'the automatic stickers overlap';
  if (await evaluate('innerWidth') === 375) { // a written page with its automatic picture, at 375 x 667, for the owner to see
    await page('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true });
    await settle();
    const { data } = await page('Page.captureScreenshot', { format: 'png' });
    writeFileSync('/tmp/tadpole-auto-picture.png', Buffer.from(data, 'base64'));
    await page('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 2, mobile: true });
    await settle();
  }

  // New words: the picture follows them when the page is left again (here, back to the shelf).
  await press('space', 'w', 'i', 't', 'h', 'space', 'a', 'space', 'd', 'o', 'g');
  await tapOn('.back');
  if (!await waitFor(HOME, 3)) return 'back did not go to the shelf';
  saved = await savedPage(0);
  if (stickerIds(saved) !== 'cat,beach-umbrella,dog') return `after new words the picture has ${stickerIds(saved) || 'nothing'}`;

  // Finish gives every page its picture (page 2 was never left).
  if (!await open('#book/made-up-auto/1', 'document.querySelector(".keyboard") !== null')) return 'page 2 did not draw';
  await press('t', 'h', 'e', 'space', 'm', 'o', 'o', 'n');
  await tapButton('Finish');
  if (!await waitFor(`document.querySelector('.finish-top h1')?.textContent.includes('called')`, 3)) return 'Finish did not open the title step';
  if (stickerIds(await savedPage(1)) !== 'moon') return 'Finish did not give the last page its picture';

  // "Fix up your pictures": change page 1 by hand. The cover starts with it; new words never change it again.
  await tapOn('.finish-top .pill');
  if (!await waitFor(`document.querySelector('.finish-top h1')?.textContent.includes('Fix up your pictures') && document.querySelectorAll('.finish-body .picture .sticker').length === 3`, 3)) return '"Fix up your pictures" does not show page 1 with its automatic picture';
  await tapOn('.finish-body .picture .sticker');
  await tapButton('Remove');
  if (!await waitFor(`document.querySelectorAll('.finish-body .picture .sticker').length === 2`, 3)) return 'Remove did not take a sticker away';
  await saveNow();
  saved = await savedPage(0);
  if (saved.pictureByWriter !== true || 'autoPicture' in saved) return "a picture changed by hand is not marked as the writer's";
  await tapOn('.finish-top .pill'); // Done
  if (!await waitFor(`document.querySelector('.finish-cover') !== null || document.querySelector('.finish-top h1')?.textContent.includes('author name')`, 3)) return 'Done did not go on';
  if (await evaluate(`document.querySelector('.finish-cover') === null`)) await tapOn('.finish-top .pill'); // the author name: Skip
  if (!await waitFor(`document.querySelectorAll('.finish-cover .picture .sticker').length === 2`, 3)) return "the cover does not start with page 1's picture";
  if (!await open('#book/made-up-auto/0', 'document.querySelector(".keyboard") !== null')) return 'the page did not open again';
  await press('space', 'a', 'n', 'd', 'space', 'a', 'space', 'f', 'r', 'o', 'g');
  await tapButton('Next');
  await waitFor(`document.querySelector('.screen-title')?.textContent === 'Page 2 of 2'`, 3);
  await saveNow();
  saved = await savedPage(0);
  if (saved.stickers.length !== 2 || saved.stickers.some((s) => s.id === 'frog')) return 'new words changed a picture the writer made';
  return '';
}
