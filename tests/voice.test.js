// Tests for src/voice.js. Run all tests with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickVoice, scoreVoice, isBetterVoice, voiceChoices, chooseVoice } from '../src/voice.js';

const voice = (name, lang = 'en-US', extra = {}) => ({ name, lang, localService: true, voiceURI: name, ...extra });
const apple = (name, lang, uri) => voice(name, lang, { voiceURI: uri });

// What an iPad's Safari lists before any voice is downloaded (shortened): the compact
// voices, Apple's novelty and older robotic voices, and voices in other languages.
const IPAD_AS_BOUGHT = [
  apple('Albert', 'en-US', 'com.apple.speech.synthesis.voice.Albert'),
  apple('Bad News', 'en-US', 'com.apple.speech.synthesis.voice.BadNews'),
  apple('Fred', 'en-US', 'com.apple.speech.synthesis.voice.Fred'),
  apple('Zarvox', 'en-US', 'com.apple.speech.synthesis.voice.Zarvox'),
  apple('Eddy (English (US))', 'en-US', 'com.apple.eloquence.en-US.Eddy'),
  apple('Rocko (English (UK))', 'en-GB', 'com.apple.eloquence.en-GB.Rocko'),
  apple('Daniel', 'en-GB', 'com.apple.voice.compact.en-GB.Daniel'),
  apple('Karen', 'en-AU', 'com.apple.voice.compact.en-AU.Karen'),
  apple('Moira', 'en-IE', 'com.apple.voice.compact.en-IE.Moira'),
  apple('Rishi', 'en-IN', 'com.apple.voice.compact.en-IN.Rishi'),
  apple('Samantha', 'en-US', 'com.apple.voice.compact.en-US.Samantha'),
  apple('Amélie', 'fr-CA', 'com.apple.voice.compact.fr-CA.Amelie'),
  apple('Mónica', 'es-ES', 'com.apple.voice.compact.es-ES.Monica'),
];
// The same iPad after a grown-up downloads Ava (Enhanced) and Zoe (Premium) in Settings.
const IPAD_WITH_DOWNLOADS = [
  ...IPAD_AS_BOUGHT,
  apple('Ava (Enhanced)', 'en-US', 'com.apple.voice.enhanced.en-US.Ava'),
  apple('Zoe (Premium)', 'en-US', 'com.apple.voice.premium.en-US.Zoe'),
];
// Chrome on a Mac: voiceURI is the name, and Google's voices are online (localService false).
const MAC_CHROME = [
  voice('Fred'), voice('Samantha'), voice('Daniel', 'en-GB'), voice('Ava (Premium)'), voice('Evan (Enhanced)'),
  voice('Google US English', 'en-US', { localService: false }),
  voice('Google UK English Female', 'en-GB', { localService: false }),
];

test('a premium or enhanced voice beats the plain one', () => {
  const voices = [voice('Samantha'), voice('Fred'), voice('Ava (Premium)'), voice('Samantha (Enhanced)')];
  assert.equal(pickVoice(voices).name, 'Ava (Premium)');
  assert.equal(pickVoice(voices.slice(0, 2)).name, 'Samantha');
});

test('novelty and old robotic voices are never picked', () => {
  for (const name of ['Fred', 'Zarvox', 'Bad News', 'Eddy (English (US))', 'Grandma (English (US))', 'Trinoids']) {
    assert.ok(scoreVoice(voice(name)) < 0, name);
  }
  assert.equal(pickVoice([voice('Fred'), voice('Zarvox')]), null); // nothing good: say nothing
});

test('only English voices that live on the device are used', () => {
  assert.ok(scoreVoice(voice('Amelie', 'fr-FR')) < 0);
  assert.ok(scoreVoice(voice('Online English', 'en-US', { localService: false })) < 0); // would send words over the internet
  assert.ok(scoreVoice(voice('Daniel', 'en-GB')) > 0);
  assert.ok(scoreVoice(voice('Samantha', 'en_US')) > 0); // some devices write the language with _
});

test('US English is preferred over other English, and the compact version of a voice loses to the full one', () => {
  assert.equal(pickVoice([voice('Daniel', 'en-GB'), voice('Samantha', 'en-US')]).name, 'Samantha');
  const compact = voice('Samantha', 'en-US', { voiceURI: 'com.apple.voice.compact.en-US.Samantha' });
  const full = voice('Samantha', 'en-US', { voiceURI: 'com.apple.voice.enhanced.en-US.Samantha' });
  assert.equal(pickVoice([compact, full]), full);
});

test('no voices at all gives null', () => {
  assert.equal(pickVoice([]), null);
});

test('an iPad as bought reads with compact Samantha, and calls it a basic voice', () => {
  const picked = pickVoice(IPAD_AS_BOUGHT);
  assert.equal(picked.voiceURI, 'com.apple.voice.compact.en-US.Samantha');
  assert.equal(isBetterVoice(picked), false);
  // Apple's older robotic voices are caught by their voiceURI too, even with a name not on the skip list.
  assert.ok(scoreVoice(apple('Newname', 'en-US', 'com.apple.eloquence.en-US.Newname')) < 0);
});

test('on iOS, premium beats enhanced beats Siri beats compact, whatever the name', () => {
  const ladder = [
    apple('Zoe', 'en-US', 'com.apple.voice.premium.en-US.Zoe'),
    apple('Ava', 'en-US', 'com.apple.voice.enhanced.en-US.Ava'),
    apple('Nicky', 'en-US', 'com.apple.ttsbundle.siri_Nicky_en-US_compact'),
    apple('Samantha', 'en-US', 'com.apple.voice.compact.en-US.Samantha'),
  ];
  const scores = ladder.map(scoreVoice);
  assert.deepEqual([...scores].sort((a, b) => b - a), scores, `scores ${scores}`);
  assert.ok(scores.every((s, i) => i === 0 || s < scores[i - 1]), 'no ties');
  // An enhanced voice with a name not on the friendly list still beats a friendly compact one.
  assert.ok(scoreVoice(apple('Rishi', 'en-IN', 'com.apple.voice.enhanced.en-IN.Rishi')) > scoreVoice(ladder[3]));
  assert.deepEqual(ladder.map(isBetterVoice), [true, true, true, false]);
});

test('after downloading in Settings, the iPad reads with the premium voice', () => {
  assert.equal(pickVoice(IPAD_WITH_DOWNLOADS).voiceURI, 'com.apple.voice.premium.en-US.Zoe');
  assert.equal(pickVoice(IPAD_WITH_DOWNLOADS.filter((v) => !/Zoe/.test(v.name))).voiceURI, 'com.apple.voice.enhanced.en-US.Ava');
});

test('Chrome on a Mac: a premium voice, never an online Google voice', () => {
  assert.equal(pickVoice(MAC_CHROME).name, 'Ava (Premium)');
  assert.equal(pickVoice(MAC_CHROME.filter((v) => v.localService === false)), null);
  assert.equal(isBetterVoice(voice('Evan (Enhanced)')), true);
  assert.equal(isBetterVoice(voice('Samantha')), false);
});

test('the voices offered to a grown-up: usable ones only, best first, each once, at most 6', () => {
  const offered = voiceChoices([...IPAD_WITH_DOWNLOADS, apple('Zoe (Premium)', 'en-US', 'com.apple.voice.premium.en-US.Zoe')]);
  assert.deepEqual(offered.map((v) => v.name), ['Zoe (Premium)', 'Ava (Enhanced)', 'Samantha', 'Daniel', 'Karen', 'Moira']);
  assert.ok(offered.every((v) => scoreVoice(v) > 0));
  assert.deepEqual(voiceChoices(MAC_CHROME).map((v) => v.name), ['Ava (Premium)', 'Evan (Enhanced)', 'Samantha', 'Daniel']);
  assert.deepEqual(voiceChoices([voice('Fred')]), []);
});

test('chooseVoice keeps the grown-up\'s voice while it is usable, and otherwise picks the best', () => {
  const daniel = 'com.apple.voice.compact.en-GB.Daniel';
  assert.equal(chooseVoice(IPAD_WITH_DOWNLOADS, daniel).voiceURI, daniel);
  assert.equal(chooseVoice(IPAD_WITH_DOWNLOADS, 'com.apple.voice.premium.en-GB.Gone').name, 'Zoe (Premium)'); // removed from the device
  assert.equal(chooseVoice(IPAD_WITH_DOWNLOADS, 'com.apple.speech.synthesis.voice.Fred').name, 'Zoe (Premium)'); // never a novelty voice
  assert.equal(chooseVoice(MAC_CHROME, 'Google US English').name, 'Ava (Premium)'); // never an online voice
  assert.equal(chooseVoice(MAC_CHROME, null).name, 'Ava (Premium)');
  assert.equal(chooseVoice([], daniel), null);
});

test('pickVoice skips a voice marked silent, but uses it if nothing else is left', async () => {
  const { markSilent } = await import('../src/voice.js');
  const ava = { name: 'Ava (Premium)', lang: 'en-US', localService: true, voiceURI: 'pick-silent-ava' };
  const sam = { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'pick-silent-sam' };
  assert.equal(pickVoice([ava, sam]), ava);
  markSilent(ava.voiceURI);
  assert.equal(pickVoice([ava, sam]), sam);
  assert.equal(pickVoice([ava]), ava); // every voice silent: still try the best one
  assert.equal(chooseVoice([ava, sam], ava.voiceURI), ava); // a grown-up's choice is kept
});

test('voiceKind and voiceDetails describe each voice in the full list', async () => {
  const { voiceKind, voiceDetails } = await import('../src/reading-voice.js');
  const premium = { name: 'Ava (Premium)', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.premium.en-US.Ava' };
  const enhanced = { name: 'Zoe', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.enhanced.en-US.Zoe' };
  const compact = { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Samantha', default: true };
  const online = { name: 'Online English', lang: 'en-GB', localService: false, voiceURI: 'online' };
  const fred = { name: 'Fred', lang: 'en-US', localService: true, voiceURI: 'com.apple.speech.synthesis.voice.Fred' };
  const french = { name: 'Thomas', lang: 'fr-FR', localService: true, voiceURI: 'com.apple.voice.compact.fr-FR.Thomas' };
  assert.equal(voiceKind(premium), 'Premium');
  assert.equal(voiceKind(enhanced), 'Enhanced');
  assert.equal(voiceKind(compact), 'Compact');
  assert.equal(voiceDetails(premium), 'en-US · Premium');
  assert.equal(voiceDetails(compact), 'en-US · Compact · device default');
  assert.equal(voiceDetails(online), 'en-GB · online: never used');
  assert.equal(voiceDetails(fred), 'en-US · a novelty voice: never used');
  assert.equal(voiceDetails(french), 'fr-FR · Compact · not English');
  const { markSilent } = await import('../src/voice.js');
  const quiet = { name: 'Nathan', lang: 'en-US', localService: true, voiceURI: 'details-silent-nathan' };
  markSilent(quiet.voiceURI);
  assert.equal(voiceDetails(quiet), 'en-US · gave no sound here: skipped by automatic');
});
