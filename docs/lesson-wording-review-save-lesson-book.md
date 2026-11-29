# Keeping "Let's write together": wording to approve

Written 2026-11-29. Every new line the writer reads or hears for keeping the "Let's write together" story in the book, in the order it appears. Claude wrote them; they are **not approved yet**. To change a line, edit it in `src/reading.js` and in `tests/screens/save-lesson-book.mjs`, which checks the words.

How it works, in short: when the writer reaches the end of "Let's write together", the whole little story (Tadpole's lines, the line the writer picked, and the writer's own sentence) is kept in the book, and the book is saved. So a writer who stops after Let's write together finds the book on the shelf ("✎ Keep going"), and tapping it goes back to the story cards. When the book is read, the story comes first, as its own page.

## The reading view: the page before page 1

- Its heading: **🤝 Written with Tadpole**
- Tadpole's lines: no tag, in plain type
- Over the line the writer picked (with a warm background and an orange edge): **✨ You picked this**
- Over the writer's own sentence (with a warm background and an orange edge): **⭐ You wrote this**
- Between ‹ Previous and Next ›, where it says "Page 1 of 3" on the other pages: **🤝 Together**
- 🔊 Read to me reads the story's lines (the tags are not read), then goes on to page 1

The ✨ and ⭐ are the same marks the lines have on the "Let's write together" screen.

## Elsewhere

No new lines. The shelf card uses the approved "✎ Keep going" and "A new book"; the grown-up page lists the book as "A book with no words yet" until it has words.
