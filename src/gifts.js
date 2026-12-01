// gifts.js: the sticker gifts and the sticker book, as plain functions.
//
// The first time a book reaches the end of Finish, the writer gets a gift with a
// sticker inside, for the sticker book (drawn by src/gift-book.js). One gift per
// book: finishing the same book again (Edit, then Finish) gives nothing new.
// The gift comes after the writing, never during it.
//
// Copied from Lily Pad (kids-puzzles: src/stickers.js) and trimmed: two repos with
// no build step can't share files, so a fix in one is copied to the other by hand.
// Lily Pad's sticker book is 32 pages; this one has 16 (its first 8, then 8 more of Lily Pad's
// later pages, without any sticker already in the book). 16 pages are 240 stickers: every lesson
// gives up to three (Learn, the story, the practice), so 24 lessons fill under a third of it.
//
// Stickers are pictures the device already has (emoji), so there is nothing to
// download. They are all Emoji 11.0 or older, so an older iPad shows them too
// (tests/gifts.test.js checks). A gift is never a repeat: each one is a sticker
// the writer doesn't have yet, until the book is full. After that, gifts are
// shiny copies (a gold edge), each sticker once more, until every sticker is
// shiny. Then rainbow copies (a rainbow edge) until every sticker is rainbow.
//
// A lesson gives a gift too, the first time its "Let's write together" reaches the end
// (the lesson part, before the lesson's book). One gift per lesson, ever. A lesson's practice
// (src/practice.js) gives one too, the first time it is finished.
//
// What is saved (the `gifts` setting in src/store.js):
//   { stickers: ['0-3', ...], shiny: [...], rainbow: [...], books: ['<book id>', ...], lessons: ['<lesson id>', ...], practice: ['<lesson id>', ...] }
// `books` holds the books that have given their gift, `lessons` the lessons, `practice` the lessons' practices.
//
// These are not the stickers in a book's pictures (src/stickers.js and data/stickers.json):
// collected stickers are only for looking at in the sticker book.

// The book's pages. Each sticker is [picture, name].
export const PAGES = [
  { name: 'The Pond', stickers: [['🐸', 'frog'], ['🦆', 'duck'], ['🐢', 'turtle'], ['🐟', 'fish'], ['🦢', 'swan'], ['🐌', 'snail'], ['🦎', 'lizard'], ['🌸', 'blossom'], ['🌾', 'reeds'], ['🍃', 'leaf'], ['🐿️', 'chipmunk'], ['🦝', 'raccoon'], ['🐊', 'crocodile'], ['🌼', 'daisy'], ['🌿', 'fern']] },
  { name: 'Animals', stickers: [['🐶', 'dog'], ['🐱', 'cat'], ['🐰', 'rabbit'], ['🦊', 'fox'], ['🐻', 'bear'], ['🐼', 'panda'], ['🐨', 'koala'], ['🦁', 'lion'], ['🐯', 'tiger'], ['🐘', 'elephant'], ['🦒', 'giraffe'], ['🦓', 'zebra'], ['🐵', 'monkey'], ['🦘', 'kangaroo'], ['🦔', 'hedgehog']] },
  { name: 'The Sea', stickers: [['🐳', 'whale'], ['🐬', 'dolphin'], ['🦈', 'shark'], ['🐙', 'octopus'], ['🦀', 'crab'], ['🦞', 'lobster'], ['🐠', 'tropical fish'], ['🐡', 'puffer fish'], ['🦑', 'squid'], ['🐚', 'shell'], ['🦐', 'shrimp'], ['🐧', 'penguin'], ['🐋', 'blue whale'], ['⚓', 'anchor'], ['⛵', 'sailboat']] },
  { name: 'Bugs and Birds', stickers: [['🦋', 'butterfly'], ['🐝', 'bee'], ['🐞', 'ladybug'], ['🐛', 'caterpillar'], ['🐜', 'ant'], ['🦗', 'cricket'], ['🕊️', 'dove'], ['🦉', 'owl'], ['🦜', 'parrot'], ['🦅', 'eagle'], ['🐦', 'bird'], ['🦚', 'peacock'], ['🐥', 'chick'], ['🥚', 'egg'], ['🐓', 'rooster']] },
  { name: 'Yummy', stickers: [['🍎', 'apple'], ['🍌', 'banana'], ['🍓', 'strawberry'], ['🍉', 'watermelon'], ['🍇', 'grapes'], ['🍊', 'orange'], ['🍍', 'pineapple'], ['🥕', 'carrot'], ['🌽', 'corn'], ['🍕', 'pizza'], ['🥞', 'pancakes'], ['🧁', 'cupcake'], ['🍪', 'cookie'], ['🍦', 'ice cream'], ['🥨', 'pretzel']] },
  { name: 'Sky and Space', stickers: [['☀️', 'sun'], ['🌙', 'moon'], ['⭐', 'star'], ['🌈', 'rainbow'], ['☁️', 'cloud'], ['⚡', 'lightning'], ['❄️', 'snowflake'], ['🌍', 'Earth'], ['🌠', 'shooting star'], ['🚀', 'rocket'], ['🛰️', 'satellite'], ['☄️', 'comet'], ['🔭', 'telescope'], ['🌋', 'volcano'], ['🌊', 'wave']] },
  { name: 'On the Go', stickers: [['🚲', 'bike'], ['🛴', 'scooter'], ['🚗', 'car'], ['🚌', 'bus'], ['🚂', 'train'], ['🚜', 'tractor'], ['🚒', 'fire truck'], ['🚁', 'helicopter'], ['✈️', 'airplane'], ['🎈', 'balloon'], ['🛶', 'canoe'], ['🚤', 'speedboat'], ['🛷', 'sled'], ['🚠', 'cable car'], ['🛹', 'skateboard']] },
  { name: 'Play', stickers: [['⚽', 'soccer ball'], ['🏀', 'basketball'], ['🎯', 'bullseye'], ['🎨', 'paint'], ['🎸', 'guitar'], ['🥁', 'drum'], ['🎺', 'trumpet'], ['🧩', 'puzzle piece'], ['🎻', 'violin'], ['🎲', 'dice'], ['🧸', 'teddy bear'], ['🎪', 'circus tent'], ['🏰', 'castle'], ['👑', 'crown'], ['🏆', 'trophy']] },
  { name: 'The Farm', stickers: [['🐮', 'cow'], ['🐷', 'pig'], ['🐑', 'sheep'], ['🐐', 'goat'], ['🐴', 'horse'], ['🦃', 'turkey'], ['🐭', 'mouse'], ['🦙', 'llama'], ['🐂', 'ox'], ['🐔', 'hen'], ['🥛', 'milk'], ['🧀', 'cheese'], ['🍯', 'honey'], ['🍞', 'bread'], ['🧺', 'basket']] },
  { name: 'Dinosaurs and Magic', stickers: [['🦕', 'dinosaur'], ['🦖', 'T. rex'], ['🐉', 'dragon'], ['🦄', 'unicorn'], ['🧚', 'fairy'], ['🧜', 'mermaid'], ['🧙', 'wizard'], ['🧞', 'genie'], ['🦇', 'bat'], ['🐍', 'snake'], ['🗝️', 'old key'], ['💎', 'gem'], ['🔮', 'crystal ball'], ['🛡️', 'shield'], ['🧪', 'potion']] },
  { name: 'Make and Build', stickers: [['🔨', 'hammer'], ['🔧', 'wrench'], ['🧰', 'toolbox'], ['✂️', 'scissors'], ['🖍️', 'crayon'], ['✏️', 'pencil'], ['📏', 'ruler'], ['🧵', 'thread'], ['🧶', 'yarn'], ['🧲', 'magnet'], ['🔦', 'flashlight'], ['💡', 'light bulb'], ['🧱', 'bricks'], ['📎', 'paper clip'], ['🖌️', 'paintbrush']] },
  { name: 'Party and Fair', stickers: [['🎉', 'party popper'], ['🎁', 'gift'], ['🎀', 'ribbon'], ['🎊', 'confetti ball'], ['🎃', 'pumpkin'], ['⛄', 'snowman'], ['🎆', 'fireworks'], ['🎇', 'sparkler'], ['🕯️', 'candle'], ['🎭', 'masks'], ['🎟️', 'ticket'], ['🎠', 'carousel horse'], ['🎡', 'Ferris wheel'], ['🎢', 'roller coaster'], ['🎩', 'top hat']] },
  { name: 'Places', stickers: [['🏔️', 'mountain'], ['🏝️', 'island'], ['🏜️', 'desert'], ['🏕️', 'camping tent'], ['🏠', 'house'], ['🏫', 'school'], ['🗼', 'tower'], ['🗽', 'statue'], ['🌉', 'bridge'], ['⛲', 'fountain'], ['🧭', 'compass'], ['🗺️', 'map'], ['🎒', 'backpack'], ['🧳', 'suitcase'], ['🏖️', 'beach']] },
  { name: 'Clothes', stickers: [['👕', 'T-shirt'], ['👖', 'jeans'], ['🧦', 'socks'], ['🧤', 'gloves'], ['🧣', 'scarf'], ['🧢', 'cap'], ['👒', 'sun hat'], ['👟', 'sneaker'], ['👢', 'boot'], ['🥾', 'hiking boot'], ['👗', 'dress'], ['🧥', 'coat'], ['👓', 'glasses'], ['🕶️', 'sunglasses'], ['☂️', 'umbrella']] },
  { name: 'School', stickers: [['📚', 'books'], ['📖', 'open book'], ['📓', 'notebook'], ['🖊️', 'pen'], ['📐', 'triangle ruler'], ['🧮', 'abacus'], ['🔬', 'microscope'], ['🌡️', 'thermometer'], ['🔍', 'magnifying glass'], ['📌', 'pushpin'], ['📅', 'calendar'], ['⏰', 'alarm clock'], ['🖥️', 'computer'], ['🎓', 'graduation cap'], ['🔖', 'bookmark']] },
  { name: 'In Town', stickers: [['🏡', 'cottage'], ['🏢', 'office building'], ['🏥', 'hospital'], ['🏦', 'bank'], ['🏪', 'shop'], ['🏨', 'hotel'], ['🏭', 'factory'], ['🏛️', 'museum'], ['🏟️', 'stadium'], ['🚏', 'bus stop'], ['🏗️', 'crane'], ['🌆', 'city'], ['🛒', 'shopping cart'], ['📮', 'mailbox'], ['🛤️', 'railway track']] },
  // Pages added later go at the end, and stickers already here never move:
  // a sticker is saved by its page and place ("0-3"), so moving one would
  // change what a writer owns (tests/gifts.test.js checks the first 16 pages).
];

/** Every sticker as { id, picture, name, page }. The id is "page-place", both counted from 0. */
export const STICKERS = PAGES.flatMap((page, p) =>
  page.stickers.map(([picture, name], i) => ({ id: `${p}-${i}`, picture, name, page: p })));

const KNOWN = new Set(STICKERS.map((s) => s.id));

export const stickerById = (id) => STICKERS.find((s) => s.id === id);

// A fixed shuffle (the same on every device), so the book fills in all over rather than
// one page at a time. Lily Pad uses seed.js for this; here it is a few lines of its own.
function shuffled(list, text) {
  let state = 0x811c9dc5; // the text becomes a number (FNV-1a)...
  for (let i = 0; i < text.length; i++) state = Math.imul(state ^ text.charCodeAt(i), 0x01000193) >>> 0;
  const random = () => { // ...which starts a repeatable random number generator (mulberry32)
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// The order gifts are given in.
const ORDER = shuffled(STICKERS.map((s) => s.id), 'sticker-gifts');

// The copies a sticker can be won as once the book is full, in order.
export const TIERS = ['shiny', 'rainbow'];

/** An empty collection: no stickers, and no book has given its gift. */
export const emptyCollection = () => ({ stickers: [], shiny: [], rainbow: [], books: [], lessons: [], practice: [] });

const STICKER_ID = /^\d{1,3}-\d{1,3}$/; // "page-place"; a later version's pages are kept too
const BOOK_ID = /^[\w-]{1,100}$/;       // the same as a book's id in src/book.js; a lesson's id fits it too
const listOf = (value, pattern, most) => (Array.isArray(value)
  ? [...new Set(value.filter((one) => typeof one === 'string' && pattern.test(one)))].slice(0, most)
  : []);

/**
 * A collection read from the store or a backup file, made safe: each list holds only
 * ids of the right shape, each once. Anything else (missing, damaged) is an empty collection.
 */
export function collectionOf(value) {
  const safe = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return {
    stickers: listOf(safe.stickers, STICKER_ID, 5000),
    shiny: listOf(safe.shiny, STICKER_ID, 5000),
    rainbow: listOf(safe.rainbow, STICKER_ID, 5000),
    books: listOf(safe.books, BOOK_ID, 20000),
    lessons: listOf(safe.lessons, BOOK_ID, 1000),
    practice: listOf(safe.practice, BOOK_ID, 1000),
  };
}

/** How many of this version's stickers are in `list` (an id from a newer version is not counted). */
export const known = (list) => list.filter((id) => KNOWN.has(id)).length;

/**
 * The next gift for `collection`: a new sticker; or, with a full book, a shiny copy
 * ({ ...sticker, tier: 'shiny' }); or, with those full too, a rainbow copy; or null
 * once every sticker is rainbow.
 */
export function nextSticker(collection) {
  const { stickers, shiny, rainbow } = collectionOf(collection);
  const fresh = ORDER.find((id) => !stickers.includes(id));
  if (fresh) return stickerById(fresh);
  for (const [tier, have] of [['shiny', shiny], ['rainbow', rainbow]]) {
    const again = ORDER.find((id) => !have.includes(id));
    if (again) return { ...stickerById(again), tier };
  }
  return null;
}

// Who gave a gift: a book (by its id, kept in `books`), a lesson (by its id, kept in `lessons`)
// or a lesson's practice (by the lesson's id, kept in `practice`).
const giverList = (giver) => (giver.practice ? 'practice' : giver.lesson ? 'lessons' : 'books');
const giverId = (giver) => giver.practice ?? giver.lesson ?? giver.book;

/** The gift `giver` ({ book: id }, { lesson: id } or { practice: id }) gives: its sticker, or null if it gave its gift already (or every sticker is rainbow). */
export function giftFrom(collection, giver) {
  if (collectionOf(collection)[giverList(giver)].includes(giverId(giver))) return null;
  return nextSticker(collection);
}

/**
 * The collection once `giver` has given `sticker` (from giftFrom): the sticker goes in its
 * list, and the giver is marked as having given its gift. Giving it again changes nothing.
 */
export function keepGiftFrom(collection, giver, sticker) {
  const now = collectionOf(collection);
  const givers = giverList(giver);
  const id = giverId(giver);
  if (now[givers].includes(id)) return now;
  const list = sticker?.tier ?? 'stickers';
  const add = (ids, one) => (one && !ids.includes(one) ? [...ids, one] : ids);
  return { ...now, [list]: add(now[list], sticker?.id), [givers]: [...now[givers], id] };
}

/** The gift book `bookId` gives (giftFrom for a book). */
export const giftFor = (collection, bookId) => giftFrom(collection, { book: bookId });

/** The collection once book `bookId` has given `sticker` (keepGiftFrom for a book). */
export const keepGift = (collection, bookId, sticker) => keepGiftFrom(collection, { book: bookId }, sticker);

/** A collection from a backup put together with the one on the device: nothing either has is lost. */
export function mergeCollections(device, backup) {
  const a = collectionOf(device);
  const b = collectionOf(backup);
  return collectionOf(Object.fromEntries(Object.keys(a).map((key) => [key, [...a[key], ...b[key]]])));
}

/** The id of the sticker given last (the newest copy), or undefined. */
export function newestOf(collection) {
  const { stickers, shiny, rainbow } = collectionOf(collection);
  const list = [rainbow, shiny, stickers].find((one) => one.length);
  return list && list[list.length - 1];
}
