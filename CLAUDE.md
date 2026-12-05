# tadpole-tales: working rules for Claude Code

Shared rules for all coding projects are in `../CLAUDE.md`, and they apply here. This file adds this project's rules. The full decision history is in `docs/decisions.md`; when a decision changes, update that file and note why.

## Workflow

- **Never commit directly to `main`.** The first commit was the only exception. All work goes on a branch and reaches `main` through a pull request.
- **Claude merges its own pull requests once the GitHub checks pass.** The owner reviews afterwards. If a check fails, fix it on the same branch; never merge a red pull request.
- **`main` is protected on GitHub:** a pull request with the passing `test` check is required, and force-pushing is not allowed.
- One pull request does one thing.
- This repo is public. Write "the writer", never a name, age, grade, or pronoun, in files, commit messages, branch names, and pull requests. Before pushing, scan with `grep -rn -w -i -E "he|him|his|she|her|son|daughter|year-old" . --exclude-dir=.git --exclude-dir=data --exclude-dir=tools '--exclude=*.txt'`. It skips the word lists (`data/*.txt`, `tools/`) because they naturally hold ordinary English words like "her" and "son".
- The planning brief lives in `../_briefs/tadpole-tales/` and is never copied into this repo.

## Locked decisions

- **Code:** plain HTML, CSS, and JavaScript ES modules. No framework, no build step, no npm packages.
- **Repo:** public, named `tadpole-tales`. Writers see "Tadpole Tales".
- **Hosting:** GitHub Pages from the root of `main`. Installable to the home screen; works offline.
- **Data:** books are kept in IndexedDB on the device. One writer, no accounts. The only network request is optional sync (`src/synced.js`, `src/sync.js`; off until a grown-up turns it on on the grown-up page; approved 2026-12-05): the lesson path and the sticker book go to the family's own sync service (a Cloudflare Worker in the private `pond-sync` repo, also in `connect-src` in `index.html`), keyed by a four-word code. Books, their words, recordings and the author's name never leave the device. `mergeSynced` puts two devices' copies together with `mergeProgress` and `mergeCollections`, so nothing is lost.
- **Testing:** Node's built-in test runner (`node --test`).
- **Devices:** a phone, and an older iPad mini (7.9-inch). The app must run on Safari 15.4. Nothing newer in CSS or JavaScript without a fallback.
- **Always light:** the app does not follow the device's dark mode.
- **Writing:** the writer makes up the story and writes the words themself. Spelling never interrupts writing. Offering spelling corrections is only ever at the end of a book.
- **No grammar:** grammar and punctuation are never taught, checked, or corrected.
- **No AI** in the app for now.
- **Lesson parts:** each lesson has two parts: Part 1 🐸 Learn (Watch Tadpole, Let's write together) and Part 2 ✏️ Your story (the lesson's book), shown as two pads on each Lessons tile and on the lesson card (`lessonParts` in `src/lessons.js`). With Learn done, a new book goes straight to the story.
- **Practice pond:** its own screen ('#practice', from "🔁 Practice" beside the shelf's Lessons row, next to "🐸 Books" for Tadpole's books, '#library'), a practice for each lesson whose story is done (`src/practice.js`, `src/practice-screen.js`): Which one? (Before or After), Find it, and an earlier lesson's Which one? Never right or wrong.
- **Sticker gifts:** three kinds, each a new sticker for the sticker book (`src/gifts.js`, the `gifts` setting, in backups). The lesson part: the first time a lesson's "Let's write together" reaches its end, one gift per lesson (`lessons`). The story: the first time a book reaches Finish's kind message, one gift per book (`books`). Practice: the first finish of each lesson's practice (`practice`). Never during writing, and no counts of books, streaks or points. Collected stickers are only for looking at.
- **Pictures:** stickers only. No freehand drawing. Writing comes first: a page's picture is made from its words when the writer leaves the page (`src/autopicture.js`), and in a lesson book changed by hand only at the end, in Finish's "Fix up your pictures". The writer's own book ("✏️ My own book", `own: true`, no lesson) can also change a page's picture while writing, with "🎨 Picture".

## Design rules

Kids' app rules in `../CLAUDE.md` apply, with three exceptions for this project:

1. **Letter keys are 48px tall but narrower than 48px.** Ten letters cannot be 48px wide on a phone. Keys are as wide as the phone allows (about 34px).
2. **Books are kept in IndexedDB, not `localStorage`.** Books can be large and must not be lost. (A spare copy of the page being typed may sit in `localStorage`.)
3. **Backup and restore use the device's own file screens, on the grown-up page only.**

This project also adds:

- **No text field on writer screens.** No `<input>`, `<textarea>`, or `contenteditable` on any screen the writer uses. The app draws the writing area and keeps the text and cursor itself, with its own on-screen keyboard. This keeps the system keyboard, autocorrect, and paste bubble away.
- Every screen fits a 375 x 667 phone with no scrolling. If room is short, shrink the picture, never the keys.
- No text the writer must read for a game to work, but short on-screen words are fine.

## Repo layout

```
index.html               the one page: the bookshelf's markup (with its 📒 Stickers button); app.js fills it in; links styles.css and the src/*.css files
styles.css               all the app's styles except the picture area
sw.js                    the service worker: lets the app open offline; lists every file to save (FILES)
manifest.webmanifest     the home-screen install settings (name, icons, portrait)
assets/                  the tadpole, the app icon and its PNGs (made with headless Chrome), the font files; stories/: drawn pictures for Tadpole's example pages
data/stickers.json       the sticker list: id, group, label, the device's own emoji, and words (the page words that pick it for an automatic picture)
data/lessons.json        the lesson wording: lessons, planning questions, self-check and kind messages, each lesson's story kit and spiral (read by lesson-screens.js and finish.js)
data/examples.json       the example story for each lesson, with its "Find it" prompt
data/story-cards.json    the story card decks (who, where, what happens ... with emoji, stickers, scenes) and the Story cards screen's words
data/known-words.txt     words Polish never questions (built by tools/build-words.mjs); data/extra-known.txt: everyday words it lacks (ok, gonna, wifi); data/common-words.txt: the only words Polish may suggest
tools/build-words.mjs    rebuilds data/known-words.txt
src/app.js               starts the app; draws the bookshelf (Next lesson, My own book) and the page screen (words, keys, a small picture; 🎨 Picture in the writer's own book);
                         picks the other screens by location.hash
src/ui.js                small helpers: make, button, plural, tapScale (taps under tablet zoom), the "not saved" mark (saveMark)
src/typing.js            the writer's text and cursor, as plain functions
src/keyboard.js          the app's own keyboard and drawn writing area (mountWriter)
src/book.js              a book as plain functions: pages, title (bookTitle), cover, backup file, the kept "Let's write together" story (together)
src/store.js             saving books and Tell it recordings on the device (the only file that uses IndexedDB)
src/stickers.js          the picture area: placing, moving and sizing stickers (mountPicture)
src/autopicture.js       pictures from a page's words: up to 3 stickers and a scene, never over the writer's own picture
src/stickers.css         styles for the picture area and the sticker tray, grouped by kind (linked from index.html)
src/scenes.js            the background scenes (sky gradient plus simple SVG shapes) behind a page's stickers; SCENE_WORDS picks one from a page's words
src/reading.js           the reading view (showReading): one page at a time, with Read to me; a lesson book's "Written with Tadpole" page first
src/lessons.js           the lesson path as plain functions: which lesson is next, the self-check, tips, the find check
src/lesson-screens.js    lesson card, "Plan your story" (and "Plan your own way"), example story with "Find it", the page screen's reminder and idea cards, Tadpole's books; loads data/lessons.json and examples.json if they exist
src/lesson-screens.css   styles for those
src/teach.js             I do and we do as plain functions: the think-aloud stops and the shared story
src/teach-screens.js     the Watch Tadpole (I do) and Let's write together (we do) screens
src/practice.js          the Practice pond as plain functions: which practices are open, each practice's rounds
src/practice-screen.js   one practice ('#practice/<id>'): Which one?, Find it, the end with its sticker
src/lesson-path.js       the lesson path on the Lessons screen: every lesson, done, next and not yet open
src/lessons-screen.js    the bookshelf's "📖 Lessons" row and the 🔁 Practice and 🐸 Books buttons beside it, and the screens they open (#lessons, #practice, #library)
src/kit.js               the story kit book as plain functions: a lesson's kit, cards to show, picks, the pages, each page's prompt and cards
src/kit-screen.js        the "Story cards" screen: pick 1 of 3 cards or Surprise me for each part
src/lesson-path.css      styles for the Lessons row, the Lessons screen and the lesson path
src/plan.js              a book's plan (planning answers) as plain functions
src/ownway.js            lessons 20 to 24, the writer's own way, as plain functions: which planning tiles and which "Pick one thing to add" moves show
src/readaloud.js        "Read to me": speaks a book one sentence at a time with the device's voice
src/sentences.js         cuts a page's text into sentences for reading aloud
src/polish.js            spelling suggestions for the Polish step: loadWordLists, wordsToAsk, applySuggestion
src/polish-screen.js     the Polish step's screen ("Spelling check"): loads the word lists when reached, one word at a time
src/voice.js             picks the best English voice on the device (or the one a grown-up chose); never an online one
src/finish.js            after Finish (showFinish): title, "Fix up your pictures", author name, cover, then hear your book, the self-check,
                         one "make it better" job (or "Pick one thing to add") and the kind message (from data/lessons.json, once it is there)
src/gifts.js             sticker gifts as plain functions: the sticker book's pages, the next gift (never a repeat; then shiny, then rainbow), one gift per book, backup merge
src/gift-book.js         drawing the gift at the end of Finish and the sticker book screen (#gifts: covers, then a page); copied from Lily Pad
src/gift-book.css        styles for those (prefix gb-)
src/sync.js              sync between devices: the code, and sending to the family's sync service (copied from Duck Pond)
src/synced.js            what Tadpole syncs (the lesson path and the sticker book), and putting two devices' copies together
src/grownup.js           the grown-up page, one function per section: device check, Tell it switch, backup and restore, books, start over
src/reading-voice.js     the grown-up page's "Reading voice": which voice Read to me uses (better or basic), Try the voice, choose a voice, how to download a better one
src/record.js            Tell it: recording a page (start, stop, isSupported, the 2-minute limit), playing it back, its row on the page screen (mountTellIt)
tests/                   tests for the plain functions (node --test) and tests/screens.mjs (a real browser; its checks are in tests/screens/, `page-fit.mjs` tries every mix of the page screen's parts)
docs/                    decisions.md (the decisions log), phase-1-plan.md (task notes), device-checks.md (the owner's checklist), lesson-wording-review*.md (wording for the owner to approve, including -own-book.md)
.github/                 the tests workflow and the pull request template
README.md                what the app does and how to run it and the tests
.gitignore               files Git ignores (backup files hold the writer's books)
```

## Preview locally

`python3 -m http.server 8020`, then open http://localhost:8020.
