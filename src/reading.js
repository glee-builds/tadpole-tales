// reading.js: the reading view. One page at a time: its picture above its
// words in big type, and "Read to me" to have the book read aloud.
// With `together`, a lesson book's story from "Let's write together" (book.js `together`)
// comes first, as its own page: "🤝 Written with Tadpole", the writer's lines marked
// with a color, an icon and a few words.

import { make, button } from './ui.js';
import { mountPicture } from './stickers.js';
import { readAloud } from './readaloud.js';
import { canSpeak, voiceMissing } from './voice.js';
import { cleanTogether } from './book.js';

const BIGGEST = 24; // px: the words start this big...
const SMALLEST = 20; // ...and only shrink to this, and only once the picture has shrunk
const MIN_PICTURE = 110; // px tall: below this the words shrink a little instead
const GAP = 12; // px between the picture and the words

/**
 * Draw `book` into `root` (a flex column that fills the screen). `onClose` leaves it;
 * without it there is no top row (Finish's "Hear your book" draws its own).
 * `action` ({ label, onClick }) adds one more button to the top row (an example story's "Find it").
 * `together: true` shows the book's "Let's write together" story, if it has one, before page 1.
 * Returns { stop }, which stops reading aloud.
 */
export function showReading(root, book, { onClose, action, together = false } = {}) {
  let index = 0;
  // The pages to turn: the shared story (one line of text for each of its lines, so Read to me
  // can mark the line being read), then the book's pages.
  const shared = together ? cleanTogether(book.together) : null;
  const leaves = [
    ...(shared ? [{ together: shared.lines, text: shared.lines.map((line) => line.text).join('\n'), stickers: [] }] : []),
    ...book.pages,
  ];
  const first = shared ? 1 : 0; // where page 1 is in `leaves`
  let stopSpeaking = null; // set while "Read to me" is reading
  let picture = null;
  root.replaceChildren();

  if (onClose) {
    const top = root.appendChild(make('div', 'screen-top'));
    const close = top.appendChild(button('pill', '✕ Close', () => { stopReading(); onClose(); }));
    close.setAttribute('aria-label', 'Close the book');
    top.append(make('h1', 'screen-title read-title', book.title || 'Your book'));
    if (action) top.append(button('pill pill-go read-action', action.label, () => { stopReading(); action.onClick(); }));
  }

  const page = root.appendChild(make('div', 'read-page'));
  page.setAttribute('aria-live', 'polite');
  const art = page.appendChild(make('div', 'read-art'));
  const words = page.appendChild(make('p', 'read-text'));
  const sharedBox = page.appendChild(make('div', 'read-text read-together'));
  sharedBox.hidden = true;

  const voice = root.appendChild(button('pill pill-go read-voice', '', () => (stopSpeaking ? stopReading() : startReading())));
  voice.hidden = !canSpeak();
  // A device with no English voice would be silent, so the button hides there too.
  if (!voice.hidden) voiceMissing().then((missing) => { if (missing && !stopSpeaking) voice.hidden = true; });
  setVoiceLabel();

  const nav = root.appendChild(make('div', 'read-nav'));
  const previous = nav.appendChild(button('pill', '‹ Previous', () => show(index - 1)));
  const count = nav.appendChild(make('p', 'read-count'));
  const next = nav.appendChild(button('pill', 'Next ›', () => show(index + 1)));

  function setVoiceLabel() {
    voice.textContent = stopSpeaking ? '⏹ Stop' : '🔊 Read to me';
    voice.setAttribute('aria-pressed', String(stopSpeaking !== null));
  }

  /** The words, with text[start, end) marked (a sentence, or a word) when given. */
  function drawWords(start, end, cls) {
    const leaf = leaves[index];
    words.hidden = Boolean(leaf.together);
    sharedBox.hidden = !leaf.together;
    if (leaf.together) { drawTogether(leaf.together, start, end, cls); return; }
    const text = leaf.text;
    words.className = text ? 'read-text' : 'read-text read-empty';
    if (!text) words.textContent = 'This page has no words yet.';
    else if (start === undefined) words.textContent = text;
    else words.replaceChildren(text.slice(0, start), make('span', cls, text.slice(start, end)), text.slice(end));
  }

  /**
   * The shared story: its heading, then each line. Tadpole's lines are plain; the line the writer
   * picked and the writer's own have a warm background, an icon and a tag. text[start, end) of the
   * joined text (lines joined by a new line) is marked, as on a page.
   */
  function drawTogether(lines, start, end, cls) {
    const heading = make('h2', 'together-title', '🤝 Written with Tadpole');
    const list = make('ol', 'together-lines');
    let at = 0;
    for (const line of lines) {
      const mine = line.by === 'writer';
      const item = list.appendChild(make('li', `together-line ${mine ? 'line-writer' : line.picked ? 'line-chosen' : 'line-tadpole'}`));
      if (mine || line.picked) item.append(make('span', 'together-tag', mine ? '⭐ You wrote this' : '✨ You picked this'));
      const text = item.appendChild(make('span', 'together-words'));
      const from = start === undefined ? -1 : Math.max(start - at, 0);
      const to = start === undefined ? -1 : Math.min(end - at, line.text.length);
      if (from >= 0 && to > from) text.append(line.text.slice(0, from), make('span', cls, line.text.slice(from, to)), line.text.slice(to));
      else text.textContent = line.text;
      at += line.text.length + 1;
    }
    sharedBox.replaceChildren(heading, list);
  }

  /** Shrink the picture first to make room for the words, then the words a little (never below 20px). */
  function fit() {
    const style = getComputedStyle(page);
    const room = page.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const across = page.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const has = picture !== null;
    let size = BIGGEST;
    let left;
    const text = leaves[index].together ? sharedBox : words;
    for (;; size--) {
      text.style.fontSize = `${size}px`;
      left = room - text.offsetHeight - (has ? GAP : 0);
      if (left >= (has ? MIN_PICTURE : 0) || size <= SMALLEST) break;
    }
    if (!has) return;
    const high = Math.max(0, Math.floor(left));
    art.style.height = `${high}px`;
    art.style.marginBottom = high ? `${GAP}px` : '0';
    picture.node.style.width = `${Math.min(across, Math.floor((high * 4) / 3))}px`;
  }

  function show(to, byHand = true) {
    if (byHand) stopReading(); // turning a page by hand ends reading aloud
    index = Math.min(Math.max(to, 0), leaves.length - 1);
    picture?.remove();
    picture = null;
    const { stickers, scene, drawing } = leaves[index]; // no stickers field (an older page): no picture, no fuss
    if (stickers?.length || scene || drawing) picture = mountPicture(art, { stickers: stickers ?? [], scene, drawing });
    art.style.height = '';
    drawWords();
    fit();
    page.scrollTop = 0;
    count.textContent = leaves[index].together ? '🤝 Together' : `Page ${index - first + 1} of ${book.pages.length}`;
    previous.disabled = index === 0;
    next.disabled = index === leaves.length - 1;
  }

  function startReading() {
    const from = index;
    let ended = false;
    const stop = readAloud(leaves.slice(from).map((one) => one.text), {
      onSentence(at, sentence) {
        if (at + from !== index) show(at + from, false); // turn the page by itself
        drawWords(sentence.start, sentence.end, 'read-now');
      },
      onWord: (at, start, end) => drawWords(start, end, 'read-word'),
      onDone() { ended = true; stopSpeaking = null; drawWords(); setVoiceLabel(); },
    });
    if (ended) return; // no voice, or nothing to say: it was over before it began
    stopSpeaking = stop;
    setVoiceLabel();
    window.addEventListener('hashchange', stopReading, { once: true }); // leaving by the back button
  }

  function stopReading() {
    if (!stopSpeaking) return;
    const stop = stopSpeaking;
    stopSpeaking = null;
    stop();
    drawWords();
    setVoiceLabel();
  }

  show(0, false);
  if (document.fonts?.ready) document.fonts.ready.then(fit); // the words' height changes once Andika loads
  if (window.ResizeObserver) new ResizeObserver(fit).observe(page); // a turned iPad
  return { stop: stopReading };
}
