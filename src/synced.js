// synced.js: what Tadpole Tales keeps the same on every device with the same sync code.
//
// Only the lesson path (which lessons are open and done, the `progress` setting)
// and the sticker book (the `gifts` setting). Never a book, its words or pictures,
// a Tell it recording, the author's name, or the device's own settings (voice, Tell it).
// The writer's stories stay on the device; backup files are still the way to move them.
//
// Putting two copies together keeps everything either one has (mergeProgress in
// src/lessons.js and mergeCollections in src/gifts.js, the same as a restore).
// `lastFinished` (the last book that opened a lesson) belongs to this device and
// is never sent.

import { createSync } from './sync.js';
import { getSetting, setSetting, onSettingSaved } from './store.js';
import { mergeProgress } from './lessons.js';
import { collectionOf, mergeCollections } from './gifts.js';

/** The part of the lesson progress that is sent: everything but lastFinished. */
export function sharedProgress(progress) {
  const { lastFinished, ...rest } = progress && typeof progress === 'object' ? progress : {};
  return rest;
}

/** What is sent, from the two settings. */
export const forSync = (progress, gifts) => ({ progress: sharedProgress(progress), gifts: collectionOf(gifts) });

/** Two copies put together; `a` (the saved copy) first, so its order wins. */
export function mergeSynced(a = {}, b = {}) {
  return {
    progress: sharedProgress(mergeProgress(sharedProgress(a.progress), sharedProgress(b.progress))),
    gifts: mergeCollections(a.gifts, b.gifts),
  };
}

const read = async () => forSync(await getSetting('progress'), await getSetting('gifts'));

/** Keep what came in, merged once more with the settings as they are now (a lesson may have finished meanwhile). */
async function write(data) {
  const progress = await getSetting('progress');
  const merged = mergeSynced(data, forSync(progress, await getSetting('gifts')));
  const keep = mergeProgress(merged.progress, {});
  if (progress?.lastFinished !== undefined) keep.lastFinished = progress.lastFinished;
  await setSetting('progress', keep);
  await setSetting('gifts', merged.gifts);
  for (const callback of arrived) callback();
}

const arrived = new Set();
/** Call `callback()` when progress from another device has been kept here (to draw the shelf again). */
export function onArrived(callback) {
  arrived.add(callback);
  return () => arrived.delete(callback);
}

export const sync = createSync({ app: 'tadpole-tales', key: 'tadpole-tales.sync', read, write, merge: mergeSynced });

// A change to the lessons or the sticker book is sent a few seconds later.
onSettingSaved((key) => { if (key === 'progress' || key === 'gifts') sync.soon(); });
