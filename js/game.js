// The puzzle board: input, clock, lives and score. Used alone for single player,
// and by multiplayer.js for a race.
const Game = (() => {
  const { SLOTS, COLOURS, score, isSame, createPuzzle } = Mastermind;
  const LIVES = 5;
  const WRONG_COST = 0.5; // lives
  const TIMEOUT_COST = 1;
  const FIRST_LIMIT_MS = 120_000;
  const FASTER_MS = 10_000; // taken off the clock for every solved puzzle
  const SHORTEST_LIMIT_MS = 40_000;
  const EASY_PUZZLES = 3; // the first puzzles of a game have a guess with all 4 feedback pins
  const NEXT_MS = 600; // how long a correct answer stays visible
  const REVEAL_MS = 3000; // how long the answer is shown when time runs out
  const HEART = 'M12 21C5 15 1 11 1 7a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 4-4 8-11 14z';
  const NAMES = ['red', 'yellow', 'green', 'blue', 'white', 'purple'];

  const $ = (id) => document.getElementById(id);
  let puzzle, dealt, answer, target, solved, lives, limit, deadline, ticker, nextTimer;
  // target: the hole that gets the next colour, or -1 when all are full.
  let drag = null;
  // In a race: { goal, random(n), onProgress(values), onGoal(), onOut(), onQuit() }.
  let race = null;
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

  function drawClues() {
    $('clues').innerHTML = puzzle.clues.map((clue) => `<li class="row">${clueRow(clue)}</li>`).join('');
    document.documentElement.style.setProperty('--rows', puzzle.clues.length + 1);
  }

  function drawAnswer() {
    [...$('answer').children].forEach((slot, i) => {
      const c = answer[i];
      const empty = c === null;
      slot.className = (empty ? 'hole' : `peg c${c}`) + (i === target ? ' target' : '');
      slot.ariaPressed = i === target;
      slot.ariaLabel = `Place ${i + 1}: ${empty ? 'empty' : NAMES[c]}`;
    });
    $('check').disabled = !playing || answer.includes(null);
  }

  function clearAnswer() {
    answer = Array(SLOTS).fill(null);
    target = 0;
    drawAnswer();
  }

  function livesText(lives) {
    const whole = Math.floor(lives);
    const count = `${whole || ''}${lives > whole ? '½' : ''}`;
    return `${count} ${lives > 1 ? 'lives' : 'life'} left`;
  }

  const hearts = (lives) => Array.from({ length: LIVES }, (_, i) =>
    `<svg viewBox="0 0 24 22" class="${lives <= i ? 'lost' : lives - i === 0.5 ? 'half' : ''}">${`<path d="${HEART}"/>`.repeat(2)}</svg>`).join('');

  function drawSolved() {
    $('solved').textContent = race ? `${solved}/${race.goal}` : solved;
  }

  const report = () => race?.onProgress({ score: solved, lives, dealt });

  function drawLives() {
    $('lives').ariaLabel = livesText(lives);
    $('lives').innerHTML = hearts(lives);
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

  function loseLives(cost, why, ms) {
    lives = Math.max(0, lives - cost);
    drawLives();
    report();
    if (lives === 0) return gameOver();
    say(`${why} ${livesText(lives)}.`, ms);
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

  // Out of time. The answer is shown in the holes, then a new puzzle comes.
  function timeout() {
    stop();
    loseLives(TIMEOUT_COST, 'Time’s up.', REVEAL_MS);
    if (lives === 0) return;
    answer = [...puzzle.secret];
    target = -1;
    drawAnswer();
    $('answer').classList.add('shown');
    nextTimer = setTimeout(nextPuzzle, REVEAL_MS);
  }

  function nextPuzzle() {
    dealt++;
    puzzle = createPuzzle(dealt <= EASY_PUZZLES ? 4 : 3, race?.random(dealt));
    report();
    drawClues();
    $('answer').classList.remove('right', 'wrong', 'shown');
    playing = true;
    clearAnswer();
    startClock();
  }

  function stop() {
    playing = false;
    clearInterval(ticker);
    clearTimeout(nextTimer);
    endDrag();
  }

  function start(newRace = null, from = { solved: 0, lives: LIVES, dealt: 0 }) {
    stop();
    race = newRace;
    ({ solved, lives, dealt } = from);
    document.documentElement.classList.toggle('race', race !== null);
    $('rivals').hidden = race === null;
    $('quit').textContent = race ? 'Leave' : 'Menu';
    drawSolved();
    $('status').textContent = '';
    $('status').classList.remove('say');
    drawLives();
    show('game');
    nextPuzzle();
  }

  function gameOver() {
    stop();
    if (race) return race.onOut();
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
    if (!playing || i < 0) return;
    answer[i] = null;
    target = i;
    drawAnswer();
  }

  // First click selects a hole, a second click empties it.
  function select(i) {
    if (!playing) return;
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
      drawSolved();
      report();
      $('answer').classList.add('right');
      $('check').disabled = true;
      if (race && solved >= race.goal) return race.onGoal();
      say('Correct!');
      nextTimer = setTimeout(nextPuzzle, NEXT_MS);
    } else {
      // A wrong guess joins the board as one more clue.
      puzzle.clues.push({ guess: answer, ...score(answer, puzzle.secret) });
      drawClues();
      $('clues').scrollTop = $('clues').scrollHeight;
      clearAnswer();
      loseLives(WRONG_COST, 'Wrong.');
    }
  }

  // Dragging uses pointer events, so it works with a mouse, a finger and a pen.
  // A press that hardly moves stays a normal click.
  function startDrag(e, colour, from) {
    if (!playing || drag || !e.isPrimary || e.button !== 0 || colour === null) return;
    drag = { colour, from, id: e.pointerId, x: e.clientX, y: e.clientY, ghost: null, over: -1 };
  }

  // The hole under the pointer, or the closest one within a peg's reach.
  function holeAt(x, y) {
    let best = -1;
    let reach = $('answer').children[0].offsetWidth;
    [...$('answer').children].forEach((slot, i) => {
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
  $('single').addEventListener('click', () => start());
  $('again').addEventListener('click', () => start());
  $('quit').addEventListener('click', () => (race ? race.onQuit() : menu()));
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

  return { start, stop, show, menu, hearts, livesText };
})();
