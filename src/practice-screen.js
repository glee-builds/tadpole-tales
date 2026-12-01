// practice-screen.js: one lesson's practice ('#practice/<lesson id>'), from the Practice pond on the
// Lessons screen. The rounds come from src/practice.js; "Find it" is the example story's find step
// (showFindRound in src/lesson-screens.js). Nothing is right or wrong: any tap shows the idea.
// At the end, a kind word and, the first time, a sticker gift (`offerGift`). Styles: src/lesson-path.css.

import { make, button } from './ui.js';
import { showFindRound } from './lesson-screens.js';

function bubble(words, small) {
  const box = make('div', 'teach-say');
  const face = box.appendChild(make('img', 'teach-face'));
  face.src = 'assets/tadpole.svg';
  face.alt = '';
  const text = box.appendChild(make('div', 'say-words'));
  text.setAttribute('role', 'status');
  text.append(make('p', 'say-main', words));
  if (small) text.append(make('p', 'say-small', small));
  return box;
}

function topRow(root, { title, onBack, count }) {
  const top = root.appendChild(make('div', 'screen-top'));
  const back = top.appendChild(button('back', '←', onBack));
  back.setAttribute('aria-label', 'Back to the lessons');
  top.append(make('h1', 'screen-title', title));
  top.append(make('span', 'practice-count', count ?? ''));
}

/**
 * Draw `lesson`'s practice into `root`. `rounds` is practiceRounds(...). onBack leaves; onDone
 * (the last button) leaves after the end. `offerGift(slot)` may draw a sticker gift at the end and
 * returns a function that keeps it (called by the last button).
 */
export function showPractice(root, { lesson, rounds, onBack, onDone, offerGift }) {
  let at = 0;

  function next() { at++; draw(); }

  function draw() {
    root.replaceChildren();
    if (at >= rounds.length) { drawEnd(); return; }
    const round = rounds[at];
    if (round.kind === 'find') { showFindRound(root, round.example, next); return; }
    drawPick(round);
  }

  function drawPick(round) {
    topRow(root, { title: '🔁 Practice', onBack, count: `${at + 1} of ${rounds.length}` });
    const body = root.appendChild(make('div', 'practice-body'));
    const say = body.appendChild(bubble('Which one does it?', `Lesson ${round.lesson.number}: ${round.lesson.idea}`));
    const list = body.appendChild(make('div', 'practice-cards'));
    const actions = body.appendChild(make('div', 'teach-actions'));
    let shown = false;
    for (const card of round.cards) {
      const one = list.appendChild(button('practice-card', card.text, () => {
        if (shown) return;
        shown = true;
        one.classList.add('tapped');
        const best = [...list.children][round.cards.findIndex((c) => c.best)];
        best.classList.add('found');
        best.append(make('span', 'found-badge', '✨ This one'));
        say.querySelector('.say-main').textContent = '✨ This one does it!';
        actions.append(button('pill pill-go', 'Next ›', next));
      }));
    }
  }

  function drawEnd() {
    topRow(root, { title: '🔁 Practice', onBack });
    const body = root.appendChild(make('div', 'practice-body'));
    body.append(bubble('🎉 Practice done!', `You remembered: ${lesson.title}.`));
    const actions = make('div', 'teach-actions');
    const keep = offerGift?.(body.appendChild(make('div', 'gb-gift-slot teach-gift')));
    body.append(actions);
    actions.append(button('pill pill-go', '✓ Done', () => Promise.resolve(keep?.()).then(onDone)));
  }

  draw();
}
