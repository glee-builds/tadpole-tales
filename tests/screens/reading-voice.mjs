// reading-voice.mjs: the grown-up page's "Reading voice" section, with a pretend iPad voice list.

import { page, open, evaluate, waitFor, tapOn, shot, PHONE, STORE } from './lib.mjs';

// An iPad's voices after Ava (Enhanced) is downloaded, with a novelty voice and an online one
// that must never be offered. The "voices" key in sessionStorage (kept across a reload) says which
// are listed, so a voice can "disappear".
const FAKE_IPAD = `(() => {
  const all = {
    samantha: { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.compact.en-US.Samantha' },
    ava: { name: 'Ava (Enhanced)', lang: 'en-US', localService: true, voiceURI: 'com.apple.voice.enhanced.en-US.Ava' },
    daniel: { name: 'Daniel', lang: 'en-GB', localService: true, voiceURI: 'com.apple.voice.compact.en-GB.Daniel' },
    fred: { name: 'Fred', lang: 'en-US', localService: true, voiceURI: 'com.apple.speech.synthesis.voice.Fred' },
    online: { name: 'Online English', lang: 'en-US', localService: false, voiceURI: 'online' },
  };
  let kept = null;
  try { kept = sessionStorage.getItem('voices'); } catch { /* about:blank has no storage */ }
  const keep = (kept || 'samantha ava daniel fred online').split(' ');
  window.__spoken = [];
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  let timer = 0;
  const synth = {
    getVoices: () => keep.map((key) => all[key]),
    cancel() { clearTimeout(timer); },
    speak(u) { window.__spoken.push({ text: u.text, voice: u.voice?.name, rate: u.rate, pitch: u.pitch }); timer = setTimeout(() => u.onend?.(), 100); },
    addEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
})()`;

const NOW = '(document.querySelector(".gu-voice-now")?.textContent ?? "")';
const PICKS = `[...document.querySelectorAll('.gu-voice-pick')].map((b) => (b.getAttribute('aria-pressed') === 'true' ? '* ' : '') + b.textContent)`;
const pickIndex = (text) => evaluate(`[...document.querySelectorAll('.gu-voice-pick')].findIndex((b) => b.textContent.startsWith(${JSON.stringify(text)}))`);

/** Which voice is used and how good it is; Try the voice; choosing one is saved; a voice that has gone falls back to the best. */
export async function tryReadingVoice() {
  await page('Emulation.setDeviceMetricsOverride', { ...PHONE, deviceScaleFactor: 2, mobile: true });
  // Headless Chrome may have no voice at all: the section still draws and says so.
  if (!await open('#grown-ups', NOW)) return 'the Reading voice section did not draw';
  await evaluate(`(async () => { ${STORE} await store.startOver(); sessionStorage.clear(); })()`);

  const { identifier } = await page('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_IPAD });
  try {
    if (!await open('#grown-ups', `${NOW}.includes('Ava')`)) return `with an enhanced voice the page says "${await evaluate(NOW)}"`;
    if (!(await evaluate(NOW)).includes('better voice')) return `Ava (Enhanced) is not called a better voice: "${await evaluate(NOW)}"`;
    const picks = await evaluate(PICKS);
    const want = ['* The best one (automatic)', 'Ava (Enhanced) · better voice', 'Samantha · basic voice', 'Daniel · basic voice'];
    if (JSON.stringify(picks) !== JSON.stringify(want)) return `the voices offered are ${JSON.stringify(picks)}`;
    const tall = await evaluate(`Math.min(...[...document.querySelectorAll('.gu-voice-pick, .grownups .plain-button')].filter((b) => b.offsetParent).map((b) => b.getBoundingClientRect().height))`);
    if (tall < 48) return `a voice button is only ${tall}px tall`;
    await shot('grownup-voice', PHONE.width);

    // Every voice on this device: all five English voices listed, the online and novelty ones without buttons.
    await evaluate(`document.querySelector('.gu-all-voices').open = true`);
    const rows = await evaluate(`[...document.querySelectorAll('.gu-all-voice')].map((row) => row.querySelector('.gu-all-name').textContent + ' | ' + row.querySelector('.gu-all-detail').textContent + ' | ' + row.querySelectorAll('button').length)`);
    const wantRows = ['Samantha | en-US · Compact | 2', '✓ Ava (Enhanced) | en-US · Enhanced | 2', 'Daniel | en-GB · Compact | 2', 'Fred | en-US · a novelty voice: never used | 0', 'Online English | en-US · online: never used | 0'];
    if (JSON.stringify(rows) !== JSON.stringify(wantRows)) return `the full voice list is ${JSON.stringify(rows)}`;
    const small = await evaluate(`Math.min(...[...document.querySelectorAll('.gu-all-voice button, .gu-all-title')].map((b) => b.getBoundingClientRect().height))`);
    if (small < 48) return `a button in the full voice list is only ${small}px tall`;
    await shot('grownup-voice-all', PHONE.width);
    await evaluate('window.__spoken.length = 0');
    await tapOn('.gu-all-try', 2); // Daniel's ▶: a sample in that voice, nothing chosen
    if (!await waitFor(`window.__spoken[0]?.voice === 'Daniel'`, 2)) return `▶ did not try Daniel: ${JSON.stringify(await evaluate('window.__spoken'))}`;
    if (!(await evaluate(NOW)).includes('Ava')) return 'trying a voice changed the voice in use';
    await tapOn('.gu-all-use', 2); // Use Daniel
    if (!await waitFor(`${NOW}.includes('Daniel')`, 2)) return `Use did not choose Daniel: "${await evaluate(NOW)}"`;
    await tapOn('.gu-voice-pick', 0); // back to the best one
    if (!await waitFor(`${NOW}.includes('Ava')`, 2)) return 'The best one did not go back to Ava';
    await evaluate(`document.querySelector('.gu-all-voices').open = false`);
    await evaluate('window.__spoken.length = 0');

    // Try the voice: reads the sample, warmly, with the voice in use.
    await tapOn('.grownups .plain-button'); // the first button on the page: 🔊 Try the voice
    if (!await waitFor('window.__spoken.length >= 2', 3)) return 'Try the voice did not read the sample';
    const first = await evaluate('window.__spoken[0]');
    if (first.voice !== 'Ava (Enhanced)' || first.rate > 0.9 || first.pitch < 1) return `Try the voice spoke with ${JSON.stringify(first)}`;
    if (!await waitFor(`[...document.querySelectorAll('.grownups .plain-button')][0].textContent === '🔊 Try the voice'`, 3)) return 'the button did not come back after the sample';

    // Choose Samantha: saved, and kept after the app is opened again.
    await tapOn('.gu-voice-pick', await pickIndex('Samantha'));
    if (!await waitFor(`${NOW}.includes('Samantha') && ${NOW}.includes('basic voice')`, 2)) return `after choosing Samantha the page says "${await evaluate(NOW)}"`;
    if (!await open('#grown-ups', `document.querySelector('.gu-voice-pick[aria-pressed="true"]')?.textContent.startsWith('Samantha')`)) return `Samantha was not kept: ${JSON.stringify(await evaluate(PICKS))}`;
    await evaluate('window.__spoken.length = 0');
    await tapOn('.grownups .plain-button');
    if (!await waitFor(`window.__spoken[0]?.voice === 'Samantha'`, 3)) return 'Read to me did not use the chosen voice';

    // Samantha is deleted in Settings: back to the best one, with nothing saved changed by hand.
    await evaluate(`sessionStorage.setItem('voices', 'ava daniel fred online')`);
    if (!await open('#grown-ups', `${NOW}.includes('Ava')`)) return `with the chosen voice gone the page says "${await evaluate(NOW)}"`;
    if (!(await evaluate(PICKS))[0].startsWith('* ')) return 'with the chosen voice gone, "The best one" is not marked';

    // Only novelty and online voices: none found.
    await evaluate(`sessionStorage.setItem('voices', 'fred online')`);
    if (!await open('#grown-ups', `${NOW}.includes('No English voice')`)) return `with no usable voice the page says "${await evaluate(NOW)}"`;
    if (!await evaluate(`[...document.querySelectorAll('.grownups .plain-button')][0].disabled`)) return 'Try the voice works with no usable voice';
  } finally {
    await page('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    await evaluate(`(async () => { ${STORE} await store.startOver(); sessionStorage.clear(); })()`).catch(() => {});
  }
  return '';
}
