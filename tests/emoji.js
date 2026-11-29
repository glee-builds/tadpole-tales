// emoji.js: the emoji checks the sticker tests share (tests/stickers.test.js for the picture
// stickers, tests/gifts.test.js for the sticker book). Not a test file itself.

// Emoji 12.0 (2019) and later, in the blocks these lists draw from. An old iPad would show these as a box.
// (Each new sticker was also checked against Unicode's own ages when it was added: all 11.0 or older.)
export const NEWER = [
  [0x1f6d5, 0x1f6df], [0x1f6fa, 0x1f6ff], [0x1f7e0, 0x1f7ff], [0x1f90c, 0x1f90f], [0x1f93f, 0x1f93f],
  [0x1f971, 0x1f972], [0x1f977, 0x1f979], [0x1f97b, 0x1f97b], [0x1f9a3, 0x1f9af], [0x1f9ba, 0x1f9bf],
  [0x1f9c3, 0x1f9cf], [0x1fa00, 0x1faff],
];

// Weapons, alcohol, smoking, scary creatures and the like (by code point).
export const BANNED = ['🔪', '🗡', '⚔', '🔫', '🏹', '💣', '🍺', '🍻', '🍷', '🍸', '🍹', '🥂', '🥃', '🍶', '🚬', '💀', '☠', '🧟', '🧛', '👹', '👺', '🤡', '🕷', '🦂', '💉', '💊', '🩸'];

/** What is wrong with `emoji` for an older iPad, or '': a joined (ZWJ) sequence, or a code point newer than Emoji 11.0. */
export function tooNew(emoji) {
  if (emoji.includes('‍')) return 'is a joined sequence';
  for (const char of emoji) {
    const code = char.codePointAt(0);
    if (NEWER.some(([from, to]) => code >= from && code <= to)) return `uses U+${code.toString(16)}, newer than Emoji 11.0`;
  }
  return '';
}

/** The banned emoji in `emoji`, or undefined. */
export const bannedIn = (emoji) => BANNED.find((bad) => emoji.includes(bad));
