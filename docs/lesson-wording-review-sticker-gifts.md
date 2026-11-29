# Sticker gifts: wording to approve

Written 2026-11-29. Every new line the writer reads for the sticker gifts and the sticker book, in the order it appears. Claude wrote them; they are **not approved yet**. To change a line, edit it in the file named beside it and in `tests/screens/gifts.mjs`, which checks some of the words.

How it works, in short: the first time a book reaches the kind message at the end of Finish, a wrapped gift shows under it. A tap opens it to show a new sticker. "Add to my sticker book" opens the sticker book at that sticker's page. Each book gives one gift; finishing it again gives none. "📒 Stickers" on the bookshelf opens the sticker book at any time. There is no count of books or stickers anywhere, except "3 of 15" on each page of the book.

## The bookshelf (`index.html`)

- In the top row, beside "Your books": **📒 Stickers**

## The kind message (`src/gift-book.js`)

- The wrapped gift: **🎁 A gift for you! Tap to open it.**
- Opened: the sticker, then **A new sticker: frog!** (with the sticker's name)
- Once the book is full, a copy: **✨ A shiny sticker: frog!** and later **🌈 A rainbow sticker: frog!**
- The button: **📒 Add to my sticker book**

## The sticker book (`src/gift-book.js`)

- Title: **My sticker book**
- The ← button, for screen readers: **Back to your books** (on the covers) and **Back to all the pages** (on a page)
- On each cover and page: **3 of 15**, or **★ All 15** for a full page
- The page names: **The Pond**, **Animals**, **The Sea**, **Bugs and Birds**, **Yummy**, **Sky and Space**, **On the Go**, **Play** (Lily Pad's first 8)
- For screen readers, a cover: **The Pond: 3 of 15** (and **, with your newest sticker** on the newest one's page)
- For screen readers, a sticker: its name (such as **frog**, or **frog, shiny**), or **A sticker still to come**
- Only once the book is full, a line on top:
  - **✨ Your sticker book is full! Now your stickers can turn shiny.**
  - **🌈 Every sticker is shiny! Now they can turn rainbow.**
  - **🌈 Every sticker is rainbow. Wow!**

## The sticker names (`src/gifts.js`)

Lily Pad's names, except six new stickers: **leaf**, **daisy**, **dove**, **shooting star**, **bullseye**, **violin**.

## The grown-up page (`src/grownup.js`)

- Back up and restore: **A backup is one file with every book and the sticker book.** (was "with every book")
