// Mastermind rules and puzzle generator. No DOM in here, so it can be reused
// (for example by a multiplayer server) and tested with Node.
(function (root) {
  const SLOTS = 4;
  const COLOURS = 6;

  // Every possible code: 6^4 = 1296, repeated colours allowed.
  const ALL_CODES = Array.from({ length: COLOURS ** SLOTS }, (_, n) =>
    Array.from({ length: SLOTS }, (_, i) => Math.floor(n / COLOURS ** i) % COLOURS)
  );

  // exact: right colour in the right place. misplaced: right colour, wrong place.
  function score(guess, code) {
    const left = Array(COLOURS).fill(0);
    let exact = 0;
    let misplaced = 0;
    code.forEach((c, i) => (c === guess[i] ? exact++ : left[c]++));
    guess.forEach((c, i) => {
      if (c !== code[i] && left[c] > 0) {
        left[c]--;
        misplaced++;
      }
    });
    return { exact, misplaced };
  }

  const isSame = (a, b) => a.every((c, i) => c === b[i]);

  function fits(code, clue) {
    const s = score(clue.guess, code);
    return s.exact === clue.exact && s.misplaced === clue.misplaced;
  }

  const solutions = (clues) => ALL_CODES.filter((code) => clues.every((clue) => fits(code, clue)));

  // Pick a secret, then keep guessing codes that still fit all earlier feedback,
  // until the secret is the only code left. The secret itself is never guessed.
  // Each guess rules out at least itself, so this always ends.
  function drawPuzzle(random) {
    const pick = (list) => list[Math.floor(random() * list.length)];
    const secret = pick(ALL_CODES);
    const clues = [];
    let candidates = ALL_CODES;
    while (candidates.length > 1) {
      const guess = pick(candidates.filter((code) => !isSame(code, secret)));
      const clue = { guess, ...score(guess, secret) };
      clues.push(clue);
      candidates = candidates.filter((code) => fits(code, clue));
    }
    return { secret, clues };
  }

  // Draw puzzles until one has a guess with at least minPins feedback pins
  // (exact and misplaced together). More pins make a puzzle easier to start on.
  function createPuzzle(minPins = 3, random = Math.random) {
    for (;;) {
      const puzzle = drawPuzzle(random);
      if (puzzle.clues.some((clue) => clue.exact + clue.misplaced >= minPins)) return puzzle;
    }
  }

  const api = { SLOTS, COLOURS, score, solutions, isSame, createPuzzle };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Mastermind = api;
})(globalThis);
