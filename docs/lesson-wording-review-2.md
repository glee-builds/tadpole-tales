# Story kit and lessons 2 to 4: wording to approve

Written 2026-11-29. Every new line the writer reads or hears for the story kit book and the three new lessons (2, 3 and 4), in the order they appear. Lesson 1's card, Watch Tadpole and Let's write together are unchanged (approved earlier); only its story kit prompts are new. The old lessons 2 to 8 are unchanged and are now lessons 5 to 11.

How it works, in short: after **Let's write together**, "✏️ Try it in your book" opens **Story cards**. Each row is a part of the story the lesson has not taught yet: the writer taps one of 3 cards, or "🎲 Surprise me". A card is an idea (an emoji and a few words), never a sentence: the writer writes every word. Then "Plan your story" asks only about the parts that are the writer's own (none in lesson 1), and the book opens with its pages made: each page shows a line from Tadpole at the top, in the place of the lesson reminder (⭐ and an orange edge on the lesson's own job, 🐸 on the others), and the cards picked for that page. The who card's sticker and the where card's scene are already in the picture. Parts taught before are the writer's own, with 3 cards behind "💡 Ideas" under "Need an idea?".

At Finish, the self-check asks about the lesson's own idea, and from lesson 2 on a second check asks again about an earlier lesson (its approved self-check comes back).

To change a line, edit it in `data/story-cards.json`, `data/lessons.json` or `data/examples.json`; `node --test` checks the lengths.

## The Story cards screen

- Title: **Story cards**
- Tadpole: **Pick a card for each row. Cards are ideas. You write all the words!**
- The dice tile: **🎲 Surprise me**
- The button: **✏️ Start writing**
- On a page, in the 💡 Ideas panel, above the idea cards: **💡 Need an idea?**

## The card decks

Each row's name, then every card (its emoji and words). Who cards put their sticker in the picture, and where cards their scene. Decks for later lessons (wants, in the way, tries, solved, ending) are here now so the later lessons can use them.

### 🐸 Who

- 🐻 a brave little bear (sticker: bear)
- 🐸 a shy green frog (sticker: frog)
- 🐶 a silly puppy (sticker: dog)
- 🐉 a kind baby dragon (sticker: dragon)
- 🐝 a busy little bee (sticker: bee)
- 🐭 a tiny mouse with big ears (sticker: mouse)
- 🤖 a robot who loves to dance (sticker: robot)
- 🐱 a curious cat (sticker: cat)
- 🐢 a slow, happy turtle (sticker: turtle)
- 🦊 a clever red fox (sticker: fox)
- 🦄 a sleepy unicorn (sticker: unicorn)
- 🐧 a little penguin (sticker: penguin)

### 📍 Where

- 🌲 a deep green forest (scene: forest)
- 🏖️ a sunny beach (scene: beach)
- 🐠 under the sea (scene: sea)
- 🚀 far out in space (scene: space)
- 🏙️ a busy city (scene: city)
- 🚜 a big red farm (scene: farm)
- ⛄ a snowy hill (scene: snow)
- 🌙 a starry night (scene: night)
- 🌵 a hot, sandy desert (scene: desert)
- 🏫 a noisy school (scene: school)
- 🏠 a cozy house (scene: home)
- 🏰 a tall castle (scene: castle)

### ✨ What happens

- 🎈 a balloon floats away
- 🌧️ a sudden rain shower
- 🎉 a surprise party
- 🗺️ a treasure map turns up
- 👋 a new friend says hi
- 👟 a shoe goes missing
- 🌬️ a very windy day
- 🌱 a magic seed grows
- ⚽ a ball rolls away
- 🎂 a big, messy cake
- 🏆 a race to the top
- ❄️ the first snow falls

### ⭐ Wants

- 🤗 to find a friend
- 🐦 to fly like a bird
- 🏆 to win the race
- ⭐ to see the stars
- 🎂 to bake a cake
- 💎 to find treasure
- 🏊 to learn to swim
- 🌻 to grow a flower
- 🏠 to get back home
- 📦 to build a fort
- 🐾 a pet to love
- 🎶 to make music

### 🚧 In the way

- 🌊 a river with no bridge
- 🌬️ the wind is too strong
- ☔ it starts to rain
- 🚪 a door that won't open
- ⛰️ it is too high to reach
- 💬 a friend says no
- 🔍 something gets lost
- 🌙 it gets dark
- 🚲 a flat bike tire
- 🍽️ the snack is all gone
- 🤧 a big sneeze
- 🚧 a fence is in the way

### 💪 Tries

- 🤝 asks a friend for help
- 📦 stacks up boxes
- 🗺️ follows a map
- 🦘 jumps really high
- 🔁 tries again and again
- 💡 makes a plan
- 🎤 sings a loud song
- 🔍 looks under a rock
- 🚲 rides a bike there
- ✨ says a magic word
- 🍪 shares a snack

### 🔑 Solved

- 🤗 a friend helps
- 💡 a clever idea
- 🌈 a rainbow comes out
- 🎉 it works at last
- 🍰 sharing fixes it
- 🐦 a kind bird helps
- ⛵ a little boat helps
- ☀️ the sun comes out
- 🌠 a wish on a star
- 🧭 a map shows the way

### 🏁 Ending

- 🥳 a happy party
- 🏡 home safe and sound
- 👫 best friends
- 🤗 a big hug
- 😴 a cozy nap
- 🍕 a yummy feast
- 🗺️ a new adventure starts
- 💃 dancing all night
- 🌟 a sky full of stars
- 🏅 a gold medal
- ✨ a wish comes true

## Lesson 1: Beginning, middle, end (new: its story kit)

- Story cards rows: 🐸 Who, 📍 Where, ✨ What happens
- The writer's own, with "Need an idea?" cards: none
- The lesson's job (⭐): beginning, middle, end
- Page 1 (beginning), Tadpole ⭐: **Beginning: who is it, and where?**
- Page 2 (middle), Tadpole ⭐: **Middle: what happens? Use your card.**
- Page 3 (end), Tadpole ⭐: **End: how does it finish?**
- Planning: skipped (the cards give who and where; the writer writes the beginning, middle and end).

## Lesson 2: Who is in it

### The lesson card

- Title: **Who is in it**
- Idea: **Every story needs someone. Give them a name, and tell one thing about them.**
- ✏️ Before: **A bear went for a walk.**
- ✨ After: **Bo was a little bear who loved honey. Bo went for a walk.**
- Try it: **Try it in your book: give your character a name and one thing about them.**
- Reminder on the page: **A name and one thing about them**

### Watch Tadpole (example: "Pip Can Hop")

- Page 1: Pip was a small green frog with very long legs. Pip could hop higher than anyone at the pond.
- Page 2: One day, a red ball flew up into a tall tree. The ducks could not reach it. The turtle could not reach it.
- Page 3: Pip took a big hop and got the ball down. Everyone cheered for Pip!
- Page 1, marked: "Pip was a small green frog with very long legs."
  - Tadpole: **Here we meet Pip. We get a name and one thing: long legs!**
- Page 3, marked: "Pip took a big hop and got the ball down."
  - Tadpole: **See? Those long legs matter in the story!**
- On the shelf, 🔍 Find it: **Tap the sentence where we meet Pip.** (page 1, "Pip was a small green frog with very long legs.")

### Let's write together

- Tadpole: **Let's write together! Who is in this story? Pick one.**
- The story:
  1. ❓ (the line the writer picks)
  1. One sunny day, a picnic was ready.
  1. Then a fly landed on the cake!
- The three lines to pick, and what Tadpole says to each:
  - "Tam was a tall giraffe who loved cake." → **Tam the giraffe! Now we know who it is.**
  - "Lu was a tiny ant with big plans." → **A tiny ant with big plans! I like Lu.**
  - "Pip was a frog who could not sit still." → **Wiggly Pip! Now we know who it is.**
- Tadpole: **Now you! Tell one more thing about them.**
  - Like: They had a red hat.
- At the end, Tadpole: **Now we know who is in our story!**

### Your book (the story kit)

- Story cards rows: 📍 Where, ✨ What happens
- The writer's own, with "Need an idea?" cards: none
- The lesson's job (⭐): who
- Page 1 (beginning), Tadpole ⭐: **Who is it? A name and one thing.**
- Page 2 (middle), Tadpole 🐸: **What happens? Use your card.**
- Page 3 (end), Tadpole 🐸: **How does it end?**

### At Finish

- Self-check: **Tap the sentence where we meet your character.**
  - "I don't have one yet" → **That's okay! Want to go back and add it?** (the same as every lesson)
- Spiral check, from lesson 1 (Beginning, middle, end), its approved self-check: **Tap the page where your story begins.** then **Now tap the page where your story ends.**
- Make it better: **Add one more thing about your character.**
- Kind message: **We met your character on page N. Now readers know who it is!** (N is the page the writer tapped)

## Lesson 3: Where and when

### The lesson card

- Title: **Where and when**
- Idea: **Tell where your story happens, and when. Then readers can picture it.**
- ✏️ Before: **Nell found a shell.**
- ✨ After: **One windy morning at the beach, Nell found a shell.**
- Try it: **Try it in your book: tell where and when your story happens.**
- Reminder on the page: **Where and when does it happen?**

### Watch Tadpole (example: "Lu's Snow Day")

- Page 1: On the first snowy morning of winter, Lu stood on the big hill behind the school. Everything was white and quiet.
- Page 2: Lu sat on a red sled. Whoosh! Down the hill Lu went, faster and faster.
- Page 3: At the bottom, Lu laughed and laughed. Then Lu ran back up the hill to go again.
- Page 1, marked: "On the first snowy morning of winter, Lu stood on the big hill behind the school."
  - Tadpole: **This tells when: a snowy morning. And where: a big hill!**
- Page 2, marked: "Down the hill Lu went, faster and faster."
  - Tadpole: **We can picture that hill, so the ride feels real.**
- On the shelf, 🔍 Find it: **Tap the sentence that tells where and when.** (page 1, "On the first snowy morning of winter, Lu stood on the big hill behind the school.")

### Let's write together

- Tadpole: **Let's write together! Where and when is it? Pick one.**
- The story:
  1. ❓ (the line the writer picks)
  1. Bo the bear was very sleepy.
  1. Bo curled up for a long nap.
- The three lines to pick, and what Tadpole says to each:
  - "It was a snowy night in the woods." → **A snowy night! Now we can picture it.**
  - "It was a hot day at the beach." → **A hot beach day! I can see it.**
  - "It was a rainy morning on the farm." → **A rainy farm! Now we know where Bo is.**
- Tadpole: **Now you! Tell one more thing about the place.**
  - Like: There was a big, flat rock.
- At the end, Tadpole: **Now readers know where and when!**

### Your book (the story kit)

- Story cards rows: ✨ What happens
- The writer's own, with "Need an idea?" cards: 🐸 Who
- The lesson's job (⭐): where
- Page 1 (beginning), Tadpole ⭐: **Who is it? Where and when is it?**
- Page 2 (middle), Tadpole 🐸: **What happens? Use your card.**
- Page 3 (end), Tadpole 🐸: **How does it end?**

### At Finish

- Self-check: **Tap the sentence that tells where or when.**
  - "I don't have one yet" → **That's okay! Want to go back and add it?** (the same as every lesson)
- Spiral check, from lesson 2 (Who is in it), its approved self-check: **Tap the sentence where we meet your character.**
- Make it better: **Add one more thing about the place, like what it looks like.**
- Kind message: **On page N, readers can picture where your story is.** (N is the page the writer tapped)

## Lesson 4: Put it all together

### The lesson card

- Title: **Put it all together**
- Idea: **Make a whole story: your own who and where, with a beginning, middle, and end.**
- ✏️ Before: **Nell had a red kite.**
- ✨ After: **Nell had a red kite. At the park, the kite got stuck in a tree. Bo helped get it down.**
- Try it: **Try it in your book: your own who and where, with a beginning, middle, and end.**
- Reminder on the page: **Your who and where, then beginning, middle, end**

### Watch Tadpole (example: "Tam's Red Balloon")

- Page 1: Tam was a puppy with floppy ears. One sunny day at the park, Tam had a big red balloon.
- Page 2: Then the wind pulled the balloon away! It got stuck high in a tree.
- Page 3: A kind owl flew up and brought it back. Tam wagged and wagged.
- Page 1, marked: "One sunny day at the park, Tam had a big red balloon."
  - Tadpole: **The beginning. We meet Tam, and we know where and when.**
- Page 2, marked: "Then the wind pulled the balloon away!"
  - Tadpole: **The middle. Something happens! What will Tam do?**
- Page 3, marked: "A kind owl flew up and brought it back."
  - Tadpole: **The end. The balloon is back, and the story feels done.**
- On the shelf, 🔍 Find it: **Tap the page where the middle starts.** (page 2)

### Let's write together

- Tadpole: **Let's write a whole story! Pick a beginning.**
- The story:
  1. ❓ (the line the writer picks)
  1. Then the ball bounced into the pond!
  1. A duck pushed it back with its beak.
- The three lines to pick, and what Tadpole says to each:
  - "Nell had a bouncy ball at the park." → **Nell at the park! What a good beginning.**
  - "Pip played ball by the pond one sunny day." → **A sunny day by the pond! Now we know.**
  - "Lu and Tam played catch after school." → **Lu and Tam! Now we know who and when.**
- Tadpole: **Now you! Write the end. How does it finish?**
  - Like: They played until dinner.
- At the end, Tadpole: **A beginning, a middle, and an end. A whole story!**

### Your book (the story kit)

- Story cards rows: ✨ What happens
- The writer's own, with "Need an idea?" cards: 🐸 Who, 📍 Where
- The lesson's job (⭐): beginning, middle, end
- Page 1 (beginning), Tadpole ⭐: **Start with your own who and where.**
- Page 2 (middle), Tadpole ⭐: **Middle: what happens? Use your card.**
- Page 3 (end), Tadpole ⭐: **End: how does it finish?**

### At Finish

- Self-check: **Tap the page where the middle starts.** then **Now tap the page where your story ends.**
  - "I don't have one yet" → **That's okay! Want to go back and add it?** (the same as every lesson)
- Spiral check, from lesson 3 (Where and when), its approved self-check: **Tap the sentence that tells where or when.**
- Make it better: **Add one more thing about where it happens.**
- Kind message: **Your middle starts on page N. You made a whole story!** (N is the page the writer tapped)

## For the owner to decide

- Approve or change the lines above, the card decks included.
- Lesson 4's title: "Put it all together" (the plan called it "Review"). A review lesson's title is what the writer sees on the path.
- An empty row on Story cards gets a surprise card when the writer taps Start writing (no row has to be picked by hand). Say if the writer should pick every row instead.
- The lesson's own job (lesson 2: who) gets no cards, not even behind 💡: the writer does that thinking. Planning still asks the question, with its "Like: ..." example.
- The prompt shows on every kit page (⭐ on the lesson's job, 🐸 on the others), not only on the job's page.
- The spiral check in lessons 2 to 4 reuses the earlier lesson's approved self-check word for word.
