// Tests for keeping "Let's write together" on a lesson book (book.js `together`, teach.js togetherOf),
// and for what counts as something done (hasWork, so the book is saved) and where a shelf card
// opens a book (resumeStep). Run all tests with: node --test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newBook, newOwnBook, setPageText, upgradeBook, readBackup, makeBackup, isBlank, hasWork, resumeStep,
  setTogether, cleanTogether, TOGETHER_LINES, TOGETHER_TEXT,
} from '../src/book.js';
import { sharedLines, togetherOf } from '../src/teach.js';
import { setPlanAnswer } from '../src/plan.js';

const weDo = {
  story: ['Lu took a boat.', 'Lu pushed it in.'],
  gap: 2,
  choices: [{ text: 'A frog hopped in!', reply: 'A frog!' }, { text: 'The wind blew.', reply: 'Whoosh!' }],
};
const together = togetherOf('beginning-middle-end', sharedLines(weDo, weDo.choices[0], ' Lu went home. '));
const lessonBook = () => ({ ...newBook('b-1', 1000), lesson: 'beginning-middle-end' });
const kit = { cards: ['who'], own: [], focus: [], pages: [{ part: 'beginning', prompt: 'Who?', uses: ['who'] }] };

test('togetherOf keeps the whole story as the end shows it, with who wrote each line', () => {
  assert.deepEqual(together, {
    lesson: 'beginning-middle-end',
    lines: [
      { text: 'Lu took a boat.', by: 'tadpole' },
      { text: 'Lu pushed it in.', by: 'tadpole' },
      { text: 'A frog hopped in!', by: 'tadpole', picked: true },
      { text: 'Lu went home.', by: 'writer' },
    ],
  });
  // Nothing written (the writer skipped the sentence): no line of the writer's. A gap is never kept.
  assert.equal(togetherOf('x', sharedLines(weDo, weDo.choices[1], '')).lines.some((line) => line.by === 'writer'), false);
  assert.equal(togetherOf('x', sharedLines(weDo)).lines.length, 2);
});

test('setTogether puts it on the book (a new book), and bad data leaves the book alone', () => {
  const book = lessonBook();
  const next = setTogether(book, together, 2000);
  assert.deepEqual(next.together, together);
  assert.equal(next.changed, 2000);
  assert.equal(book.together, undefined, 'the book passed in is not changed');
  for (const bad of [null, 'story', {}, { lesson: 'a/b', lines: together.lines }, { lesson: 'x', lines: [] }, { lesson: 'x', lines: [{ text: '', by: 'writer' }] }]) {
    assert.equal(setTogether(book, bad, 2000), book, JSON.stringify(bad));
  }
});

test('cleanTogether drops bad lines and odd fields, keeps the order, and caps the size', () => {
  const clean = cleanTogether({
    lesson: 'x',
    extra: 'gone',
    lines: [
      { text: 'One.', by: 'tadpole', picked: 'yes', html: '<b>' },
      { text: 'Two.', by: 'grown-up' },
      { text: 42, by: 'writer' },
      'three',
      { text: '  Four\nfive.  ', by: 'writer', picked: true },
      { text: 'x'.repeat(TOGETHER_TEXT + 1), by: 'tadpole' },
    ],
  });
  assert.deepEqual(clean, { lesson: 'x', lines: [{ text: 'One.', by: 'tadpole' }, { text: 'Four five.', by: 'writer', picked: true }] });
  const many = cleanTogether({ lesson: 'x', lines: Array.from({ length: 50 }, () => ({ text: 'Hi.', by: 'tadpole' })) });
  assert.equal(many.lines.length, TOGETHER_LINES);
});

test('upgradeBook keeps a good shared story and drops a bad one, and the rest of the book is fine', () => {
  const kept = upgradeBook({ ...lessonBook(), together });
  assert.deepEqual(kept.together, together);
  for (const bad of ['story', 7, [], { lesson: 'x' }, { lesson: 'x', lines: 'no' }, { lesson: '', lines: together.lines }]) {
    const book = upgradeBook({ ...lessonBook(), together: bad });
    assert.equal('together' in book, false, JSON.stringify(bad));
    assert.equal(book.lesson, 'beginning-middle-end');
    assert.equal(book.pages.length, 1);
  }
});

test('a shared story survives a backup and restore; a damaged one is dropped, never the book', () => {
  const good = setTogether(lessonBook(), together, 2000);
  const damaged = { ...newBook('b-2', 1000), together: { lesson: 'x', lines: [{ text: '<img onerror=1>', by: 'hacker' }] } };
  const text = JSON.stringify(makeBackup({ books: [good, damaged] }, 3000));
  const { books, unreadable } = readBackup(text);
  assert.equal(unreadable, 0);
  assert.deepEqual(books[0].together, together);
  assert.equal('together' in books[1], false);
});

test('hasWork: a shared story, a plan answer or a story card counts; a new book does not', () => {
  const book = lessonBook();
  assert.equal(isBlank(book), true);
  assert.equal(hasWork(book), false, 'backing out with nothing done leaves no book');
  assert.equal(hasWork(setTogether(book, together, 2000)), true);
  assert.equal(isBlank(setTogether(book, together, 2000)), true, 'a shared story is not words on a page');
  assert.equal(hasWork({ ...book, kit: { who: 'frog' } }), true);
  assert.equal(hasWork(setPlanAnswer(book, 'who', 'a frog', 2000)), true);
  assert.equal(hasWork(setPageText(book, 0, 'Hi', 2000)), true);
  assert.equal(hasWork({ ...book, together: { lesson: 'x', lines: [] } }), false, 'an empty shared story is nothing done');
});

test('resumeStep: a story kit book waiting for its cards goes to them, else planning, else the page', () => {
  const book = setTogether(lessonBook(), together, 2000);
  assert.equal(resumeStep(book, { kit, planning: 0 }), 'kit');
  assert.equal(resumeStep({ ...book, kit: { who: 'frog' } }, { kit, planning: 0 }), 'kit', 'cards picked, not made into pages yet');
  const applied = { ...book, pages: [{ id: 'p1', text: '', stickers: [], part: 'beginning' }] };
  assert.equal(resumeStep(applied, { kit, planning: 2 }), 'page');
  assert.equal(resumeStep(book, { kit: null, planning: 3 }), 'plan');
  assert.equal(resumeStep(book, { kit: null, planning: 0 }), 'page');
  assert.equal(resumeStep(setPlanAnswer(book, 'who', 'pip', 2000), { kit: null, planning: 3 }), 'page', 'planning started: the page, with its Ideas');
  assert.equal(resumeStep(setPageText(book, 0, 'Hi', 2000), { kit, planning: 3 }), 'page', 'words: always the page');
  assert.equal(resumeStep(newOwnBook('b-3', 1), { kit: null, planning: 3 }), 'page', 'the writer\'s own book has no planning');
  assert.equal(resumeStep(newBook('b-4', 1), { kit: null, planning: 3 }), 'page', 'an old book with no lesson and no plan: the page');
  assert.equal(resumeStep(newBook('b-5', 1)), 'page');
});
