# Puzzle Racer

Race each other in various puzzles. The first puzzle is Mastermind, for one player.

## Play

Open `index.html` in a browser. There is nothing to install or build.

## Single player

- Each puzzle shows earlier guesses with their feedback. Together they leave exactly one possible code: 4 pegs, 6 colours, repeats allowed.
- A light green pin means right colour, right place. A dark yellow pin means right colour, wrong place.
- You get one minute per puzzle. A wrong guess is wiped off the board without any hint. A correct one takes you to the next puzzle, with a fresh minute.
- When the minute runs out, the game is over. Your score is the number of puzzles you solved.

Keyboard: `1` to `6` place a colour (in the order shown, left to right), `Backspace` removes the last one, `Enter` checks.

Multiplayer is on the menu, but not built yet.

## Code

- `js/mastermind.js`: rules and puzzle generator, no DOM
- `js/game.js`: screens, input, timer and score
- `test/`: run with `npm test` (needs Node 22 or newer)
