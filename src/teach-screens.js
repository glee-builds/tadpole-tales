// teach-screens.js: the two teaching screens between the lesson card and the book.
//
//   Watch Tadpole (I do)         the example story, page by page. On a page with a stop, the
//                                sentence is marked and Tadpole says how the writer used the idea.
//   Let's write together (we do) a short story with one line missing: the writer picks one of
//                                three lines (every one is fine and gets a kind reply), then
//                                writes one sentence of their own, then sees the whole story.
//
// Both have ← (one step back) and "Skip ›" at the top, and 🔊 to hear the words (the device's
// own voice, only when it has one). The wording comes from src/teach.js (data/*.json).
// Nothing here says right or wrong. Watch Tadpole saves nothing; when Let's write together reaches
// its end, the whole story (with the writer's line) goes to `onFinish`, and the app keeps it on the
// book (book.js `together`), so the book is saved even before its first word. The first time a
// lesson's Together reaches its end, a sticker gift waits there too (`offerGift`, src/gifts.js).

import { make, button } from './ui.js';
import { mountWriter } from './keyboard.js';
import { mountPicture } from './stickers.js';
import { readAloud } from './readaloud.js';
import { canSpeak, voiceMissing } from './voice.js';
import { stopOn, sharedLines, togetherOf } from './teach.js';

const OWN_LIMIT = 64; // one sentence, a long one (three lines of the writing area on a phone)
const TINY = 40; // px: a picture shorter than this is hidden (a sliver looks broken)

function topRow(root, { title, onBack, onSkip }) {
  const top = root.appendChild(make('div', 'screen-top'));
  const back = top.appendChild(button('back', '←', onBack));
  back.setAttribute('aria-label', 'Back');
  top.append(make('h1', 'screen-title', title));
  const skip = top.appendChild(button('pill teach-skip', 'Skip ›', onSkip));
  return { top, skip };
}

/**
 * The 🔊 button. `texts()` gives what to say (each piece is read as its own "page"), and
 * `onSentence(piece, sentence)` and `onEnd()` let the screen mark what is being said.
 * Hidden on a device with no English voice. Returns { node, stop }.
 */
function speaker({ texts, onSentence, onEnd }) {
  let stopSpeaking = null;
  const node = button('pill teach-voice', '🔊', () => (stopSpeaking ? stop() : start()));
  node.hidden = !canSpeak();
  if (!node.hidden) voiceMissing().then((missing) => { if (missing && !stopSpeaking) node.hidden = true; });
  const label = () => {
    node.textContent = stopSpeaking ? '⏹' : '🔊';
    node.setAttribute('aria-label', stopSpeaking ? 'Stop' : 'Read to me');
    node.setAttribute('aria-pressed', String(stopSpeaking !== null));
  };
  function start() {
    let ended = false;
    const stopNow = readAloud(texts(), {
      onSentence,
      onDone() { ended = true; stopSpeaking = null; label(); onEnd?.(); },
    });
    if (ended) return; // no voice, or nothing to say
    stopSpeaking = stopNow;
    label();
    window.addEventListener('hashchange', stop, { once: true });
  }
  function stop() {
    if (!stopSpeaking) return;
    const was = stopSpeaking;
    stopSpeaking = null;
    was();
    label();
    onEnd?.();
  }
  label();
  return { node, stop };
}

/** Tadpole's speech bubble: the tadpole, the words (and a smaller second line), and a slot for 🔊. */
function bubble(words, small) {
  const box = make('div', 'teach-say');
  const face = box.appendChild(make('img', 'teach-face'));
  face.src = 'assets/tadpole.svg';
  face.alt = '';
  const text = box.appendChild(make('div', 'say-words'));
  text.setAttribute('role', 'status');
  text.append(make('p', 'say-main', words));
  if (small) text.append(make('p', 'say-small', small));
  return box;
}

// ---------- Watch Tadpole (I do) ----------

/**
 * `example` is the example story, `stops` its thinkStops. onBack goes to the lesson card,
 * onNext (Skip, or Next on the last page) to the next step. Returns { remove }.
 */
export function showWatch(root, { example, stops, onBack, onNext }) {
  let index = 0;
  let picture = null;
  topRow(root, { title: 'Watch Tadpole', onBack: () => { voice.stop(); onBack(); }, onSkip: () => { voice.stop(); onNext(); } });

  const page = root.appendChild(make('div', 'teach-page'));
  const art = page.appendChild(make('div', 'teach-art'));
  const words = page.appendChild(make('p', 'teach-text'));
  const sayRow = root.appendChild(make('div', 'teach-say-row'));

  const stopHere = () => stopOn(stops, index);
  const voice = speaker({
    texts: () => [example.pages[index].text, stopHere()?.say ?? ''],
    onSentence: (piece, sentence) => {
      drawWords(piece === 0 ? sentence : null);
      sayRow.querySelector('.teach-say')?.classList.toggle('say-now', piece === 1);
    },
    onEnd: () => { drawWords(); sayRow.querySelector('.teach-say')?.classList.remove('say-now'); },
  });

  const nav = root.appendChild(make('div', 'read-nav teach-nav'));
  const previous = nav.appendChild(button('pill', '‹ Prev', () => show(index - 1)));
  nav.append(voice.node);
  const count = nav.appendChild(make('p', 'read-count'));
  const next = nav.appendChild(button('pill pill-go', 'Next ›', () => (index === example.pages.length - 1 ? (voice.stop(), onNext()) : show(index + 1))));

  /** The page's words: the sentence being read underlined, else Tadpole's sentence marked. */
  function drawWords(reading = null) {
    const text = example.pages[index].text;
    const stop = stopHere();
    const mark = reading ?? stop;
    if (!mark) { words.textContent = text; return; }
    words.replaceChildren(text.slice(0, mark.start), make('span', reading ? 'read-now' : 'think-mark', text.slice(mark.start, mark.end)), text.slice(mark.end));
  }

  /** The picture as big as the room left (4:3), hidden when that is a sliver. */
  function fit() {
    if (!picture) return;
    const high = art.clientHeight;
    art.classList.toggle('teach-art-tiny', high < TINY);
    picture.node.style.width = `${Math.max(0, Math.min(art.clientWidth, Math.floor((high * 4) / 3)))}px`;
  }

  function show(to) {
    voice.stop();
    index = Math.min(Math.max(to, 0), example.pages.length - 1);
    picture?.remove();
    picture = null;
    const { stickers, scene, drawing } = example.pages[index]; // a scene or a drawing too, as in the reading view
    if (stickers?.length || scene || drawing) picture = mountPicture(art, { stickers: stickers ?? [], scene, drawing });
    art.hidden = !picture;
    drawWords();
    const stop = stopHere();
    sayRow.replaceChildren(...(stop ? [bubble(stop.say)] : []));
    sayRow.hidden = !stop;
    count.textContent = `Page ${index + 1} of ${example.pages.length}`;
    previous.disabled = index === 0;
    fit();
  }

  show(0);
  const sizer = window.ResizeObserver ? new ResizeObserver(fit) : null;
  sizer?.observe(art);
  if (document.fonts?.ready) document.fonts.ready.then(fit);
  return { remove() { voice.stop(); sizer?.disconnect(); picture?.remove(); } };
}

// ---------- Let's write together (we do) ----------

/**
 * `weDo` is weDoOf(lesson). onBack goes one step back, onDone (Skip, or the last button,
 * labelled `doneLabel`) on to the book. `onFinish(together)` is called each time the end is
 * reached, with togetherOf(`lessonId`, the story's lines). `offerGift(slot)` may draw the
 * lesson's sticker gift in `slot` at the end, and returns a function that keeps it (called by
 * the last button, so the gift is kept even if it was never opened). Returns { remove }.
 */
export function showTogether(root, { weDo, lessonId, onBack, onDone, onFinish, offerGift, doneLabel }) {
  let phase = 'pick'; // then 'write', then 'end'
  let choice = null;
  let own = '';
  let writer = null;
  let voice = null;
  const leave = (then) => () => { voice?.stop(); then(); };
  const { top, skip } = topRow(root, {
    title: "Let's write together",
    onBack: leave(() => {
      if (phase === 'pick' && choice) { choice = null; draw(); } // back to the three lines
      else if (phase === 'pick') onBack();
      else { phase = phase === 'end' ? 'write' : 'pick'; draw(); }
    }),
    onSkip: leave(onDone),
  });
  const body = root.appendChild(make('div', 'teach-body'));

  function storyList(small) {
    const list = make('ol', `teach-story${small ? ' teach-story-small' : ''}`);
    for (const line of sharedLines(weDo, choice, phase === 'end' ? own : '')) {
      const item = list.appendChild(make('li', `story-line line-${line.kind}`));
      if (line.kind === 'gap') { item.textContent = '❓ …'; item.setAttribute('aria-label', 'A line is missing here'); }
      else item.textContent = line.text;
    }
    return list;
  }

  function draw() {
    voice?.stop();
    writer?.remove();
    writer = null;
    body.replaceChildren();
    skip.hidden = phase === 'end';
    top.classList.toggle('teach-top-end', phase === 'end');
    body.classList.toggle('teach-writing', phase === 'write'); // a smaller bubble, so the story keeps room above the keys
    const say = phase === 'pick' ? (choice ? choice.reply : weDo.prompt) : phase === 'write' ? weDo.write : weDo.done;
    const sayBox = body.appendChild(bubble(say, phase === 'write' && weDo.hint ? `Like: ${weDo.hint}` : null));
    const lines = () => sharedLines(weDo, choice, phase === 'end' ? own : '').filter((line) => line.kind !== 'gap').map((line) => line.text);
    voice = speaker({
      texts: () => [say, ...(phase === 'write' ? [] : lines()), ...(phase === 'pick' && !choice ? weDo.choices.map((c) => c.text) : [])],
      onSentence: (piece) => sayBox.classList.toggle('say-now', piece === 0),
      onEnd: () => sayBox.classList.remove('say-now'),
    });
    sayBox.append(voice.node);
    const story = body.appendChild(storyList(phase === 'write'));

    if (phase === 'pick' && !choice) {
      const list = body.appendChild(make('div', 'teach-choices'));
      for (const one of weDo.choices) list.append(button('pill teach-choice', one.text, () => { choice = one; draw(); }));
      return;
    }
    const actions = body.appendChild(make('div', 'teach-actions'));
    if (phase === 'pick') {
      actions.append(button('pill pill-go', '✏️ Now you write ›', () => { phase = 'write'; draw(); }));
      return;
    }
    if (phase === 'end') {
      onFinish?.(togetherOf(lessonId, sharedLines(weDo, choice, own)));
      const keep = offerGift?.(body.insertBefore(make('div', 'gb-gift-slot teach-gift'), actions));
      actions.append(button('pill pill-go', doneLabel, leave(() => Promise.resolve(keep?.()).then(onDone))));
      return;
    }
    // Write: one sentence on the app's keys, then Done (or Skip while it is empty).
    const go = button('pill', '', () => { own = writer.getText(); phase = 'end'; draw(); });
    const label = (text) => {
      const has = text.trim() !== '';
      go.textContent = has ? '✓ Done' : 'Skip ›';
      go.classList.toggle('pill-go', has);
    };
    writer = mountWriter(body, { text: own, limit: OWN_LIMIT, label: weDo.write, onChange: (text) => { own = text; label(text); } });
    label(own);
    actions.remove();
    body.appendChild(actions).append(go);
    story.scrollTop = story.scrollHeight; // the newest line in view
  }

  draw();
  return { remove() { voice?.stop(); writer?.remove(); } };
}
