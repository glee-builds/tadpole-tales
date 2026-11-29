// Checks the real lesson wording (data/lessons.json, data/examples.json and data/story-cards.json) field by field, so a slip
// while editing it shows up here with a clear message. Run all tests with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { splitSentences } from '../src/sentences.js';
import { LIMIT } from '../src/typing.js';
import { thinkStops, weDoOf } from '../src/teach.js';
import { kitOf } from '../src/kit.js';
import { SCENE_IDS } from '../src/scenes.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const { planning, lessons, messages } = load('lessons.json');
const examples = load('examples.json');
const stickerIds = new Set(load('stickers.json').map((s) => s.id));

const words = (value, where) => assert.ok(typeof value === 'string' && value.trim() !== '', `${where} must be some words`);

test('messages: the three the app shows', () => {
  for (const key of ['finished', 'readItToSomeone', 'noLessonYet']) words(messages?.[key], `lessons.json messages.${key}`);
});

test('units: the five units of the course, in order, each lesson in one', () => {
  const runs = [];
  for (const l of lessons) if (runs.at(-1)?.unit !== l.unit) runs.push({ unit: l.unit, count: 1 }); else runs.at(-1).count += 1;
  assert.deepEqual(runs.map((r) => `${r.unit} (${r.count})`), ['Story shape (4)', 'What makes it go (5)', 'Bring it to life (6)', 'Bigger stories (5)', "Author's choices (4)"]);
});

test('planning: questions with unique ids, each with a question and a hint', () => {
  assert.ok(Array.isArray(planning) && planning.length > 0, 'lessons.json planning must be a list of questions');
  planning.forEach((q, i) => {
    words(q.id, `planning[${i}].id`);
    words(q.question, `planning[${i}] (${q.id}).question`);
    words(q.hint, `planning[${i}] (${q.id}).hint`);
  });
  assert.equal(new Set(planning.map((q) => q.id)).size, planning.length, 'planning ids must be different from each other');
});

test('lessons: numbered 1, 2, 3... with unique ids and every field the app reads', () => {
  assert.ok(lessons.length > 0, 'lessons.json lessons must not be empty');
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length, 'lesson ids must be different from each other');
  lessons.forEach((l, i) => {
    const at = `lesson ${i + 1} (${l.id})`;
    assert.equal(l.number, i + 1, `${at}: number must be ${i + 1}`);
    for (const key of ['id', 'title', 'idea', 'before', 'after', 'tryIt', 'reminder', 'job']) words(l[key], `${at}.${key}`);
    words(l.praise, `${at}.praise`);
    assert.ok(l.praise.includes('{page}'), `${at}.praise must hold {page}`);
    const c = l.selfCheck;
    assert.ok(['two-pages', 'sentence'].includes(c?.kind), `${at}.selfCheck.kind must be "two-pages" or "sentence"`);
    for (const key of ['prompt', 'notYet', 'notYetOffer']) words(c[key], `${at}.selfCheck.${key}`);
    if (c.kind === 'two-pages') words(c.secondPrompt, `${at}.selfCheck.secondPrompt`);
    if (l.tip != null) {
      assert.ok(['and-then', 'under-three-pages', 'no-talking', 'dream-ending', 'went'].includes(l.tip.check), `${at}.tip.check "${l.tip.check}" is not a tip the app knows`);
      words(l.tip.job, `${at}.tip.job`);
    }
  });
});

test('examples: one per lesson, stickers that exist, short pages, and a find that points at a real place', () => {
  assert.deepEqual(examples.map((e) => e.lesson), lessons.map((l) => l.id), 'examples.json needs one story per lesson, in the lessons\' order');
  for (const e of examples) {
    const at = `example "${e.lesson}"`;
    words(e.title, `${at}.title`);
    assert.ok(Array.isArray(e.pages) && e.pages.length > 0, `${at}.pages must not be empty`);
    e.pages.forEach((p, i) => {
      const where = `${at} page ${i + 1}`;
      words(p.text, `${where}.text`);
      assert.ok(p.text.length < LIMIT, `${where} has ${p.text.length} characters; keep it under ${LIMIT}`);
      assert.ok(Array.isArray(p.stickers), `${where}.stickers must be a list`);
      for (const s of p.stickers) {
        assert.ok(stickerIds.has(s.id), `${where}: sticker "${s.id}" is not in data/stickers.json`);
        for (const key of ['x', 'y']) assert.ok(s[key] >= 0 && s[key] <= 1, `${where}: sticker "${s.id}".${key} must be from 0 to 1`);
        assert.ok(s.size > 0, `${where}: sticker "${s.id}".size must be more than 0`);
      }
    });
    const f = e.find;
    assert.ok(['page', 'sentence'].includes(f?.kind), `${at}.find.kind must be "page" or "sentence"`);
    words(f.prompt, `${at}.find.prompt`);
    assert.ok(Number.isInteger(f.page) && f.page >= 0 && f.page < e.pages.length, `${at}.find.page must be 0 to ${e.pages.length - 1}`);
    if (f.kind === 'sentence') {
      const found = splitSentences(e.pages[f.page].text).filter((s) => s.text === f.sentence);
      assert.equal(found.length, 1, `${at}.find.sentence "${f.sentence}" must be exactly one sentence on page ${f.page + 1}`);
    }
  }
});

// I do, we do (src/teach.js). Short is the point: I do and we do together should take about 3 minutes.
const short = (value, most, where) => {
  words(value, where);
  assert.ok(value.length <= most, `${where} has ${value.length} characters; keep it to ${most}`);
};

test('I do: every example has 2 or 3 think-aloud stops, each on its own page, pointing at one real sentence', () => {
  for (const e of examples) {
    const at = `example "${e.lesson}"`;
    assert.ok(Array.isArray(e.think) && e.think.length >= 2 && e.think.length <= 3, `${at}.think must be a list of 2 or 3 stops`);
    assert.equal(new Set(e.think.map((t) => t.page)).size, e.think.length, `${at}.think: one stop per page at most`);
    e.think.forEach((t, i) => {
      const where = `${at}.think[${i}]`;
      assert.ok(Number.isInteger(t.page) && t.page >= 0 && t.page < e.pages.length, `${where}.page must be 0 to ${e.pages.length - 1}`);
      const found = splitSentences(e.pages[t.page].text).filter((s) => s.text === t.sentence);
      assert.equal(found.length, 1, `${where}.sentence "${t.sentence}" must be exactly one sentence on page ${t.page + 1}`);
      short(t.say, 80, `${where}.say`);
      assert.ok(splitSentences(t.say).length <= 3, `${where}.say: one to three short sentences`);
    });
    assert.equal(thinkStops(e).length, e.think.length, `${at}: the app must keep every stop`);
  }
});

test('we do: every lesson has a short shared story with a gap, 3 choices with kind replies, a sentence to write, and an ending', () => {
  for (const l of lessons) {
    const at = `lesson ${l.number} (${l.id}).weDo`;
    const w = l.weDo;
    assert.ok(w && typeof w === 'object', `${at} is missing`);
    short(w.prompt, 80, `${at}.prompt`);
    assert.ok(Array.isArray(w.story) && w.story.length >= 2 && w.story.length <= 3, `${at}.story must be 2 or 3 lines (with the gap and the writer's line, 4 or 5)`);
    w.story.forEach((line, i) => short(line, 50, `${at}.story[${i}]`));
    assert.ok(Number.isInteger(w.gap) && w.gap >= 0 && w.gap <= w.story.length, `${at}.gap must be 0 to ${w.story.length}`);
    assert.equal(w.choices?.length, 3, `${at}.choices must be 3`);
    w.choices.forEach((c, i) => { short(c.text, 50, `${at}.choices[${i}].text`); short(c.reply, 50, `${at}.choices[${i}].reply`); });
    assert.equal(new Set(w.choices.map((c) => c.text)).size, 3, `${at}.choices must be different from each other`);
    short(w.write, 50, `${at}.write`);
    short(w.hint, 40, `${at}.hint`);
    short(w.done, 70, `${at}.done`);
    assert.ok(weDoOf(l), `${at}: the app must accept it`);
    // Every choice is fine: no reply may sound like a mark.
    for (const c of w.choices) assert.doesNotMatch(c.reply, /\b(wrong|right|correct|incorrect|try again|no,)\b/i, `${at}: "${c.reply}" sounds like a mark`);
  }
});

// ---------- The story kit (src/kit.js, data/story-cards.json) ----------

const cards = load('story-cards.json');
const PARTS = ['who', 'where', 'happens', 'wants', 'problem', 'tries', 'solved', 'ending'];
const PAGE_PARTS = ['beginning', 'middle', 'end', ...PARTS];
// Emoji 12.0 (2019) and later in the blocks the decks draw from (as tests/stickers.test.js): an old iPad shows a box.
const NEWER = [
  [0x1f6d5, 0x1f6df], [0x1f6fa, 0x1f6ff], [0x1f7e0, 0x1f7ff], [0x1f90c, 0x1f90f], [0x1f93f, 0x1f93f],
  [0x1f971, 0x1f972], [0x1f977, 0x1f979], [0x1f97b, 0x1f97b], [0x1f9a3, 0x1f9af], [0x1f9ba, 0x1f9bf],
  [0x1f9c3, 0x1f9cf], [0x1fa00, 0x1faff],
];
const BANNED = ['🔪', '🗡', '⚔', '🔫', '🏹', '💣', '🍺', '🍻', '🍷', '🍸', '🍹', '🥂', '🥃', '🍶', '🚬', '💀', '☠', '🧟', '🧛', '👹', '👺', '🤡', '🕷', '🦂', '💉', '💊', '🩸', '👻'];

test('story cards: the screen words, and a deck of 8 to 12 cards for every story part', () => {
  for (const key of ['title', 'say', 'surprise', 'start', 'ideas']) short(cards.screen?.[key], key === 'say' ? 80 : 20, `story-cards.json screen.${key}`);
  assert.deepEqual(Object.keys(cards.parts), PARTS, 'story-cards.json parts: one deck for each part, in this order');
  for (const part of PARTS) {
    const deck = cards.parts[part];
    short(deck.label, 14, `${part}.label`);
    words(deck.icon, `${part}.icon`);
    assert.ok(deck.cards.length >= 8 && deck.cards.length <= 12, `${part} has ${deck.cards.length} cards; keep it to 8 to 12`);
    assert.equal(new Set(deck.cards.map((c) => c.id)).size, deck.cards.length, `${part}: card ids must be different from each other`);
    assert.equal(new Set(deck.cards.map((c) => c.emoji)).size, deck.cards.length, `${part}: no emoji twice in one deck`);
  }
});

test('story cards: each an idea (a few words and one emoji), never a sentence, and safe for an old iPad', () => {
  const seg = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
  for (const part of PARTS) for (const card of cards.parts[part].cards) {
    const at = `${part} card "${card.id}"`;
    assert.match(card.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${at}: id must be kebab-case`);
    short(card.words, 26, `${at}.words`);
    assert.doesNotMatch(card.words, /[.!?]$|^[A-Z]/, `${at}: words are an idea, not a sentence (no capital at the start, no end mark)`);
    if (seg) assert.equal([...seg.segment(card.emoji)].length, 1, `${at}: one emoji`);
    assert.ok(!card.emoji.includes('‍'), `${at} is a joined sequence`);
    for (const char of card.emoji) {
      const code = char.codePointAt(0);
      assert.ok(!NEWER.some(([from, to]) => code >= from && code <= to), `${at} uses U+${code.toString(16)}, newer than Emoji 11.0`);
    }
    for (const bad of BANNED) assert.ok(!card.emoji.includes(bad), `${at} is ${bad}`);
    assert.ok(!('sticker' in card) || part === 'who', `${at}: only who cards carry a sticker`);
    assert.ok(!('scene' in card) || part === 'where', `${at}: only where cards carry a scene`);
  }
  for (const card of cards.parts.who.cards) assert.ok(stickerIds.has(card.sticker), `who card "${card.id}": sticker "${card.sticker}" is not in data/stickers.json`);
  for (const card of cards.parts.where.cards) assert.ok(SCENE_IDS.has(card.scene), `where card "${card.id}": scene "${card.scene}" is not in src/scenes.js`);
});

test('kits: every lesson has one, every part named has a deck, and the app accepts it', () => {
  for (const l of lessons) assert.ok(l.kit, `lesson ${l.number} (${l.id}) needs a kit`);
  for (const l of lessons.filter((one) => one.kit)) {
    const at = `lesson ${l.number} (${l.id}).kit`;
    const { kit } = l;
    for (const key of ['cards', 'own']) for (const part of kit[key]) assert.ok(PARTS.includes(part) && cards.parts[part], `${at}.${key}: "${part}" has no deck`);
    for (const part of kit.focus) assert.ok(PAGE_PARTS.includes(part), `${at}.focus: "${part}" is not a part`);
    assert.ok(kit.focus.length > 0, `${at}.focus: name what the lesson teaches`);
    const named = [...kit.cards, ...kit.own];
    assert.equal(new Set(named).size, named.length, `${at}: a part is a card or the writer's own, not both`);
    for (const part of kit.focus) assert.ok(!named.includes(part), `${at}: the focus "${part}" is the writer's job, never a card or an own part`);
    assert.ok(kit.pages.length >= 2 && kit.pages.length <= 6, `${at}.pages: 2 to 6 pages`);
    assert.equal(new Set(kit.pages.map((p) => p.part)).size, kit.pages.length, `${at}.pages: each part once`);
    const used = new Set();
    kit.pages.forEach((p, i) => {
      assert.ok(PAGE_PARTS.includes(p.part), `${at}.pages[${i}].part "${p.part}" is not a part`);
      short(p.prompt, 36, `${at}.pages[${i}].prompt`); // one line beside 💡 Ideas on a phone
      for (const part of p.uses) {
        assert.ok(named.includes(part) || kit.focus.includes(part), `${at}.pages[${i}].uses "${part}": not a card, own or focus part`);
        used.add(part);
      }
    });
    for (const part of named) assert.ok(used.has(part), `${at}: "${part}" is on no page`);
    assert.ok(kitOf(l, cards), `${at}: the app must accept it`);
    assert.ok(kit.pages.some((page) => kit.focus.includes(page.part) || page.uses.some((part) => kit.focus.includes(part))), `${at}: the focus must be on a page`);
  }
});

// The approved spiral fades the help: a story part taught before (an earlier kit's focus) is never a card again;
// until lesson 20 it is the writer's own, with "Need an idea?" cards; from lesson 8 no story cards at all
// (from lesson 10 only "Need an idea?"), and from lesson 20 no help at all.
test('kits: the help fades as the parts are taught', () => {
  const taught = new Set();
  for (const l of lessons.filter((one) => one.kit)) {
    const at = `lesson ${l.number} (${l.id}).kit`;
    const { kit } = l;
    for (const part of kit.cards) assert.ok(!taught.has(part), `${at}: "${part}" was taught before, so it is the writer's own, not a card`);
    if (l.number >= 8) assert.deepEqual(kit.cards, [], `${at}: from lesson 8 on, no story cards`);
    if (l.number >= 20) assert.deepEqual(kit.own, [], `${at}: from lesson 20 on, no "Need an idea?" cards`);
    else {
      const used = new Set(kit.pages.flatMap((p) => p.uses));
      for (const part of used) if (taught.has(part) && !kit.focus.includes(part)) assert.ok(kit.own.includes(part), `${at}: "${part}" was taught before, so it is the writer's own (with ideas)`);
    }
    for (const part of kit.focus) if (PARTS.includes(part)) taught.add(part);
  }
});

test('spiral: from lesson 2 on, a kit lesson asks again about an earlier lesson', () => {
  lessons.forEach((l, i) => {
    if (l.spiral === undefined) {
      assert.ok(!l.kit || i === 0, `lesson ${l.number} (${l.id}) has a kit, so it needs a spiral (an earlier lesson's id)`);
      return;
    }
    const at = lessons.findIndex((one) => one.id === l.spiral);
    assert.ok(at >= 0 && at < i, `lesson ${l.number} (${l.id}).spiral "${l.spiral}" must be an earlier lesson`);
  });
});

test('examples: a page scene is one the app has', () => {
  for (const e of examples) {
    e.pages.forEach((p, i) => {
      if (p.scene !== undefined) assert.ok(SCENE_IDS.has(p.scene), `example "${e.lesson}" page ${i + 1}: scene "${p.scene}" is not in src/scenes.js`);
    });
  }
});

// Tadpole's pictures tell the page: a scene and 4 to 7 stickers (characters, props, weather), hand-placed.
test('examples: every page has a full picture, a scene and 4 to 7 stickers that exist', () => {
  for (const e of examples) {
    e.pages.forEach((p, i) => {
      const where = `example "${e.lesson}" page ${i + 1}`;
      assert.ok(SCENE_IDS.has(p.scene), `${where} needs a scene from src/scenes.js`);
      assert.ok(p.stickers.length >= 4 && p.stickers.length <= 7, `${where} has ${p.stickers.length} stickers; give it 4 to 7`);
      for (const s of p.stickers) {
        assert.ok(stickerIds.has(s.id), `${where}: sticker "${s.id}" is not in data/stickers.json`);
        assert.ok(!('flip' in s) || s.flip === true, `${where}: sticker "${s.id}".flip can only be true`);
      }
    });
  }
});

// ---------- The writer's own way (lessons 20 to 24, src/ownway.js) ----------

const { planningMore, ownWay } = load('lessons.json');

test('own way: lessons 20 to 24 choose their planning and their fix; nothing else does', () => {
  for (const l of lessons) {
    const own = l.number >= 20;
    assert.equal(l.planning, own ? 'choose' : undefined, `lesson ${l.number} (${l.id}).planning`);
    assert.equal(l.fix, own ? 'choose' : undefined, `lesson ${l.number} (${l.id}).fix`);
  }
});

test('own way: the extra planning questions, the tiles and the screens\' words', () => {
  planningMore.forEach((q, i) => {
    words(q.id, `planningMore[${i}].id`);
    short(q.question, 50, `planningMore[${i}] (${q.id}).question`);
    short(q.hint, 30, `planningMore[${i}] (${q.id}).hint`);
    assert.ok(!planning.some((p) => p.id === q.id), `planningMore "${q.id}" is already a planning question`);
  });
  const ids = new Set([...planning, ...planningMore].map((q) => q.id));
  assert.equal(ownWay.planTiles.length, 7, 'seven story-part tiles');
  for (const id of ownWay.planTiles) assert.ok(ids.has(id), `ownWay.planTiles "${id}" has no question`);
  for (const key of ['planTitle', 'fixTitle', 'addIt', 'notThisTime']) short(ownWay[key], 22, `ownWay.${key}`);
  for (const key of ['planSay', 'fixSay']) short(ownWay[key], 60, `ownWay.${key}`);
  for (const s of strings(ownWay)) assert.doesNotMatch(s, /\b(wrong|incorrect|try again|not quite)\b/i, `ownWay: "${s}" sounds like a mark`);
});

test('own way: each move is a short tile (one old emoji, a few words) and a job line', () => {
  const seg = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
  const withMoves = lessons.filter((l) => l.move);
  assert.ok(withMoves.length >= 10 && withMoves.length <= 12, `${withMoves.length} moves; keep it to 10 to 12 so they fit two across on a phone`);
  for (const l of withMoves) {
    const at = `lesson ${l.number} (${l.id}).move`;
    assert.ok(l.number < 24, `${at}: the last lesson's move would never be offered (moves are from lessons before the book's)`);
    short(l.move.words, 22, `${at}.words`);
    assert.doesNotMatch(l.move.words, /[.!?]$/, `${at}.words: a few words, not a sentence`);
    short(l.move.job, 80, `${at}.job`);
    assert.match(l.move.job, /[.!?]$/, `${at}.job: a whole sentence`);
    if (seg) assert.equal([...seg.segment(l.move.emoji)].length, 1, `${at}: one emoji`);
    for (const char of l.move.emoji) {
      const code = char.codePointAt(0);
      assert.ok(!NEWER.some(([from, to]) => code >= from && code <= to), `${at} uses U+${code.toString(16)}, newer than Emoji 11.0`);
    }
    for (const bad of BANNED) assert.ok(!l.move.emoji.includes(bad), `${at} is ${bad}`);
  }
  assert.equal(new Set(withMoves.map((l) => l.move.emoji)).size, withMoves.length, 'no emoji on two moves');
});

// The screen checks (tests/screens) fail on these words anywhere on a screen, and the writer must never hear them as a mark.
const MARKS = /\b(wrong|incorrect|try again|not quite)\b/i;
const strings = (value) => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []);

test('no marking words anywhere in the lessons, examples or story cards', () => {
  for (const l of lessons) for (const s of strings(l)) assert.doesNotMatch(s, MARKS, `lesson ${l.number} (${l.id}): "${s}" sounds like a mark`);
  for (const e of examples) for (const s of strings(e)) assert.doesNotMatch(s, MARKS, `example "${e.lesson}": "${s}" sounds like a mark`);
  for (const s of strings(cards)) assert.doesNotMatch(s, MARKS, `story-cards.json: "${s}" sounds like a mark`);
});

// A drawn picture (assets/stories/) shows instead of a page's scene and stickers; they stay as the fallback.
test('examples: a drawn picture is a file in assets/stories/ that exists', async () => {
  const { isDrawing } = await import('../src/stickers.js');
  const { existsSync } = await import('node:fs');
  for (const e of examples) {
    e.pages.forEach((p, i) => {
      if (p.drawing === undefined) return;
      const where = `example "${e.lesson}" page ${i + 1}`;
      assert.ok(isDrawing(p.drawing), `${where}: drawing "${p.drawing}" must be assets/stories/<name>.svg`);
      assert.ok(existsSync(new URL(`../${p.drawing}`, import.meta.url)), `${where}: ${p.drawing} is missing`);
    });
  }
});

test('examples: every page of every example story is drawn', () => {
  const missing = examples.flatMap((e) => e.pages.map((p, i) => (p.drawing ? null : `${e.lesson} page ${i + 1}`))).filter(Boolean);
  assert.deepEqual(missing, [], `these pages need a drawing in assets/stories/: ${missing.join(', ')}`);
});
