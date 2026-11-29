# My own book: wording to approve

Written 2026-11-29. Every new line the writer reads or hears for "My own book", in the order it appears. Claude wrote them; they are **not approved yet**. To change a line, edit it in `src/app.js` (the shelf buttons, the page screen and the picture screen) and in `tests/screens/own-book.mjs`, which checks the words.

How it works, in short: the bookshelf has two buttons under the Lessons row. "📖 Next lesson" starts the next lesson's book, as "+ Make a new book" did. "✏️ My own book" opens page 1 straight away, with no lesson card, story cards or planning. On its pages, "🎨 Picture" opens that page's picture with the sticker tray, so the writer can make the picture while writing. Finish has the title, the pictures, the author name, the cover, Hear your book and the kind message, and no lesson steps.

## The bookshelf

- The lesson button: **📖 Next lesson** (it replaces **+ Make a new book**)
- After the last lesson, the same button: **📖 Pick a lesson**
- The new button: **✏️ My own book**
- Without the lesson files there is only one button, and it says **✏️ My own book**

## The page screen (the writer's own book only)

- In the top row, between ← and ✓ Finish: **🎨 Picture**
- For screen readers: **Make the picture for page 1** (with the page's number)

## The picture screen

- Title: **Picture for page 1** (with the page's number)
- The button at the right: **✓ Done** (for screen readers: **Done: back to the words**)
- The ← button, for screen readers: **Back to the words**
- Under the picture: the page's own words (as in "Fix up your pictures")
- The sticker tray, its tabs and its buttons are the ones already approved for "Fix up your pictures"

## Finish

No new lines. The writer's own book uses the approved steps and the plain kind message (`messages.finished` in `data/lessons.json`); it has no self-check, spiral check or "Make it better" job.
