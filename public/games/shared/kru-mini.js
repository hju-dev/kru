/**
 * Kru Mini Games (Henry, Dec 2026): short games a board game stops for after a round. One shared system, any host.
 *
 *   KruMini.register({ id, name, short, setup, players, rules, start, act, view })   // one Mini Game (kru-duels.js)
 *   KruMini.load(level, unitId) -> promise of the content                            // once, at the host's start
 *   KruMini.start({ teams, order, level, classId, sessionId, store, content, color, save,
 *                   unit?: { one, many }, skin?, mascot?(teamId), onAward(teamId, points, reason), onDone() })
 *   KruMini.openSettings(store, onChange, defaults, unit)
 *
 * One comes up after every set.every rounds. Every team takes part; each game has its own rules for 2 teams and for more.
 * The steps: pick (draw the students) -> who (show them) -> rules (how to play) -> play -> result.
 * `store` lives inside the host's saved state (S.mini), so ONE save writes a Mini Game's step, the points it gave
 * and what is left, together: a reload can never pay twice. onAward must only change the host's scores (no save);
 * onDone must save. The host keeps its timers stopped and holds the next turn until onDone.
 * `unit` is what a host's score is called (points, spaces, gold); `skin` dresses the screens ('xmas').
 */
(function () {
  'use strict';
  var DEFAULTS = { on: true, every: 1, bonus: 30, pip: 2, cap: 0, off: {} };
  var UNIT = { one: 'point', many: 'points' };
  var GAMES = {}, ORDER = [];

  function register(def) { if (!GAMES[def.id]) ORDER.push(def.id); GAMES[def.id] = def; }

  // ---------- rules (no screen code, tested in tests/miniGames.test.ts) ----------
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  /** The saved part, filled in. `defaults` = the host's own point scale. */
  function fix(store, defaults) {
    var s = store || {};
    var had = s.set || {};
    s.set = Object.assign({}, DEFAULTS, defaults || {}, had);
    // a game saved while there was a "When" setting: a Mini Game now comes after rounds. Only a game that was already
    // set to rounds keeps its number; a surprise one that was waiting is played as this round's.
    if (had.wildOn !== undefined || had.when !== undefined || had.wildCount !== undefined) {
      var rounds = had.wildOn !== undefined ? !!(had.on && !had.wildOn) : had.when === 'rounds';
      if (had.wildOn !== undefined) s.set.on = !!(had.on || had.wildOn);
      s.set.every = rounds && had.every ? had.every : (defaults && defaults.every) || 1;
      delete s.set.wildOn; delete s.set.when; delete s.set.wildCount;
    }
    if (s.wild) s.due = true;
    delete s.wild; delete s.used;
    s.set.off = Object.assign({}, s.set.off); // games switched off by name
    s.active = s.active || null;
    // a game saved in the middle of the older screens cannot be shown by these ones: play a fresh one instead
    // (one that was already at its result has been paid, so it is just closed)
    if (s.active && s.active.v !== 3) { if (s.active.step !== 'result') s.due = true; s.active = null; }
    s.data = s.data || {};
    s.picked = s.picked || {};
    s.awards = s.awards || [];
    s.last = typeof s.last === 'string' ? s.last : (s.last && (s.last.wildcard || s.last.break)) || null; // the last game played
    s.played = s.played || (s.last ? [s.last] : []); // games already used; New Game starts empty
    s.due = !!s.due; s.lastRound = s.lastRound || 0; // what host() keeps
    return s;
  }
  /** A new game keeps Henry's settings and nothing else. */
  function fresh(old, defaults) { return fix({ set: old && old.set ? copy(old.set) : undefined }, defaults); }
  function due(rounds, set) { return !!(set && set.on && rounds > 0 && rounds % (set.every || 1) === 0); }
  /** A random game from the pool that has not been played in this round of the list (`played`). When they have all
   *  had a turn a new round starts, still never the same game twice in a row when there are others. */
  function pickGame(pool, last, random, played) {
    var list = pool.filter(function (id) { return (played || []).indexOf(id) < 0; });
    if (!list.length || !played) list = pool.length > 1 ? pool.filter(function (id) { return id !== last; }) : pool;
    return list[Math.floor((random || Math.random)() * list.length)] || null;
  }
  function shuffle(list, random) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  /** One line for the Sheet's Notes, team totals: "Mini Games: Lucky Draw, Dice (T1 +40, T3 +20)". The box holds 200
   *  characters, so a busy game says "total" instead of naming the games. '' when nothing was won. */
  function notes(awards, label) {
    var names = [], teams = [], pts = {};
    (awards || []).forEach(function (a) {
      if (names.indexOf(a.name) < 0) names.push(a.name);
      if (pts[a.teamId] === undefined) { teams.push(a.teamId); pts[a.teamId] = 0; }
      pts[a.teamId] += a.points;
    });
    if (!teams.length) return '';
    function line(named) {
      var games = !named ? 'total' : names.length > 1 ? names.join(', ') : names[0];
      return 'Mini Games: ' + games + ' (' + teams.map(function (id) { return label(id) + ' +' + pts[id]; }).join(', ') + ')';
    }
    var full = line(true);
    return full.length > 190 ? line(false) : full;
  }
  /** "1 space", "3 spaces": a host's own word for what a team wins. */
  function amount(unit, n) { var u = unit || UNIT; return n + ' ' + (n === 1 ? u.one : u.many); }
  /** Points for a team: recorded in the store and handed to the host, both before the same save. Returns what it got. */
  function award(req, teamId, points, reason) {
    var a = req.store.active;
    if (!a || !points) return 0;
    if (req.store.set.cap) points = Math.min(points, req.store.set.cap); // a host with a short track
    var name = GAMES[a.game].name;
    // a host that can only give part of the points returns what it gave, so the Notes line matches
    var given = req.onAward(teamId, points, 'Mini Game: ' + name + (reason ? ' (' + reason + ')' : ''));
    if (typeof given === 'number') points = given;
    if (points) req.store.awards.push({ game: a.game, name: name, teamId: teamId, points: points });
    return points;
  }
  /** Every Mini Game, in the order they were registered. */
  function games() { return ORDER.slice(); }

  // ---------- the players ----------
  /** The teams that send a student to this Mini Game. */
  function seats(a) { var g = GAMES[a.game]; return g && g.players ? g.players(a) : a.order; }
  /** One student of a team at random; nobody twice until the whole team has had a turn. '' for a team with no list. */
  function pickStudent(req, teamId, random) {
    var t = (req.teams || []).filter(function (x) { return x.id === teamId; })[0], list = (t && t.members) || [];
    if (!list.length) return '';
    var ids = list.map(function (m) { return String(m.id != null ? m.id : m.no); });
    if (req.picker) { // the game keeps one rotation for everything that picks a student (and marks it on 'go')
      var a = req.store.active, m = req.picker.pick(t, a.whoKey && a.whoKey[teamId]);
      (a.whoKey = a.whoKey || {})[teamId] = String(m.key || (m.id != null ? m.id : m.no));
      return m.nick;
    }
    var done = (req.store.picked[teamId] || []).map(String).filter(function (x) { return ids.indexOf(x) >= 0; });
    var left = ids.filter(function (x) { return done.indexOf(x) < 0; });
    if (!left.length) { done = []; left = ids.slice(); }
    var id = left[Math.floor(random() * left.length)];
    req.store.picked[teamId] = done.concat([id]);
    return list[ids.indexOf(id)].nick;
  }

  /** The students on the cards are about to play: that was their turn. */
  function played(req, a) {
    if (!req.picker || !a.whoKey) return;
    (req.teams || []).forEach(function (t) {
      (t.members || []).forEach(function (m) { if (String(m.key || (m.id != null ? m.id : m.no)) === a.whoKey[t.id]) req.picker.went(m); });
    });
  }

  /** A practice round names nobody (Henry, Dec 23): "Player 1", "Player 2"... in team order, which is also the order
   *  they play it in. The real game starts again from a.pre, with the real names. */
  function practiceNames(req, a) {
    var ids = (req.teams || []).map(function (t) { return t.id; });
    a.order = a.order.slice().sort(function (x, y) { return ids.indexOf(x) - ids.indexOf(y); });
    a.who = {};
    a.order.forEach(function (id) { a.who[id] = 'Player ' + (ids.indexOf(id) + 1); });
  }

  /** Sets up a new Mini Game in the store. false = none is switched on or can play, so the host just goes on. */
  function begin(req, random) {
    var pool = games().filter(function (id) { return !req.store.set.off[id]; });
    while (pool.length) {
      var id = pickGame(pool, req.store.last, random, req.store.played);
      var state = GAMES[id].setup(req, random || Math.random);
      if (state) {
        state.game = id;
        state.v = 3;
        req.store.active = state;
        state.step = seats(state).length ? 'pick' : 'rules';
        req.store.last = id;
        // picking one that was already used means the list has been gone through: start counting again
        req.store.played = req.store.played.indexOf(id) >= 0 ? [id] : req.store.played.concat(id);
        return true;
      }
      pool.splice(pool.indexOf(id), 1);
    }
    return false;
  }
  /** One tap. Returns true when the Mini Game is over (the store no longer holds one). */
  function act(req, action, value, now, random) {
    var a = req.store.active;
    if (!a) return true;
    if (action === 'done' || action === 'skip') { req.store.active = null; return true; }
    var rnd = random || Math.random, g = GAMES[a.game];
    var ctx = {
      now: now, random: rnd,
      award: function (teamId, points, reason) { return a.practice ? 0 : award(req, teamId, points, reason); },
      /** What just happened, for the pop-up. mood: good | bad | flat. */
      say: function (mood, title, sub, teamId) { a.ev = { n: ((a.ev && a.ev.n) || 0) + 1, mood: mood, title: title, sub: sub || '', team: teamId || null }; },
      /** The end of a duel. Several ids = a draw between them, and every one of them gets the points. */
      win: function (ids) {
        if (a.practice) { a.practiceDone = true; return; } // a practice round scores nothing
        a.step = 'result';
        a.winners = ids;
        a.given = {};
        ids.forEach(function (id) { a.given[id] = award(req, id, req.store.set.bonus, ''); });
      },
    };
    if (action === 'players' && a.step === 'pick') {
      if (typeof a.who !== 'object' || !a.who) a.who = {};
      seats(a).forEach(function (id) { if (!a.who[id]) a.who[id] = pickStudent(req, id, rnd); });
      a.step = 'who';
    } else if (action === 'repick' && (a.step === 'who' || a.step === 'rules') && seats(a).indexOf(value) >= 0) {
      var before = a.who[value];
      a.who[value] = pickStudent(req, value, rnd);
      // the student who was swapped out has not played: they stay in line
      var t = (req.teams || []).filter(function (x) { return x.id === value; })[0];
      var old = ((t && t.members) || []).filter(function (m) { return m.nick === before && before !== a.who[value]; })[0];
      if (old && !req.picker) req.store.picked[value] = req.store.picked[value].filter(function (x) { return x !== String(old.id != null ? old.id : old.no); });
    } else if (action === 'rules' && a.step === 'who') {
      a.step = 'rules';
    } else if (action === 'go' && a.step === 'rules') {
      a.step = 'play';
      played(req, a);
      if (g.start) g.start(a, ctx, req);
    } else if (action === 'practice' && a.step === 'rules' && g.practice) {
      a.pre = JSON.stringify(a); // the real game starts again from here
      a.practice = true;
      a.step = 'play';
      played(req, a);
      practiceNames(req, a);
      g.start(a, ctx, req);
    } else if (action === 'real' && a.practice) {
      var real = JSON.parse(a.pre);
      real.step = 'play';
      real.ev = a.ev; // pop-ups keep counting, so the first real one is not taken for an old one
      req.store.active = a = real;
      if (g.start) g.start(a, ctx, req);
    } else if (a.step === 'play' && !a.practiceDone) {
      g.act(req, action, value, ctx);
    }
    return false;
  }

  // ---------- content ----------
  function load(level, unitId) {
    return Promise.all(ORDER.map(function (id) { return GAMES[id].load ? GAMES[id].load(level, unitId) : null; })).then(function (got) {
      var out = {};
      ORDER.forEach(function (id, i) { out[id] = got[i]; });
      return out;
    });
  }

  // ---------- the screen ----------
  var box = null, req = null, ticker = 0, armed = 0, busy = 0, spins = [], seen = 0;
  function title(id) { return GAMES[id] ? GAMES[id].name : ''; }
  function stopSpins() { spins.forEach(clearTimeout); spins = []; clearTimeout(busy); busy = 0; }
  function close() {
    stopSpins();
    clearInterval(ticker);
    clearTimeout(armed);
    if (box) box.remove();
    box = null; req = null;
  }
  function finish() {
    var done = req.onDone;
    close();
    done();
  }
  function fx() { return window.KruMiniFx || null; }
  function sound(name) { if (fx()) fx().play(name, req && req.skin); }
  function calm() { return !fx() || fx().calm(); }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function team(id) { return req.teams.filter(function (t) { return t.id === id; })[0]; }
  function badge(id) { var t = team(id); return t ? Kru.badge(t, req.color(id)) : ''; }
  function mascot(id) { return req.mascot ? '<span class="km-mascot">' + req.mascot(id) + '</span>' : ''; }
  function scenery(skin) { return skin === 'xmas' ? '<div class="snow" aria-hidden="true"></div><div class="lights km-lights" aria-hidden="true"></div>' : ''; }
  var SKIP = 'Skip Mini Game';

  /** The player cards: who each team sends. `tap` = a card can be tapped to draw someone else. */
  function cards(a, ids, tap, cls) {
    var n = ids.length, cols = n <= 3 ? n : n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : 5;
    return '<div class="km-players ' + (cls || '') + (n > 4 ? ' many' : '') + '" style="--cols:' + cols + '">' + ids.map(function (id) {
      var nick = a.who && typeof a.who === 'object' ? a.who[id] : '';
      var inner = badge(id) + mascot(id) + (a.step === 'pick' ? '<span class="km-nick wait">?</span>' : '<span class="km-nick">' + esc(nick || 'The team') + '</span>');
      return tap && nick ? '<button type="button" class="km-player" data-a="repick" data-v="' + esc(id) + '" style="--c:' + req.color(id) + '" aria-label="' + esc(nick) + '. Tap to pick someone else">' + inner + '</button>'
        : '<div class="km-player" data-team="' + esc(id) + '" style="--c:' + req.color(id) + '">' + inner + '</div>';
    }).join('') + '</div>';
  }
  /** The screens every Mini Game shares: draw the students, show them, explain. */
  function shared(a, g) {
    var head = '<div class="km-title">' + esc(g.name) + '</div>', ids = seats(a);
    var go = function (action, label) { return '<button type="button" class="btn gold km-go km-pulse" data-a="' + action + '">' + label + '</button>'; };
    if (a.step === 'pick') {
      // a game that draws its team in the open shows every team first
      var everyone = g.pickIds ? g.pickIds(a) : ids;
      return { main: '<div class="km-stage"><div class="km-banner">' + esc(g.name) + '</div>' + cards(a, everyone) + '</div>', side: head + go('players', g.pickLabel || (ids.length > 1 ? '🎲 Pick the players' : '🎲 Pick a player')) };
    }
    if (a.step === 'who') return { main: '<div class="km-stage"><div class="km-banner">' + (ids.length > 1 ? 'Your players!' : 'Your player!') + '</div>' + cards(a, ids, true) + '</div>', side: head + go('rules', 'How to play ▶') + '<p class="km-hint">Tap a name to pick again.</p>' };
    var lines = g.rules ? g.rules(a, req) : [];
    var aside = g.rulesAside ? g.rulesAside(a, req) : '';
    // a short clip of the real game beside the rules (recorded by `npm run demos -- shared`)
    var clip = '<video class="km-clip" muted autoplay loop playsinline disableremoteplayback x-webkit-airplay="deny" aria-hidden="true" data-src="/games/shared/demos/' + esc(a.game) + '.mp4"></video>';
    return {
      main: '<div class="km-stage"><div class="km-banner">How to play</div><div class="km-rules-row">' + clip + aside + '<ol class="km-rules">' + lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ol></div>' +
        (ids.length ? cards(a, ids, true, 'small') : '') + '</div>',
      side: head + (g.practice ? go('practice', 'Practice round ▶') + '<button type="button" class="btn km-go" data-a="go">Start the game</button>' : go('go', (g.goLabel && g.goLabel(a)) || 'Start ▶')),
    };
  }
  var REAL = '<button type="button" class="btn gold km-go km-pulse" data-a="real">Start the real game ▶</button>';
  /** A game's own screen during its practice round: the way to the real one is always there. */
  function practice(a, g, ui) {
    if (a.practiceDone) return { main: '<div class="km-stage"><div class="km-banner">' + esc(g.name) + '</div><div class="km-big">Practice done!</div><div class="km-none">Now it counts.</div></div>', side: '<div class="km-title">' + esc(g.name) + '</div>' + REAL };
    var v = g.view(req, ui);
    return { main: v.main, side: '<div class="km-practice">Practice round</div>' + v.side + REAL, anim: v.anim, fit: v.fit };
  }
  function result(a, g, ui) {
    var n = a.winners.length;
    var heading = !n ? 'No winner' : n === 1 ? '🏆 WINNER!' : n === 2 ? "It's a draw! Both teams win!" : n === seats(a).length ? "It's a draw! Everyone wins!" : "It's a draw! They all win!";
    var rows = a.winners.map(function (id) {
      var got = a.given && a.given[id] !== undefined ? a.given[id] : req.store.set.bonus;
      return '<div class="km-score" style="--c:' + req.color(id) + '">' + badge(id) + mascot(id) + (ui.nick(id) ? '<span class="km-nick">' + esc(ui.nick(id)) + '</span>' : '') +
        '<b>' + (got ? '+' + amount(req.unit, got) : 'Already at the finish') + '</b></div>';
    }).join('');
    return {
      over: true,
      main: '<div class="km-rays" aria-hidden="true"></div><div class="km-result">' + (g.after ? g.after(a, ui) : '') + '<div class="km-big">' + esc(heading) + '</div><div class="km-scores' + (n > 2 ? ' many' : '') + '">' + rows + '</div></div>',
      side: '<div class="km-title">' + esc(g.name) + '</div><button type="button" class="btn gold km-go km-pulse" data-a="done">Back to the game ▶</button>',
    };
  }
  function uiFor(acted) {
    var a = req.store.active;
    return {
      badge: badge, team: team, mascot: mascot, now: Date.now(), acted: acted || '', unit: req.unit || UNIT,
      amount: function (n) { return amount(req.unit, n); }, color: function (id) { return req.color(id); },
      nick: function (id) { return (a.who && typeof a.who === 'object' && a.who[id]) || ''; },
    };
  }
  function draw(acted) {
    if (!req) return;
    var a = req.store.active, g = GAMES[a.game], ui = uiFor(acted);
    var v = a.step === 'pick' || a.step === 'who' || a.step === 'rules' ? shared(a, g) : a.step === 'result' && a.winners ? result(a, g, ui) : a.practice ? practice(a, g, ui) : g.view(req, ui);
    box.querySelector('.km-main').innerHTML = v.main;
    box.querySelector('.km-info').innerHTML = v.side;
    box.querySelector('.km-skip').hidden = !!v.over;
    box.dataset.step = a.step;
    box.dataset.game = a.game;
    var film = box.querySelector('video[data-src]');
    if (film && window.KruIntro && KruIntro.clip) { film.muted = true; KruIntro.clip(film, film.dataset.src); }
    if (v.fit) v.fit(box);
    fitNames();
    var wait = calm() ? 0 : v.anim ? v.anim(box) : acted === 'draw' ? drumroll(box) : 0;
    if (wait) {
      box.classList.add('km-busy');
      busy = setTimeout(function () { busy = 0; if (!box) return; box.classList.remove('km-busy'); announce(a, acted); }, wait);
    } else announce(a, acted);
  }
  /** The pop-up for what a tap just did, and the winner's fanfare. Never again after a reload. */
  function announce(a, acted) {
    if (!acted) { seen = a.ev ? a.ev.n : 0; return; }
    var said = !!(a.ev && a.ev.n !== seen);
    if (said) {
      seen = a.ev.n;
      if (fx()) fx().pop(box, { mood: a.ev.mood, title: a.ev.title, sub: a.ev.sub, html: a.ev.team ? '<div class="km-pop-team">' + badge(a.ev.team) + mascot(a.ev.team) + '</div>' : '' }, req.skin);
    }
    if (a.step === 'result' && a.winners) {
      var party = function () { if (!box) return; sound(a.winners.length > 1 ? 'draw' : a.winners.length ? 'win' : 'bad'); if (a.winners.length && fx()) fx().confetti(box, req.skin); };
      if (said) spins.push(setTimeout(party, 1900)); else party();
    }
  }
  /** Lucky Draw: numbers race past before the Lucky Number shows. */
  function drumroll(b) {
    var el = b.querySelector('.km-draw');
    if (!el) return 0;
    var real = el.textContent, at = 0, k = 0;
    el.classList.add('racing');
    for (; k < 18; k++) {
      at += 45 + k * k * 0.7;
      spins.push(setTimeout(function () { el.textContent = 1 + Math.floor(Math.random() * 100); sound('tick'); }, at));
    }
    at += 160;
    spins.push(setTimeout(function () { el.textContent = real; el.classList.remove('racing'); el.classList.add('landed'); sound('slam'); }, at));
    return Math.round(at) + 500;
  }
  /** Long nicknames shrink until they sit inside their card. */
  function fitNames() {
    [].forEach.call(box.querySelectorAll('.km-nick, .km-who'), function (el) {
      el.style.fontSize = '';
      var size = parseFloat(getComputedStyle(el).fontSize) || 24;
      while (size > 16 && el.scrollWidth > el.clientWidth + 1) el.style.fontSize = (size -= 2) + 'px';
    });
  }
  /** The names flash past on every card and land one after another. */
  function spinNames(a) {
    var list = [].slice.call(box.querySelectorAll('.km-player .km-nick'));
    if (calm() || !list.length) { sound('land'); return; }
    box.classList.add('km-busy');
    var ids = seats(a);
    list.forEach(function (el, i) {
      var t = team(ids[i]), names = ((t && t.members) || []).map(function (m) { return m.nick; }), real = el.textContent, k = 0, steps = 9 + i * 4;
      el.classList.add('spinning');
      (function step() {
        if (!box) return;
        if (k < steps && names.length > 1) {
          el.textContent = names[(k + Math.floor(Math.random() * names.length)) % names.length];
          k++;
          if (i === list.length - 1) sound('tick');
          spins.push(setTimeout(step, 50 + k * 4));
          return;
        }
        el.textContent = real;
        el.classList.remove('spinning');
        el.parentNode.classList.add('landed');
        sound('land');
        fitNames();
        if (i === list.length - 1) box.classList.remove('km-busy');
      })();
    });
  }
  function step(action, value) {
    if (!req) return;
    stopSpins();
    box.classList.remove('km-busy');
    sound(action === 'go' ? 'go' : action === 'call' || action === 'cell' ? 'flip' : 'tap');
    if (act(req, action, value, Date.now())) { finish(); return; }
    req.save();
    var a = req.store.active, g = GAMES[a.game];
    if (action === 'players' && g.pickStage && !calm()) {
      // the team is drawn in the open first, then its student
      box.classList.add('km-busy');
      g.pickStage(box, a, uiFor(action), spins, sound, function () {
        if (!box) return;
        box.classList.remove('km-busy');
        draw(action);
        spinNames(req.store.active);
      });
      return;
    }
    draw(action);
    if (action === 'players') spinNames(req.store.active);
    else if (action === 'repick') sound('land');
  }
  function disarm() {
    var b = box && box.querySelector('.km-skip');
    if (b) { b.classList.remove('armed'); b.textContent = SKIP; }
  }
  function show() {
    box = document.createElement('div');
    box.className = 'km' + (req.skin ? ' km-' + req.skin : '');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Mini Game: ' + title(req.store.active.game));
    box.innerHTML = scenery(req.skin) + '<div class="km-main"></div><div class="km-side"><div class="km-info" aria-live="polite"></div>' +
      '<button type="button" class="btn ghost km-skip">' + SKIP + '</button></div>';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || b.disabled || box.classList.contains('km-busy')) return;
      if (b.classList.contains('km-skip')) {
        // two taps, so a slip of the thumb never ends the break
        if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tap again to skip'; armed = setTimeout(disarm, 3000); return; }
        step('skip');
        return;
      }
      if (b.dataset.a) step(b.dataset.a, b.dataset.v);
    });
    ticker = setInterval(function () {
      if (!req || !req.store.active) return;
      var el = box.querySelector('[data-until]');
      if (el) el.textContent = String(Math.max(0, Math.ceil((Number(el.dataset.until) - Date.now()) / 1000)));
      var up = box.querySelector('[data-since]');
      if (up) up.textContent = (Math.max(0, Date.now() - Number(up.dataset.since)) / 1000).toFixed(1);
    }, 100);
    draw();
  }
  /** Opens a new Mini Game, or goes on with the saved one. */
  function start(request) {
    close();
    req = request;
    var isNew = !req.store.active;
    if (isNew && !begin(req)) { var done = req.onDone; req = null; done(); return; }
    var a = req.store.active;
    if (!GAMES[a.game]) { req.store.active = null; var next = req.onDone; req = null; next(); return; }
    seen = a.ev ? a.ev.n : 0;
    if (!isNew && a.step === 'play' && GAMES[a.game].resume) GAMES[a.game].resume(a);
    req.save();
    show();
    if (isNew) sound('open');
  }

  // ---------- settings ----------
  /** Stepper limits for a points setting, from the host's own scale (ones, tens or hundreds). */
  function range(key, defaults) {
    var d = Object.assign({}, DEFAULTS, defaults);
    var base = d.bonus;
    var step = base >= 500 ? 250 : base >= 100 ? 25 : base >= 20 ? 5 : 1;
    return { min: step, max: Math.max(step * 40, d[key] * 4), step: step };
  }
  function openSettings(store, onChange, defaults, unit) {
    var back = document.createElement('div');
    back.className = 'backdrop km-setback';
    back.innerHTML = '<div class="menu km-set" role="dialog" aria-label="Mini Games"></div>';
    document.body.appendChild(back);
    var panel = back.firstChild;
    function seg(key, list) {
      return '<div class="km-seg">' + list.map(function (o) {
        return '<button type="button" class="btn" data-k="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (String(store.set[key]) === String(o[0])) + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    }
    function row(label, control, wide) { return '<div class="km-row' + (wide ? ' wide' : '') + '"><span class="menu-label">' + label + '</span>' + control + '</div>'; }
    function pool() {
      return '<div class="km-pool"><span class="menu-label">Games that can come up</span><div>' + games().map(function (id) {
        return '<button type="button" class="btn" data-game="' + id + '" aria-pressed="' + !store.set.off[id] + '">' + (GAMES[id].short || GAMES[id].name) + '</button>';
      }).join('') + '</div></div>';
    }
    var words = unit || UNIT;
    var STEPS = { bonus: words.many + ' for winning' };
    function render() {
      var rows = row('Mini Games', seg('on', [[false, 'Off'], [true, 'On']])) +
        row('Winner gets (' + words.many + ')', '<div data-step="bonus"></div>') +
        row('One after every … rounds', seg('every', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']]), true);
      panel.innerHTML = '<div class="km-rows">' + rows + '</div>' + pool() + '<button type="button" class="btn gold" data-close>Done</button>';
      Object.keys(STEPS).forEach(function (key) {
        var el = panel.querySelector('[data-step="' + key + '"]');
        if (!el) return;
        var r = range(key, defaults);
        KruMenu.stepper(el, store.set[key], function (v) { store.set[key] = v; onChange(); }, { min: r.min, max: r.max, step: r.step, label: STEPS[key] });
      });
    }
    back.addEventListener('click', function (e) {
      if (e.target === back || e.target.closest('[data-close]')) { back.remove(); return; }
      var g = e.target.closest('[data-game]');
      if (g) {
        var id = g.dataset.game, on = games().filter(function (x) { return !store.set.off[x]; });
        if (store.set.off[id]) delete store.set.off[id];
        else if (on.length > 1) store.set.off[id] = true; // one game always stays on
        onChange();
        render();
        return;
      }
      var b = e.target.closest('[data-k]');
      if (!b) return;
      var v = b.dataset.v;
      store.set[b.dataset.k] = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? Number(v) : v;
      onChange();
      render();
    });
    render();
  }

  // ---------- the shared host (Quiz Island, Grand Prix, RedPoint, Battle of Wits, Think Tank) ----------
  /** The inside of the "Mini Game!" card, up to its buttons (Typhoon's own card uses it too). */
  function offer(teams, sub, pic) {
    var parade = pic ? '<div class="km-parade">' + teams.map(function (t) { return '<span class="km-mascot">' + pic(t.id) + '</span>'; }).join('') + '</div>' : '';
    return '<div class="km-result">' + parade + '<div class="km-wild">Mini Game!</div><div class="km-none">' + esc(sub) + '</div>';
  }
  /**
   * A game calls round(n) when a round ends (BEFORE it saves its turn), then show(): a card over the game, then the
   * Mini Game. Nothing else in the game changes, so a reload only has to call show() again.
   * cfg = { store() -> S.mini, save(), defaults, level, unit, teams() -> living teams, color(id), award(id, points),
   *         after(), skipped?(), over?() -> the game has ended, wait?(fn) -> after the game's own banners, session,
   *         words?: { one, many }, skin?, mascot?(teamId) -> svg }
   */
  function host(cfg) {
    var card = null, content = {}, ready = null;
    var h = {};
    function st() { return cfg.store(); }
    function removeCard() { if (card) card.remove(); card = null; }
    function ids() { return cfg.teams().map(function (t) { return t.id; }); }
    h.busy = function () { return !!(card || box); };
    h.waiting = function () { var s = st(); return !!(s.active || s.due); };
    /** Round n has just ended. The same round is never counted twice (Undo, then playing it again). */
    h.round = function (n) {
      var s = st();
      if (cfg.teams().length >= 2 && due(n, s.set) && n !== s.lastRound) { s.due = true; s.lastRound = n; }
    };
    /** Undo: a card that has not been played is taken back with the move that caused it. */
    h.undone = function () {
      var s = st();
      if (s.due) { s.due = false; s.lastRound = 0; }
      removeCard();
    };
    /** New Game. */
    h.stop = function () { removeCard(); close(); };
    /** The card was skipped or switched off: back to the game. */
    function pass() {
      st().due = false; removeCard(); cfg.save();
      if (cfg.skipped) cfg.skipped();
    }
    function begun() {
      var s = st();
      if (!s.active) s.due = false; // saved with the new game
      removeCard();
      api.start({
        teams: cfg.teams(), order: ids(),
        level: cfg.level, classId: cfg.session && cfg.session.class, sessionId: cfg.session && cfg.session.sessionId,
        store: s, content: content, color: cfg.color, save: cfg.save,
        unit: cfg.words, skin: cfg.skin, mascot: cfg.mascot,
        onAward: cfg.award, picker: cfg.picker,
        onDone: function () { cfg.after(); cfg.save(); open(); },
      });
    }
    function open() {
      var s = st();
      if (card || box) return;
      if (s.active) { begun(); return; }
      if (cfg.over && cfg.over()) { if (s.due) { s.due = false; cfg.save(); } return; }
      if (!s.due) return;
      if (cfg.teams().length < 2) { pass(); return; } // nobody left to play against
      card = document.createElement('div');
      card.className = 'km km-offer' + (cfg.skin ? ' km-' + cfg.skin : '');
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-label', 'Mini Game');
      card.innerHTML = scenery(cfg.skin) + offer(cfg.teams(), 'A game for bonus ' + (cfg.words || UNIT).many + '!', cfg.mascot) +
        '<button type="button" class="btn gold km-go km-pulse" data-go>Start ▶</button><button type="button" class="btn ghost km-skip" data-skip>' + SKIP + '</button></div>';
      document.body.appendChild(card);
      if (window.KruMiniFx) { window.KruMiniFx.play('open', cfg.skin); window.KruMiniFx.confetti(card, cfg.skin); }
      card.addEventListener('click', function (e) {
        if (e.target.closest('[data-go]')) begun();
        else if (e.target.closest('[data-skip]')) pass();
      });
    }
    h.show = function () {
      if (!h.waiting()) return;
      if (!ready) ready = load(cfg.level, cfg.unit).then(function (c) { content = c; }).catch(function () {}); // never blocks the game
      ready.then(function () { if (cfg.wait) cfg.wait(open); else open(); });
    };
    /** The menu entry. The game's own plain button rows join it in one four-wide grid, so the menu still fits a
     *  phone without scrolling. Call refresh() when the menu opens. */
    h.menu = function (panel, closeMenu) {
      var rows = [].filter.call(panel.children, function (el) {
        return el.classList.contains('menu-row') && !el.id && el.children.length && [].every.call(el.children, function (c) { return c.tagName === 'BUTTON'; });
      });
      var row = document.createElement('div');
      row.className = 'menu-row km-menu';
      row.innerHTML = '<button type="button" class="btn" data-mini></button>';
      var mine = row.firstElementChild;
      panel.insertBefore(row, rows[0] || panel.querySelector('#menuClose'));
      rows.forEach(function (r) { while (r.firstElementChild) row.appendChild(r.firstElementChild); r.remove(); });
      mine.addEventListener('click', function () {
        closeMenu();
        openSettings(st(), function () {
          var s = st();
          cfg.save();
          if (card && !s.active && !s.set.on) pass(); // switched off at its card
          h.refresh();
        }, cfg.defaults, cfg.words);
      });
      h.refresh = function () { mine.textContent = 'Mini Games: ' + (st().set.on ? 'On' : 'Off'); };
    };
    h.refresh = function () {};
    /** For the Sheet's Notes column. */
    h.notes = function (teams) {
      return notes(st().awards, function (id) { var t = teams.filter(function (x) { return x.id === id; })[0]; return t ? 'T' + Kru.teamNo(t) : id; }) || undefined;
    };
    return h;
  }

  var api = {
    DEFAULTS: DEFAULTS, register: register, fix: fix, fresh: fresh, due: due, pickGame: pickGame, shuffle: shuffle, amount: amount,
    games: games, notes: notes, begin: begin, act: act, award: award, load: load, start: start, close: close,
    title: title, seats: seats, offer: offer, openSettings: openSettings, host: host, range: range,
  };
  window.KruMini = api;
})();
