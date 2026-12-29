/* Race Board (Henry, Nov 9): a 60-square race. On its turn a team answers a question.
   Questions come in 4 tiers: easy (1 die, mostly 1-3), regular (1 fair die), hard (2 dice, mostly 7+) and
   impossible (2 dice, mostly 9+); hard and impossible are rarer. Wrong = roll the back die and move back.
   Exact roll to finish: extra steps bounce back. Squares: ★ forward, ⚠ back, 🎲 roll again, ? chance card,
   plus hidden squares that work only for the first team there: a trap that skips your next turn and a slide forward.
   A bonus move forward (★, chance card, slide) sets off nothing where it lands.
   Points (for the Sheet and the podium) = squares from START, plus 3 / 2 / 1 for finishing 1st / 2nd / 3rd.
   Questions: Race Board's own bank for the level (+ Henry's Questions tab), or the unit picked on the setup screen.
   The teacher's team doesn't race.
   Christmas Race Board (Henry, Nov 2026) runs this same file from games/christmas-race-board/: its content.json
   adds a title, tier shares, one question bank for every level (questions.all), 🎄 Challenge squares + a deck of
   Challenge cards (landing = draw one and do it), and Forfeit cards (after a wrong answer: do a forfeit and stay put,
   or roll the back dice; no forfeit after Risk it). Without those keys this is the normal Race Board. */
(function () {
  'use strict';
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#A7D129', '#9B7BFF', '#4CC9F0', '#FF9EC7', '#FFB27A', '#7CE0B3', '#E8D38C'];
  // pips on a 3 x 3 grid; 7-9 are for the Golden Dice (4 to 9)
  var FACES = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
    7: [0, 2, 3, 4, 5, 6, 8], 8: [0, 1, 2, 3, 5, 6, 7, 8], 9: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
  var BIG_MIN = 4; // a big die shows 4 to 9, so two big dice never total less than 8
  var COLS = 12, FINISH = 59; // squares 0 (START) to 59 (FINISH), a snake of 12 x 5
  var SPECIAL = {
    4: { t: 'chance' }, 8: { t: 'go', n: 2 }, 11: { t: 'chance' }, 15: { t: 'back', n: 2 }, 18: { t: 'chance' }, 22: { t: 'again' },
    26: { t: 'chance' }, 30: { t: 'go', n: 3 }, 33: { t: 'swap' }, // Dec 22 (Henry): Switch places is its own square in the middle, no longer a chance card
     37: { t: 'back', n: 3 }, 41: { t: 'chance' }, 44: { t: 'go', n: 2 },
    47: { t: 'again' }, 48: { t: 'chance' }, 52: { t: 'back', n: 3 }, 55: { t: 'chance' },
  };
  var SLIDE = 8; // the secret slide: forward 8
  var BONUS = [3, 2, 1];
  // how often each tier comes up, and its dice (Henry, Nov 11). A wrong answer rolls the same dice backwards.
  var TIERS = {
    easy: { label: 'Easy', share: 30, dice: 1, big: false, note: '1 die' },
    regular: { label: 'Regular', share: 45, dice: 1, big: false, note: '1 die' },
    hard: { label: 'Hard', share: 17, dice: 2, big: false, note: '2 dice!' },
    impossible: { label: 'Impossible', share: 8, dice: 2, big: true, note: '2 Golden Dice (8+)!!' },
  };
  /** The dice for an answer: right = forward, wrong = the back dice. Risk It: 2 Golden Dice (3 on an impossible
      question) if right, 2 big back dice if wrong. */
  function diceFor(tier, right, risk) {
    var t = TIERS[tier] || TIERS.regular;
    if (risk) return { n: right && tier === 'impossible' ? 3 : 2, big: true, back: !right };
    return { n: t.dice, big: t.big, back: !right, lean: right && (t === TIERS.easy || t === TIERS.regular) };
  }
  var ORDER = ['easy', 'regular', 'hard', 'impossible'];
  var GAME_TITLE = 'Quiz Grand Prix'; // was Quiz Dash (Nov 25: racing theme)
  var RACING = false; // the racing theme (racing.js, or xmas-rides.js for North Pole Grand Prix): rides, puns, story cards, overtakes, podium
  var XMAS = null; // Christmas Race Board (content.json "christmas"): { squares: [n], challenge: [{ title, text }], forfeit: [{ title, text }] }
  // chance cards (Henry's list + a few more); each is equally likely
  var CHANCE = [
    { id: 'back2', text: 'Go back 2 squares.' },
    { id: 'ahead3', text: 'Move ahead 3 squares!' },
    { id: 'ahead1', text: 'Move ahead 1 square.' },
    { id: 'roll2', text: 'Double dice roll: roll 2 dice now!' },
    { id: 'again', text: 'Roll again!' },
    { id: 'dbl', text: 'Double dice: your next right answer rolls 2 dice.' },
    { id: 'skip', text: 'Oh no! Skip your next turn.' },
    { id: 'mathsci', text: 'Your next question is a math or science question.' },
    { id: 'swap', text: 'Switch places with the team of your choice!', w: 3 }, // Henry: more of these
    { id: 'shield', text: 'Shield 🛡: your next wrong answer does not move you back.' },
    { id: 'others', text: 'Everyone else goes back 1 square!' },
    { id: 'leap', text: 'Leapfrog: jump just past the team in front of you.' },
  ];
  var $ = function (id) { return document.getElementById(id); };
  var esc = KruQuiz.esc;

  // ---------- big event banners (shared kru-fx.js, Henry Nov 19): race theme, or Christmas for Christmas Dash ----------
  var FX = {
    race: {
      right: ['checkflag', 'CORRECT!', '{t} hits the gas!', 'good'], wrong: ['cone', 'INCORRECT', '{e}', 'bad'],
      riskWin: ['flame', 'RISK PAID OFF!', '{t} rolls 2 GOLDEN DICE!', 'magic'], riskLose: ['oil', 'INCORRECT', '{e}', 'bad'],
      shield: ['shield', 'SHIELD UP!', '{t} does not move back!', 'good'], go: ['rocket', 'TURBO BOOST!', '{t}: forward {n}!', 'good'],
      back: ['oil', 'OIL SLICK!', '{t}: back {n}!', 'bad'], again: ['dice', 'ROLL AGAIN!', '{t} gets another roll!', 'magic'],
      finish: ['trophy', 'FINISH LINE!', '{t} finishes {place}!', 'good', 'fanfare'], free: ['ticket', 'FREE PLAY!', '{t} rolls for free!', 'magic'],
      fifty: ['fifty', 'PIT CREW 50/50!', 'Two wrong answers spin off the track!', 'magic'], time: ['stopwatch', 'EXTRA LAP TIME!', '+20 seconds for {t}!', 'magic'], riskOn: ['flame', 'PEDAL TO THE METAL!', 'Right: 2 Golden Dice. Wrong: 2 Golden Dice back!', 'boom'], skip: ['pit', 'PIT STOP!', '{t} loses this turn: {why}', 'bad'], bounce: ['stopwatch', 'EXACT FINISH!', '{t} bounced back {n}: roll the exact number to finish!', 'magic'],
    },
    xmas: {
      right: ['gift', 'HO HO HO!', '{t} got it right!', 'good'], wrong: ['coal', 'INCORRECT', '{e}', 'bad'],
      riskWin: ['star', 'CHRISTMAS MIRACLE!', '{t} rolls 2 GOLDEN DICE!', 'magic'], riskLose: ['coal', 'INCORRECT', '{e}', 'bad'],
      shield: ['shield', 'SNOW SHIELD!', '{t} does not move back!', 'good'], go: ['sleigh', 'SLEIGH RIDE!', '{t}: forward {n}!', 'good'],
      back: ['snowflake', 'SLIPPED ON THE ICE!', '{t}: back {n}!', 'bad'], again: ['dice', 'ROLL AGAIN!', '{t} gets another roll!', 'magic'],
      finish: ['tree', 'HOME FOR CHRISTMAS!', '{t} finishes {place}!', 'good', 'fanfare'], free: ['gift', 'FREE GIFT!', '{t} rolls for free!', 'magic'],
      fifty: ['fifty', 'ELF HELP 50/50!', 'Two wrong answers melt like snow!', 'magic'], time: ['stopwatch', 'EXTRA COCOA TIME!', '+20 seconds for {t}!', 'magic'], riskOn: ['flame', 'NAUGHTY OR NICE?', 'Right: 2 Golden Dice. Wrong: 2 Golden Dice back!', 'boom'], skip: ['snowflake', 'FROZEN!', '{t} loses this turn: {why}', 'bad'], bounce: ['stopwatch', 'EXACT FINISH!', '{t} bounced back {n}: roll the exact number to arrive!', 'magic'],
    },
  };
  // Christmas Dash: correct answers rotate through different cheers (title + line), never the same one twice in a row
  var XRIGHT = [
    ['HO HO HO!', '{t} got it right!'], ['SANTA APPROVES!', '{t} is on the nice list!'], ['MERRY MAGIC!', 'Great answer, {t}!'],
    ['JOLLY GOOD!', '{t} knows their stuff!'], ['SLEIGH-TASTIC!', '{t} zooms ahead!'], ['WONDERFUL!', 'The elves cheer for {t}!'],
    ['GOLD STAR!', '{t} earns a Christmas star!'], ['FA LA LA LA!', 'Perfect, {t}!'], ['DING DING DING!', 'Bells ring for {t}!'], ['MERRY CORRECT!', 'Santa is proud of {t}!'],
  ];
  // wrong answers: INCORRECT plus a line of encouragement (also rotating)
  var ENC = [
    'Good try! You can get the next one!', 'So close! Keep going!', "Don't give up, team!", 'Every mistake helps you learn!',
    'Shake it off and keep racing!', 'Nice effort, team!', 'You can do it! Try again next turn!', 'Learning in progress… keep it up!',
  ];
  var XENC = [
    'Santa still believes in you!', 'Keep your Christmas spirit up!', 'Good try! The elves are cheering!', 'Even Rudolph gets lost sometimes!',
    'Shake it off, team! Next time!', 'Keep going! The magic is coming!', "Great effort! Don't give up!", 'Santa says: try again next turn!',
  ];
  var lastPick = {};
  function rot(key, list) {
    var i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === lastPick[key]) i = (i + 1) % list.length;
    lastPick[key] = i;
    return list[i];
  }
  function fill(text, v) { return String(text || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; }); }
  /** A big banner for an event, then `then` (straight away if the banners aren't loaded). */
  function fx(key, v, then, wait) {
    var e = (FX[XMAS ? 'xmas' : 'race'] || {})[key];
    if (!e || !window.KruFx) { if (then) then(); return; }
    v = v || {};
    var title = e[1], sub = e[2], art = e[0];
    if (XMAS && key === 'right') { var r = rot('xr', XRIGHT); title = r[0]; sub = r[1]; }
    if (RACING && KruRacing.POOLS[key]) { var rp = rot('rp' + key, KruRacing.POOLS[key]); title = rp[0]; sub = rp[1]; }
    if (RACING && VEHICLE_FX.indexOf(key) >= 0) art = vehicleFor(v.id) || art;
    if (title === 'INCORRECT') v.e = rot(XMAS ? 'xe' : 're', XMAS ? XENC : RACING ? KruRacing.ENC : ENC);
    // Nov 26: the vehicle moves in the pop-up: zooms in on a right answer, spins out on a wrong one, bounces at the finish...
    var motion = RACING && VEHICLE_FX.indexOf(key) >= 0 ? VMOTION[key] : undefined;
    KruFx.show({ art: art, title: title, sub: fill(sub, v), mood: e[3], sound: e[4], motion: motion, wait: wait || 2700, then: then }); // 1 s longer than before
  }
  /** A quick banner at the top (power-ups inside the question), never in the way. */
  function fxFlash(key, sub) {
    var e = (FX[XMAS ? 'xmas' : 'race'] || {})[key];
    if (e && window.KruFx) KruFx.flash({ art: RACING && key === 'skip' ? vehicleFor() || e[0] : e[0], title: e[1], sub: sub, mood: key === 'skip' ? 'bad' : 'good', wait: 2400 });
  }
  // the racing theme: each team drives its own vehicle (by its place in the team list); pop-ups show it
  var VEHICLE_FX = ['right', 'wrong', 'riskWin', 'riskLose', 'shield', 'go', 'back', 'again', 'finish', 'free', 'skip', 'bounce'];
  var VMOTION = { right: 'zoom', go: 'zoom', free: 'zoom', riskWin: 'zoom', finish: 'bounce', again: 'tumble', shield: 'ripple', bounce: 'bounce', wrong: 'spinout', riskLose: 'spinout', back: 'spinout', skip: 'shake' };
  function vehicleFor(id) {
    var t = racer(id || (current() && current().id));
    return t && window.KruRacing ? KruRacing.vehicle(rideIdx(t), color(t)) : '';
  }

  var POOL = {}, MATHSCI = [], teams = [], racers = [], INTRO = [], INTRO_ALL = [];
  // Christmas Race Board: questions already asked to any group, kept on the phone across games (Kru.saveKeep).
  // A question comes back only after every question in the bank has been asked once (Henry, Nov 18).
  var MEMORY = false, USED = {}, BANK = [];
  var S = null; // saved: { v, level, pos, finished, turn, order: {tier: [i]}, qi: {tier: n}, msOrder, msI, secs, last, skip, shield, dbl, mathsci, secret, powers, extra }
  var busy = false, left = 0, total = 0, running = false, endAt = 0, timer = 0, audio = null;
  var Q = null; // the question on screen: { q, tier, ... }

  function save() { Kru.saveState(S); }
  var host = null; // Mini Games (games/shared/kru-mini.js); the saved part is S.mini
  // squares for winning a duel; a die moves one square for every four dots, 5 squares at most
  var MINI = { bonus: 3, pip: 0.25, cap: 5 };
  // Henry, Dec 2026: with 2 or 3 teams the race ends when only one team is still running (it takes the last place);
  // with more teams it can be raced to the end (the podium shows once three are home)
  function endsAt() { var n = racers.length; return n > 3 ? n : Math.max(1, n - 1); }
  function raceOver() { return S.finished.length >= endsAt(); }
  /** Teams still racing: a team at FINISH sits the Mini Games out. */
  function miniTeams() { return racers.filter(function (t) { return S.finished.indexOf(t.id) < 0; }); }
  /** Mini Game points move the vehicle. It stops one square short of FINISH and sets off no squares. */
  function miniAward(id, n) {
    if (S.finished.indexOf(id) >= 0) return 0;
    var from = pos(id), to = Math.max(from, Math.min(FINISH - 1, from + n));
    if (to !== from) { if (slide[id] == null) slide[id] = from; setPos(id, to); renderTrack(); } // drawn where it was until the game closes
    return to - from;
  }
  function shuffle(a) {
    for (var j = a.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var x = a[j]; a[j] = a[k]; a[k] = x; }
    return a;
  }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function pos(id) { return S.pos[id] || 0; }
  /** Where a piece is drawn: behind its real square while Mini Game spaces still have to be walked. */
  var slide = {};
  function at(id) { return slide[id] != null ? slide[id] : pos(id); }
  /** Back from a Mini Game: the winners' vehicles drive their spaces (no squares go off), then `then`. */
  function walk(then) {
    var ids = Object.keys(slide);
    if (!ids.length) { then(); return; }
    var k = 0;
    busy = true;
    (function step() {
      var left = ids.filter(function (id) { return slide[id] != null && slide[id] < pos(id); });
      if (!left.length) {
        slide = {}; fxMove = null; busy = false; renderTrack();
        setTimeout(then, 500);
        return;
      }
      left.forEach(function (id) { slide[id]++; });
      fxMove = { id: left[0], boost: true, back: false, trail: [], crash: false };
      moveSound(k++, slide[left[0]]);
      renderTrack();
      setTimeout(step, 320);
    })();
  }
  function points(id) { var f = S.finished.indexOf(id); return pos(id) + (f >= 0 && f < BONUS.length ? BONUS[f] : 0); }
  /** The ride a team drew in the reveal (0-9); before the reveal, the team's place in the list. */
  function rideIdx(t) { var r = S && S.rides && S.rides[t.id]; return r != null ? r : Math.max(0, racers.indexOf(t)); }
  /** A team's colour: the colour of its ride in the racing games (board piece, scoreboard, pop-ups), else by place. */
  function color(t) {
    if (RACING && S && S.rides && S.rides[t.id] != null) return (S.rcol && S.rcol[t.id]) || KruRacing.color(S.rides[t.id]);
    return COLORS[teams.indexOf(t) % COLORS.length];
  }
  function current() { return racers[S.turn % Math.max(1, racers.length)]; }
  function racer(id) { return racers.filter(function (x) { return x.id === id; })[0]; }
  function weighted(w) { var sum = 0, i; for (i = 0; i < w.length; i++) sum += w[i]; var r = Math.random() * sum; for (i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; } return w.length - 1; }

  /** Where a square sits on the screen: a snake, 12 per row. */
  function cell(n) {
    var row = Math.floor(n / COLS), col = n % COLS;
    return { row: row + 1, col: row % 2 ? COLS - col : col + 1 };
  }

  // ---------- sound (after a tap) ----------
  function unlockAudio() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
  }
  function tone(freqs, gap, dur) {
    if (!audio) return;
    try {
      freqs.forEach(function (f, i) {
        var t = audio.currentTime + i * (gap || 0.15), o = audio.createOscillator(), g = audio.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.33, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.25));
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + (dur || 0.25) + 0.05);
      });
    } catch (e) {}
  }

  /** A boost / nitro step: a buzzing engine note that climbs higher with every square, so it sounds more powerful. */
  function zoom(k) {
    if (!audio) return;
    try {
      var t = audio.currentTime, f = Math.min(1500, 620 + k * 90), o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.19);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.25);
    } catch (e) {}
  }
  /** Landing after going backwards: a crash (noise burst) with a low thud. */
  function crash() {
    if (!audio) return;
    try {
      var t = audio.currentTime, len = Math.floor(audio.sampleRate * 0.55), buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      var src = audio.createBufferSource(), flt = audio.createBiquadFilter(), g = audio.createGain();
      src.buffer = buf; flt.type = 'bandpass'; flt.frequency.value = 1400; flt.Q.value = 0.6;
      g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      src.connect(flt); flt.connect(g); g.connect(audio.destination); src.start(t);
      var o = audio.createOscillator(), og = audio.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.3);
      og.gain.setValueAtTime(0.6, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(og); og.connect(audio.destination); o.start(t); o.stop(t + 0.4);
    } catch (e) {}
  }

  /** One forward step. North Pole Grand Prix plays Jingle Bells, a note a square; the other game a rising blip. */
  var JINGLE = [659, 659, 659, 659, 659, 659, 659, 784, 523, 587, 659, 698, 698, 698, 698, 698, 659, 659, 659, 659, 587, 587, 659, 587, 784];
  var jingleAt = 0, jingleTime = 0;
  function moveSound(k, square) {
    if (!XMAS) { tone([520 + square * 6], 0, 0.08); return; }
    // one move goes on from the last: short moves still add up to the tune; a long pause starts it again
    if (Date.now() - jingleTime > 30000) jingleAt = 0;
    jingleTime = Date.now();
    tone([JINGLE[jingleAt++ % JINGLE.length]], 0, 0.22);
  }

  // ---------- the track ----------
  function squareLabel(n) {
    var sp = SPECIAL[n], sec = S.secret;
    if (n === 0) return 'START';
    if (n === FINISH) return 'FINISH';
    if (sec.trapUsed && n === sec.trap) return RACING ? KruRacing.SECRET.trapSq : '🪤';
    if (sec.slideUsed && n === sec.slide) return RACING ? KruRacing.SECRET.slideSq : '🛝';
    if (!sp) return String(n);
    if (sp.t === 'xmas') return '🎄';
    return sp.t === 'go' ? '★+' + sp.n : sp.t === 'back' ? '⚠−' + sp.n : sp.t === 'again' ? '🎲' : sp.t === 'swap' ? '⇄' : '?';
  }
  /** Extra classes for the piece that is moving: fire for a boost, a spin going backwards, a wobble after the crash. */
  function mv(t) { return fxMove && fxMove.id === t.id ? (fxMove.boost ? ' boost' : '') + (fxMove.back ? ' spin' : '') + (fxMove.crash ? ' crash' : '') : ''; }
  /** Nov 26: on a row that runs right to left the vehicle is mirrored, so it drives forward instead of reversing. */
  function goesLeft(n) {
    var a = cell(n), b = n < FINISH ? cell(n + 1) : null, d = b && b.row === a.row ? b.col - a.col : 0;
    if (!d && n > 0) { var p = cell(n - 1); if (p.row === a.row) d = a.col - p.col; }
    return d < 0;
  }
  function renderTrack() {
    var html = '';
    for (var n = 0; n <= FINISH; n++) {
      var c = cell(n), sp = SPECIAL[n];
      var used = (S.secret.trapUsed && n === S.secret.trap) || (S.secret.slideUsed && n === S.secret.slide);
      var on = racers.filter(function (t) { return at(t.id) === n; });
      var flame = !!(fxMove && fxMove.trail && fxMove.trail.indexOf(n) >= 0);
      var cls = 'sq' + (n === 0 ? ' start' : n === FINISH ? ' finish' : '') + (sp ? ' ' + sp.t : '') + (used ? ' secret' : '') + (on.length > 3 ? ' crowd' : '') + (flame ? ' flame' : '');
      var here = on.map(function (t) {
        if (RACING && on.length > 1) return '<i class="piece orb' + (current() && t.id === current().id ? ' now' : '') + mv(t) + '" style="--c:' + color(t) + '" title="' + esc(t.name) + '">' + Kru.teamNo(t) + '</i>'; // several teams on one square: a glowing orb each, so every team shows
        if (RACING) return '<i class="piece ride' + (goesLeft(n) ? ' left' : '') + (current() && t.id === current().id ? ' now' : '') + mv(t) + '" title="' + esc(t.name) + '">' + KruRacing.vehicle(rideIdx(t), color(t)) + '</i>';
        return '<i class="piece' + (current() && t.id === current().id ? ' now' : '') + mv(t) + '" style="background:' + color(t) + '">' + (racers.indexOf(t) + 1) + '</i>';
      }).join('');
      html += '<div class="' + cls + '" style="grid-row:' + c.row + ';grid-column:' + c.col + '"><span class="num">' + squareLabel(n) + '</span>' +
        '<span class="pieces">' + here + '</span></div>';
    }
    $('track').innerHTML = html;
    $('legend').innerHTML = racers.map(function (t, i) {
      var f = S.finished.indexOf(t.id), flags = (S.skip[t.id] ? ' ⏸' : '') + (S.shield[t.id] ? ' 🛡' : '') + (S.dbl[t.id] ? ' 🎲🎲' : '');
      return '<button class="lg' + (current() && t.id === current().id ? ' now' : '') + '" data-team="' + esc(t.id) + '" aria-label="' + esc(t.name) + ': who is on this team?">' +
        '<i style="background:' + color(t) + '">' + Kru.teamNo(t) + '</i>' + (RACING ? '<span class="lgv">' + KruRacing.vehicle(rideIdx(t), color(t)) + '</span>' : '') + flags +
        (f >= 0 && f < 3 ? ' <b>' + ['1st', '2nd', '3rd'][f] + '</b>' : f >= 3 ? ' <b>done</b>' : '') + '</button>';
    }).join('');
    var t = current(), done = raceOver();
    $('turn').innerHTML = done ? 'Race over!' : t ? '<span class="dot" style="background:' + color(t) + '"></span>TEAM ' + esc(Kru.teamNo(t)) : ''; // Nov 26: just "TEAM 2"
  }

  // ---------- the reveal: each team opens the door and a random ride drives out (shared/kru-reveal.js) ----------
  function revealDone() { return !RACING || !window.KruReveal || racers.every(function (t) { return S.rides && S.rides[t.id] != null; }); }
  function startReveal(then) {
    S.rides = S.rides || {};
    if (revealDone()) { if (then) then(); return; }
    var R = KruRacing.REVEAL;
    KruReveal.run({
      skin: R.skin, title: R.title, sign: R.sign, labels: R.labels,
      teams: racers.map(function (t) { return { id: t.id, name: t.name }; }),
      pool: KruRacing.pool, choices: KruRacing.CHOICES, palette: KruRacing.palette,
      art: function (i, c) { return KruRacing.vehicle(i, c); },
      badge: function (t, c) { return Kru.badge(t, c); },
      done: function (assign, colors) { S.rides = assign; S.rcol = colors || {}; save(); renderTrack(); if (then) then(); },
    });
  }

  // ---------- who is on a team (tap a team in the legend) ----------
  $('legend').addEventListener('click', function (e) {
    var b = e.target.closest('[data-team]');
    if (!b) return;
    var t = racer(b.dataset.team);
    if (!t) return;
    $('teamName').textContent = t.name;
    $('teamName').style.color = color(t);
    $('teamWho').textContent = (t.members || []).map(function (m) { return m.nick; }).join(', ') || '—';
    // Nov 26: the members line opens the roster pop-up (move, add or remove students)
    if (window.KruRoster) KruRoster.link($('teamWho'), t.id, { color: function (x) { var r = racer(x); return r ? color(r) : ''; } });
    $('teamWhere').textContent = pos(t.id) === 0 ? 'On START' : pos(t.id) === FINISH ? 'Finished!' : 'On square ' + pos(t.id) + ' · ' + points(t.id) + ' points';
    $('teamBack').hidden = false;
  });
  $('teamClose').addEventListener('click', function () { $('teamBack').hidden = true; });
  $('teamBack').addEventListener('click', function (e) { if (e.target === this) this.hidden = true; });

  // ---------- turns ----------
  function nextTurn() {
    hideTurn();
    S.up = null; // the next turn gets its own student
    if (raceOver()) { S.turn = 0; save(); renderTrack(); return; }
    for (var k = 0; k < racers.length * 3; k++) {
      S.turn = (S.turn + 1) % racers.length;
      if (S.turn === 0 && host) host.round(++S.rounds);
      var id = current().id;
      if (S.finished.indexOf(id) >= 0) continue;
      if (S.skip[id]) { S.skip[id]--; toast('⏸ ' + current().name + ' skips this turn.'); fx('skip', { t: current().name, id: id, why: (S.skipWhy && S.skipWhy[id]) || 'a skip card' }); continue; }
      break;
    }
    save();
    renderTrack();
    turnStart();
  }
  /** A Mini Game that is due comes first; otherwise say whose turn it is. */
  function turnStart() {
    if (host && host.waiting()) host.show();
    else showTurn();
  }
  function setPos(id, n) {
    var before = points(id);
    S.pos[id] = Math.max(0, Math.min(FINISH, n));
    if (S.pos[id] === FINISH && S.finished.indexOf(id) < 0) S.finished.push(id);
    var d = points(id) - before;
    if (d) Kru.score(id, d, 'race board');
  }
  /** After a move: a piece on FINISH has finished; the points change goes to Kru. */
  function settle(id, base) {
    if (pos(id) === FINISH && S.finished.indexOf(id) < 0) S.finished.push(id);
    var d = points(id) - base;
    if (d) Kru.score(id, d, 'race board');
  }
  /** Moves a piece one square at a time. Forward past FINISH bounces back (an exact roll is needed to finish). */
  function move(id, steps, then, opt) {
    var dir = steps < 0 ? -1 : 1, n = Math.abs(steps), bounced = false, base = points(id), backBy = 0, wentBack = dir < 0, k = 0;
    var boost = dir > 0 && !!(opt && opt.boost);
    fxMove = { id: id, boost: boost, back: dir < 0, trail: [], crash: false };
    function clearFx(ms) { var mine = fxMove; setTimeout(function () { if (fxMove === mine) { fxMove = null; renderTrack(); } }, ms); }
    (function step() {
      if (!n || (dir < 0 && pos(id) <= 0)) {
        settle(id, base);
        if (fxMove) { fxMove.back = false; fxMove.boost = false; if (wentBack) fxMove.crash = true; }
        save(); renderTrack();
        if (wentBack) crash();
        clearFx(wentBack ? 900 : 1800);
        var go = function () {
          if (bounced) { toast('↩ ' + racer(id).name + ' bounced back: an exact roll is needed to finish!'); fx('bounce', { t: racer(id).name, id: id, n: backBy + (backBy === 1 ? ' square' : ' squares') }, function () { then(true); }); return; } // a pop-up explains the exact-finish rule
          then();
        };
        if (wentBack) setTimeout(go, 700); else go();
        return;
      }
      if (dir > 0 && pos(id) >= FINISH) { dir = -1; bounced = true; wentBack = true; if (fxMove) { fxMove.back = true; fxMove.boost = false; } }
      if (boost && fxMove) fxMove.trail.push(pos(id));
      S.pos[id] = pos(id) + dir; n--; if (bounced) backBy++;
      if (dir > 0) { if (boost && !XMAS) zoom(k++); else moveSound(k++, pos(id)); } else tone([300], 0, 0.08);
      renderTrack();
      setTimeout(step, 200);
    })();
  }
  /** A rule that is not in the opening slides (content.json "later"): shown the first time it happens, then `then`. */
  function teach(key, then) {
    var slide = INTRO_ALL.filter(function (s) { return s.later === key; })[0];
    if (!slide || S.seenRules[key]) return then();
    S.seenRules[key] = true; save(); hideTurn();
    KruIntro.show([slide], { title: GAME_TITLE, done: 'Got it ▶' }).then(then);
  }
  function landed(id) {
    var t = racer(id), p = pos(id), sp = SPECIAL[p], sec = S.secret;
    if (p === FINISH) {
      var place = S.finished.indexOf(id);
      tone([523, 659, 784, 1047], 0.12, 0.4);
      toast(t.name + ' finished ' + (['1st', '2nd', '3rd'][place] || '') + (place < 3 ? '! +' + BONUS[place] + ' bonus' : '!'));
      busy = false; nextTurn();
      fx('finish', { t: t.name, id: id, place: ['1st', '2nd', '3rd'][place] || 'the race' });
      // the places are decided: the podium. With more than three teams, keep playing to race on.
      if (S.finished.length === Math.min(3, endsAt())) { if (window.KruFx) KruFx.after(function () { KruEnd.show(); }); else setTimeout(function () { KruEnd.show(); }, 1600); }
      return;
    }
    // the secret squares: only the first team to land there
    if (p === sec.trap && !sec.trapUsed) return teach('trap', function () {
      sec.trapUsed = true; S.skip[id] = (S.skip[id] || 0) + 1; (S.skipWhy = S.skipWhy || {})[id] = RACING ? KruRacing.WHY.trap : 'a secret trap'; save();
      return card(RACING ? KruRacing.SECRET.trap[0] : '🪤 Secret trap!', RACING ? fill(KruRacing.SECRET.trap[1], { t: t.name }) : t.name + ' skips the next turn.', function () { busy = false; nextTurn(); }, 'bad');
    });
    if (p === sec.slide && !sec.slideUsed) return teach('slide', function () {
      sec.slideUsed = true; save();
      return card(RACING ? KruRacing.SECRET.slide[0] : '🛝 Secret slide!', RACING ? fill(KruRacing.SECRET.slide[1], { t: t.name, n: SLIDE }) : t.name + ' slides forward ' + SLIDE + ' squares!', function () { move(id, SLIDE, function () { arrived(id); }, { boost: true }); }, 'good');
    });
    var rule = sp && { go: 'star', back: 'oil', again: 'again', chance: 'chance', swap: 'swap' }[sp.t];
    if (rule) teach(rule, function () { squareEffect(id, sp); });
    else squareEffect(id, sp);
  }
  function squareEffect(id, sp) {
    var t = racer(id);
    if (sp && sp.t === 'go') { fx('go', { t: t.name, n: sp.n }, function () { move(id, sp.n, function () { arrived(id); }, { boost: true }); }); return; }
    if (sp && sp.t === 'back') { fx('back', { t: t.name, n: sp.n }, function () { move(id, -sp.n, function () { arrived(id); }); }); return; }
    if (sp && sp.t === 'again') { fx('again', { t: t.name }, function () { roll(id, { n: 1, quiet: true }); }); return; }
    if (sp && sp.t === 'chance') return chance(id);
    if (sp && sp.t === 'swap') return swapCard(id);
    if (sp && sp.t === 'xmas') return challenge(id);
    busy = false; nextTurn();
  }

  /** The end of any other move (a bonus, a trap, the back dice, a bonus re-roll): the square it lands on does nothing,
      so there is never a second bonus or a second trap in one go (FINISH still counts). */
  function arrived(id) {
    if (pos(id) === FINISH) return landed(id);
    busy = false; nextTurn();
  }
  function pickPower(id, title, text, then) {
    busy = true;
    card(title, text, null, 'good');
    $('cardOk').hidden = true;
    $('cardTeams').innerHTML = POWERS.map(function (p) {
      var have = charges(id, p.id);
      return '<button class="btn pw" data-pw="' + p.id + '" data-gain="' + p.id + '">' + (PW_ICON[p.id] || '') + p.label + (have ? ' (have ' + have + ')' : '') + '</button>';
    }).join('');
    $('cardTeams').onclick = function (e) {
      var b = e.target.closest('[data-gain]');
      if (!b) return;
      $('cardTeams').onclick = null;
      $('cardBack').hidden = true;
      var p = b.dataset.gain;
      S.extra = S.extra || {};
      (S.extra[id] = S.extra[id] || {})[p] = (S.extra[id][p] || 0) + 1;
      save();
      tone([659, 880, 1175], 0.09, 0.3);
      toast('🎁 ' + racer(id).name + ' gets ' + POWERS.filter(function (x) { return x.id === p; })[0].label + '!');
      then();
    };
  }

  // ---------- a card in the middle of the screen (chance, secret squares) ----------
  function card(title, text, then, mood) {
    $('cardTitle').textContent = title;
    $('cardText').textContent = text;
    $('cardBox').className = 'chance-box ' + (mood || '');
    $('cardTeams').innerHTML = '';
    $('cardOk').hidden = false;
    $('cardBack').hidden = false;
    tone(mood === 'bad' ? [392, 330, 262] : [660, 880, 1047], 0.12);
    cardThen = then;
  }
  var cardThen = null;
  var fxMove = null; // the piece being moved right now: { id, boost, back, trail: [squares left behind], crash }
  $('cardOk').addEventListener('click', function () { $('cardBack').hidden = true; var f = cardThen; cardThen = null; if (f) f(); });

  function chance(id) {
    var t = racer(id), cd = CHANCE[weighted(CHANCE.map(function (c) { return c.id === 'swap' ? 0 : c.w || 1; }))];
    var done = function () { busy = false; nextTurn(); };
    var after = {
      back2: function () { move(id, -2, function () { arrived(id); }); },
      ahead3: function () { move(id, 3, function () { arrived(id); }, { boost: true }); },
      ahead1: function () { move(id, 1, function () { arrived(id); }); },
      roll2: function () { roll(id, { n: 2, quiet: true }); },
      again: function () { roll(id, { n: 1, quiet: true }); },
      dbl: function () { S.dbl[id] = true; save(); done(); },
      skip: function () { S.skip[id] = (S.skip[id] || 0) + 1; (S.skipWhy = S.skipWhy || {})[id] = RACING ? KruRacing.WHY.skip : 'a skip card'; save(); done(); },
      mathsci: function () { S.mathsci[id] = true; save(); done(); },
      shield: function () { S.shield[id] = true; save(); done(); },
      others: function () { racers.forEach(function (o) { if (o.id !== id && S.finished.indexOf(o.id) < 0 && pos(o.id) > 0) setPos(o.id, pos(o.id) - 1); }); save(); renderTrack(); done(); },
      leap: function () {
        var ahead = racers.filter(function (o) { return o.id !== id && S.finished.indexOf(o.id) < 0 && pos(o.id) > pos(id); })
          .map(function (o) { return pos(o.id); }).sort(function (a, b) { return a - b; })[0];
        if (ahead === undefined) { toast(t.name + ' is already in front!'); return done(); }
        move(id, Math.min(ahead + 1, FINISH - 1) - pos(id), function () { arrived(id); }, { boost: true });
      },
    };
    if (cd.id === 'swap') return swapCard(id);
    var rc = RACING ? KruRacing.CHANCE[cd.id] : null;
    card(rc ? KruRacing.PREFIX + rc[0] : '? Chance card', rc ? rc[1] : cd.text, after[cd.id], cd.id === 'back2' || cd.id === 'skip' ? 'bad' : 'good');
  }
  function swapCard(id) {
    var t = racer(id), others = racers.filter(function (o) { return o.id !== id && S.finished.indexOf(o.id) < 0; });
    // every team's square, including the team that drew the card
    card(RACING ? KruRacing.PREFIX + KruRacing.CHANCE.swap[0] : '? Chance card', (RACING ? 'Time to overtake! ' : 'Switch places! ') + t.name + ' is on ' + (pos(id) ? 'square ' + pos(id) : 'START') + '. Pick a team to switch places with:', null, 'good');
    if (!others.length) { $('cardText').textContent = 'No team to switch with.'; cardThen = function () { busy = false; nextTurn(); }; return; }
    $('cardOk').hidden = true;
    $('cardTeams').innerHTML = others.map(function (o) {
      return '<button class="btn" data-swap="' + esc(o.id) + '" style="border-color:' + color(o) + '">' + esc(o.name) + ' <small>' + (pos(o.id) ? 'square ' + pos(o.id) : 'START') + (pos(o.id) > pos(id) ? ' ▲' : pos(o.id) < pos(id) ? ' ▼' : '') + '</small></button>';
    }).join('') + '<button class="btn ghost" data-swap="">No switch</button>';
    $('cardTeams').onclick = function (e) {
      var b = e.target.closest('[data-swap]');
      if (!b) return;
      $('cardTeams').onclick = null;
      $('cardBack').hidden = true;
      if (b.dataset.swap) {
        var o = b.dataset.swap, a = pos(id), z = pos(o);
        setPos(id, z); setPos(o, a);
        if (RACING && window.KruFx && a !== z) {
          // a big overtake pop-up: the team that moved forward blasts past the team that dropped back
          var fwd = z > a ? t : racer(o), bk = z > a ? racer(o) : t, sq = function (x) { return pos(x.id) ? 'square ' + pos(x.id) : 'START'; };
          save(); renderTrack();
          KruFx.show({ art: KruRacing.overtake(rideIdx(fwd), color(fwd), fwd.name, rideIdx(bk), color(bk), bk.name), title: KruRacing.OVERTAKE.title,
            sub: fwd.name + ' ' + KruRacing.OVERTAKE.verb + ' ' + bk.name + '! ' + fwd.name + ' jumps to ' + sq(fwd) + ' and ' + bk.name + ' drops to ' + sq(bk) + '.', mood: 'good', sound: 'fanfare', wait: 3800,
            then: function () { save(); busy = false; nextTurn(); } });
          return;
        }
        toast('⇄ ' + t.name + ' and ' + racer(o).name + ' switched places!');
        tone([523, 784], 0.1);
      }
      save(); busy = false; nextTurn();
    };
  }

  // ---------- Christmas Race Board: Challenge cards and Forfeit cards (two decks, no repeats until all 20 are used) ----------
  function draw(kind) {
    var d = S.xdeck[kind], list = XMAS[kind], c = list[d.order[d.i % d.order.length]];
    d.i++;
    if (d.i % d.order.length === 0) d.order = shuffle(range(list.length));
    save();
    return c;
  }
  /** Landing on a 🎄 square: draw a Challenge card. The team that landed takes it, however many it has had. */
  function challenge(id) { runChallenge(draw('challenge'), racer(id)); }
  function runChallenge(c, t) {
    var id = t.id;
    // Nov 26: North Pole Grand Prix shows the challenge on its own themed screen (xmas-stage.js): Santa picks a student,
    // a timer Henry starts himself, then "Challenge complete"
    if (window.XmasStage) {
      busy = true;
      XmasStage.run({ kind: 'challenge', card: c, team: t, badge: Kru.badge(t, color(t)), pick: function (avoid) { return nextStudent(t, avoid); }, went: studentWent,
        refuse: function () {
          if (pos(id) === 0) { toast(t.name + ' is on START: no move back.'); busy = false; save(); nextTurn(); return; }
          roll(id, { n: 1, big: false, back: true }); // one ordinary back die, fair
        },
        done: function () { pickPower(id, 'Challenge complete!', t.name + ' wins a power-up. Pick one:', function () { busy = false; nextTurn(); }); } });
      return;
    }
    card('🎄 Challenge: ' + c.title, c.text, function () { busy = false; nextTurn(); }, 'good');
  }
  /** A wrong answer: the team can take a Forfeit (done = stay put, refused = the back dice) instead of rolling back. */
  function forfeitOffer(id, spec) {
    var t = racer(id);
    busy = true; renderTrack();
    card('🎭 Wrong answer!', t.name + ': roll the back dice, or take a Forfeit and stay where you are?', null, 'bad');
    $('cardOk').hidden = true;
    var choices = function (a, b) { $('cardTeams').innerHTML = '<button class="btn gold" data-fo="' + a[0] + '">' + a[1] + '</button><button class="btn" data-fo="roll">' + b + '</button>'; };
    choices(['draw', '🎭 Take a Forfeit'], 'Roll the back dice');
    $('cardTeams').onclick = function (e) {
      var b = e.target.closest('[data-fo]');
      if (!b) return;
      var what = b.dataset.fo;
      if (what === 'draw') {
        var f = draw('forfeit');
        if (window.XmasStage) { // Nov 26: the forfeit card, then "✅ Take Forfeit" flashes to a screen that fits it
          $('cardTeams').onclick = null; $('cardBack').hidden = true;
          XmasStage.run({ kind: 'forfeit', card: f, team: t, badge: Kru.badge(t, color(t)), pick: function (avoid) { return nextStudent(t, avoid); }, went: studentWent,
            refuse: function () { roll(id, spec); },
            done: function () {
              S.last = snapshot();
              toast('🎭 ' + t.name + ' did the forfeit and stays on ' + (pos(id) ? 'square ' + pos(id) : 'START') + '!');
              busy = false; save(); nextTurn();
            } });
          return;
        }
        card('🎭 Forfeit: ' + f.title, f.text, null, 'good');
        $('cardOk').hidden = true;
        choices(['done', '✓ Done: stay put'], 'Refuse: roll the back dice');
        return;
      }
      $('cardTeams').onclick = null;
      $('cardBack').hidden = true;
      if (what === 'roll') { roll(id, spec); return; }
      S.last = snapshot(); // Undo goes back to this team's turn
      toast('🎭 ' + t.name + ' did the forfeit and stays on ' + (pos(id) ? 'square ' + pos(id) : 'START') + '!');
      tone([523, 659], 0.1);
      busy = false; nextTurn();
    };
  }

  // ---------- the dice ----------
  function dieHtml(n) {
    var h = '';
    for (var i = 0; i < 9; i++) h += '<span class="pip' + (FACES[n].indexOf(i) >= 0 ? ' on' : '') + '"></span>';
    return h;
  }
  var TUMBLE = [70, 70, 75, 80, 90, 100, 115, 135, 160, 190, 220]; // ms between faces, slowing down
  /** spec: { n: 1-3 dice, big: Golden Dice (4-9), back: move backwards }. */
  /** One die face. Ordinary forward dice lean high (Henry, Nov 25: games were not finishing): 4, 5 and 6 are twice as likely as 1, 2 and 3 (average 4.0 instead of 3.5). Golden Dice and backward dice stay fair; `show` = the fair faces used while the die tumbles. */
  var DIE_WEIGHTS = [1, 1, 1, 2, 2, 2];
  var EASY_WEIGHTS = [1, 1, 2, 3, 4, 4]; // Dec 18 (Henry): a right Easy or Regular answer rolls high more often still (5 or 6: 53%)
  function face(big, fair, lean) { return big ? BIG_MIN + Math.floor(Math.random() * 6) : fair ? 1 + Math.floor(Math.random() * 6) : 1 + weighted(lean ? EASY_WEIGHTS : DIE_WEIGHTS); }
  function roll(id, spec) {
    unlockAudio();
    busy = true; renderTrack();
    spec = { n: spec.n || 1, big: !!spec.big, back: !!spec.back, quiet: !!spec.quiet, lean: !!spec.lean };
    // the "double dice next time" chance card: the next ordinary forward roll uses 2 dice
    if (S.dbl[id] && !spec.back && !spec.big && spec.n === 1) { spec.n = 2; S.dbl[id] = false; }
    var values = [];
    for (var d = 0; d < spec.n; d++) values.push(face(spec.big, spec.back, spec.lean));
    var sum = values.reduce(function (a, b) { return a + b; }, 0), k = 0;
    var t = racer(id), dice = [$('die'), $('die2'), $('die3')];
    dice.forEach(function (el, i) { el.hidden = i >= spec.n; el.classList.toggle('big', spec.big); el.classList.remove('slam'); el.classList.add('rolling'); });
    $('diceBox').className = 'dice-box' + (spec.back ? ' back' : '');
    var what = spec.big ? spec.n + ' Golden ' + (spec.n > 1 ? 'Dice' : 'Die') + (spec.back ? ' backwards' : '') : spec.n + (spec.back ? ' back' : '') + (spec.n > 1 ? ' dice' : ' die');
    $('diceText').textContent = t.name + ' rolls ' + (spec.n === 1 && !spec.big ? 'the ' + (spec.back ? 'back ' : '') + 'die' : what) + '…';
    $('diceBack').hidden = false;
    S.last = snapshot();
    // the Mini Game die's motion: a cube that flies and spins on both axes, then slams down on its number
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var span = TUMBLE.reduce(function (a, b) { return a + b; }, 0);
    dice.forEach(function (el, i) {
      if (i >= spec.n) return;
      if (calm || !window.KruDice) { el.innerHTML = dieHtml(values[i]); return; }
      var sides = spec.big ? [4, 5, 6, 7, 8, 9] : [1, 2, 3, 4, 5, 6]; // the rolled number is the side it lands on
      KruDice.cube(el, [values[i]].concat(sides.filter(function (n) { return n !== values[i]; })).map(function (n) { return '<span class="die-face">' + dieHtml(n) + '</span>'; }), span);
    });
    (function spin() {
      if (k < TUMBLE.length) { tone([300 + k * 35], 0, 0.05); setTimeout(spin, TUMBLE[k++]); return; }
      dice.forEach(function (el, i) { if (i < spec.n) el.innerHTML = dieHtml(values[i]); el.classList.remove('rolling'); el.classList.add('slam'); });
      var total = (spec.n > 1 ? values.join(' + ') + ' = ' : '') + sum;
      $('diceText').textContent = spec.back ? t.name + ': back ' + total + '!' : t.name + ' rolled ' + total + '!';
      tone(spec.back ? [330, 262] : [880], 0.15, 0.2);
      setTimeout(function () {
        $('diceBack').hidden = true;
        if (spec.back) move(id, -sum, function () { arrived(id); });
        else move(id, sum, function (bounced) { if (spec.quiet || bounced) arrived(id); else landed(id); }, { boost: spec.big || spec.n > 1 });
      }, 1300);
    })();
  }

  // ---------- undo: the whole board as it was before the last roll ----------
  var preStats = null; // the counts before the answer being judged: Undo takes that answer back too
  function judged(ok) {
    var t = current();
    preStats = JSON.parse(JSON.stringify(S.stats || { t: {}, m: {} }));
    Kru.count(S, t.id, S.who && S.up && S.up.t === t.id ? S.up.m : null, ok);
  }
  function snapshot() {
    return JSON.parse(JSON.stringify({ pos: S.pos, finished: S.finished, rounds: S.rounds, turn: S.turn, skip: S.skip, shield: S.shield, dbl: S.dbl, mathsci: S.mathsci, secret: S.secret, extra: S.extra || {}, up: S.up || null, stats: preStats || S.stats || { t: {}, m: {} } }));
  }

  // ---------- the question ----------
  function renderClock() {
    var s = Math.max(0, Math.ceil(left));
    $('digits').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    $('digits').className = 'digits' + (left <= 0 ? ' done' : left <= 5 && running ? ' warn' : '');
    // the time is the button: tap to stop and start; orange with a ▶ while it is stopped, red at zero
    $('go').className = 'rbclock ' + (left <= 0 ? 'is-done' : running ? 'is-running' : 'is-paused');
    $('go').setAttribute('aria-label', running ? 'Pause the timer' : left <= 0 ? 'Start the timer again' : 'Start the timer');
  }
  function tick() {
    if (!running) return;
    left = (endAt - Date.now()) / 1000;
    if (left <= 0) { left = 0; running = false; clearInterval(timer); tone([880, 660, 990], 0.2); }
    renderClock();
  }
  function stopTimer() { if (running) left = Math.max(0, (endAt - Date.now()) / 1000); running = false; clearInterval(timer); }
  function startTimer() {
    unlockAudio();
    if (left <= 0) left = total;
    running = true; endAt = Date.now() + left * 1000;
    clearInterval(timer); timer = setInterval(tick, 200); renderClock();
  }
  /** The next question: a tier picked at random (hard and impossible are rare), or math / science after that chance card. */
  function fresh(list) { return list.filter(function (q) { return !USED[q.id]; }); }
  function useQ(q) {
    USED[q.id] = 1;
    KEEP.used = Object.keys(USED);
    Kru.saveKeep(KEEP);
    return q;
  }
  /** Christmas: an unasked question (from any group's game); a tier with none left gives way to the others. */
  function pickFresh(id) {
    if (!BANK.some(function (q) { return !USED[q.id]; })) USED = {}; // every question asked once: start again
    if (S.mathsci[id]) {
      S.mathsci[id] = false;
      var ms = fresh(MATHSCI);
      if (ms.length) return useQ(ms[Math.floor(Math.random() * ms.length)]);
    }
    var avail = ORDER.filter(function (t) { return fresh(POOL[t]).length && KruQuiz.tierOn(S.tiersOff, t); });
    if (!avail.length) avail = ORDER.filter(function (t) { return fresh(POOL[t]).length; });
    var tier = avail[weighted(avail.map(function (t) { return TIERS[t].share; }))];
    var left = fresh(POOL[tier]);
    return useQ(left[Math.floor(Math.random() * left.length)]);
  }
  function pickQuestion(id) {
    if (MEMORY) return pickFresh(id);
    if (S.mathsci[id] && MATHSCI.length) {
      S.mathsci[id] = false;
      var m = MATHSCI[S.msOrder[S.msI % S.msOrder.length]];
      S.msI++; if (S.msI % S.msOrder.length === 0) S.msOrder = shuffle(range(MATHSCI.length));
      return m;
    }
    var avail = ORDER.filter(function (t) { return POOL[t] && POOL[t].length && KruQuiz.tierOn(S.tiersOff, t); }); // the levels switched on in the settings
    if (!avail.length) avail = ORDER.filter(function (t) { return POOL[t] && POOL[t].length; });
    var tier = avail[weighted(avail.map(function (t) { return TIERS[t].share; }))];
    var list = POOL[tier], order = S.order[tier];
    var q = list[order[S.qi[tier] % order.length]];
    S.qi[tier]++;
    if (S.qi[tier] % order.length === 0) S.order[tier] = shuffle(range(list.length));
    return q;
  }
  var shown = false;
  function renderQuestion() {
    var t = current(), tier = TIERS[Q.tier] || TIERS.regular;
    $('qWho').textContent = t.name + (who ? ' · 🎯 ' + who : '');
    $('qTier').textContent = tier.label + ' · ' + tier.note;
    $('qTier').className = 'tier ' + Q.tier;
    $('qTopic').textContent = Q.set ? '· ' + Q.set : '';
    $('qBody').innerHTML = KruQuiz.html(Q, shown);
    // 50/50: the two wrong answers it took away
    (Q._gone || []).forEach(function (i) { var c = $('qBody').querySelectorAll('.kq-choice')[i]; if (c) c.classList.add('gone'); });
    // Reveal first: then it goes away and ✗ Wrong and ✓ Right take its place
    $('reveal').hidden = shown;
    $('wrong').hidden = $('right').hidden = !shown;
    renderPowers();
    KruQuiz.fit($('stage'));
  }

  // ---------- power-ups: one of each per team per game ----------
  var POWERS = [
    { id: 'fifty', label: '50/50' },
    { id: 'time', label: '+20 s' },
    { id: 'free', label: 'Free Play' },
    { id: 'risk', label: 'Risk it' },
  ];
  var risk = false; // Risk It is on for the question on screen
  var PW_ICON = { fifty: '✂ ', time: '⏳ ', free: '🎟 ', risk: '🎲 ' }; // Nov 26: Quiz Island's power-up buttons (solid colors, an icon in front)
  /** Power-ups a team can still use: the one it starts with, plus any it has won. */
  function charges(id, p) { return (S.powers[id] && S.powers[id][p] ? 0 : 1) + ((S.extra && S.extra[id] && S.extra[id][p]) || 0); }
  function used(id, p) { return charges(id, p) === 0; }
  function use(id, p) {
    var mine = (S.powers[id] = S.powers[id] || {});
    if (!mine[p]) mine[p] = true;
    else if (S.extra && S.extra[id] && S.extra[id][p]) S.extra[id][p]--;
    save();
  }
  function renderPowers() {
    var id = current().id;
    $('powers').innerHTML = POWERS.map(function (p) {
      var off = used(id, p.id) || (p.id === 'fifty' && (!Array.isArray(Q.choices) || Q.choices.length < 4 || !!Q._gone)) ||
        (shown && p.id !== 'time');
      var on = p.id === 'risk' && risk;
      return '<button class="btn pw' + (on ? ' on' : '') + (used(id, p.id) ? ' used' : '') + '" data-pw="' + p.id + '"' + (off && !on ? ' disabled' : '') +
        ' aria-pressed="' + on + '">' + '<i>' + (PW_ICON[p.id] || '').trim() + (charges(id, p.id) > 1 ? ' ×' + charges(id, p.id) : '') + '</i><span>' + (on ? 'ON' : p.label) + '</span>' + '</button>';
    }).join('');
  }
  $('powers').addEventListener('click', function (e) {
    var b = e.target.closest('[data-pw]');
    if (!b || b.disabled) return;
    unlockAudio();
    var id = current().id, p = b.dataset.pw;
    if (p === 'fifty') {
      var wrong = Q.choices.map(function (_, i) { return i; }).filter(function (i) { return i !== Q.answer; });
      Q._gone = shuffle(wrong).slice(0, 2);
      use(id, 'fifty'); tone([523, 392], 0.1); renderQuestion(); fx('fifty', { t: current().name }, null, 1700); // Nov 26: themed power-up pop-ups, like Quiz Island
    } else if (p === 'time') {
      // +20 s, even after the clock has hit zero
      left = Math.max(0, left) + 20; total = Math.max(total, left);
      use(id, 'time'); tone([660, 880, 1047], 0.08); fx('time', { t: current().name }, null, 1700);
      if (!running) startTimer(); else { endAt = Date.now() + left * 1000; renderClock(); }
      renderPowers();
    } else if (p === 'free') {
      use(id, 'free');
      if (risk) use(id, 'risk');
      var spec = diceFor(Q.tier || 'regular', true, risk), tn = current().name;
      closeQuestion(); fx('free', { t: tn }, function () { roll(id, spec); });
    } else if (p === 'risk') {
      risk = !risk; tone(risk ? [392, 523, 659] : [440], 0.08); renderPowers();
      if (risk) fx('riskOn', { t: current().name }, null, 1900);
    }
  });
  // ---------- who goes next: one rotation per team for everything that picks a student ----------
  // The turn pop-up, Santa (challenges and forfeits) and the Mini Games all draw from the same list. KEEP stays on the
  // phone for this class across games and lessons, so New Game does not start the same students again.
  var KEEP = {};
  function nextStudent(t, avoid) {
    var list = (t && t.members) || [];
    if (!list.length) return null;
    var id = KruPicker.rotate(KEEP.went, list.map(uid), avoid);
    return list.filter(function (m) { return uid(m) === id; })[0];
  }
  function studentWent(m) { if (m) { KruPicker.took(KEEP.went, uid(m)); Kru.saveKeep(KEEP); } }

  // ---------- whose turn: the team, its ride and (optional) who answers, all in one pop-up ----------
  var who = '', upSpin = 0;
  function uid(m) { return String(m.key || (m.id != null ? m.id : m.no)); }
  function hideTurn() { clearTimeout(upSpin); upSpin = 0; $('upBack').hidden = true; }
  /** Shown whenever the board is waiting for a team. A Mini Game that is due comes first; banners finish first. */
  function showTurn() {
    var t = current();
    if (!t || raceOver() || busy) return;
    if (host && host.waiting()) { hideTurn(); host.show(); return; }
    var go = function () { if (!busy && !raceOver() && current() === t && $('qBack').hidden) renderTurn(); };
    if (window.KruFx) KruFx.after(go); else go();
  }
  function renderTurn(again) {
    var t = current(), list = t.members || [], on = !!(S.who && list.length);
    var m = on && !again && S.up && S.up.t === t.id ? list.filter(function (x) { return uid(x) === S.up.m; })[0] : null;
    var fresh = on && !m; // only a new turn (or the shuffle button) picks: a reload or Undo keeps the same student
    if (fresh) {
      m = nextStudent(t, again && S.up ? S.up.m : null);
      S.up = { t: t.id, m: uid(m) };
      save();
    }
    clearTimeout(upSpin); upSpin = 0;
    who = m ? m.nick : '';
    $('upBox').style.setProperty('--team', color(t));
    $('upTeam').textContent = 'TEAM ' + Kru.teamNo(t);
    $('upArt').innerHTML = RACING ? KruRacing.vehicle(rideIdx(t), color(t)) : Kru.badge(t, color(t));
    $('upLab').textContent = on ? 'Who answers?' : 'Your turn!';
    $('upName').hidden = !on;
    // the shuffle only shows when someone else in the team is still waiting for a turn
    $('upAgain').hidden = !on || !list.some(function (x) { return x !== m && !KEEP.went[uid(x)]; });
    $('upBack').hidden = false;
    if (fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches) spinName(list, 0);
    else landName(false);
  }
  function spinName(list, k) {
    $('upBox').classList.remove('landed');
    $('upGo').disabled = $('upAgain').disabled = true;
    if (k >= 14) return landName(true);
    $('upName').textContent = list[(k + Math.floor(Math.random() * list.length)) % list.length].nick;
    tone([420 + (k % 4) * 70], 0, 0.06);
    upSpin = setTimeout(function () { spinName(list, k + 1); }, 40 + k * k * 0.9);
  }
  function landName(sound) {
    upSpin = 0;
    $('upName').textContent = who;
    $('upBox').classList.add('landed');
    $('upGo').disabled = $('upAgain').disabled = false;
    if (sound) tone([784, 1047], 0.12, 0.25);
  }
  function ask() {
    if ($('upBack').hidden || upSpin || busy || !current()) return;
    var t = current();
    if (who && S.up && S.up.t === t.id) studentWent((t.members || []).filter(function (x) { return uid(x) === S.up.m; })[0]);
    hideTurn();
    openQuestion();
  }
  $('upGo').addEventListener('click', function () { unlockAudio(); ask(); });
  $('upAgain').addEventListener('click', function () { unlockAudio(); if (!upSpin) renderTurn(true); });
  // a tap outside the card puts it away to see the whole board; a tap on the board or on "TEAM n" brings it back
  $('upBack').addEventListener('click', function (e) { if (e.target === this && !upSpin) hideTurn(); });
  function peekBack() { if ($('upBack').hidden && $('qBack').hidden && $('diceBack').hidden && $('cardBack').hidden) showTurn(); }
  $('track').addEventListener('click', peekBack);
  $('turn').addEventListener('click', peekBack);
  function openQuestion() {
    unlockAudio();
    shown = false; risk = false; preStats = null; /* last turn's answer is settled: Free Play must not roll it back */
    Q = pickQuestion(current().id);
    save();
    stopTimer(); total = left = S.secs; renderClock();
    $('qBack').hidden = false;
    renderQuestion();
    tone([660, 880], 0.12);
    startTimer(); // Henry: the timer starts by itself
  }
  function closeQuestion() { stopTimer(); $('qBack').hidden = true; risk = false; }

  // ---------- toast ----------
  var toastTimer = 0;
  function toast(text) {
    $('toastText').textContent = text;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $('toast').hidden = true; }, 3500);
  }

  // ---------- buttons ----------
  $('go').addEventListener('click', function () { if (running) { stopTimer(); renderClock(); } else startTimer(); });
  $('reveal').addEventListener('click', function () { unlockAudio(); stopTimer(); renderClock(); shown = true; tone([523, 659]); renderQuestion(); });
  $('right').addEventListener('click', function () {
    var id = current().id, spec = diceFor(Q.tier || 'regular', true, risk), rk = risk, tn = current().name;
    if (risk) use(id, 'risk');
    judged(true);
    closeQuestion(); busy = true;
    fx(rk ? 'riskWin' : 'right', { t: tn }, function () { roll(id, spec); });
  });
  $('wrong').addEventListener('click', function () {
    unlockAudio();
    var t = current(), spec = diceFor(Q.tier || 'regular', false, risk), rk = risk;
    if (risk) use(t.id, 'risk');
    judged(false);
    closeQuestion();
    save();
    if (S.shield[t.id]) { S.shield[t.id] = false; save(); fx('wrong', { t: t.name }); fx('shield', { t: t.name }); nextTurn(); return; }
    if (pos(t.id) === 0) { toast(t.name + ' is on START: no move back.'); fx('wrong', { t: t.name }); nextTurn(); return; }
    busy = true;
    fx(rk ? 'riskLose' : 'wrong', { t: t.name }, function () {
      if (XMAS && !rk) return forfeitOffer(t.id, spec); // Risk it: no forfeit
      roll(t.id, spec);
    });
  });

  // ---------- ⋯ menu ----------
  function closeMenu() { $('menuBack').hidden = true; }
  function disarm() { $('restart').classList.remove('armed'); $('restart').textContent = 'New Game'; }
  function renderTiers() {
    var counts = {}; ORDER.forEach(function (t) { counts[t] = MEMORY ? BANK.filter(function (q) { return q.tier === t; }).length : (POOL[t] || []).length; });
    KruQuiz.tierRow($('tierRow'), S.tiersOff, counts, function (off) { S.tiersOff = off; save(); });
  }
  function renderSecs() { KruMenu.timer($('secsRow'), S.secs, function (v) { S.secs = v; save(); }); } // the alarm-clock timer (shared/kru-menu.js)
  $('more').addEventListener('click', function () { renderTiers(); renderSecs(); renderWho(); disarm(); if (host) host.refresh(); $('undoMove').disabled = !S.last || busy; $('skip').disabled = busy; $('menuBack').hidden = false; });
  $('menuClose').addEventListener('click', closeMenu);
  $('menuBack').addEventListener('click', function (e) { if (e.target === this) closeMenu(); });
  function renderWho() { $('whoOn').textContent = '🎯 Who answers: ' + (S.who ? 'on' : 'off'); $('whoOn').setAttribute('aria-pressed', String(!!S.who)); }
  $('whoOn').addEventListener('click', function () { S.who = !S.who; save(); renderWho(); if (!$('upBack').hidden) renderTurn(); });
  $('skip').addEventListener('click', function () { closeMenu(); nextTurn(); });
  $('undoMove').addEventListener('click', function () {
    var L = S.last;
    if (!L || busy) return;
    var before = {};
    racers.forEach(function (t) { before[t.id] = points(t.id); });
    if (host) host.undone();
    S.pos = L.pos; S.finished = L.finished; S.rounds = L.rounds || 0; S.turn = L.turn; S.skip = L.skip; S.shield = L.shield; S.dbl = L.dbl; S.mathsci = L.mathsci; S.secret = L.secret; S.extra = L.extra || {}; S.stats = L.stats || { t: {}, m: {} }; preStats = null; S.last = null;
    racers.forEach(function (t) { var d = points(t.id) - before[t.id]; if (d) Kru.score(t.id, d, 'undo'); });
    S.up = L.up || null;
    save(); closeMenu(); renderTrack(); showTurn();
  });
  $('howTo').addEventListener('click', function () { closeMenu(); (INTRO_ALL.length > INTRO.length ? KruIntro.menu : KruIntro.show)(INTRO_ALL, { title: GAME_TITLE }); });
  $('restart').addEventListener('click', function () {
    var btn = this;
    if (!btn.classList.contains('armed')) { btn.classList.add('armed'); btn.textContent = 'Tap again to confirm'; setTimeout(disarm, 3500); return; }
    racers.forEach(function (t) { var p = points(t.id); if (p) Kru.score(t.id, -p, 'reset'); });
    if (host) host.stop();
    S.mini = KruMini.fresh(S.mini, MINI); slide = {}; S.rounds = 0;
    S.pos = {}; S.finished = []; S.turn = 0; S.last = null; S.skip = {}; S.shield = {}; S.dbl = {}; S.mathsci = {}; S.secret = newSecret(); S.powers = {}; S.extra = {}; S.rides = {}; S.rcol = {}; S.up = null; S.stats = { t: {}, m: {} }; preStats = null; hideTurn();
    save(); closeMenu(); renderTrack(); startReveal(function () { showTurn(); });
  });

  document.addEventListener('keydown', function (e) {
    if (!$('menuBack').hidden || !$('cardBack').hidden || !$('teamBack').hidden) return;
    if (e.code === 'Space' && e.target.closest && e.target.closest('button')) return; // the focused button handles it
    if (!$('qBack').hidden) {
      if (e.code === 'Space') { e.preventDefault(); $('go').click(); }
      else if (e.key === 'a' || e.key === 'A') $('reveal').click();
    } else if (e.code === 'Space') { e.preventDefault(); ask(); }
  });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') tick(); });
  window.addEventListener('resize', function () { if (!$('qBack').hidden) KruQuiz.fit($('stage')); });

  Kru.onFinishRequest(function () { Kru.finish(teams.map(function (t) { return { teamId: t.id, points: t.teacher ? 0 : points(t.id) }; }), host ? host.notes(teams) : undefined, S.stats); });

  // ---------- start ----------
  /** Plain squares: not START, FINISH or a special one. */
  function plainSquares() { return range(FINISH).filter(function (n) { return n > 2 && !SPECIAL[n]; }); }
  /** The hidden squares, different every game: a trap and a slide that lands on a plain square. */
  function newSecret() {
    var plain = shuffle(plainSquares());
    var slide = plain.filter(function (n) { return n < FINISH - SLIDE - 1 && !SPECIAL[n + SLIDE]; })[0];
    var trap = plain.filter(function (n) { return n < FINISH - SLIDE - 1 && n !== slide && n !== slide + SLIDE; })[0];
    return { trap: trap, slide: slide, trapUsed: false, slideUsed: false };
  }
  /** A unit's or the Sheet's question with no tier: A-D = regular; short answer or double = hard. */
  function guessTier(q) { return q.double || !Array.isArray(q.choices) ? 'hard' : 'regular'; }

  var contentReady = fetch('content.json').then(function (r) { return r.json(); });
  Kru.ready(function (session) {
    Promise.all([contentReady, KruQuiz.load(session.level, session)]).then(function (both) {
      var c = both[0], QZ = both[1], lv = c.questions && c.questions[QZ.level] ? QZ.level : 'M.2';
      var own = (c.questions && (c.questions.all || c.questions[lv])) || []; // Christmas: one bank for every level
      GAME_TITLE = c.title || GAME_TITLE;
      if (window.KruFx) KruFx.theme(c.christmas ? 'xmas' : 'race');
      RACING = !!window.KruRacing; // racing.js (Quiz Grand Prix) or xmas-rides.js (North Pole Grand Prix)
      document.body.classList.toggle('racing', RACING);
      document.body.classList.toggle('gp', RACING && !c.christmas);
      if (c.shares) ORDER.forEach(function (t) { if (c.shares[t]) TIERS[t].share = c.shares[t]; });
      if (c.christmas && c.christmas.challenge && c.christmas.challenge.length && c.christmas.forfeit && c.christmas.forfeit.length) {
        XMAS = c.christmas;
        (XMAS.squares || []).forEach(function (n) { if (n > 0 && n < FINISH && !SPECIAL[n]) SPECIAL[n] = { t: 'xmas' }; });
      }
      POOL = { easy: [], regular: [], hard: [], impossible: [] };
      var add = function (q, tier, set) { POOL[tier].push(Object.assign({ tier: tier, set: set || '' }, q)); };
      if (QZ.unit) QZ.unit.sets.forEach(function (s) { s.questions.forEach(function (q) { add(q, TIERS[q.tier] ? q.tier : guessTier(q), s.name); }); }); // a unit can give each question its own tier
      else {
        own.forEach(function (q) { add(q, TIERS[q.tier] ? q.tier : 'regular'); });
        QZ.fromSheet.forEach(function (s) { s.questions.forEach(function (q) { add(q, guessTier(q), s.name); }); });
      }
      MATHSCI = own.filter(function (q) { return q.cat === 'math' || q.cat === 'science'; }).map(function (q) { return Object.assign({ set: q.cat === 'math' ? 'Math' : 'Science' }, q); });
      // Christmas bank (every question has an id, no unit): remember asked questions across games
      MEMORY = !!XMAS && !QZ.unit && own.length > 0 && own.every(function (q) { return q.id; });
      if (MEMORY) {
        BANK = own;
        USED = {};
        var kept = session.keep && Array.isArray(session.keep.used) ? session.keep.used : [];
        kept.forEach(function (k) { USED[k] = 1; });
      }
      KEEP = Object.assign({}, session.keep);
      KEEP.went = Object.assign({}, KEEP.went);
      teams = Kru.allTeams();
      racers = teams.filter(function (t) { return !t.teacher; });
      KruEnd.setup({ standings: function () { return racers.map(function (t) { return { name: t.name, points: points(t.id), art: RACING ? KruRacing.vehicle(rideIdx(t), color(t)) : '' }; }); } });
      var sizes = ORDER.map(function (t) { return POOL[t].length; }).join(',') + ':' + MATHSCI.length;
      var saved = session.resume;
      if (saved && saved.v === 2 && saved.level === QZ.level && saved.sizes === sizes) S = saved;
      else {
        S = { v: 2, level: QZ.level, sizes: sizes, pos: {}, finished: [], turn: 0, order: {}, qi: {}, msOrder: shuffle(range(MATHSCI.length)), msI: 0,
          secs: 30, last: null, skip: {}, shield: {}, dbl: {}, mathsci: {}, secret: newSecret(), powers: {}, introDone: false };
        ORDER.forEach(function (t) { S.order[t] = shuffle(range(POOL[t].length)); S.qi[t] = 0; });
      }
      S.secs = KruMenu.snap(S.secs); // whole 10-second steps
      S.powers = S.powers || {};
      S.extra = S.extra || {};
      S.rides = S.rides || {};
      S.rcol = S.rcol || {};
      if (RACING && KruRacing.SET && S.rideSet !== KruRacing.SET) { KruRacing.upgrade(S.rides, S.rcol); S.rideSet = KruRacing.SET; } // the set of rides changed under a saved game
      S.skipWhy = S.skipWhy || {};
      S.tiersOff = S.tiersOff || {};
      if (S.who === undefined) S.who = true; // the student picker is on unless switched off (Henry, Dec 2026)
      S.xdeck = S.xdeck || {};
      S.mini = KruMini.fix(S.mini, MINI);
      S.rounds = S.rounds || 0;
      host = KruMini.host({
        store: function () { return S.mini; }, save: save, defaults: MINI, session: session, level: session.level || QZ.level, unit: session.unit,
        teams: miniTeams, color: function (id) { return color(racer(id)); },
        wait: function (fn) { if (window.KruFx) KruFx.after(fn); else fn(); },
        over: raceOver,
        words: { one: 'space', many: 'spaces' }, skin: c.christmas ? 'xmas' : '',
        mascot: RACING ? function (id) { var t = racer(id); return KruRacing.vehicle(rideIdx(t), color(t)); } : null,
        award: miniAward,
        // no `picker`: Mini Games keep their own rotation (every student plays one before anyone plays a second, any type of Mini Game), separate from who answers questions
        after: function () { S.last = null; renderTrack(); walk(showTurn); }, // Undo never reaches back past a Mini Game
        skipped: function () { showTurn(); },
      });
      host.menu($('menuClose').closest('.menu'), closeMenu);
      if (XMAS) ['challenge', 'forfeit'].forEach(function (k) {
        var d = S.xdeck[k];
        if (!d || d.order.length !== XMAS[k].length) S.xdeck[k] = { order: shuffle(range(XMAS[k].length)), i: 0 };
      });
      renderTrack();
      INTRO_ALL = KruIntro.forLevel(c, QZ.level);
      INTRO = INTRO_ALL.filter(function (s) { return !s.later; }); // the walk-through before the game
      S.seenRules = S.seenRules || {};
      var begin = function () { startReveal(function () { renderTrack(); turnStart(); }); }; // show(): closed before or during a Mini Game
      // each Grand Prix opens on its own title screen (slides behind RULES)
      var opening = function () { var title = window.KruTitleGP || window.KruTitleNP; return title ? KruTitle.run(Object.assign(title(), { slides: INTRO })) : KruIntro.show(INTRO, { title: GAME_TITLE }); };
      if (!S.introDone) opening().then(function () { S.introDone = true; save(); begin(); }); else begin();
    }).catch(function (err) {
      $('track').textContent = 'Could not load the questions. Close the game and open it again.';
      if (window.console) console.error(err);
    });
  });
})();
