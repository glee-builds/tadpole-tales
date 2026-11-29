// stickers.js: the picture area, where stickers are placed, moved and sized.
//
// A placed sticker is { id, x, y, size }. x and y are where its middle is, as
// parts (0 to 1) of the picture's width and height, so a page looks the same
// on the phone, the iPad and in the reading view. size is a step from SIZES.
// Tadpole's own pictures (data/examples.json) may also have `flip: true`, which
// draws the emoji mirrored, so two characters can face each other. The tray
// never sets it.
// The picture is always 4:3. The sticker list is data/stickers.json:
// [{ id, group, label, emoji }]. A sticker is drawn with the device's own
// emoji (nothing to download), as text sized to the picture.
// Behind the stickers there can be one background scene (scenes.js): the
// tray's first tab, "Scenes", picks it, or "No scene".
//
// Use it from any screen:
//   const picture = mountPicture(box, { stickers: page.stickers, scene: page.scene, editable: true,
//     onChange: (stickers) => ..., onScene: (scene) => ... });
//   picture.getStickers(); picture.setStickers([...]); picture.remove();
//
// The plain functions (adding, clamping, sizes, pointer to parts) need no
// page, so tests/stickers.test.js runs them in Node.

import { make, button, tapScale } from './ui.js';
import { SCENES, drawScene, sceneLabel } from './scenes.js';

export const MAX_STICKERS = 12;
export const SIZES = [0.75, 1, 1.5, 2, 3]; // the "smaller" and "bigger" steps
export const BASE = 0.2; // a size-1 sticker is this part of the picture's width
const RATIO = 4 / 3; // the picture's width over its height
// The tray's tabs: an icon and a short name for each group in data/stickers.json, after "Scenes".
const SCENES_TAB = 'scenes';
const TABS = {
  [SCENES_TAB]: ['🏞️', 'Scenes'],
  characters: ['🧒', 'People'],
  fantasy: ['🧚', 'Magic'],
  animals: ['🐶', 'Animals'],
  sea: ['🐠', 'Sea'],
  plants: ['🌷', 'Plants'],
  food: ['🍎', 'Food'],
  vehicles: ['🚗', 'Travel'],
  home: ['🛏️', 'Home'],
  play: ['⚽', 'Play'],
  places: ['🏠', 'Places'],
  things: ['🔑', 'Things'],
  weather: ['☀️', 'Sky'],
  feelings: ['😀', 'Feelings'],
};
let lastTab = 'characters'; // the tab the writer last opened, kept while moving between pages
const DRAG_START = 8; // screen pixels a finger moves before a tap becomes a drag

const round = (n) => Math.round(n * 1000) / 1000; // keeps saved books tidy

/** A sticker's half width and half height, as parts of the picture. Stickers are square. */
function halfSize(size) {
  const half = (BASE * size) / 2;
  return { w: half, h: half * RATIO };
}

/** (x, y) moved just enough that a sticker of `size` is wholly inside the picture. */
export function clampPosition(x, y, size) {
  const { w, h } = halfSize(size);
  // Rounded inward, so a rounded place is never a hair outside.
  const clamp = (n, half) => Math.min(Math.floor((1 - half) * 1000) / 1000, Math.max(Math.ceil(half * 1000) / 1000, Number.isFinite(n) ? round(n) : 0.5));
  return { x: clamp(x, w), y: clamp(y, h) };
}

// Where new stickers go: the middle first, then spots around it, so they don't pile up.
const SPOTS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [2, 1]];

/** Add sticker `id` near the middle (each new one on its own spot). Unchanged at 12. */
export function addSticker(stickers, id) {
  if (stickers.length >= MAX_STICKERS) return stickers;
  const [dx, dy] = SPOTS[stickers.length];
  return [...stickers, { id, ...clampPosition(0.5 + dx * 0.15, 0.5 + dy * 0.25, 1), size: 1 }];
}

export const canAddSticker = (stickers) => stickers.length < MAX_STICKERS;

/** Move sticker `index` to (x, y), kept inside the picture. */
export function moveSticker(stickers, index, x, y) {
  return stickers.map((s, i) => (i === index ? { ...s, ...clampPosition(x, y, s.size) } : s));
}

/** The size one step up (+1) or down (-1) from `size`, within SIZES. */
export function stepSize(size, step) {
  // A size that isn't a step (an old or odd record) starts from the nearest one.
  const nearest = SIZES.reduce((best, s, i) => (Math.abs(s - size) < Math.abs(SIZES[best] - size) ? i : best), 0);
  return SIZES[Math.min(SIZES.length - 1, Math.max(0, nearest + step))];
}

/** Make sticker `index` one step bigger (+1) or smaller (-1), still inside the picture. */
export function resizeSticker(stickers, index, step) {
  return stickers.map((s, i) => {
    if (i !== index) return s;
    const size = stepSize(s.size, step);
    return { ...s, size, ...clampPosition(s.x, s.y, size) };
  });
}

export const removeSticker = (stickers, index) => stickers.filter((_, i) => i !== index);

/**
 * Where a pointer at (clientX, clientY) is on a box, as parts of it (0 to 1).
 * `box` is its getBoundingClientRect(); `scale` is 1 where the box already
 * counts CSS zoom (newer browsers) and the zoom where it doesn't (old Safari).
 * The same sum as `across` in Little Pond's scene.js, for both directions.
 */
export function pointerToFraction(box, scale, clientX, clientY) {
  return {
    x: (clientX / scale - box.left) / box.width,
    y: (clientY / scale - box.top) / box.height,
  };
}

// ---------- On the page ----------

/** A pointer's place on `node`, as parts of it, under tablet zoom in old and new browsers. */
function fractionOn(node, clientX, clientY) {
  const box = node.getBoundingClientRect();
  return pointerToFraction(box, tapScale(node), clientX, clientY);
}

let list; // data/stickers.json, fetched once
/** The sticker list: Promise<[{ id, group, label, emoji }]>. */
export function loadStickerList() {
  list ??= fetch(new URL('../data/stickers.json', import.meta.url)).then((response) => {
    if (!response.ok) throw new Error(`stickers.json: ${response.status}`);
    return response.json();
  });
  return list;
}

/** Play the "not quite" wiggle on `node`, even if it just played. */
function wiggle(node) {
  node.classList.remove('wiggle');
  void node.offsetWidth; // makes the browser notice the class was removed
  node.classList.add('wiggle');
}

/**
 * Add the picture area to `parent`, with `scene` (an id from scenes.js, or none)
 * behind its stickers. Editable: a tray with tabs (Scenes, then the sticker groups) to add stickers
 * or pick the scene, drag to move (or tap it, then tap an empty spot), tap a sticker for "bigger", "smaller" and "remove". Read-only: just
 * the picture. `words`, when given, show where the "Tap a sticker" hint would. `onChange(stickers)` runs after every sticker change and `onScene(scene)` (an id, or null) after a scene is picked. Returns
 * { node, getStickers(), setStickers(stickers), getScene(), remove() }. The picture is as
 * wide as `parent` lets it be; set a width or max-width on .picture to shrink it.
 */
/** True for a drawn picture's path: a .svg file in assets/stories/. */
export const isDrawing = (path) => typeof path === 'string' && /^assets\/stories\/[a-z0-9-]+\.svg$/.test(path);

export function mountPicture(parent, { stickers: start = [], scene: startScene = null, drawing = null, onChange, onScene, editable = false, words = '' } = {}) {
  let stickers = start;
  // A drawn picture (Tadpole's own storybook pages: a file in assets/stories/) shows instead of the
  // scene and stickers. If the file can't load, the stickers show, so a page is never blank.
  // Only a file in that folder: a book from a backup file can't point a picture anywhere else.
  let drawn = !editable && isDrawing(drawing) ? drawing : null;
  let scene = startScene;
  let backdrop = drawScene(scene); // null for no scene, or one this version doesn't know
  let selected = -1;
  let byId = new Map();

  const picture = make('div', `picture${editable ? ' picture-edit' : ''}`);
  picture.setAttribute('role', editable ? 'group' : 'img'); // an "img" would hide the sticker buttons from screen readers
  const parts = [picture];

  let tools, hint, tray, tabs, shelf, full, bigger, smaller;
  let groups = new Map(); // group -> its stickers, in the list's order

  /** The selection tools (Bigger, Smaller, Remove), the "page full" line and the empty tray. */
  function buildTools() {
    const bar = make('div', 'sticker-bar'); // the tools show for a tapped sticker; otherwise a hint takes their place
    tools = bar.appendChild(make('div', 'sticker-tools'));
    // With `words` (the page's own words, in "Fix up your pictures"), the hint shows them instead, so the picture can follow the story.
    hint = bar.appendChild(make('p', words ? 'sticker-hint picture-words' : 'sticker-hint', words || 'Tap a sticker to change it'));
    bigger = tools.appendChild(toolButton('+', 'Bigger', () => change(resizeSticker(stickers, selected, 1))));
    smaller = tools.appendChild(toolButton('−', 'Smaller', () => change(resizeSticker(stickers, selected, -1))));
    tools.appendChild(toolButton('✕', 'Remove', () => { const index = selected; selected = -1; change(removeSticker(stickers, index)); }));
    full = make('p', 'sticker-full', '✋ Page full! 12 stickers is the most.');
    tray = make('div', 'sticker-tray');
    tray.setAttribute('aria-label', 'Stickers and scenes');
    tabs = tray.appendChild(make('div', 'tray-tabs'));
    shelf = tray.appendChild(make('div', 'tray-body')); // scrolls inside itself
    parts.push(bar, full, tray);
  }

  /** The tray's tabs: "Scenes", then one for each sticker group in the list's order. */
  function fillTray(all) {
    groups = new Map();
    for (const s of all) {
      if (!groups.has(s.group)) groups.set(s.group, []);
      groups.get(s.group).push(s);
    }
    for (const id of [SCENES_TAB, ...groups.keys()]) {
      const [icon, name] = TABS[id] ?? ['•', id];
      const tab = tabs.appendChild(button('pill tray-tab'));
      tab.dataset.tab = id;
      tab.append(make('span', 'tool-icon', icon), make('span', '', name));
      tab.firstChild.setAttribute('aria-hidden', 'true');
    }
    if (lastTab !== SCENES_TAB && !groups.has(lastTab)) lastTab = groups.keys().next().value ?? SCENES_TAB;
    showTab(lastTab);
  }

  /** Show one tab's stickers (or the scenes) in the tray. */
  function showTab(id) {
    lastTab = id;
    for (const tab of tabs.children) {
      const on = tab.dataset.tab === id;
      tab.setAttribute('aria-pressed', String(on));
      // A chosen tab that is partly out of sight is scrolled to the middle of the row (offsetLeft counts from the row: it is position: relative).
      const hidden = tab.offsetLeft < tabs.scrollLeft || tab.offsetLeft + tab.offsetWidth > tabs.scrollLeft + tabs.clientWidth;
      if (on && hidden) tabs.scrollLeft = Math.max(0, tab.offsetLeft - tabs.clientWidth / 2 + tab.offsetWidth / 2);
    }
    shelf.textContent = '';
    shelf.scrollTop = 0;
    const row = shelf.appendChild(make('div', 'tray-row'));
    row.setAttribute('aria-label', TABS[id]?.[1] ?? id);
    if (id === SCENES_TAB) {
      for (const one of [{ id: '', label: 'No scene' }, ...SCENES]) {
        const node = row.appendChild(button('tray-scene'));
        node.dataset.scene = one.id;
        const preview = node.appendChild(make('span', 'scene-preview'));
        const drawn = drawScene(one.id);
        if (drawn) preview.append(drawn);
        node.append(make('span', 'scene-name', one.label));
      }
      markScene();
      return;
    }
    for (const s of groups.get(id) ?? []) {
      const node = row.appendChild(button('pill tray-sticker'));
      node.dataset.sticker = s.id;
      node.setAttribute('aria-label', s.label);
      node.append(emoji(s));
    }
  }

  /** Mark the chosen scene's button in the tray (the "No scene" one when there is none). */
  function markScene() {
    for (const node of shelf.querySelectorAll('[data-scene]')) node.setAttribute('aria-pressed', String(node.dataset.scene === (backdrop ? scene : '')));
  }

  function changeScene(next) {
    scene = next || null;
    backdrop = drawScene(scene);
    markScene();
    draw();
    onScene?.(scene);
  }

  function change(next) {
    stickers = next;
    draw();
    onChange?.(stickers);
  }

  function select(index) {
    selected = index;
    draw();
  }

  function draw() {
    picture.textContent = '';
    if (drawn) {
      const img = picture.appendChild(make('img', 'drawing'));
      img.alt = '';
      img.draggable = false;
      img.addEventListener('error', () => { drawn = null; draw(); });
      img.src = drawn;
      picture.setAttribute('aria-label', 'Picture');
      return;
    }
    if (backdrop) picture.append(backdrop);
    const names = [backdrop ? sceneLabel(scene) : '', ...stickers.map((s) => byId.get(s.id)?.label ?? s.id)].filter(Boolean);
    picture.setAttribute('aria-label', `Picture: ${names.join(', ') || 'empty'}`);
    stickers.forEach((sticker, index) => {
      const known = byId.get(sticker.id);
      if (!known) return; // art not in this version: kept in the book, not drawn
      const node = editable ? button('sticker') : make('span', 'sticker');
      if (sticker.flip === true) node.classList.add('sticker-flip');
      node.append(emoji(known));
      if (editable) {
        node.dataset.index = index;
        node.setAttribute('aria-label', known.label);
        node.setAttribute('aria-pressed', String(index === selected));
      }
      place(node, sticker);
      picture.append(node);
    });
    if (!editable) return;
    const sticker = stickers[selected];
    tools.style.visibility = sticker ? '' : 'hidden';
    hint.hidden = Boolean(sticker);
    if (sticker) {
      bigger.disabled = sticker.size >= SIZES[SIZES.length - 1];
      smaller.disabled = sticker.size <= SIZES[0];
    }
    full.hidden = canAddSticker(stickers);
  }

  /** Drag a sticker to move it, tap it for its tools, or tap it and then an empty spot. */
  function listenForDrags() {
    // Drag a sticker to move it; a tap without moving shows or hides its buttons.
    let drag = null;
    picture.addEventListener('pointerdown', (event) => {
      const node = event.target.closest('.sticker');
      if (!node) {
        // Two taps move a sticker: tap it, then tap an empty spot. (Tap the sticker again to let it go.)
        if (stickers[selected]) {
          const at = fractionOn(picture, event.clientX, event.clientY);
          change(moveSticker(stickers, selected, at.x, at.y));
        }
        return;
      }
      event.preventDefault();
      const index = Number(node.dataset.index);
      drag = { index, node, id: event.pointerId, sx: event.clientX, sy: event.clientY, moved: false, from: stickers[index], start: fractionOn(picture, event.clientX, event.clientY) };
      try { node.setPointerCapture(event.pointerId); } catch { /* fine without it */ }
    });
    picture.addEventListener('pointermove', (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.sx, event.clientY - drag.sy) < DRAG_START) return;
      drag.moved = true;
      drag.node.classList.add('lifted');
      const now = fractionOn(picture, event.clientX, event.clientY);
      stickers = moveSticker(stickers, drag.index, drag.from.x + now.x - drag.start.x, drag.from.y + now.y - drag.start.y);
      place(drag.node, stickers[drag.index]);
    });
    const drop = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { moved, index } = drag;
      drag = null;
      if (moved) change(stickers); // also after pointercancel: the sticker stays where the finger left it
      else if (event.type === 'pointerup') select(selected === index ? -1 : index);
    };
    picture.addEventListener('pointerup', drop);
    picture.addEventListener('pointercancel', drop);
    // A screen reader or keyboard "click" (no pointer) shows the buttons.
    picture.addEventListener('click', (event) => {
      const node = event.target.closest('.sticker');
      if (node && event.detail === 0) select(selected === Number(node.dataset.index) ? -1 : Number(node.dataset.index));
    });
    picture.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** A tap on a tab shows its stickers; on a scene, puts it behind the stickers; on a sticker, adds it (or wiggles the "full" line). */
  function listenForTray() {
    tray.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-tab]')?.dataset.tab;
      if (tab) { showTab(tab); return; }
      const picked = event.target.closest('[data-scene]');
      if (picked) { changeScene(picked.dataset.scene); return; }
      const id = event.target.closest('[data-sticker]')?.dataset.sticker;
      if (!id) return;
      if (!canAddSticker(stickers)) { wiggle(full); return; }
      selected = stickers.length; // the new one, so it can be sized straight away
      change(addSticker(stickers, id));
    });
  }

  if (editable) { buildTools(); listenForDrags(); listenForTray(); }

  // Emoji are text, so their size comes from the picture's width (--picture-width,
  // in the picture's own pixels). Container units would do this, but Safari 15.4 has none.
  const sizer = new ResizeObserver(() => picture.style.setProperty('--picture-width', `${picture.offsetWidth}px`));
  sizer.observe(picture);

  parent.append(...parts);
  draw();
  loadStickerList().then((all) => {
    byId = new Map(all.map((s) => [s.id, s]));
    if (editable) fillTray(all);
    draw();
  }).catch((error) => console.error('Could not load the stickers:', error));

  return {
    node: picture,
    getStickers: () => stickers,
    setStickers(next) { stickers = next; selected = -1; draw(); },
    getScene: () => scene,
    remove() { sizer.disconnect(); for (const part of parts) part.remove(); },
  };
}

/** Put a sticker's node where it belongs, at its size (both as parts of the picture). */
function place(node, { x, y, size }) {
  const at = clampPosition(x, y, size); // an odd saved place is drawn inside, and left as it is in the book
  node.style.left = `${at.x * 100}%`;
  node.style.top = `${at.y * 100}%`;
  node.style.width = `${BASE * size * 100}%`;
  node.style.setProperty('--size', BASE * size);
}

/** A sticker's emoji. Screen readers get its name from the button or the picture's label. */
function emoji({ emoji: picture }) {
  const node = make('span', 'emoji', picture);
  node.setAttribute('aria-hidden', 'true');
  return node;
}

function toolButton(icon, words, onClick) {
  const node = button('pill sticker-tool', '', onClick);
  node.append(make('span', 'tool-icon', icon), make('span', '', words));
  node.firstChild.setAttribute('aria-hidden', 'true');
  return node;
}
