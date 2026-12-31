# Puzzle Racer

Race each other in various puzzles. The first puzzle is Mastermind, alone or live against friends.

## Play

Open `index.html` in a browser. There is nothing to install or build.

## Single player

- Each puzzle shows earlier guesses with their feedback. Together they leave exactly one possible code: 4 pegs, 6 colours, repeats allowed.
- Puzzles are made on the spot, so there is no fixed list to run out of. Each has at least one guess with 3 or more small pins, and the first three of a game have one with all 4.
- A light green pin means right colour, right place. A dark yellow pin means right colour, wrong place.
- Click a hole to select it, then click a colour, or drag a colour into a hole. Click a selected hole again to empty it. Pins in the holes can be dragged to another hole.
- You have 5 lives. A wrong guess costs half a life and joins the board with its own green and yellow pins.
- The clock starts at 2:00 and gets 10 seconds shorter with every solved puzzle, down to 0:40. When it runs out you lose a whole life, see the answer for 3 seconds, and get a new puzzle.
- When all lives are gone, the game is over. Your score is the number of puzzles you solved.

Keyboard: `1` to `6` place a colour (in the order shown, left to right), `Backspace` removes one, `Enter` checks.

## Multiplayer

- Create a room, choose how many puzzles it takes to win, and share the code or the invite link. Up to 4 players can join.
- Everyone gets the same puzzles in the same order, and sees the others' score and lives.
- The first to solve the chosen number of puzzles wins. A player without lives is out; if everyone is out, nobody wins.

Rooms live in a Firebase Realtime Database, with anonymous sign-in so nobody needs an account. To switch multiplayer on:

1. In Firebase, create a Realtime Database (locked mode) and enable Anonymous sign-in.
2. Paste `database.rules.json` into the database's Rules tab and publish it.
3. Put the web app's config in `js/firebase-config.js`, including `databaseURL`.

## Code

- `js/mastermind.js`: rules and puzzle generator, no DOM
- `js/game.js`: screens, input, dragging, clock, lives and score
- `js/room.js`: one race room in Firebase, no screens
- `js/multiplayer.js`: rooms, lobby, race and result screens
- `vendor/`: the Firebase browser SDK 13.5.1, unchanged apart from removed source map comments
- `test/`: run with `npm test` (needs Node 22 or newer)
