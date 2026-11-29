// readaloud.js: "Read to me". Speaks a book one sentence at a time with the
// device's own voice, and tells the reading screen what is being said.
//
// The speaking part (readAloud) is thin. What can be worked out without a
// speaker (queueOf, wordSpan) is plain functions with tests.

import { splitSentences } from './sentences.js';
import { chooseVoice, chosenVoice, canSpeak, markSilent, START_WAIT } from './voice.js';

const HAS_SOUND = /[\p{L}\p{N}]/u; // "..." or "?" alone has nothing to say

// Every utterance still speaking. Safari can throw away an utterance nothing
// holds on to, and then it stops mid-line and never sends onend.
const playing = new Set();

/**
 * How "Read to me" sounds: a little slower than normal talk (rate 1), a touch
 * brighter (pitch 1), a short breath after each sentence and a longer one
 * before a new page (in ms). Warmer, without being slow.
 */
export const READING = { rate: 0.88, pitch: 1.03, sentencePause: 250, pagePause: 600 };

/** How long to wait (ms) after sentence `i` of `queue` before the next one. */
export function pauseAfter(queue, i, { sentencePause, pagePause } = READING) {
  if (i + 1 >= queue.length) return 0;
  return queue[i + 1].pageIndex === queue[i].pageIndex ? sentencePause : pagePause;
}

/** Every sentence of every page, in order, as [{ pageIndex, start, end, text }]. Pieces with no letters or digits are left out. */
export function queueOf(pages) {
  return pages.flatMap((text, pageIndex) =>
    splitSentences(text).filter((s) => HAS_SOUND.test(s.text)).map((s) => ({ pageIndex, ...s })));
}

/**
 * Where a spoken word sits in the page's text. `charIndex` (and `charLength`,
 * which some browsers leave out) come from the browser's boundary event for
 * an utterance that said sentence.text. Returns { start, end } as offsets in
 * the page's text, or null if the event doesn't point into the sentence.
 */
export function wordSpan(sentence, charIndex, charLength) {
  const { text } = sentence;
  if (!Number.isInteger(charIndex) || charIndex < 0 || charIndex >= text.length) return null;
  const length = Number.isInteger(charLength) && charLength > 0
    ? charLength
    : /^\S+/.exec(text.slice(charIndex))?.[0].length ?? 1; // no length sent: the word runs to the next space
  return { start: sentence.start + charIndex, end: sentence.start + Math.min(charIndex + length, text.length) };
}

/**
 * Read `pages` (an array of page texts) aloud. Calls onSentence(pageIndex, sentence)
 * as each sentence starts, onWord(pageIndex, start, end) only if the browser
 * sends word timing, and onDone() when the end is reached or the page is hidden.
 * Returns stop(), which stops at once and does not call onDone.
 * With no on-device voice it says nothing and calls onDone() at once.
 * `sound` changes READING (the tests pass pauses of 0, which go on at once).
 */
export function readAloud(pages, { onSentence, onWord, onDone, sound } = {}) {
  const queue = queueOf(pages);
  const synth = canSpeak() ? window.speechSynthesis : null;
  let voice = synth ? chooseVoice(synth.getVoices()) : null;
  let retried = false; // a silent voice is swapped once per reading
  if (!voice || !queue.length) { onDone?.(); return () => {}; }
  const how = { ...READING, ...sound };

  let stopped = false;
  let pause = 0; // the timer between two sentences
  const hidden = () => { if (document.hidden) finish(); };
  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(pause);
    document.removeEventListener('visibilitychange', hidden);
    window.removeEventListener('pagehide', finish);
    synth.cancel();
    playing.clear();
  };
  function finish() { if (!stopped) { stop(); onDone?.(); } }

  document.addEventListener('visibilitychange', hidden);
  window.addEventListener('pagehide', finish);
  // Drop anything left over from before, but only if there is something:
  // on iOS a cancel just before speak can swallow the next line.
  if (synth.speaking || synth.pending) synth.cancel();

  const next = (i) => {
    if (stopped) return;
    if (i >= queue.length) return finish();
    const { pageIndex, start, end, text } = queue[i];
    onSentence?.(pageIndex, { start, end, text });
    const utterance = new SpeechSynthesisUtterance(text);
    // A voice the device lists but never speaks with: if the first sentence hasn't started in time,
    // skip that voice from now on and start again with the next best one (only for the automatic pick).
    let started = false;
    utterance.onstart = () => { started = true; };
    if (i === 0 && !retried && voice.voiceURI !== chosenVoice()) {
      setTimeout(() => {
        if (stopped || started || synth.speaking) return;
        retried = true;
        markSilent(voice.voiceURI);
        const other = chooseVoice(synth.getVoices());
        if (!other || other === voice) return;
        voice = other;
        playing.delete(utterance);
        utterance.onend = utterance.onerror = null;
        synth.cancel();
        // A line spoken right after a cancel can be swallowed on iPhones: wait a moment first.
        setTimeout(() => next(0), 150);
      }, START_WAIT);
    }
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = how.rate;
    utterance.pitch = how.pitch;
    // Only a boundary event named 'word' counts: that is how we find out the browser sends word timing.
    utterance.onboundary = (event) => {
      if (stopped || event.name !== 'word') return;
      const span = wordSpan(queue[i], event.charIndex, event.charLength);
      if (span) onWord?.(pageIndex, span.start, span.end);
    };
    utterance.onend = () => {
      started = true; // some browsers never say "start", but a line that ended was heard
      playing.delete(utterance);
      const wait = pauseAfter(queue, i, how);
      if (wait > 0) pause = setTimeout(() => next(i + 1), wait);
      else next(i + 1);
    };
    utterance.onerror = () => { playing.delete(utterance); finish(); };
    playing.add(utterance);
    synth.speak(utterance);
  };
  next(0);
  return stop;
}
