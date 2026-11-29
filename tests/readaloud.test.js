// Tests for src/readaloud.js. Nothing here makes a sound: the speaker is a fake.
// Run all tests with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { queueOf, wordSpan, readAloud, pauseAfter, READING } from '../src/readaloud.js';
import { setChosenVoice, START_WAIT } from '../src/voice.js';

const NOW = { sentencePause: 0, pagePause: 0 }; // no breaths between sentences, so the tests can play events by hand

test('queueOf lists every sentence with its page, skipping empty pages and marks with no letters', () => {
  const q = queueOf(['Hi. Bye!', '', '...\nok', 'x']);
  assert.deepEqual(q.map((s) => [s.pageIndex, s.text]), [[0, 'Hi.'], [0, 'Bye!'], [2, 'ok'], [3, 'x']]);
  assert.deepEqual(queueOf([]), []);
});

test('queueOf keeps offsets into each page, as written', () => {
  const pages = ['the frogg  lyks wotter. ok'];
  for (const s of queueOf(pages)) assert.equal(pages[s.pageIndex].slice(s.start, s.end), s.text);
});

test('wordSpan maps a boundary into the page text', () => {
  const sentence = { start: 10, end: 21, text: 'Pip can hop' };
  assert.deepEqual(wordSpan(sentence, 4, 3), { start: 14, end: 17 });
  assert.deepEqual(wordSpan(sentence, 0, 3), { start: 10, end: 13 });
});

test('wordSpan with no length runs to the next space, or the end', () => {
  const sentence = { start: 0, end: 11, text: 'Pip can hop' };
  assert.deepEqual(wordSpan(sentence, 4), { start: 4, end: 7 });
  assert.deepEqual(wordSpan(sentence, 8), { start: 8, end: 11 });
});

test('wordSpan never goes past the sentence, and ignores bad positions', () => {
  const sentence = { start: 0, end: 3, text: 'Pip' };
  assert.deepEqual(wordSpan(sentence, 1, 50), { start: 1, end: 3 });
  for (const bad of [-1, 3, 99, undefined, NaN, 1.5]) assert.equal(wordSpan(sentence, bad, 1), null);
});

// A fake speechSynthesis: speak() records the utterance; the test plays events by hand.
function fakeDevice({ voices, hidden = false } = {}) {
  const spoken = [];
  const listeners = {};
  const synth = {
    cancels: 0,
    getVoices: () => voices ?? [{ name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'Samantha' }],
    cancel() { this.cancels++; },
    speak: (u) => spoken.push(u),
  };
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  globalThis.window = {
    speechSynthesis: synth,
    addEventListener: (n, f) => { listeners[n] = f; },
    removeEventListener: (n) => { delete listeners[n]; },
  };
  globalThis.document = {
    hidden,
    addEventListener: (n, f) => { listeners[n] = f; },
    removeEventListener: (n) => { delete listeners[n]; },
  };
  return { spoken, synth, listeners };
}

test('speaks one sentence at a time and calls onDone after the last', () => {
  const { spoken } = fakeDevice();
  const log = [];
  readAloud(['Hi. Bye.', 'Last one'], {
    sound: NOW,
    onSentence: (page, s) => log.push(`s${page}:${s.text}`),
    onDone: () => log.push('done'),
  });
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].text, 'Hi.');
  spoken[0].onend();
  assert.equal(spoken.length, 2);
  spoken[1].onend();
  spoken[2].onend();
  assert.deepEqual(spoken.map((u) => u.text), ['Hi.', 'Bye.', 'Last one']);
  assert.deepEqual(log, ['s0:Hi.', 's0:Bye.', 's1:Last one', 'done']);
});

test('onWord is called only for word boundaries', () => {
  const { spoken } = fakeDevice();
  const words = [];
  readAloud(['Pip can hop.'], { onWord: (p, a, b) => words.push([p, a, b]) });
  spoken[0].onboundary({ name: 'sentence', charIndex: 0 });
  assert.deepEqual(words, []);
  spoken[0].onboundary({ name: 'word', charIndex: 4, charLength: 3 });
  assert.deepEqual(words, [[0, 4, 7]]);
});

test('stop() cancels, speaks nothing more, and does not call onDone', () => {
  const { spoken, synth, listeners } = fakeDevice();
  let done = false;
  const stop = readAloud(['One. Two.'], { onDone: () => { done = true; } });
  const before = synth.cancels;
  stop();
  assert.equal(synth.cancels, before + 1);
  spoken[0].onend();
  assert.equal(spoken.length, 1);
  assert.equal(done, false);
  assert.deepEqual(Object.keys(listeners), []); // listeners removed
  stop(); // a second call does nothing
  assert.equal(synth.cancels, before + 1);
});

test('the page being hidden stops reading and calls onDone once', () => {
  const { spoken, listeners } = fakeDevice();
  let done = 0;
  readAloud(['One. Two.'], { onDone: () => done++ });
  listeners.visibilitychange(); // still visible: nothing
  assert.equal(done, 0);
  document.hidden = true;
  listeners.visibilitychange();
  assert.equal(done, 1);
  spoken[0].onend();
  assert.equal(spoken.length, 1);
});

test('with no on-device voice it says nothing and finishes at once', () => {
  const { spoken } = fakeDevice({ voices: [{ name: 'Online', lang: 'en-US', localService: false }] });
  let done = false;
  const stop = readAloud(['Hello.'], { onDone: () => { done = true; } });
  assert.equal(spoken.length, 0);
  assert.equal(done, true);
  stop();
});

test('with no speech support it says nothing and finishes at once', () => {
  delete globalThis.window;
  let done = false;
  readAloud(['Hello.'], { onDone: () => { done = true; } });
  assert.equal(done, true);
});

test('a short breath after a sentence, a longer one before a new page, none after the last', () => {
  const q = queueOf(['Hi. Bye.', 'Last one']);
  assert.equal(pauseAfter(q, 0), READING.sentencePause);
  assert.equal(pauseAfter(q, 1), READING.pagePause);
  assert.equal(pauseAfter(q, 2), 0);
  assert.ok(READING.sentencePause < READING.pagePause && READING.pagePause <= 1000, 'breaths stay short');
  assert.ok(READING.rate >= 0.85 && READING.rate <= 0.9 && READING.pitch >= 1 && READING.pitch <= 1.05, 'warm, not slow');
});

test('the next sentence waits for its breath, and stop() during the breath speaks nothing more', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { spoken } = fakeDevice();
  let done = false;
  const stop = readAloud(['One. Two.', 'Three.'], { onDone: () => { done = true; } });
  assert.equal(spoken[0].rate, READING.rate);
  assert.equal(spoken[0].pitch, READING.pitch);
  spoken[0].onend();
  assert.equal(spoken.length, 1); // still taking a breath
  t.mock.timers.tick(READING.sentencePause);
  assert.equal(spoken.length, 2);
  spoken[1].onend();
  t.mock.timers.tick(READING.pagePause - 1);
  assert.equal(spoken.length, 2); // a new page waits longer
  stop();
  t.mock.timers.tick(10);
  assert.equal(spoken.length, 2);
  assert.equal(done, false);
});

test('cancels leftover speech before starting only if something is speaking (iOS can swallow the next line)', () => {
  const { synth } = fakeDevice();
  readAloud(['Hi.']);
  assert.equal(synth.cancels, 0);
  synth.speaking = true;
  readAloud(['Hi.']);
  assert.equal(synth.cancels, 1);
});

test('reads with the voice the grown-up chose, and with the best one once that voice has gone', () => {
  const voices = [
    { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Samantha' },
    { name: 'Evan', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.enhanced.en-US.Evan' },
    { name: 'Daniel', lang: 'en-GB', localService: true, voiceURI: 'com.apple.voice.compact.en-GB.Daniel' },
  ];
  const { spoken } = fakeDevice({ voices });
  try {
    readAloud(['Hi.']);
    assert.equal(spoken[0].voice.name, 'Evan');
    setChosenVoice('com.apple.voice.compact.en-GB.Daniel');
    readAloud(['Hi.']);
    assert.equal(spoken[1].voice.name, 'Daniel');
    assert.equal(spoken[1].lang, 'en-GB');
    setChosenVoice('com.apple.voice.premium.en-US.Zoe'); // deleted in Settings since
    readAloud(['Hi.']);
    assert.equal(spoken[2].voice.name, 'Evan');
  } finally {
    setChosenVoice(null);
  }
});

test('a voice that never starts is skipped, and the reading starts again with the next best', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ava = { name: 'Ava (Premium)', lang: 'en-US', localService: true, voiceURI: 'read-silent-ava' };
  const sam = { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'read-silent-sam' };
  const { spoken } = fakeDevice({ voices: [ava, sam] });
  readAloud(['Hi. Bye.'], { sound: NOW });
  assert.equal(spoken[0].voice, ava);
  t.mock.timers.tick(START_WAIT);
  assert.equal(spoken.length, 1); // a short wait after the cancel
  t.mock.timers.tick(150);
  assert.equal(spoken.length, 2);
  assert.equal(spoken[1].voice, sam);
  assert.equal(spoken[1].text, 'Hi.');
  spoken[0].onend?.(); // the silent one finishing late changes nothing
  assert.equal(spoken.length, 2);
  t.mock.timers.tick(START_WAIT); // the new voice gets no second swap
  assert.equal(spoken.length, 2);
});

test('a voice that starts in time is kept', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ava = { name: 'Ava (Premium)', lang: 'en-US', localService: true, voiceURI: 'read-ok-ava' };
  const sam = { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'read-ok-sam' };
  const { spoken } = fakeDevice({ voices: [ava, sam] });
  readAloud(['Hi. Bye.'], { sound: NOW });
  spoken[0].onstart();
  t.mock.timers.tick(START_WAIT);
  assert.equal(spoken.length, 1);
  spoken[0].onend();
  assert.equal(spoken[1].voice, ava);
});

test("a grown-up's chosen voice is never swapped", (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ava = { name: 'Ava (Premium)', lang: 'en-US', localService: true, voiceURI: 'read-chosen-ava' };
  const sam = { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'read-chosen-sam' };
  const { spoken } = fakeDevice({ voices: [ava, sam] });
  setChosenVoice(ava.voiceURI);
  try {
    readAloud(['Hi.'], { sound: NOW });
    t.mock.timers.tick(START_WAIT);
    assert.equal(spoken.length, 1);
  } finally { setChosenVoice(null); }
});

test('a voice whose first sentence ends without saying "start" is kept', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ava = { name: 'Ava (Premium)', lang: 'en-US', localService: true, voiceURI: 'read-nostart-ava' };
  const sam = { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'read-nostart-sam' };
  const { spoken } = fakeDevice({ voices: [ava, sam] });
  readAloud(['Hi. Bye.'], { sound: NOW });
  spoken[0].onend();
  t.mock.timers.tick(START_WAIT);
  assert.deepEqual(spoken.map((u) => [u.text, u.voice.name]), [['Hi.', 'Ava (Premium)'], ['Bye.', 'Ava (Premium)']]);
});
