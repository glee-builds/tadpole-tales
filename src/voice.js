// voice.js: choosing the device's own built-in voice for "Read to me".
//
// Devices come with several voices, and the first one offered is often a
// flat, robotic one. pickVoice chooses the most natural English voice the
// device has. Only voices that live on the device are used, so nothing is
// sent over the internet. If there is none, pickVoice returns null and the
// app says nothing (it never falls back to the device default, which could
// be an online voice).
//
// A grown-up can choose one of the good voices on the grown-up page (the
// "voice" setting, a voiceURI). chooseVoice uses it while it is still on the
// device, and pickVoice's choice otherwise.

// How a voice is scored (scoreVoice). Little Pond uses the same rules, so a
// change here is copied there by hand.
//   - Only English voices stored on the device (localService not false). Others: -1.
//   - Novelty and old robotic voices (SKIP_NAMES, or an "eloquence" voiceURI): -1.
//   - US English 10, other English 5.
//   - Quality (TIERS), read from the name or the voiceURI; only the best tier
//     counts: premium +40, enhanced or natural +30, Siri +20.
//   - "compact" in the voiceURI or name -5: the small download every iPad
//     has, and the usual reason "Read to me" sounds robotic.
//   - A clear, friendly name (GOOD_NAMES) +15. It breaks ties within a tier,
//     but never lifts a compact voice over an enhanced one (15 - 5 < 30).
// So on an iPad: com.apple.voice.premium.en-US.Ava (65) > com.apple.voice.enhanced.en-US.Ava (55)
// > com.apple.ttsbundle.siri_Nicky_en-US_compact (40) > com.apple.voice.compact.en-US.Samantha (20).
const TIERS = [[/premium/i, 40], [/enhanced/i, 30], [/natural/i, 30], [/siri/i, 20]];
// Clear, friendly voices found on phones, tablets, and computers.
const GOOD_NAMES = /^(ava|samantha|allison|zoe|evan|susan|nicky|joelle|noelle|nathan|tom|karen|moira|tessa|daniel|serena|aria|jenny|michelle)\b/i;
// Novelty and old-style synthetic voices: never pick these.
const SKIP_NAMES = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|wobble|fred|good news|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|eloquence)\b/i;
// Apple keeps its older robotic voices (Eddy, Flo, Reed ...) under com.apple.eloquence.
const SKIP_URIS = /eloquence|novelty/i;
const COMPACT = /compact/i;

/** How good a voice is for reading to a child. Higher is better; below 0 means don't use it. */
export function scoreVoice(voice) {
  const name = voice.name || '';
  const uri = voice.voiceURI || '';
  const lang = (voice.lang || '').replace('_', '-').toLowerCase();
  if (!lang.startsWith('en')) return -1;
  if (voice.localService === false) return -1; // an online voice: would send the words away
  if (SKIP_NAMES.test(name) || SKIP_URIS.test(uri)) return -1;
  let score = lang === 'en-us' ? 10 : 5;
  const tier = TIERS.find(([pattern]) => pattern.test(name) || pattern.test(uri));
  if (tier) score += tier[1];
  if (GOOD_NAMES.test(name)) score += 15;
  if (COMPACT.test(uri) || COMPACT.test(name)) score -= 5; // the small, flatter version of a voice
  return score;
}

/** True for one of the larger, more natural voices: premium, enhanced, natural (and not compact), or Siri. */
export function isBetterVoice(voice) {
  const text = `${voice.name || ''} ${voice.voiceURI || ''}`;
  return /siri/i.test(text) || (/premium|enhanced|natural/i.test(text) && !COMPACT.test(text));
}

// Voices that were asked to speak and never started. Some iPads list a voice
// that gives no sound at all, so it is remembered (by voiceURI, in
// localStorage: a small list, not the writer's books) and pickVoice skips it
// from then on. A voice a grown-up chose is still used.
const SILENT_KEY = 'tadpole-tales.silentVoices';
const sessionSilent = new Set(); // also kept here, for when storage is off
export function silentVoices() {
  try { return new Set([...JSON.parse(localStorage.getItem(SILENT_KEY) || '[]'), ...sessionSilent]); } catch { return new Set(sessionSilent); }
}
export function markSilent(uri) {
  if (!uri) return;
  sessionSilent.add(uri);
  try { localStorage.setItem(SILENT_KEY, JSON.stringify([...silentVoices()])); } catch { /* storage is off: skipped until the app closes */ }
}
export const isSilent = (voice) => silentVoices().has(voice.voiceURI);

/** How long a line may take to start before its voice counts as silent. */
export const START_WAIT = 1200;

/** The best voice in a list (from speechSynthesis.getVoices()), or null if the device has none that is good enough (the app then says nothing). Silent voices are skipped, unless every voice is silent. */
export function pickVoice(voices) {
  const best = (skip) => {
    let found = null;
    let foundScore = 0;
    for (const voice of voices) {
      const score = scoreVoice(voice);
      if (score > foundScore && !(skip && isSilent(voice))) [found, foundScore] = [voice, score];
    }
    return found;
  };
  return best(true) ?? best(false);
}

/** The voices a grown-up may choose from: usable ones only, best first, each voiceURI once, at most `most`. */
export function voiceChoices(voices, most = 6) {
  const seen = new Set();
  return voices
    .filter((voice) => scoreVoice(voice) > 0)
    .sort((a, b) => scoreVoice(b) - scoreVoice(a))
    .filter((voice) => !seen.has(voice.voiceURI) && seen.add(voice.voiceURI))
    .slice(0, most);
}

let chosen = null; // the grown-up's chosen voiceURI, or null for "the best one"

/** Use this voiceURI from now on (null: the best one). The grown-up page also saves it. */
export function setChosenVoice(uri) { chosen = uri || null; }

/** The grown-up's chosen voiceURI, or null. */
export const chosenVoice = () => chosen;

/**
 * The voice to read with: the grown-up's choice if it is still on the device
 * and still usable, otherwise the best one (pickVoice), or null.
 */
export function chooseVoice(voices, uri = chosen) {
  const mine = uri ? voices.find((voice) => voice.voiceURI === uri) : null;
  return mine && scoreVoice(mine) > 0 ? mine : pickVoice(voices);
}

/** True if this device can read aloud. */
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

// Some browsers load their list of voices a moment after the page opens.
// Asking early means the list is ready by the first tap.
if (canSpeak()) window.speechSynthesis.getVoices();

// The saved choice is read once, early, so it is ready by the first tap.
// Only in a browser: store.js needs IndexedDB.
if (canSpeak() && typeof indexedDB !== 'undefined') {
  import('./store.js')
    .then((store) => store.getSetting('voice'))
    .then((uri) => { if (chosen === null) setChosenVoice(uri); }, () => {});
}

/**
 * True if this device has no English voice stored on it, so the app would
 * be silent. Voices can take a moment to load, so this waits up to 2 seconds.
 */
export async function voiceMissing() {
  if (!canSpeak()) return true;
  const synth = window.speechSynthesis;
  const found = () => chooseVoice(synth.getVoices()) !== null;
  if (found()) return false;
  await new Promise((resolve) => {
    synth.addEventListener?.('voiceschanged', resolve, { once: true });
    setTimeout(resolve, 2000);
  });
  return !found();
}
