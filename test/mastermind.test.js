const test = require('node:test');
const assert = require('node:assert/strict');
const { score, solutions, createPuzzle } = require('../js/mastermind.js');

test('feedback follows the Mastermind rules, also with repeated colours', () => {
  const cases = [
    [[0, 1, 2, 3], [0, 1, 2, 3], 4, 0],
    [[0, 1, 2, 3], [3, 2, 1, 0], 0, 4],
    [[0, 0, 1, 1], [0, 1, 0, 2], 1, 2],
    [[0, 0, 0, 0], [0, 1, 2, 0], 2, 0],
    [[4, 4, 5, 5], [0, 1, 2, 3], 0, 0],
  ];
  for (const [guess, code, exact, misplaced] of cases) {
    assert.deepEqual(score(guess, code), { exact, misplaced });
  }
});

test('every puzzle has a guess with at least the asked number of feedback pins', () => {
  const most = ({ clues }) => Math.max(...clues.map((clue) => clue.exact + clue.misplaced));
  for (let i = 0; i < 1000; i++) {
    assert.ok(most(createPuzzle()) >= 3);
    assert.equal(most(createPuzzle(4)), 4);
  }
});

test('every puzzle has exactly one solution, needs its last clue, and never shows the answer', () => {
  for (let i = 0; i < 1000; i++) {
    const { secret, clues } = createPuzzle(i % 2 ? 3 : 4);
    assert.deepEqual(solutions(clues), [secret]);
    assert.ok(solutions(clues.slice(0, -1)).length > 1);
    assert.ok(clues.every((clue) => clue.exact < 4));
  }
});
