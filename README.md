# Puzzle Racer

Race each other in various puzzles. The first puzzle is Mastermind, for one player.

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

Multiplayer is on the menu, but not built yet.

## Code

- `js/mastermind.js`: rules and puzzle generator, no DOM
- `js/game.js`: screens, input, dragging, clock, lives and score
- `test/`: run with `npm test` (needs Node 22 or newer)
