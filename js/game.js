{
  const { SLOTS, COLOURS, isSame, createPuzzle } = Mastermind;
  const ROUND_MS = 60_000;
  const NEXT_MS = 600; // how long a correct answer stays visible
  const NAMES = ['red', 'yellow', 'green', 'blue', 'white', 'purple'];

  const $ = (id) => document.getElementById(id);
  let puzzle, answer, solved, deadline, ticker, nextTimer;
  let playing = false; // false in the menus and between two puzzles

  const peg = (c) => `<span class="peg c${c}" role="img" aria-label="${NAMES[c]}">${c + 1}</span>`;

  function clueRow({ guess, exact, misplaced }) {
    const keys = Array.from({ length: SLOTS }, (_, i) =>
      `<i class="key ${i < exact ? 'exact' : i < exact + misplaced ? '' : 'none'}"></i>`).join('');
    const label = `${exact} in the right place, ${misplaced} in the wrong place`;
    return `${guess.map(peg).join('')}<span class="keys" role="img" aria-label="${label}">${keys}</span>`;
  }

  function show(id) {
    for (const screen of document.querySelectorAll('.screen')) screen.hidden = screen.id !== id;
    scrollTo(0, 0);
  }

  function drawAnswer() {
    [...$('answer').children].forEach((slot, i) => {
      const c = answer[i];
      const empty = c === null;
      slot.className = empty ? 'hole' : `peg c${c}`;
      slot.textContent = empty ? '' : c + 1;
      slot.ariaLabel = `Place ${i + 1}: ${empty ? 'empty' : NAMES[c] + ', press to remove'}`;
    });
    $('check').disabled = !playing || answer.includes(null);
  }

  function clearAnswer() {
    answer = Array(SLOTS).fill(null);
    drawAnswer();
  }

  function tick() {
    const left = Math.max(0, deadline - Date.now());
    $('seconds').textContent = Math.ceil(left / 1000);
    $('bar').style.transform = `scaleX(${left / ROUND_MS})`;
    $('game').classList.toggle('hurry', left <= 10_000);
    if (left === 0) gameOver();
  }

  function nextPuzzle() {
    puzzle = createPuzzle();
    $('clues').innerHTML = puzzle.clues.map((clue) => `<li class="row">${clueRow(clue)}</li>`).join('');
    $('answer').classList.remove('right');
    $('solved').textContent = solved;
    playing = true;
    clearAnswer();
    deadline = Date.now() + ROUND_MS;
    ticker = setInterval(tick, 100);
    tick();
  }

  function stop() {
    playing = false;
    clearInterval(ticker);
    clearTimeout(nextTimer);
  }

  function start() {
    stop();
    solved = 0;
    $('status').textContent = '';
    show('game');
    nextPuzzle();
  }

  function gameOver() {
    stop();
    $('score').textContent = solved;
    $('score-label').textContent = solved === 1 ? 'puzzle solved' : 'puzzles solved';
    $('reveal').innerHTML = puzzle.secret.map(peg).join('');
    show('over');
    $('over-title').focus();
  }

  function menu() {
    stop();
    show('menu');
    $('single').focus({ focusVisible: false });
  }

  function place(c) {
    const i = answer.indexOf(null);
    if (!playing || i < 0) return;
    answer[i] = c;
    drawAnswer();
  }

  function remove(i) {
    if (!playing || i < 0) return;
    answer[i] = null;
    drawAnswer();
  }

  function check() {
    if (!playing || answer.includes(null)) return;
    if (Date.now() >= deadline) return gameOver();
    if (isSame(answer, puzzle.secret)) {
      stop();
      solved++;
      $('solved').textContent = solved;
      $('answer').classList.add('right');
      $('check').disabled = true;
      $('status').textContent = `Correct. ${solved} solved.`;
      nextTimer = setTimeout(nextPuzzle, NEXT_MS);
    } else {
      clearAnswer();
      $('status').textContent = '';
      $('status').textContent = 'Wrong, try again.';
      $('answer').classList.remove('wrong');
      void $('answer').offsetWidth; // restart the shake
      $('answer').classList.add('wrong');
    }
  }

  $('answer').innerHTML = '<button class="hole"></button>'.repeat(SLOTS);
  $('palette').innerHTML = Array.from({ length: COLOURS }, (_, c) =>
    `<button class="peg c${c}" aria-label="${NAMES[c]}">${c + 1}</button>`).join('');
  // A real puzzle, solved by blue yellow blue yellow.
  $('poster').innerHTML = [
    { guess: [2, 5, 0, 0], exact: 0, misplaced: 0 },
    { guess: [1, 4, 3, 4], exact: 1, misplaced: 1 },
    { guess: [1, 1, 4, 1], exact: 2, misplaced: 0 },
  ].map((clue) => `<div class="row">${clueRow(clue)}</div>`).join('');

  [...$('answer').children].forEach((slot, i) => slot.addEventListener('click', () => remove(i)));
  [...$('palette').children].forEach((button, c) => button.addEventListener('click', () => place(c)));
  $('check').addEventListener('click', check);
  $('single').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('quit').addEventListener('click', menu);
  $('back').addEventListener('click', menu);

  addEventListener('keydown', (e) => {
    if ($('game').hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const c = Number(e.key) - 1;
    if (c >= 0 && c < COLOURS) place(c);
    else if (e.key === 'Backspace') remove(answer.findLastIndex((x) => x !== null));
    else if (e.key === 'Enter' && e.target !== $('quit')) check();
    else return;
    e.preventDefault();
  });
}
