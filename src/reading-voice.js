// reading-voice.js: the grown-up page's "Reading voice" section.
//
// It shows which voice "Read to me" uses, every voice the device gives the app (each with a short
// sample and "Use"), and whether it is a better
// (enhanced, premium or Siri) voice or a basic compact one, plays a sample,
// lets a grown-up choose one of the usable voices on the device, and says how
// to download a better free voice on an iPad or iPhone.
//
// It needs only ui.js (make, button), voice.js and readaloud.js, and a store
// with getSetting and setSetting, so Little Pond can copy it as it is.
// The choice is saved as the "voice" setting (a voiceURI).

import { make, button } from './ui.js';
import { canSpeak, chooseVoice, chosenVoice, setChosenVoice, voiceChoices, isBetterVoice, scoreVoice, isSilent } from './voice.js';
import { readAloud } from './readaloud.js';

export const VOICE_SAMPLE = 'Hello! I am the voice that reads your stories. Once upon a time, a little tadpole swam up to say hi.';
export const VOICE_STEPS = [
  'Open Settings, then Accessibility, then Spoken Content (Read & Speak on newer versions), then Voices, then English.',
  'Tap a voice such as Ava, Zoe, Evan or Nathan, and download the one marked Enhanced or Premium. It\'s free.',
  'Come back here. If the new voice isn\'t in "Every voice on this device", close the app fully (swipe it away) and open it again.',
];

/** A voice's name and how good it is, in a few words. */
export const voiceLabel = (voice) => `${voice.name} · ${isBetterVoice(voice) ? 'better voice' : 'basic voice'}`;

/** What kind of voice this is, from its name and voiceURI: Premium, Enhanced, Siri, Compact, or ''. */
export function voiceKind(voice) {
  const text = `${voice.name || ''} ${voice.voiceURI || ''}`;
  return /premium/i.test(text) ? 'Premium' : /enhanced/i.test(text) ? 'Enhanced' : /siri/i.test(text) ? 'Siri'
    : /compact/i.test(text) ? 'Compact' : '';
}

/** One line about a voice for the full list: its name, language, kind, and why it can't be used (if it can't). */
export function voiceDetails(voice) {
  const parts = [voice.lang || '?'];
  const kind = voiceKind(voice);
  if (kind) parts.push(kind);
  if (voice.default) parts.push('device default');
  if (voice.localService === false) parts.push('online: never used');
  else if (!(voice.lang || '').toLowerCase().startsWith('en')) parts.push('not English');
  else if (scoreVoice(voice) < 0) parts.push('a novelty voice: never used');
  else if (isSilent(voice)) parts.push('gave no sound here: skipped by automatic');
  return parts.join(' · ');
}

/**
 * Draw the section into `root`. `store` has getSetting(key) and setSetting(key, value),
 * both returning promises. Returns { read }, which shows the saved choice again
 * (after Start over, for example).
 */
export function drawReadingVoice(root, store) {
  root.append(make('h2', '', 'Reading voice'));
  const now = root.appendChild(make('p', 'gu-voice-now'));
  now.setAttribute('role', 'status');
  let stopSpeaking = null;
  const stop = () => { stopSpeaking?.(); stopSpeaking = null; tryIt.textContent = '🔊 Try the voice'; };
  const tryIt = button('pill plain-button', '🔊 Try the voice', () => {
    if (stopSpeaking) return stop();
    let ended = false;
    const stopNow = readAloud([VOICE_SAMPLE], { onDone() { ended = true; stop(); } });
    if (ended) return; // no voice: nothing was said
    stopSpeaking = stopNow;
    tryIt.textContent = '⏹ Stop';
    window.addEventListener('hashchange', stop, { once: true }); // leaving the page stops it
  });
  const refresh = button('pill plain-button', 'Refresh', () => draw());
  const choose = make('div', 'gu-voices');
  const said = make('p', 'gu-note');
  said.setAttribute('role', 'status');
  // Every voice the device gives the app, so a grown-up can see whether a downloaded voice reaches it at all.
  const all = make('details', 'gu-all-voices');
  const allTitle = all.appendChild(make('summary', 'gu-all-title'));
  const allList = all.appendChild(make('div', 'gu-all-list'));
  const steps = make('ol', 'gu-steps');
  steps.append(...VOICE_STEPS.map((step) => make('li', '', step)));
  root.append(tryIt, refresh, choose, all, said,
    make('p', 'gu-note', 'To get a better free voice on an iPad or iPhone:'), steps);

  const pick = async (uri) => {
    stop();
    setChosenVoice(uri);
    draw();
    try {
      await store.setSetting('voice', uri);
      said.textContent = '';
    } catch {
      said.textContent = '⚠ Couldn\'t save the choice. It is used until the app closes.';
    }
  };

  /** Say a short sample with this one voice (not the chosen one), to hear it before choosing it. */
  const sample = (voice) => {
    stop();
    speechSynthesis.cancel();
    const line = new SpeechSynthesisUtterance('Hello! I could read your stories.');
    line.voice = voice;
    line.lang = voice.lang;
    speechSynthesis.speak(line);
  };

  function drawAll(voices, using) {
    // Every voice, nothing left out: English ones first, then the rest, so a voice with an odd or empty language still shows.
    const isEnglish = (voice) => (voice.lang || '').toLowerCase().startsWith('en');
    const english = voices.filter(isEnglish);
    const rest = voices.filter((voice) => !isEnglish(voice));
    allTitle.textContent = `Every voice on this device (${english.length} English, ${rest.length} other)`;
    const row = (voice) => {
      const line = make('div', `gu-all-voice${voice === using ? ' gu-all-using' : ''}`);
      const words = line.appendChild(make('div', 'gu-all-words'));
      words.append(make('span', 'gu-all-name', `${voice === using ? '✓ ' : ''}${voice.name}`), make('span', 'gu-all-detail', voiceDetails(voice)));
      if (scoreVoice(voice) > 0) {
        const tryOne = line.appendChild(button('pill plain-button gu-all-try', '▶', () => sample(voice)));
        tryOne.setAttribute('aria-label', `Try ${voice.name}`);
        line.append(button('pill plain-button gu-all-use', 'Use', () => pick(voice.voiceURI)));
      }
      return line;
    };
    allList.replaceChildren(
      ...(voices.length ? [] : [make('p', 'gu-note', 'This device gives the app no voices at all.')]),
      ...english.map(row),
      ...(rest.length ? [make('p', 'gu-note gu-all-other', 'Other languages:')] : []),
      ...rest.map(row),
    );
  }

  function draw() {
    const voices = canSpeak() ? speechSynthesis.getVoices() : [];
    const using = chooseVoice(voices);
    tryIt.disabled = !using;
    if (!using) {
      now.textContent = '⚠ No English voice was found on this device, so Read to me stays hidden.';
      now.className = 'gu-voice-now gu-warn';
    } else {
      now.textContent = `Read to me uses ${using.name}: ${isBetterVoice(using) ? '✓ a better voice.' : 'a basic voice, which can sound robotic.'}`;
      now.className = `gu-voice-now ${isBetterVoice(using) ? 'gu-yes' : ''}`;
    }
    drawAll(voices, using);
    const choices = voiceChoices(voices);
    choose.replaceChildren();
    if (choices.length < 2) return;
    const mine = chosenVoice();
    const option = (text, uri, pressed) => {
      const node = button('pill plain-button gu-voice-pick', text, () => pick(uri));
      node.setAttribute('aria-pressed', String(pressed));
      return node;
    };
    const kept = choices.some((voice) => voice.voiceURI === mine) ? mine : null; // a voice that has gone counts as no choice
    choose.append(
      make('p', 'gu-note', 'Choose a voice:'),
      option('The best one (automatic)', null, !kept),
      ...choices.map((voice) => option(voiceLabel(voice), voice.voiceURI, voice.voiceURI === kept)),
    );
  }
  // Some browsers list their voices a moment after the page opens, and a voice downloaded in Settings
  // can arrive later too: draw again each time the list changes, and on coming back to the app.
  if (canSpeak()) speechSynthesis.addEventListener?.('voiceschanged', () => { if (root.isConnected) draw(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && root.isConnected) draw(); });
  const read = () => store.getSetting('voice').then((uri) => { setChosenVoice(uri); draw(); }, () => draw());
  draw();
  read();
  return { read };
}
