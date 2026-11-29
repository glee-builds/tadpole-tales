// scenes.js: the background scenes a page or the cover can have behind its stickers.
//
// A scene is drawn with no picture files: the sky is a CSS gradient on the
// scene's box (`.scene-<id>` in src/stickers.css) and the ground, sun, hills,
// waves and so on are simple SVG shapes made here. Every shape has a class
// (`sc-grass`, `sc-sun` ...) and its color comes from a variable at the top
// of styles.css, so the colors live in one place.
//
// The shapes are drawn on a 400 x 300 box, the picture's own 4:3 shape, so a
// scene scales with the picture: in "Fix up your pictures", the page screen's small
// picture, the reading view and on covers it looks the same.
//
// A page or cover stores only the scene's id (`page.scene`, `cover.scene`);
// no scene means no `scene` field. book.js keeps only an id from SCENE_IDS.
// This file touches the page only inside drawScene, so Node tests can read SCENES.

const W = 400;
const H = 300;

// A few fixed "random" places (for stars, snowflakes and bubbles), the same every time.
function scatter(count, seed, { top = 0, bottom = H } = {}) {
  let n = seed;
  const next = () => { n = (n * 9301 + 49297) % 233280; return n / 233280; };
  return Array.from({ length: count }, () => [Math.round(next() * W), Math.round(top + next() * (bottom - top))]);
}

const rect = (cls, x, y, width, height, rx = 0) => ['rect', cls, { x, y, width, height, ...(rx ? { rx } : {}) }];
const circle = (cls, cx, cy, r) => ['circle', cls, { cx, cy, r }];
const ellipse = (cls, cx, cy, rx, ry) => ['ellipse', cls, { cx, cy, rx, ry }];
const path = (cls, d) => ['path', cls, { d }];
const poly = (cls, points) => ['polygon', cls, { points }];

/** A soft cloud made of three circles and a flat bottom. */
const cloud = (x, y, s = 1) => [
  circle('sc-cloud', x, y, 16 * s), circle('sc-cloud', x + 20 * s, y - 8 * s, 20 * s),
  circle('sc-cloud', x + 42 * s, y, 15 * s), rect('sc-cloud', x, y, 42 * s, 15 * s),
];
/** A pine tree: a trunk and a triangle. */
const pine = (x, base, high, cls = 'sc-leaf-dark') => [
  rect('sc-trunk', x - 4, base - 12, 8, 14),
  poly(cls, `${x},${base - high} ${x - high * 0.38},${base - 10} ${x + high * 0.38},${base - 10}`),
];
/** A round tree: a trunk and two round tops. */
const roundTree = (x, base, s = 1) => [
  rect('sc-trunk', x - 6 * s, base - 50 * s, 12 * s, 52 * s, 3),
  circle('sc-leaf', x, base - 70 * s, 30 * s),
  circle('sc-leaf-light', x - 10 * s, base - 80 * s, 14 * s),
];
const stars = (count, seed, bottom) => scatter(count, seed, { bottom }).map(([x, y], i) => circle('sc-star', x, y, i % 4 === 0 ? 2.4 : 1.4));
/** A wavy line across the picture at height y. */
const waveLine = (cls, y, size = 10) => {
  let d = `M0 ${y}`;
  for (let x = 0; x < W; x += size * 4) d += ` q${size} ${-size * 0.6} ${size * 2} 0 t${size * 2} 0`;
  return path(cls, d);
};
/** A building with rows of windows. */
const building = (cls, x, top, width, ground) => {
  const shapes = [rect(cls, x, top, width, ground - top)];
  for (let y = top + 10; y < ground - 20; y += 22) {
    for (let wx = x + 8; wx + 10 <= x + width - 6; wx += 18) shapes.push(rect('sc-window', wx, y, 10, 12, 2));
  }
  return shapes;
};
/** A cactus: a body and two arms. */
const cactus = (x, base, s = 1) => [
  rect('sc-cactus', x - 8 * s, base - 70 * s, 16 * s, 70 * s, 8 * s),
  rect('sc-cactus', x - 28 * s, base - 50 * s, 10 * s, 26 * s, 5 * s),
  rect('sc-cactus', x - 28 * s, base - 30 * s, 24 * s, 10 * s, 5 * s),
  rect('sc-cactus', x + 18 * s, base - 58 * s, 10 * s, 24 * s, 5 * s),
  rect('sc-cactus', x + 4 * s, base - 40 * s, 24 * s, 10 * s, 5 * s),
];
/** A window with four panes (and, on request, curtains). */
const window4 = (x, y, w, h, curtains = false) => [
  rect('sc-frame', x - 4, y - 4, w + 8, h + 8, 3),
  rect('sc-pane', x, y, w, h),
  rect('sc-frame', x + w / 2 - 2, y, 4, h),
  rect('sc-frame', x, y + h / 2 - 2, w, 4),
  ...(curtains ? [
    path('sc-curtain', `M${x - 10} ${y - 8} h${w * 0.3} q-6 ${h * 0.6} 4 ${h + 14} h${-w * 0.3 - 4}z`),
    path('sc-curtain', `M${x + w + 10} ${y - 8} h${-w * 0.3} q6 ${h * 0.6} -4 ${h + 14} h${w * 0.3 + 4}z`),
  ] : []),
];

/** The scenes, in the order they show in the tray. Each is { id, label, shapes }. */
export const SCENES = [
  {
    id: 'forest', label: 'Forest', shapes: [
      circle('sc-sun', 330, 58, 26),
      path('sc-hill-far', 'M0 185 Q70 140 140 175 T280 165 T400 160 V300 H0Z'),
      ...pine(28, 205, 90), ...pine(100, 200, 70), ...pine(300, 198, 76), ...pine(372, 204, 96),
      path('sc-grass', 'M0 215 Q100 200 200 214 T400 208 V300 H0Z'),
      ...roundTree(54, 270, 1.1), ...roundTree(350, 268, 1),
      ellipse('sc-leaf-dark', 150, 290, 40, 16), ellipse('sc-leaf', 260, 292, 46, 18),
    ],
  },
  {
    id: 'beach', label: 'Beach', shapes: [
      circle('sc-sun', 66, 58, 28), ...cloud(250, 60, 1.1), ...cloud(150, 95, 0.7),
      rect('sc-water', 0, 150, W, 90),
      waveLine('sc-wave', 172, 8), waveLine('sc-wave', 198, 10),
      path('sc-sand', 'M0 228 Q110 208 220 222 T400 214 V300 H0Z'),
      ellipse('sc-sand-dark', 90, 268, 6, 4), ellipse('sc-sand-dark', 300, 252, 5, 3), ellipse('sc-sand-dark', 340, 284, 7, 4),
    ],
  },
  {
    id: 'sea', label: 'Under the sea', shapes: [
      poly('sc-ray', '60,0 110,0 160,300 40,300'), poly('sc-ray', '230,0 260,0 330,300 240,300'),
      ...scatter(9, 7, { top: 20, bottom: 230 }).map(([x, y], i) => circle('sc-bubble', x, y, 3 + (i % 3) * 2)),
      path('sc-sand', 'M0 262 Q100 246 200 258 T400 252 V300 H0Z'),
      path('sc-weed', 'M34 290 q-12 -25 0 -50 t0 -50 t0 -40'), path('sc-weed', 'M62 292 q12 -22 0 -44 t0 -44'),
      path('sc-weed', 'M352 292 q-12 -25 0 -50 t0 -50'), path('sc-weed', 'M378 292 q12 -28 0 -56 t0 -56 t0 -36'),
      ellipse('sc-stone', 120, 280, 26, 14), ellipse('sc-stone-dark', 290, 284, 20, 11),
    ],
  },
  {
    id: 'space', label: 'Space', shapes: [
      ...stars(40, 3, 240),
      circle('sc-planet', 318, 78, 32), ellipse('sc-ring', 318, 78, 54, 12),
      circle('sc-planet-small', 70, 60, 12),
      path('sc-moon-ground', 'M0 248 Q200 222 400 250 V300 H0Z'),
      ellipse('sc-crater', 80, 272, 22, 6), ellipse('sc-crater', 250, 262, 16, 5), ellipse('sc-crater', 340, 284, 26, 7),
    ],
  },
  {
    id: 'city', label: 'City', shapes: [
      circle('sc-sun', 350, 46, 22), ...cloud(40, 54, 0.9),
      ...building('sc-building-a', 6, 110, 70, 236), ...building('sc-building-b', 82, 70, 64, 236),
      ...building('sc-building-c', 152, 130, 82, 236), ...building('sc-building-a', 240, 90, 60, 236),
      ...building('sc-building-b', 306, 124, 88, 236),
      rect('sc-pavement', 0, 236, W, 16), rect('sc-road', 0, 252, W, 48),
      ...[20, 100, 180, 260, 340].map((x) => rect('sc-road-line', x, 273, 40, 5, 2)),
    ],
  },
  {
    id: 'farm', label: 'Farm', shapes: [
      circle('sc-sun', 64, 56, 26), ...cloud(170, 62, 0.9),
      path('sc-hill-far', 'M0 178 Q100 140 200 170 T400 160 V300 H0Z'),
      path('sc-grass', 'M0 205 Q200 190 400 204 V300 H0Z'),
      rect('sc-barn', 250, 140, 104, 84), poly('sc-roof', '242,142 302,100 362,142'),
      rect('sc-barn-door', 284, 176, 36, 48), path('sc-barn-line', 'M284 176 L320 224 M320 176 L284 224'),
      ...[14, 54, 94, 134, 174].map((x) => rect('sc-wood', x, 200, 8, 36, 2)),
      rect('sc-wood', 6, 208, 190, 6, 2), rect('sc-wood', 6, 222, 190, 6, 2),
    ],
  },
  {
    id: 'snow', label: 'Snow', shapes: [
      path('sc-snow-shade', 'M0 170 Q80 120 160 160 T320 150 T400 140 V300 H0Z'),
      ...pine(60, 196, 80), ...pine(330, 190, 70), ...pine(372, 198, 90),
      path('sc-snow', 'M0 210 Q120 186 240 208 T400 200 V300 H0Z'),
      ellipse('sc-ice', 214, 258, 104, 18), ellipse('sc-ice-shine', 180, 254, 30, 4), // a frozen pond
      ...scatter(26, 11, { bottom: 290 }).map(([x, y]) => circle('sc-flake', x, y, 2.4)),
    ],
  },
  {
    id: 'night', label: 'Night', shapes: [
      ...stars(30, 5, 200),
      circle('sc-moon-glow', 310, 70, 44), circle('sc-moon', 310, 70, 28),
      circle('sc-crater-light', 300, 62, 5), circle('sc-crater-light', 318, 80, 4),
      path('sc-night-hill', 'M0 210 Q90 170 180 200 T400 190 V300 H0Z'),
      path('sc-night-ground', 'M0 250 Q200 232 400 248 V300 H0Z'),
      ...pine(48, 250, 70, 'sc-night-tree'), ...pine(360, 248, 60, 'sc-night-tree'),
    ],
  },
  {
    id: 'desert', label: 'Desert', shapes: [
      circle('sc-sun', 320, 64, 34),
      poly('sc-mesa', '20,200 50,150 130,150 160,200'),
      path('sc-dune-dark', 'M0 205 Q120 170 240 200 T400 190 V300 H0Z'),
      path('sc-dune', 'M0 236 Q140 206 260 232 T400 226 V300 H0Z'),
      ...cactus(70, 250, 0.9), ...cactus(340, 262, 1.1),
    ],
  },
  {
    id: 'school', label: 'School', shapes: [
      rect('sc-floor', 0, 232, W, 68), ...[262, 284].map((y) => rect('sc-floor-line', 0, y, W, 2)),
      rect('sc-wood', 104, 30, 192, 116, 6), rect('sc-board', 112, 38, 176, 100, 3),
      path('sc-chalk', 'M130 70 q15 -14 30 0 t30 0 M130 100 h70 M220 64 l18 22 M238 64 l-18 22'),
      rect('sc-wood', 120, 146, 160, 6, 2),
      ...window4(22, 54, 56, 72),
      circle('sc-frame', 352, 60, 22), circle('sc-clock', 352, 60, 18), path('sc-hand', 'M352 60 v-12 M352 60 h9'),
    ],
  },
  {
    id: 'home', label: 'Home', shapes: [
      rect('sc-floor', 0, 228, W, 72), ...[50, 120, 190, 260, 330].map((x) => rect('sc-floor-line', x, 228, 2, 72)),
      ...window4(150, 46, 100, 86, true),
      rect('sc-frame', 30, 62, 64, 50, 3), rect('sc-art', 36, 68, 52, 38), circle('sc-sun', 72, 80, 7),
      path('sc-hill-far', 'M36 106 Q55 86 74 100 T88 96 V106Z'),
      ellipse('sc-rug', 200, 270, 120, 20),
      rect('sc-wood', 300, 180, 80, 10, 3), rect('sc-wood', 308, 190, 8, 40), rect('sc-wood', 364, 190, 8, 40),
    ],
  },
  {
    id: 'castle', label: 'Castle', shapes: [
      ...cloud(30, 60, 0.9), ...cloud(320, 46, 1),
      path('sc-grass', 'M0 220 Q200 190 400 220 V300 H0Z'),
      rect('sc-stone', 140, 120, 120, 100),
      ...[140, 164, 188, 212, 236].map((x) => rect('sc-stone', x, 110, 14, 12)),
      rect('sc-stone-dark', 108, 96, 40, 126), rect('sc-stone-dark', 252, 96, 40, 126),
      poly('sc-roof', '102,98 128,48 154,98'), poly('sc-roof', '246,98 272,48 298,98'),
      path('sc-door', 'M184 222 V184 a16 16 0 0 1 32 0 V222Z'),
      rect('sc-window-dark', 122, 130, 12, 20, 6), rect('sc-window-dark', 266, 130, 12, 20, 6),
      path('sc-pole', 'M128 48 V26 M272 48 V26'), poly('sc-flag', '128,26 146,31 128,36'), poly('sc-flag', '272,26 290,31 272,36'),
    ],
  },
  {
    // A pond (or a lake or a river): a far bank, wide water across the middle, a near bank, lily pads and stepping stones.
    id: 'pond', label: 'Pond', shapes: [
      circle('sc-sun', 340, 50, 24), ...cloud(60, 52, 0.8),
      path('sc-hill-far', 'M0 140 Q90 104 190 132 T400 120 V300 H0Z'),
      ...roundTree(36, 150, 0.6), ...roundTree(372, 146, 0.7),
      path('sc-grass', 'M0 150 Q200 138 400 150 V300 H0Z'),
      path('sc-pond', 'M0 162 Q200 148 400 162 V234 Q200 222 0 238Z'),
      waveLine('sc-wave', 180, 7), waveLine('sc-wave', 210, 9),
      ellipse('sc-lily', 70, 196, 20, 6), ellipse('sc-lily', 336, 222, 22, 6), ellipse('sc-lily', 300, 172, 12, 4),
      ellipse('sc-stone', 150, 204, 16, 6), ellipse('sc-stone', 200, 218, 18, 6), ellipse('sc-stone', 248, 200, 15, 5),
      path('sc-reed', 'M12 262 q-4 -26 2 -48 M22 262 q2 -30 -2 -56 M388 262 q4 -26 -2 -50 M378 262 q-2 -24 4 -44'),
      ellipse('sc-leaf-dark', 20, 262, 22, 8), ellipse('sc-leaf-dark', 382, 262, 24, 8),
    ],
  },
  {
    // A park: rolling hills, a path that winds to the back, bushes and two small trees far off.
    id: 'park', label: 'Park', shapes: [
      circle('sc-sun', 60, 54, 26), ...cloud(230, 50, 1), ...cloud(330, 88, 0.6),
      path('sc-hill-far', 'M0 170 Q80 120 170 156 T330 140 T400 150 V300 H0Z'),
      ...roundTree(120, 168, 0.5), ...roundTree(300, 160, 0.6),
      path('sc-grass', 'M0 190 Q120 172 240 186 T400 182 V300 H0Z'),
      path('sc-path', 'M206 186 Q186 210 216 232 T184 300 H280 Q262 262 268 232 T222 186Z'),
      ellipse('sc-leaf', 30, 236, 34, 18), ellipse('sc-leaf-light', 22, 230, 14, 8),
      ellipse('sc-leaf', 376, 250, 36, 20), ellipse('sc-leaf-light', 388, 242, 14, 8),
      ...[60, 96, 330].map((x) => circle('sc-flower', x, 280, 4)),
    ],
  },
];

/**
 * Words on a page that pick a scene for its automatic picture (src/autopicture.js):
 * plain lowercase whole words, the scene's id first. The first of these words on the page wins.
 */
export const SCENE_WORDS = {
  forest: ['forest', 'forests', 'woods', 'jungle'],
  beach: ['beach', 'beaches', 'seaside', 'sand', 'sandcastle'],
  sea: ['sea', 'ocean', 'underwater', 'reef'],
  space: ['space', 'planet', 'planets', 'astronaut', 'astronauts', 'galaxy', 'mars'],
  city: ['city', 'town', 'street', 'streets'],
  farm: ['farm', 'farmer', 'barn'],
  snow: ['snow', 'snowy', 'winter', 'icy'],
  night: ['night', 'nighttime', 'midnight', 'tonight', 'dark'],
  desert: ['desert', 'dunes'],
  school: ['school', 'classroom', 'teacher'],
  home: ['home', 'bedroom', 'kitchen'],
  castle: ['castle', 'palace', 'kingdom'],
  pond: ['pond', 'ponds', 'lake', 'river', 'stream'],
  park: ['park', 'meadow', 'playground'],
};

/** Every scene id, for book.js to check a saved one. */
export const SCENE_IDS = new Set(SCENES.map((scene) => scene.id));

/** True for a scene this version knows (a string id in SCENE_IDS, never a made-up or inherited name). */
export const isScene = (id) => typeof id === 'string' && SCENE_IDS.has(id);

/** The scene's name for screen readers and the tray, or '' for none. */
export const sceneLabel = (id) => SCENES.find((scene) => scene.id === id)?.label ?? '';

const SVG = 'http://www.w3.org/2000/svg';

/** A new box with scene `id` drawn in it (it fills the picture), or null for no scene or one this version doesn't know. */
export function drawScene(id) {
  const scene = SCENES.find((one) => one.id === id);
  if (!scene) return null;
  const box = document.createElement('div');
  box.className = `scene scene-${scene.id}`;
  box.setAttribute('aria-hidden', 'true');
  const svg = box.appendChild(document.createElementNS(SVG, 'svg'));
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.setAttribute('focusable', 'false');
  for (const [tag, cls, attributes] of scene.shapes) {
    const shape = svg.appendChild(document.createElementNS(SVG, tag));
    shape.setAttribute('class', cls);
    for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, String(value));
  }
  return box;
}
