{
  const { SLOTS, COLOURS, isSame, createPuzzle } = Mastermind;
  const LIVES = 5;
  const FIRST_LIMIT_MS = 120_000;
  const FASTER_MS = 10_000; // taken off the clock for every solved puzzle
  const SHORTEST_LIMIT_MS = 40_000;
  const NEXT_MS = 600; // how long a correct answer stays visible
  const REVEAL_MS = 3000; // how long the answer is shown when time runs out
  const NAMES = ['red', 'yellow', 'green', 'blue', 'white', 'purple'];

  const $ = (id) => document.getElementById(id);
  let puzzle, answer, target, solved, lives, limit, deadline, ticker, nextTimer;
  // target: the hole that gets the next colour, or -1 when all are full.
  let revealed; // holes given away from the left, locked for this puzzle
  let failed; // wrong guesses for this puzzle
  let drag = null;
  let playing = false; // false in the menus and between two puzzles

  const peg = (c) => `<span class="peg c${c}" role="img" aria-label="${NAMES[c]}"></span>`;

  function clueRow({ guess, exact, misplaced }) {
    const keys = Array.from({ length: SLOTS }, (_, i) =>
      `<i class="key ${i < exact ? 'exact' : i < exact + misplaced ? 'misplaced' : ''}"></i>`).join('');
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
      slot.className = (empty ? 'hole' : `peg c${c}`) + (i === target ? ' target' : '') + (i < revealed ? ' locked' : '');
      slot.ariaPressed = i === target;
      slot.ariaLabel = `Place ${i + 1}: ${empty ? 'empty' : NAMES[c]}${i < revealed ? ', given' : ''}`;
    });
    $('check').disabled = !playing || answer.includes(null);
  }

  function clearAnswer() {
    answer = puzzle.secret.map((c, i) => (i < revealed ? c : null));
    target = revealed;
    drawAnswer();
  }

  function drawFailed() {
    $('failed').innerHTML = failed.length === 0 ? '' : '<span>Failed</span>'
      + failed.map((guess) => `<span class="mini">${guess.map(peg).join('')}</span>`).join('');
  }

  function drawLives() {
    $('lives').ariaLabel = `${lives} of ${LIVES} lives left`;
    [...$('lives').children].forEach((heart, i) => heart.classList.toggle('lost', i >= lives));
  }

  function replay(element, name) {
    element.classList.remove(name);
    void element.offsetWidth; // restart the CSS animation
    element.classList.add(name);
  }

  function say(text, ms = 1800) {
    $('status').textContent = text;
    $('status').style.animationDuration = `${ms}ms`;
    replay($('status'), 'say');
  }

  function loseLife(why, ms) {
    lives--;
    drawLives();
    if (lives === 0) return gameOver();
    say(`${why} ${lives} ${lives === 1 ? 'life' : 'lives'} left.`, ms);
    replay($('answer'), 'wrong');
  }

  function startClock() {
    limit = Math.max(SHORTEST_LIMIT_MS, FIRST_LIMIT_MS - solved * FASTER_MS);
    deadline = Date.now() + limit;
    clearInterval(ticker);
    ticker = setInterval(tick, 100);
    tick();
  }

  function tick() {
    const left = Math.max(0, deadline - Date.now());
    const seconds = Math.ceil(left / 1000);
    $('clock').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    $('bar').style.transform = `scaleX(${left / limit})`;
    $('game').classList.toggle('hurry', left <= 10_000);
    if (left === 0) timeout();
  }

  // Out of time costs a life. The answer is shown in the holes, then a new puzzle comes.
  function timeout() {
    stop();
    loseLife('Time’s up.', REVEAL_MS);
    if (lives === 0) return;
    answer = [...puzzle.secret];
    target = -1;
    drawAnswer();
    $('answer').classList.add('shown');
    nextTimer = setTimeout(nextPuzzle, REVEAL_MS);
  }

  function nextPuzzle() {
    puzzle = createPuzzle();
    document.documentElement.style.setProperty('--rows', puzzle.clues.length + 1);
    $('clues').innerHTML = puzzle.clues.map((clue) => `<li class="row">${clueRow(clue)}</li>`).join('');
    $('answer').classList.remove('right', 'wrong', 'shown');
    playing = true;
    revealed = 0;
    failed = [];
    drawFailed();
    clearAnswer();
    startClock();
  }

  function stop() {
    playing = false;
    clearInterval(ticker);
    clearTimeout(nextTimer);
    endDrag();
  }

  function start() {
    stop();
    solved = 0;
    lives = LIVES;
    $('solved').textContent = solved;
    $('status').textContent = '';
    $('status').classList.remove('say');
    drawLives();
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

  function place(c, i = target) {
    if (!playing || i < 0) return;
    answer[i] = c;
    // Move on to the next empty hole, wrapping around.
    const order = answer.map((_, step) => (i + step) % SLOTS);
    target = order.find((slot) => answer[slot] === null) ?? -1;
    drawAnswer();
  }

  function remove(i) {
    if (!playing || i < revealed) return;
    answer[i] = null;
    target = i;
    drawAnswer();
  }

  // First click selects a hole, a second click empties it.
  function select(i) {
    if (!playing || i < revealed) return;
    if (i === target) return remove(i);
    target = i;
    drawAnswer();
  }

  function swap(from, to) {
    if (!playing || from === to) return;
    [answer[from], answer[to]] = [answer[to], answer[from]];
    target = answer.indexOf(null);
    drawAnswer();
  }

  function check() {
    if (!playing || answer.includes(null)) return;
    if (Date.now() >= deadline) return timeout();
    if (isSame(answer, puzzle.secret)) {
      stop();
      solved++;
      $('solved').textContent = solved;
      $('answer').classList.add('right');
      $('check').disabled = true;
      say('Correct!');
      nextTimer = setTimeout(nextPuzzle, NEXT_MS);
    } else {
      failed.push(answer);
      revealed = 1;
      drawFailed();
      clearAnswer();
      loseLife('Wrong.');
    }
  }

  // Dragging uses pointer events, so it works with a mouse, a finger and a pen.
  // A press that hardly moves stays a normal click.
  function startDrag(e, colour, from) {
    if (!playing || drag || !e.isPrimary || e.button !== 0 || colour === null) return;
    if (from !== null && from < revealed) return;
    drag = { colour, from, id: e.pointerId, x: e.clientX, y: e.clientY, ghost: null, over: -1 };
  }

  // The hole under the pointer, or the closest one within a peg's reach.
  function holeAt(x, y) {
    let best = -1;
    let reach = $('answer').children[0].offsetWidth;
    [...$('answer').children].forEach((slot, i) => {
      if (i < revealed) return;
      const box = slot.getBoundingClientRect();
      const distance = Math.hypot(x - box.x - box.width / 2, y - box.y - box.height / 2);
      if (distance < reach) [best, reach] = [i, distance];
    });
    return best;
  }

  function moveDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.ghost = document.createElement('span');
      drag.ghost.className = `peg ghost c${drag.colour}`;
      document.body.append(drag.ghost);
    }
    drag.ghost.style.left = `${e.clientX}px`;
    drag.ghost.style.top = `${e.clientY}px`;
    drag.over = holeAt(e.clientX, e.clientY);
    [...$('answer').children].forEach((slot, i) => slot.classList.toggle('over', i === drag.over));
  }

  function endDrag() {
    drag?.ghost?.remove();
    drag = null;
    for (const slot of $('answer').children) slot.classList.remove('over');
  }

  function drop(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { ghost, over, colour, from } = drag;
    endDrag();
    if (!ghost) return;
    // The browser may still send a click for this press; ignore that one.
    const ignore = (click) => click.stopPropagation();
    addEventListener('click', ignore, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', ignore, { capture: true }));
    if (over < 0) return;
    if (from === null) place(colour, over);
    else swap(from, over);
  }

  $('answer').innerHTML = '<button class="hole"></button>'.repeat(SLOTS);
  $('lives').innerHTML = '<svg viewBox="0 0 24 22"><path d="M12 21C5 15 1 11 1 7a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 4-4 8-11 14z"/></svg>'.repeat(LIVES);
  $('palette').innerHTML = Array.from({ length: COLOURS }, (_, c) =>
    `<button class="peg c${c}" aria-label="${NAMES[c]}"></button>`).join('');
  // A real puzzle, solved by blue yellow blue yellow.
  $('poster').innerHTML = [
    { guess: [2, 5, 0, 0], exact: 0, misplaced: 0 },
    { guess: [1, 4, 3, 4], exact: 1, misplaced: 1 },
    { guess: [1, 1, 4, 1], exact: 2, misplaced: 0 },
  ].map((clue) => `<div class="row">${clueRow(clue)}</div>`).join('');

  [...$('answer').children].forEach((slot, i) => {
    slot.addEventListener('click', () => select(i));
    slot.addEventListener('pointerdown', (e) => startDrag(e, answer[i], i));
  });
  [...$('palette').children].forEach((button, c) => {
    button.addEventListener('click', () => place(c));
    button.addEventListener('pointerdown', (e) => startDrag(e, c, null));
  });
  addEventListener('pointermove', moveDrag);
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', endDrag);
  $('check').addEventListener('click', check);
  $('single').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('quit').addEventListener('click', menu);
  $('back').addEventListener('click', menu);

  addEventListener('keydown', (e) => {
    if ($('game').hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const c = Number(e.key) - 1;
    if (c >= 0 && c < COLOURS) place(c);
    else if (e.key === 'Backspace') remove(answer[target] != null ? target : answer.findLastIndex((x) => x !== null));
    else if (e.key === 'Enter' && e.target !== $('quit')) check();
    else return;
    e.preventDefault();
  });
}
