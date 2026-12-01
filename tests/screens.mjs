// screens.mjs: open the app in a real browser and check it draws and works.
//
// It starts the app and opens each of its screens (the bookshelf, the page
// screen, the reading view, the finish step, the grown-up page) at a phone size
// and at two iPad sizes. It fails if a page doesn't draw, logs an error,
// scrolls sideways, or asks for anything from another site. It also taps the
// writer's keys and picture area with real touches, and checks that books save.
//
// Run it with:  node tests/screens.mjs
// It needs Google Chrome (GitHub's test computers have it) and nothing else.
// It is not a *.test.js file, so "node --test" doesn't run it.
//
// This file only says which checks run, and in what order. The checks are in tests/screens/:
//   lib.mjs                          the web server, Chrome, and the helpers every check shares
//   shelf-and-books.mjs              the bookshelf, making and finishing a book, reading, Read to me, Refresh
//   page-keyboard-pictures.mjs       the page screen: keyboard, pictures from the words; "Fix up your pictures": stickers, scenes, tray tabs; "every screen fits"
//   grownup-backup-security.mjs      saving, the grown-up page, backup, damaged books, the server lock, offline
//   finish-lessons.mjs               after the cover: hear your book, the self-check, the job, the kind message
//   page-fit.mjs                     the page screen fits in every mix of lesson row, Tell it, Ideas and put-back bar
//   tell-it.mjs                      Tell it: recording a page out loud, with a pretend microphone
//   polish.mjs                       the spelling check before the kind message
//   teach.mjs                        Watch Tadpole (I do) and Let's write together (we do), and the lesson files without them
//   kit.mjs                          the story kit book: the story cards, the pages made from them, planning only for the writer's parts, Need an idea?
//   lesson-path.mjs                  the shelf's Lessons row, the Lessons screen (every lesson, ✓ ★ 🔒), the Practice and Tadpole's books buttons and screens, a shelf that does not scroll, and opening lessons ahead on the grown-up page
//   own-book.mjs                     "✏️ My own book": straight to page 1, 🎨 Picture while writing, a Finish with no lesson steps
//   ownway.mjs                       lessons 20 to 24: Plan your own way (the story-part tiles), and Pick one thing to add at Finish
//   save-lesson-book.mjs             a lesson book is saved from Let's write together on: on the shelf before a word, back into the lesson, "Written with Tadpole" first when read
//   real-lessons.mjs                 the real lesson files on: a book made through the lesson card, the shelf with six books and Tadpole's books on their own screen, finish and Edit, the lesson row
//   reading-voice.mjs                the grown-up page's Reading voice: which voice, better or basic, Try the voice, choosing one, a voice that has gone
//   gifts.mjs                        sticker gifts: a gift at the kind message and at the end of a lesson's Together, the sticker book (#gifts), one gift per book, the shelf's Stickers button
// To find a check, look for its label below, then for the function it runs.

import { PHONE, TABLETS, page, problems, checked, checkScreen, checkWith, shutDown, withoutLessons } from './screens/lib.mjs';
import { tryBooks, tryNewer, tryFinish, tryBackFromFinish, tryReadAloud } from './screens/shelf-and-books.mjs';
import { tryKeyboard, tryStickers, tryScenes, tryFits, tryAutoPictures } from './screens/page-keyboard-pictures.mjs';
import { tryLessons, tryLessonPaths, tryLessonFits, tryPlanAfterLessons, tryNoLessons } from './screens/lessons.mjs';
import {
  trySaving, tryGrownup, tryBackup, tryHostile, tryServerLock, checkOffline, removeDownloads,
} from './screens/grownup-backup-security.mjs';
import {
  tryLessonSteps, tryLessonSkips, tryNotYet, tryCloseAtEachStep, tryOnePage, tryFinishNoLessons,
} from './screens/finish-lessons.mjs';
import { tryTellIt, tryTellItFits, tryDeviceCheckRecord } from './screens/tell-it.mjs';
import { tryPolish, tryPolishNoLists, tryPolishThrows } from './screens/polish.mjs';
import { tryPageFits } from './screens/page-fit.mjs';
import { tryLessonPath, tryLessonParts, tryPractice, tryShelfNoScroll, tryOpenLessonsAhead } from './screens/lesson-path.mjs';
import { tryLessonBook, tryShelfFits, tryFinishAndEdit, tryTapWithLessonRow } from './screens/real-lessons.mjs';
import { tryTeachSkips, tryTeachFits, tryTeachMissing } from './screens/teach.mjs';
import { tryKitBooks, tryKitFits } from './screens/kit.mjs';
import { tryOwnBook, tryLessonBookNoPicture, tryOwnBookNoLessons, tryOwnPictureFits } from './screens/own-book.mjs';
import { tryPlanChoose, tryPickFix } from './screens/ownway.mjs';
import { tryReadingVoice } from './screens/reading-voice.mjs';
import { trySaveLessonBook } from './screens/save-lesson-book.mjs';
import { tryGifts, tryLessonGift, tryStickersButton, tryGiftBookFits } from './screens/gifts.mjs';

try {
  await checkWith('Test server: nothing outside the repo', tryServerLock);
  await checkScreen('Home (phone)', '');
  await checkWith('Books: make a 3-page book, reload, finish, read it, Refresh saves first', withoutLessons(tryBooks));
  await checkWith('Every screen fits (phone)', withoutLessons(tryFits));
  await checkWith('Read to me: underlines in order, turns the page, Stop, hand-turn, no voice (phone)', tryReadAloud);
  await checkWith('Finish: title, fix up pictures, author name, cover from page 1, shelf, Edit, close mid-step (phone)', withoutLessons(tryFinish));
  await checkWith('Finish: back within a second of typing the title keeps it, even with no spare copy (phone)', withoutLessons(tryBackFromFinish));
  await checkWith('Finish with lessons: saved first, hear, tap a sentence, Do it, finish again, Not now, kind message (phone)', tryLessonSteps);
  await checkWith('Finish with lessons: every step skipped, no voice (phone)', tryLessonSkips);
  await checkWith('Finish with lessons: "I don\'t have one yet", Go back, Carry on, tap two pages (phone)', tryNotYet);
  await checkWith('Finish with lessons: close the app at each step, open again (phone)', tryCloseAtEachStep);
  await checkWith('Finish with lessons: a one-page book has no two-page check (phone)', tryOnePage);
  await checkWith('Finish with no lessons.json: as before lessons (phone)', tryFinishNoLessons);
  await checkWith('Polish: asked one word at a time, use it, Keep mine, Skip, close mid-way, names, no misspellings, 8 at most (phone)', tryPolish);
  await checkWith('Polish: word lists that can\'t load skip the step (phone)', tryPolishNoLists);
  await checkWith('Polish: a throw while choosing words skips the step (phone)', tryPolishThrows);
  await checkWith('Saving: save, reload, spare copies per book, saveNow waits, retry once, "not saved" mark, unreadable books', trySaving);
  await checkWith('A book from a newer version: shown with a note, never opened or changed', tryNewer);
  await checkWith('Damaged books: the good book still shows; page, reading and grown-up screens draw', tryHostile);
  await checkWith('Grown-up page: hold to open, every device check, delete a book, start over', tryGrownup);
  await checkWith('Grown-up page: Reading voice: better or basic, Try the voice, choose one, kept, gone falls back, none (phone)', tryReadingVoice);
  await checkWith('Backup: back up, start over, restore, restore again, broken file', tryBackup);
  await checkWith('Keyboard: type, tap to move the cursor, hold backspace, 300 fit (phone)', withoutLessons(tryKeyboard));
  await checkWith('Lessons: shelf, card, example and find, planning, close mid-planning, reminder and idea cards (phone)', tryLessons);
  await checkWith('Lessons: skip planning, five questions, sentence find, Skip, Tadpole\'s books grow (phone)', tryLessonPaths);
  await checkWith('Lessons: every lesson screen fits (phone)', tryLessonFits);
  await checkWith('After the last lesson: pick a lesson (card, planning) or None (planning) (phone)', tryPlanAfterLessons);
  await checkWith('Lessons screen: the shelf\'s one Lessons row opens it; every lesson, ✓ open, ★ next, 🔒 wiggles, cards open and come back (phone)', tryLessonPath);
  await checkWith('Lesson parts: 🐸 Learn and ✏️ Story pads, Learn ✓ then Story ★, "Write your story" goes straight to the story cards (phone)', tryLessonParts);
  await checkWith('Practice pond: opens with a done story, Which one, Find it, an earlier lesson, a sticker once, back to the pond; the shelf\'s Practice button and its number (phone)', tryPractice);
  await checkWith('Shelf: no scrolling with no books or 4 books (375x667)', tryShelfNoScroll);
  await checkWith('Grown-up page: open the next lesson, open all lessons, the Lessons screen follows (phone)', tryOpenLessonsAhead);
  await checkWith('No lesson files: no card, no planning, no Lessons row or screen, no errors (phone)', tryNoLessons);
  await checkWith('I do, we do: Skip on each step, from the Lessons screen ends with Done, an unknown step shows the card (phone)', tryTeachSkips);
  await checkWith('I do, we do: every lesson\'s pages and every part fit, with the real wording (phone)', tryTeachFits);
  await checkWith('Lesson files without I do and we do: the card as before (phone)', tryTeachMissing);
  await checkWith('Saving a lesson book: nothing done leaves none; Let\'s write together saves it, shelf, reload, back to the story cards, Finish, "Written with Tadpole" first (375x667)', trySaveLessonBook);
  await checkWith('Pictures from words: made on leaving a page, follow new words, every page at Finish, cover, never over the writer\'s (phone)', tryAutoPictures);
  await checkWith('Fix up your pictures: no Picture mode on the page, add, drag, two-tap move, bigger, remove, 12 limit, save, reorder pages, Prev/Next (phone)', tryStickers);
  await checkWith('Scenes and tray tabs: pick a scene, shelf cover, page screen, reading view, No scene (phone)', tryScenes);
  await checkWith('Story kit: cards, Surprise me, back keeps picks, pages with prompt, cards and picture, planning only for own parts, Need an idea? (phone)', tryKitBooks);
  await checkWith('Story kit: the story cards and every kit page fit, for every kit lesson (phone)', tryKitFits);
  await checkWith('Plan your own way: the seven tiles, plan two out of order, change one, back, Start writing, Ideas, plan nothing (phone)', tryPlanChoose);
  await checkWith('Pick one thing to add: hear first, every earlier move, its job, back, Add it, Finish again, Not this time (phone)', tryPickFix);
  await checkWith('Tell it: switch, record, stop, limit, play, again, microphone off, delete with page and book, not in backups, refused, no recorder (phone)', tryTellIt);
  await checkWith('Device check: Record 3 seconds and Play it back use Tell it\'s own recorder, microphone off at once (phone)', tryDeviceCheckRecord);
  await checkWith('Tell it fits: keys never move; full page, put-back bar, lesson row (phone)', tryTellItFits);
  await checkWith('Page screen fits in every mix: lesson row, Tell it, Ideas, put-back bar, full page (phone)', () => tryPageFits('phone'));
  await checkWith('My own book: the shelf fits with both buttons, straight to page 1, 🎨 Picture, Done, Finish with no lesson steps or progress (375x667)', tryOwnBook);
  await checkWith('My own book: a lesson book has no 🎨 Picture (phone)', tryLessonBookNoPicture);
  await checkWith('My own book: without lesson files the one button makes it (phone)', tryOwnBookNoLessons);
  await checkWith('My own book: the page and its picture fit, 12 stickers and none (phone)', tryOwnPictureFits);
  await checkWith('Real lessons: make a 3-page book through the lesson card and planning, reload, shelf, read, Refresh (phone)', tryLessonBook);
  await checkWith('Real lessons: six books on the shelf (it scrolls inside its list), Tadpole\'s books on the Lessons screen (375x667)', tryShelfFits);
  await checkWith('Real lessons: finish with author name and cover, Edit, close mid-title, reopen: nothing lost (phone)', tryFinishAndEdit);
  await checkWith('Real lessons: tap the writing area with the lesson row showing moves the cursor (phone)', tryTapWithLessonRow);
  await checkWith('Sticker gifts: finish a book, open the gift, Add to my sticker book, its page and the covers, finish again gives none, Done keeps an unopened gift (375x667)', tryGifts);
  await checkWith('Sticker gifts: the lesson part gives one at the end of Let\'s write together, once per lesson, kept without leaving the lesson (375x667)', tryLessonGift);
  await checkWith('Sticker gifts: the shelf\'s 📒 Stickers button, a long author name, an empty book (375x667)', tryStickersButton);
  await checkWith('Sticker book: every page fits, empty, half full, full with shiny and rainbow (375x667)', tryGiftBookFits);
  for (const [tablet, size] of Object.entries(TABLETS)) {
    await page('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor: 2, mobile: true });
    await checkScreen(`Home (${tablet})`, '');
    await checkWith(`Keyboard (${tablet})`, withoutLessons(tryKeyboard));
    await checkWith(`Fix up your pictures (${tablet})`, tryStickers);
    await checkWith(`Pictures from words (${tablet})`, tryAutoPictures);
    await checkWith(`Scenes and tray tabs (${tablet})`, tryScenes);
    await checkWith(`Every screen fits (${tablet})`, withoutLessons(tryFits));
    await checkWith(`Tell it fits (${tablet})`, tryTellItFits);
    await checkWith(`Page screen fits in every mix (${tablet})`, () => tryPageFits(tablet));
    await checkWith(`Finish (${tablet})`, withoutLessons(tryFinish));
    await checkWith(`Lesson screens fit (${tablet})`, tryLessonFits);
    await checkWith(`I do, we do fit (${tablet})`, tryTeachFits);
    await checkWith(`Story kit fits (${tablet})`, tryKitFits);
    await checkWith(`Plan your own way (${tablet})`, tryPlanChoose);
    await checkWith(`Pick one thing to add (${tablet})`, tryPickFix);
    await checkWith(`Lessons screen (${tablet})`, tryLessonPath);
    await checkWith(`Lesson parts (${tablet})`, tryLessonParts);
    await checkWith(`Practice pond (${tablet})`, tryPractice);
    await checkWith(`Shelf: no scrolling with no books or 4 books (${tablet})`, tryShelfNoScroll);
    await checkWith(`Finish with lessons (${tablet})`, tryLessonSteps);
    await checkWith(`Finish with lessons: two pages, not yet (${tablet})`, tryNotYet);
    await checkWith(`Polish (${tablet})`, tryPolish);
    await checkWith(`My own book (${tablet})`, tryOwnBook);
    await checkWith(`My own book fits (${tablet})`, tryOwnPictureFits);
    await checkWith(`Sticker gifts (${tablet})`, tryGifts);
    await checkWith(`Sticker gifts: the lesson part (${tablet})`, tryLessonGift);
    await checkWith(`Sticker gifts: the Stickers button (${tablet})`, tryStickersButton);
    await checkWith(`Sticker book fits (${tablet})`, tryGiftBookFits);
  }
  await checkOffline(); // last: it stops the server
} catch (error) {
  problems.push(`stopped early: ${String(error.message).split('\n')[0]}`);
} finally {
  removeDownloads();
  await shutDown();
}

if (problems.length) {
  console.error(`\n${problems.length} of ${checked} screens have a problem:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`\nAll ${checked} checks pass: screens draw, fit, log no errors, and the writer's keys, pictures and saving work.`);
process.exit(0); // Chrome's helper programs can hold the script open for minutes after it has finished
