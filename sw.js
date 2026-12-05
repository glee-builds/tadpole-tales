// sw.js: the service worker. It lets Tadpole Tales open without internet, and
// keeps the phone from mixing old and new files after an update.
//
// A service worker is a small script the phone keeps between the app and
// the internet. This one works like this:
//   - Online: always ask for the newest copy of each file (so an update
//     shows up right away, all at once), and save that copy.
//   - Offline: use the saved copy.
//   - When it's first installed, it saves every file in FILES, so the app
//     works offline even before it has been opened. (A word list that fails
//     to download doesn't stop the rest being saved.)
//
// When you add a file the app needs (a script, an image, a font), add it to
// FILES. tests/offline.test.js fails if one is missing.

const CACHE = 'tadpole-tales-v1';

// Every file the app needs, relative to this file. './' is the app itself.
const FILES = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'src/app.js',
  'src/ui.js',
  'src/typing.js',
  'src/book.js',
  'src/keyboard.js',
  'src/store.js',
  'src/sync.js',
  'src/synced.js',
  'src/grownup.js',
  'src/reading-voice.js',
  'src/reading.js',
  'src/finish.js',
  'src/voice.js',
  'src/sentences.js',
  'src/lessons.js',
  'src/lesson-screens.js',
  'src/lesson-screens.css',
  'src/teach.js',
  'src/teach-screens.js',
  'src/practice.js',
  'src/practice-screen.js',
  'src/kit.js',
  'src/kit-screen.js',
  'src/lesson-path.js',
  'src/lesson-path.css',
  'src/lessons-screen.js',
  'src/plan.js',
  'src/ownway.js',
  'src/polish.js',
  'src/polish-screen.js',
  'src/readaloud.js',
  'src/stickers.js',
  'src/scenes.js',
  'src/autopicture.js',
  'src/record.js',
  'src/stickers.css',
  'src/gifts.js',
  'src/gift-book.js',
  'src/gift-book.css',
  'data/known-words.txt',
  'data/common-words.txt',
  'data/extra-known.txt',
  'assets/apple-touch-icon.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/icon.svg',
  'assets/tadpole.svg',
  'assets/stories/snow-friend-1.svg',
  'assets/stories/snow-friend-2.svg',
  'assets/stories/snow-friend-3.svg',
  'assets/stories/pip-can-hop-1.svg',
  'assets/stories/pip-can-hop-2.svg',
  'assets/stories/pip-can-hop-3.svg',
  'assets/stories/lu-snow-day-1.svg',
  'assets/stories/lu-snow-day-2.svg',
  'assets/stories/lu-snow-day-3.svg',
  'assets/stories/tams-red-balloon-1.svg',
  'assets/stories/tams-red-balloon-2.svg',
  'assets/stories/tams-red-balloon-3.svg',
  'assets/stories/pip-and-the-stars-1.svg',
  'assets/stories/pip-and-the-stars-2.svg',
  'assets/stories/pip-and-the-stars-3.svg',
  'assets/stories/pip-and-the-stars-4.svg',
  'assets/stories/a-cake-for-mo-1.svg',
  'assets/stories/a-cake-for-mo-2.svg',
  'assets/stories/a-cake-for-mo-3.svg',
  'assets/stories/a-cake-for-mo-4.svg',
  'assets/stories/fig-and-the-apple-1.svg',
  'assets/stories/fig-and-the-apple-2.svg',
  'assets/stories/fig-and-the-apple-3.svg',
  'assets/stories/fig-and-the-apple-4.svg',
  'assets/stories/bos-little-boat-1.svg',
  'assets/stories/bos-little-boat-2.svg',
  'assets/stories/bos-little-boat-3.svg',
  'assets/stories/bos-little-boat-4.svg',
  'assets/stories/mos-party-cake-1.svg',
  'assets/stories/mos-party-cake-2.svg',
  'assets/stories/mos-party-cake-3.svg',
  'assets/stories/mos-party-cake-4.svg',
  'assets/stories/ollie-follows-the-smell-1.svg',
  'assets/stories/ollie-follows-the-smell-2.svg',
  'assets/stories/ollie-follows-the-smell-3.svg',
  'assets/stories/ollie-follows-the-smell-4.svg',
  'assets/stories/picnic-in-the-rain-1.svg',
  'assets/stories/picnic-in-the-rain-2.svg',
  'assets/stories/picnic-in-the-rain-3.svg',
  'assets/stories/picnic-in-the-rain-4.svg',
  'assets/stories/juno-sings-at-the-show-1.svg',
  'assets/stories/juno-sings-at-the-show-2.svg',
  'assets/stories/juno-sings-at-the-show-3.svg',
  'assets/stories/juno-sings-at-the-show-4.svg',
  'assets/stories/kit-zooms-home-1.svg',
  'assets/stories/kit-zooms-home-2.svg',
  'assets/stories/kit-zooms-home-3.svg',
  'assets/stories/tams-mystery-box-1.svg',
  'assets/stories/tams-mystery-box-2.svg',
  'assets/stories/tams-mystery-box-3.svg',
  'assets/stories/dots-rainy-day-1.svg',
  'assets/stories/dots-rainy-day-2.svg',
  'assets/stories/dots-rainy-day-3.svg',
  'assets/stories/kits-red-balloon-1.svg',
  'assets/stories/kits-red-balloon-2.svg',
  'assets/stories/kits-red-balloon-3.svg',
  'assets/stories/kits-red-balloon-4.svg',
  'assets/stories/olo-and-the-dark-1.svg',
  'assets/stories/olo-and-the-dark-2.svg',
  'assets/stories/olo-and-the-dark-3.svg',
  'assets/stories/olo-and-the-dark-4.svg',
  'assets/stories/bo-fig-and-the-apple-1.svg',
  'assets/stories/bo-fig-and-the-apple-2.svg',
  'assets/stories/bo-fig-and-the-apple-3.svg',
  'assets/stories/bo-fig-and-the-apple-4.svg',
  'assets/stories/nells-big-night-1.svg',
  'assets/stories/nells-big-night-2.svg',
  'assets/stories/nells-big-night-3.svg',
  'assets/stories/the-old-map-1.svg',
  'assets/stories/the-old-map-2.svg',
  'assets/stories/the-old-map-3.svg',
  'assets/stories/the-old-map-4.svg',
  'assets/stories/the-day-the-pond-froze-1.svg',
  'assets/stories/the-day-the-pond-froze-2.svg',
  'assets/stories/the-day-the-pond-froze-3.svg',
  'assets/stories/my-big-flight-1.svg',
  'assets/stories/my-big-flight-2.svg',
  'assets/stories/my-big-flight-3.svg',
  'assets/stories/a-letter-from-camp-1.svg',
  'assets/stories/a-letter-from-camp-2.svg',
  'assets/stories/a-letter-from-camp-3.svg',
  'assets/stories/mo-and-the-moon-1.svg',
  'assets/stories/mo-and-the-moon-2.svg',
  'assets/stories/mo-and-the-moon-3.svg',
  'assets/stories/mo-and-the-moon-4.svg',
  'data/stickers.json',
  'data/lessons.json',
  'data/examples.json',
  'data/story-cards.json',
  'assets/fonts/andika-latin-400-normal.woff2',
  'assets/fonts/andika-latin-700-normal.woff2',
];

// The word lists (data/*.txt): large, and the app works without them. A failed
// one must not cost the offline copy of everything else.
const isOptional = (file) => file.startsWith('data/') && file.endsWith('.txt');

// First install: save every file. `cache: 'reload'` skips the browser's own
// short-term copies, so the saved set is all from the same version. The app's
// own files are all-or-nothing (addAll); each word list is saved on its own and
// may fail (it is saved later, the first time the app asks for it online).
self.addEventListener('install', (event) => {
  const fresh = (file) => new Request(file, { cache: 'reload' });
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all([
        cache.addAll(FILES.filter((file) => !isOptional(file)).map(fresh)),
        ...FILES.filter(isOptional).map((file) => cache.add(fresh(file)).catch(() => {})),
      ]))
      .then(() => self.skipWaiting()),
  );
});

// Clear out saved files from any older version of this worker, and start
// looking after the app right away. Only this app's own caches: sibling apps
// share the web address (glee-builds.github.io) and so its cache storage.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names
        .filter((name) => name.startsWith('tadpole-tales-') && name !== CACHE)
        .map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

/** Ask the internet for the newest copy and save it; if that fails, use the saved copy. */
async function newestOrSaved(request) {
  const cache = await caches.open(CACHE);
  try {
    // `no-cache` checks with GitHub every time (a quick "has this changed?"),
    // instead of using a copy the browser kept for up to 10 minutes.
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(request, { ignoreSearch: true })
      // Opening the app itself (any address) offline: show the saved app.
      ?? (request.mode === 'navigate' ? await cache.match('index.html') : undefined);
    if (saved) return saved;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Only this app's own files. (The app makes no other requests anyway.)
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(newestOrSaved(request));
});
