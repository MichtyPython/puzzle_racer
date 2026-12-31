// Screens and flow of the live race: rooms, lobby, race, result.
{
  const COUNTDOWN_MS = 3000;
  const $ = (id) => document.getElementById(id);

  let room = null;
  let phase = null; // null (no room), lobby, countdown, racing, out, done
  let countdown;

  // A small seeded generator (mulberry32), so everyone gets the same puzzles.
  const seeded = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };

  const players = () => Object.entries(room.players ?? {})
    .map(([id, p]) => ({ id, ...p }))
    .sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
  const isActive = (p) => p.online && p.lives > 0;
  const isFinished = () => Boolean(room.winner) || !players().some(isActive);
  const puzzles = (n) => `${n} ${n === 1 ? 'puzzle' : 'puzzles'}`;

  function element(tag, className, text = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  function playerCard(p, tag, withYou) {
    const card = element(tag, `player${isActive(p) ? '' : ' gone'}`);
    const hearts = element('span', 'hearts');
    hearts.innerHTML = Game.hearts(p.lives);
    hearts.role = 'img';
    hearts.ariaLabel = p.online ? Game.livesText(p.lives) : 'offline';
    const you = withYou && p.id === Room.uid ? ' (you)' : '';
    card.append(element('span', 'name', p.name + you), element('b', '', p.score), hearts);
    return card;
  }

  // ---- Rooms ----

  function openRooms(code = '') {
    phase = null;
    $('room-error').textContent = '';
    if (code) $('code').value = code;
    Game.show('rooms');
    (!$('name').value ? $('name') : code ? $('join') : $('create')).focus();
  }

  function remember(name) {
    try {
      localStorage.setItem('puzzle-racer-name', name);
      sessionStorage.setItem('puzzle-racer-room', Room.code);
    } catch { /* storage is a convenience only */ }
  }

  async function enter(connectToRoom) {
    const name = $('name').value.trim();
    if (!name) {
      $('room-error').textContent = 'Fill in your name first.';
      return $('name').focus();
    }
    const buttons = [$('create'), $('join')];
    buttons.forEach((b) => { b.disabled = true; });
    $('room-error').textContent = 'Connecting…';
    let problem;
    try {
      problem = await connectToRoom(name);
    } catch (error) {
      console.error(error);
      problem = 'Could not connect. Check your internet and try again.';
    }
    buttons.forEach((b) => { b.disabled = false; });
    $('room-error').textContent = problem ?? '';
    if (problem) return;
    remember(name);
    history.replaceState(null, '', `#race-${Room.code}`);
  }

  const create = () => enter((name) => Room.create(name, Number($('goal').value), onRoom));
  const join = () => enter((name) => {
    const code = $('code').value.trim().toUpperCase();
    return /^[A-Z0-9]{4}$/.test(code) ? Room.join(code, name, onRoom) : 'A room code has 4 letters or numbers.';
  });

  function leave() {
    clearInterval(countdown);
    Room.leave();
    room = phase = null;
    try { sessionStorage.removeItem('puzzle-racer-room'); } catch { /* fine */ }
    history.replaceState(null, '', location.pathname + location.search);
    Game.menu();
  }

  // ---- Room updates ----

  function onRoom(next) {
    room = next;
    const me = room?.players?.[Room.uid];
    if (!room || (!me && room.status === 'playing')) {
      leave();
      openRooms();
      $('room-error').textContent = 'You lost the connection to that room.';
      return;
    }
    if (room.status === 'lobby') {
      if (phase !== 'lobby') {
        clearInterval(countdown);
        Game.stop();
        if (phase !== null || !me) Room.setRacing(false);
        phase = 'lobby';
        $('copy').textContent = 'Copy invite link';
        Game.show('lobby');
      } else if (!me) {
        Room.setRacing(false); // the server dropped me during a hiccup: check in again
      }
      return drawLobby();
    }
    if (phase === 'lobby') startCountdown();
    else if (phase === null) startRace(me); // back after a reload
    drawRivals();
    if (isFinished() && phase !== 'countdown') {
      phase = 'done';
      Game.stop();
    }
    if (phase === 'out' || phase === 'done') drawResult();
  }

  function drawLobby() {
    const list = players().filter((p) => p.online);
    $('room-code').textContent = Room.code;
    $('lobby-goal').textContent = `First to solve ${puzzles(room.goal)} wins.`;
    $('lobby-players').replaceChildren(...list.map((p) =>
      element('li', 'player', p.name + (p.id === Room.uid ? ' (you)' : ''))));
    $('begin').disabled = list.length < 2;
    $('begin').textContent = list.length < 2 ? 'Waiting for players' : 'Start race';
  }

  function startCountdown() {
    phase = 'countdown';
    Room.setRacing(true);
    $('begin').disabled = true;
    const startAt = room.startAt;
    const step = () => {
      const left = Math.min(COUNTDOWN_MS, startAt + COUNTDOWN_MS - Room.now());
      if (left > 0) {
        $('begin').textContent = `Starting in ${Math.ceil(left / 1000)}`;
        return;
      }
      clearInterval(countdown);
      startRace({ score: 0, lives: 5, dealt: 0 });
    };
    clearInterval(countdown);
    countdown = setInterval(step, 100);
    step();
  }

  // ---- Race ----

  function startRace({ score, lives, dealt }) {
    if (lives === 0) {
      phase = 'out';
      return;
    }
    phase = 'racing';
    const { goal, seed } = room;
    Game.start({
      goal,
      random: (n) => seeded(seed + n * 7919),
      onProgress: Room.progress,
      onGoal: Room.claimWin,
      onOut: () => { phase = 'out'; if (isFinished()) phase = 'done'; drawResult(); },
      onQuit: leave,
    }, { solved: score, lives, dealt: Math.max(0, dealt - 1) });
    drawRivals();
  }

  function drawRivals() {
    $('rivals').replaceChildren(...players().filter((p) => p.id !== Room.uid).map((p) => playerCard(p, 'li')));
  }

  // ---- Result ----

  function drawResult() {
    const done = phase === 'done';
    const list = players().sort((a, b) => (b.id === room.winner) - (a.id === room.winner)
      || b.score - a.score || b.lives - a.lives);
    const winner = list.find((p) => p.id === room.winner);
    $('result-title').textContent = !done ? 'You’re out'
      : !winner ? 'No winner' : winner.id === Room.uid ? 'You win!' : `${winner.name} wins!`;
    $('result-note').textContent = !done ? `The race goes on until someone solves ${puzzles(room.goal)}.`
      : winner ? `First to solve ${puzzles(room.goal)}.` : `Nobody solved ${puzzles(room.goal)}.`;
    $('standings').replaceChildren(...list.map((p) => playerCard(p, 'li', true)));
    $('rematch').hidden = !done;
    if ($('result').hidden) {
      Game.show('result');
      $('result-title').focus();
    }
  }

  // ---- Wiring ----

  if (FIREBASE_CONFIG) {
    $('multi').disabled = false;
    $('multi').querySelector('small').remove();
  }
  try { $('name').value = localStorage.getItem('puzzle-racer-name') ?? ''; } catch { /* fine */ }

  const reportFailure = (promise) => promise.catch(() => {});
  $('multi').addEventListener('click', () => openRooms());
  $('create-form').addEventListener('submit', (e) => { e.preventDefault(); create(); });
  $('join-form').addEventListener('submit', (e) => { e.preventDefault(); join(); });
  $('rooms-back').addEventListener('click', Game.menu);
  $('begin').addEventListener('click', () => reportFailure(Room.begin()));
  $('rematch').addEventListener('click', () => reportFailure(Room.reset(players().filter((p) => !p.online).map((p) => p.id))));
  $('lobby-leave').addEventListener('click', leave);
  $('result-leave').addEventListener('click', leave);
  $('copy').addEventListener('click', async () => {
    const link = `${location.origin}${location.pathname}#race-${Room.code}`;
    try {
      await navigator.clipboard.writeText(link);
      $('copy').textContent = 'Link copied';
    } catch {
      $('copy').textContent = link;
    }
  });

  // An invite link opens the join form. After a reload, go straight back in.
  function followLink() {
    const code = location.hash.match(/^#race-([A-Z0-9]{4})$/i)?.[1].toUpperCase();
    if (!code || !FIREBASE_CONFIG || Room.code) return;
    openRooms(code);
    let last = null;
    try { last = sessionStorage.getItem('puzzle-racer-room'); } catch { /* fine */ }
    if (last === code && $('name').value) join();
  }
  addEventListener('hashchange', followLink);
  followLink();
}
