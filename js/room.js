// One race room in the Firebase Realtime Database. No screens in here.
const Room = (() => {
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0 or 1
  const MAX_PLAYERS = 4;
  const SCRIPTS = ['app', 'auth', 'database'].map((part) => `vendor/firebase-${part}-compat.js`);
  const FRESH = { score: 0, lives: 5, dealt: 0 };

  let db, uid, ready, serverOffset = 0;
  let code = null;
  let ref = null; // rooms/CODE
  let me = null; // my own player record
  let racing = false;
  let stopWatching = () => {};

  const now = () => Date.now() + serverOffset;
  const mine = () => ref.child('players').child(uid);
  const randomSeed = () => Math.floor(Math.random() * 2 ** 32);

  const loadScript = (src) => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.append(script);
  });

  async function open() {
    for (const src of SCRIPTS) await loadScript(src);
    const { emulator, ...config } = FIREBASE_CONFIG;
    firebase.initializeApp(config);
    const auth = firebase.auth();
    db = firebase.database();
    if (emulator) {
      auth.useEmulator('http://127.0.0.1:9099', { disableWarnings: true });
      db.useEmulator('127.0.0.1', 9000);
    }
    // Per tab, so two tabs on one computer are two players.
    await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
    uid = (await auth.signInAnonymously()).user.uid;
    db.ref('.info/serverTimeOffset').on('value', (snap) => { serverOffset = snap.val() ?? 0; });
  }

  const orTimeout = (promise) => Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Timed out')), 12_000)),
  ]);

  // Loads Firebase and signs in, once. A failed attempt can be tried again.
  function connect() {
    ready ??= open().catch((error) => {
      ready = null;
      if (globalThis.firebase?.apps?.length) firebase.app().delete();
      throw error;
    });
    return orTimeout(ready);
  }

  // Puts my record in the room, and tells the server what to do if I drop out:
  // disappear from a lobby, but stay visible as offline in a race.
  function checkIn() {
    const player = mine();
    player.onDisconnect().cancel();
    if (racing) {
      player.child('online').onDisconnect().set(false);
      return player.update({ online: true });
    }
    player.onDisconnect().remove();
    return player.set(me);
  }

  function watch(onChange) {
    const room = ref;
    const connected = db.ref('.info/connected');
    const onConnected = (snap) => { if (snap.val()) checkIn().catch(() => {}); };
    const onRoom = (snap) => onChange(snap.val());
    connected.on('value', onConnected);
    room.on('value', onRoom);
    stopWatching = () => {
      connected.off('value', onConnected);
      room.off('value', onRoom);
    };
  }

  const player = (name) => ({ name, ...FRESH, online: true, joinedAt: now() });

  async function create(name, goal, onChange) {
    await connect();
    for (let attempt = 1; ; attempt++) {
      code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
      ref = db.ref(`rooms/${code}`);
      me = player(name);
      racing = false;
      try {
        await orTimeout(ref.set({
          goal,
          seed: randomSeed(),
          status: 'lobby',
          createdAt: firebase.database.ServerValue.TIMESTAMP,
          players: { [uid]: me },
        }));
        break;
      } catch (error) {
        // The rules refuse a code that is in use: try another one.
        if (attempt === 5 || error.message === 'Timed out') throw error;
      }
    }
    watch(onChange);
  }

  // Resolves to null when joined, or to the reason why that is not possible.
  async function join(wanted, name, onChange) {
    await connect();
    const room = (await orTimeout(db.ref(`rooms/${wanted}`).get())).val();
    if (!room) return 'There is no room with that code.';
    const players = room.players ?? {};
    if (!players[uid]) {
      if (room.status === 'playing') return 'That race has already started.';
      if (Object.values(players).filter((p) => p.online).length >= MAX_PLAYERS) return `That room is full (${MAX_PLAYERS} players).`;
    }
    code = wanted;
    ref = db.ref(`rooms/${code}`);
    racing = room.status === 'playing';
    me = racing ? players[uid] : player(name);
    await orTimeout(checkIn());
    watch(onChange);
    return null;
  }

  function leave() {
    if (!ref) return;
    stopWatching();
    mine().onDisconnect().cancel();
    if (racing) mine().update({ online: false });
    else mine().remove();
    ref = code = null;
  }

  // Called when the room goes from lobby to race or back.
  function setRacing(value) {
    racing = value;
    if (!racing) me = { ...me, ...FRESH, online: true };
    checkIn().catch(() => {});
  }

  const begin = () => ref.update({
    status: 'playing', startAt: firebase.database.ServerValue.TIMESTAMP, winner: null,
  });
  // Back to the lobby for a new race, without the players who left.
  const reset = (gone) => ref.update({
    status: 'lobby', startAt: null, winner: null, seed: randomSeed(),
    ...Object.fromEntries(gone.map((id) => [`players/${id}`, null])),
  });
  const progress = (values) => mine().update(values);
  const claimWin = () => ref.child('winner').transaction((winner) => (winner === null ? uid : undefined));

  return {
    connect, create, join, leave, begin, reset, progress, claimWin, setRacing, now, MAX_PLAYERS,
    get uid() { return uid; },
    get code() { return code; },
  };
})();
