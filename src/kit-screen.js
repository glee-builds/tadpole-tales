// kit-screen.js: "Story cards", the screen before a story kit book (kit.js has the rules).
//
// One row for each part the lesson gives as a card (who, where, what happens ...). A row
// shows 3 cards from that part's deck (the same 3 for this book every time) and "🎲 Surprise me",
// which picks another card from the deck and shows it in its place. The picked card has a
// purple ring and a ✓ (never color alone). Cards are ideas: an emoji and a few words, never a
// sentence. "✏️ Start writing" picks a surprise card for any row left empty, then the app
// makes the book's pages (applyKit) and goes on to planning or the book.
//
//   showKit(root, { kit, cards, book, onPick(part, cardId), onBack(), onStart() })

import { make, button } from './ui.js';
import { cardsToShow, surpriseCard, cardOf, partName, cleanKit } from './kit.js';

export function showKit(root, { kit, cards, book, onPick, onBack, onStart }) {
  const words = cards.screen ?? {};
  const picks = { ...(cleanKit(book.kit) ?? {}) };

  const top = root.appendChild(make('div', 'screen-top'));
  const back = top.appendChild(button('back', '←', onBack));
  back.setAttribute('aria-label', 'Back to the lesson');
  top.append(make('h1', 'screen-title', words.title ?? 'Story cards'), make('span', 'top-balance'));

  const say = root.appendChild(make('div', 'teach-say kit-say'));
  const face = say.appendChild(make('img', 'teach-face'));
  face.src = 'assets/tadpole.svg';
  face.alt = '';
  say.appendChild(make('div', 'say-words')).append(make('p', 'say-main', words.say ?? 'Pick a card for each row.'));

  const rows = root.appendChild(make('div', 'kit-rows'));
  const surprises = {}; // part -> the surprise card on show in place of "Surprise me"

  function drawRow(part) {
    const shown = cardsToShow(cards, part, book.id);
    const picked = cardOf(cards, part, picks[part]);
    if (picked && !shown.some((card) => card.id === picked.id)) surprises[part] = picked;
    const { icon, label } = partName(cards, part);
    const row = make('section', 'kit-row');
    row.dataset.part = part;
    row.append(make('h2', 'kit-row-title', `${icon} ${label}`));
    const grid = row.appendChild(make('div', 'kit-cards'));
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', label);
    const choose = (card) => {
      picks[part] = card.id;
      onPick(part, card.id);
      row.replaceWith(drawRow(part));
    };
    for (const card of shown) grid.append(cardButton(card, picks[part] === card.id, () => choose(card)));
    const surprise = surprises[part];
    const dice = grid.appendChild(cardButton(
      surprise ?? { emoji: '🎲', words: words.surprise ?? 'Surprise me' },
      Boolean(surprise) && picks[part] === surprise.id,
      () => {
        const card = surpriseCard(cards, part, shown, picks[part]);
        if (!card) return;
        surprises[part] = card;
        choose(card);
      },
    ));
    dice.classList.add('kit-surprise');
    if (surprise) {
      dice.append(make('span', 'kit-dice', '🎲'));
      dice.setAttribute('aria-label', `${surprise.words}, a surprise card. Tap for another surprise.`);
    } else dice.setAttribute('aria-label', words.surprise ?? 'Surprise me');
    return row;
  }

  for (const part of kit.cards) rows.append(drawRow(part));

  const actions = root.appendChild(make('div', 'lesson-actions kit-actions'));
  actions.append(button('pill pill-go', `✏️ ${words.start ?? 'Start writing'}`, onStart));
  return null;
}

/** One card: its emoji and words; picked ones have a ring and ✓. */
function cardButton(card, picked, onClick) {
  const node = button('kit-card', '', onClick);
  node.append(make('span', 'kit-card-emoji', card.emoji), make('span', 'kit-card-words', card.words));
  node.setAttribute('aria-pressed', String(picked));
  if (picked) {
    node.classList.add('kit-picked');
    node.append(make('span', 'kit-check', '✓'));
  }
  return node;
}
