/**
 * Kru mini games (Henry, Dec 2026): short games a board game can stop for. One shared system, any host.
 *
 *   KruMini.register({ id, name, modes, load, setup, act, view }) // a mini game (kru-memory.js, kru-duels.js, kru-dice.js)
 *   KruMini.load(level, unitId) -> promise of the content         // once, at the host's start
 *   KruMini.start({ mode, teams, order, activeTeamId, level, classId, sessionId,
 *                   store, content, color, save, onAward(teamId, points, reason), onDone() })
 *   KruMini.openSettings(store, onChange)
 *
 * `mode` is 'break' (between rounds, all teams) or 'wildcard' (a duel). Each game lists the modes it plays in.
 * `store` lives inside the host's saved state (S.mini), so ONE save writes a mini game's step, the points it gave
 * and what is left, together: a reload can never pay twice. onAward must only change the host's scores (no save);
 * onDone must save. The host keeps its timers stopped and holds the next turn until onDone.
 */
(function () {
  'use strict';
  var DEFAULTS = { on: false, every: 2, turns: 1, size: '4x4', persistent: true, match: 20, clear: 30,
    wildOn: false, wildCount: 3, bonus: 30, pip: 2, cap: 0, off: {} };
  var GAMES = {}, ORDER = [];

  function register(def) { if (!GAMES[def.id]) ORDER.push(def.id); GAMES[def.id] = def; }

  // ---------- rules (no screen code, tested in tests/miniGames.test.ts) ----------
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  /** The saved part, filled in. `defaults` = the host's own point scale. */
  function fix(store, defaults) {
    var s = store || {};
    s.set = Object.assign({}, DEFAULTS, defaults || {}, s.set || {});
    s.set.off = Object.assign({}, s.set.off); // games switched off by name
    s.active = s.active || null;
    s.data = s.data || {};
    s.picked = s.picked || {};
    s.awards = s.awards || [];
    s.last = typeof s.last === 'string' ? { break: s.last } : Object.assign({}, s.last); // the last game played, per mode
    s.wild = s.wild || null; s.due = !!s.due; s.used = s.used || 0; s.lastRound = s.lastRound || 0; // what host() keeps
    return s;
  }
  /** A new game keeps Henry's settings and nothing else. */
  function fresh(old, defaults) { return fix({ set: old && old.set ? copy(old.set) : undefined }, defaults); }
  function due(rounds, set) { return !!(set && set.on && rounds > 0 && rounds % (set.every || 1) === 0); }
  /** A random game from the pool, never the same one twice in a row when there are others. */
  function pickGame(pool, last, random) {
    var list = pool.length > 1 ? pool.filter(function (id) { return id !== last; }) : pool;
    return list[Math.floor((random || Math.random)() * list.length)] || null;
  }
  /** The team order for a break: the main game's order, starting with the team that is next. */
  function turnOrder(ids, next, turns) {
    var i = Math.max(0, ids.indexOf(next)), once = ids.slice(i).concat(ids.slice(0, i)), out = [];
    for (var t = 0; t < (turns || 1); t++) out = out.concat(once);
    return out;
  }
  /** One line for the Sheet's Notes, team totals for the round breaks and for the Wildcards:
   *  "Mini game: Memory Tiles, Dice (T1 +40, T3 +20) · Wildcard: Lucky Draw (T2 +30)". The box holds 200 characters, so
   *  a busy game says "total" instead of naming the games. '' when nothing was won. */
  function notes(awards, label) {
    var groups = [];
    (awards || []).forEach(function (a) {
      var head = a.mode === 'wildcard' ? 'Wildcard: ' : 'Mini game: ';
      var g = groups.filter(function (x) { return x.head === head; })[0];
      if (!g) groups.push(g = { head: head, names: [], teams: [], pts: {} });
      if (g.names.indexOf(a.name) < 0) g.names.push(a.name);
      if (g.pts[a.teamId] === undefined) { g.teams.push(a.teamId); g.pts[a.teamId] = 0; }
      g.pts[a.teamId] += a.points;
    });
    function line(named) {
      return groups.map(function (g) {
        var games = !named ? 'total' : g.names.length > 1 ? g.names.map(function (n) { return n === 'Dice Push Your Luck' ? 'Dice' : n; }).join(', ') : g.names[0];
        return g.head + games + ' (' + g.teams.map(function (id) { return label(id) + ' +' + g.pts[id]; }).join(', ') + ')';
      }).join(' · ');
    }
    var full = line(true);
    return full.length > 190 ? line(false) : full;
  }
  /** Points for a team: recorded in the store and handed to the host, both before the same save. */
  function award(req, teamId, points, reason) {
    var a = req.store.active;
    if (!a || !points) return;
    if (req.store.set.cap) points = Math.min(points, req.store.set.cap); // a host with a short track
    var name = GAMES[a.game].name;
    // a host that can only give part of the points returns what it gave, so the Notes line matches
    var given = req.onAward(teamId, points, (a.mode === 'wildcard' ? 'Wildcard: ' : 'Mini game: ') + name + (reason ? ' (' + reason + ')' : ''));
    if (typeof given === 'number') points = given;
    if (points) req.store.awards.push({ game: a.game, name: name, mode: a.mode, teamId: teamId, points: points });
  }
  /** The games that play in a mode. */
  function gamesFor(mode) { return ORDER.filter(function (id) { return (GAMES[id].modes || ['break']).indexOf(mode) >= 0; }); }
  /** Sets up a new mini game in the store. false = none is switched on or can play, so the host just goes on. */
  function begin(req, random) {
    var pool = gamesFor(req.mode).filter(function (id) { return !req.store.set.off[id]; });
    while (pool.length) {
      var id = pickGame(pool, req.store.last[req.mode], random);
      var state = GAMES[id].setup(req, random || Math.random);
      if (state) {
        state.game = id;
        state.mode = req.mode;
        req.store.active = state;
        req.store.last[req.mode] = id;
        return true;
      }
      pool.splice(pool.indexOf(id), 1);
    }
    return false;
  }
  /** One tap. Returns true when the mini game is over (the store no longer holds one). */
  function act(req, action, value, now, random) {
    var a = req.store.active;
    if (!a) return true;
    if (action === 'done' || action === 'skip') { req.store.active = null; return true; }
    GAMES[a.game].act(req, action, value, {
      now: now, random: random || Math.random,
      award: function (teamId, points, reason) { award(req, teamId, points, reason); },
    });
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
  var box = null, req = null, ticker = 0, armed = 0, picking = false;
  function title(id) { return GAMES[id] ? GAMES[id].name : ''; }
  function close() {
    clearInterval(ticker);
    clearTimeout(armed);
    if (box) box.remove();
    box = null; req = null; picking = false;
  }
  function finish() {
    var done = req.onDone;
    close();
    done();
  }
  function team(id) { return req.teams.filter(function (t) { return t.id === id; })[0]; }
  function badge(id) { var t = team(id); return t ? Kru.badge(t, req.color(id)) : ''; }
  function skipLabel() { return req && req.store.active && req.store.active.mode === 'wildcard' ? 'Skip Wildcard' : 'Skip mini game'; }
  function draw(acted) {
    if (!req) return;
    var a = req.store.active, g = GAMES[a.game];
    var v = g.view(req, { badge: badge, team: team, now: Date.now(), acted: acted || '' });
    box.querySelector('.km-main').innerHTML = v.main;
    box.querySelector('.km-info').innerHTML = v.side;
    box.querySelector('.km-skip').hidden = !!v.over;
    if (v.fit) v.fit(box);
  }
  function step(action, value) {
    if (!req) return;
    if (action === 'pick') { spin(); return; }
    if (act(req, action, value, Date.now())) { finish(); return; }
    req.save();
    draw(action);
  }
  /** "Who answers?": the pick is only kept when Henry taps OK, so a reload never loses a student's turn. */
  function spin() {
    var a = req.store.active, t = team(a.order[a.i]);
    if (picking) return;
    if (!t || !t.members || !t.members.length || !window.KruPicker) { step('picked', ''); return; }
    var pending = null;
    picking = true;
    KruPicker.member({
      team: t,
      get: function () { return pending || (req && req.store.picked[t.id]) || []; },
      set: function (ids) { pending = ids; },
      onDone: function (m) {
        picking = false;
        if (!req) return;
        if (pending) req.store.picked[t.id] = pending;
        step('picked', m ? m.nick : '');
      },
    });
  }
  function disarm() {
    var b = box && box.querySelector('.km-skip');
    if (b) { b.classList.remove('armed'); b.textContent = skipLabel(); }
  }
  function show() {
    box = document.createElement('div');
    box.className = 'km';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', (req.store.active.mode === 'wildcard' ? 'Wildcard: ' : 'Mini game: ') + title(req.store.active.game));
    box.innerHTML = '<div class="km-main"></div><div class="km-side"><div class="km-info" aria-live="polite"></div>' +
      '<button type="button" class="btn ghost km-skip">' + skipLabel() + '</button></div>';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || b.disabled) return;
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
    }, 250);
    draw();
  }
  /** Opens a new mini game, or goes on with the saved one. */
  function start(request) {
    close();
    req = request;
    if (!req.store.active && !begin(req)) { var done = req.onDone; req = null; done(); return; }
    if (!GAMES[req.store.active.game]) { req.store.active = null; var next = req.onDone; req = null; next(); return; }
    req.save();
    show();
  }

  // ---------- settings ----------
  /** Stepper limits for a points setting, from the host's own scale (ones, tens or hundreds). */
  function range(key, defaults) {
    var d = Object.assign({}, DEFAULTS, defaults);
    var base = key === 'pip' ? d.pip : d.match;
    var step = base >= 500 ? 250 : base >= 100 ? 25 : key === 'pip' ? 1 : base >= 20 ? 5 : 1;
    return { min: step, max: Math.max(step * 40, d[key] * 4), step: step };
  }
  /** mode 'break' = the games between rounds; 'wildcard' = the duels. */
  function openSettings(store, onChange, defaults, mode) {
    var duel = mode === 'wildcard', kind = duel ? 'wildcard' : 'break';
    var back = document.createElement('div');
    back.className = 'backdrop km-setback';
    back.innerHTML = '<div class="menu km-set" role="dialog" aria-label="' + (duel ? 'Wildcards' : 'Mini games') + '"></div>';
    document.body.appendChild(back);
    var panel = back.firstChild;
    function seg(key, list) {
      return '<div class="km-seg">' + list.map(function (o) {
        return '<button type="button" class="btn" data-k="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (String(store.set[key]) === String(o[0])) + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    }
    function row(label, control) { return '<div class="km-row"><span class="menu-label">' + label + '</span>' + control + '</div>'; }
    function pool() {
      return '<div class="km-pool' + (gamesFor(kind).length < 3 ? ' two' : '') + '"><span class="menu-label">' + (duel ? 'Duels that can come up' : 'Games that can come up') + '</span><div>' + gamesFor(kind).map(function (id) {
        return '<button type="button" class="btn" data-game="' + id + '" aria-pressed="' + !store.set.off[id] + '">' + (GAMES[id].short || GAMES[id].name) + '</button>';
      }).join('') + '</div></div>';
    }
    var STEPS = { match: 'points for a match', clear: 'points for a cleared board', bonus: 'points for winning a duel', pip: 'points for each dot on a die' };
    function render() {
      var rows = duel
        ? row('Wildcards', seg('wildOn', [[false, 'Off'], [true, 'On']])) +
          row('Per game', seg('wildCount', [[2, '2'], [3, '3'], [4, '4']])) +
          row('Duel winner', '<div data-step="bonus"></div>') +
          (store.set.pip >= 1 ? row('Dice: each dot', '<div data-step="pip"></div>') : '')
        : row('Mini games', seg('on', [[false, 'Off'], [true, 'On']])) +
          row('After every', seg('every', [[1, '1 round'], [2, '2'], [3, '3']])) +
          row('Tiles: turns', seg('turns', [[1, '1'], [2, '2']])) +
          row('Tiles', seg('size', [['4x4', '8 pairs'], ['3x4', '6 pairs']])) +
          row('Keep the board', seg('persistent', [[true, 'On'], [false, 'Off']])) +
          row('A match', '<div data-step="match"></div>') +
          row('Board cleared', '<div data-step="clear"></div>') +
          (store.set.pip >= 1 ? row('Dice: each dot', '<div data-step="pip"></div>') : '');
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
        var id = g.dataset.game, on = gamesFor(kind).filter(function (x) { return !store.set.off[x]; });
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

  // ---------- the shared host (Quiz Island, Grand Prix, RedPoint) ----------
  /**
   * A game marks what is due (round(), wildcard()) BEFORE it saves its turn, then calls show(): a card over the game,
   * then the mini game. Nothing else in the game changes, so a reload only has to call show() again.
   * cfg = { store() -> S.mini, save(), defaults, level, unit, teams() -> living teams, color(id), award(id, points),
   *         after(), over?() -> the game has ended, wait?(fn) -> after the game's own banners, session }
   */
  function host(cfg) {
    var card = null, content = {}, ready = null;
    var h = {};
    function st() { return cfg.store(); }
    function removeCard() { if (card) card.remove(); card = null; }
    function ids() { return cfg.teams().map(function (t) { return t.id; }); }
    h.busy = function () { return !!(card || box); };
    h.waiting = function () { var s = st(); return !!(s.active || s.wild || s.due); };
    /** Round n has just ended. The same round is never counted twice (Undo, then playing it again). */
    h.round = function (n) {
      var s = st();
      if (due(n, s.set) && n !== s.lastRound) { s.due = true; s.lastRound = n; }
    };
    /** Team `id` had an event that can hide a Wildcard. `left` = how many such events are still to come, this one
     *  included: the chosen number of Wildcards is spread over them. */
    h.wildcard = function (id, left, random) {
      var s = st(), todo = s.set.wildCount - s.used;
      if (!s.set.wildOn || s.wild || todo <= 0 || (random || Math.random)() >= todo / Math.max(1, left)) return false;
      s.wild = id; s.used++;
      return true;
    };
    /** Undo: a card that has not been played is taken back with the move that caused it. */
    h.undone = function () {
      var s = st();
      if (s.wild) { s.wild = null; s.used = Math.max(0, s.used - 1); }
      if (s.due) { s.due = false; s.lastRound = 0; }
      removeCard();
    };
    /** New Game. */
    h.stop = function () { removeCard(); close(); };
    function drop() { var s = st(); if (s.wild) s.wild = null; else s.due = false; }
    /** The card was skipped or switched off: the next one, or back to the game. */
    function pass() {
      drop(); removeCard(); cfg.save();
      if (h.waiting()) open(); else if (cfg.skipped) cfg.skipped();
    }
    function start() {
      var s = st(), wild = s.active ? s.active.mode === 'wildcard' : !!s.wild;
      var living = ids(), first = wild && living.indexOf(s.wild) >= 0 ? s.wild : living[0];
      if (!s.active) drop(); // saved with the new game
      removeCard();
      api.start({
        mode: wild ? 'wildcard' : 'break', teams: cfg.teams(), order: turnOrder(living, first, wild ? 1 : s.set.turns), activeTeamId: first,
        level: cfg.level, classId: cfg.session && cfg.session.class, sessionId: cfg.session && cfg.session.sessionId,
        store: s, content: content, color: cfg.color, save: cfg.save,
        onAward: cfg.award,
        onDone: function () { cfg.after(); cfg.save(); open(); }, // a break that waited behind a Wildcard comes next
      });
    }
    function open() {
      var s = st();
      if (card || box) return;
      if (s.active) { start(); return; }
      if (cfg.over && cfg.over()) { if (s.wild || s.due) { s.wild = null; s.due = false; cfg.save(); } return; }
      if (!s.wild && !s.due) return;
      var wild = !!s.wild, t = wild ? cfg.teams().filter(function (x) { return x.id === s.wild; })[0] : null;
      card = document.createElement('div');
      card.className = 'km km-offer';
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-label', wild ? 'Wildcard' : 'Mini game time');
      card.innerHTML = '<div class="km-result">' + (t ? Kru.badge(t, cfg.color(t.id)) : '') + '<div class="km-wild">' + (wild ? 'Wildcard!' : 'Mini game time!') + '</div>' +
        '<div class="km-none">' + (wild ? 'A duel for bonus points.' : 'Every team plays.') + '</div>' +
        '<button type="button" class="btn gold km-go" data-go>Start ▶</button><button type="button" class="btn ghost km-skip" data-skip>' + (wild ? 'Skip Wildcard' : 'Skip mini game') + '</button></div>';
      document.body.appendChild(card);
      card.addEventListener('click', function (e) {
        if (e.target.closest('[data-go]')) start();
        else if (e.target.closest('[data-skip]')) pass();
      });
    }
    h.show = function () {
      if (!h.waiting()) return;
      if (!ready) ready = load(cfg.level, cfg.unit).then(function (c) { content = c; }).catch(function () {}); // never blocks the game
      ready.then(function () { if (cfg.wait) cfg.wait(open); else open(); });
    };
    /** The two menu entries. The game's own plain button rows join them in one four-wide grid, so the menu still fits a
     *  phone without scrolling. Call refresh() when the menu opens. */
    h.menu = function (panel, closeMenu) {
      var rows = [].filter.call(panel.children, function (el) {
        return el.classList.contains('menu-row') && !el.id && el.children.length && [].every.call(el.children, function (c) { return c.tagName === 'BUTTON'; });
      });
      var row = document.createElement('div');
      row.className = 'menu-row km-menu';
      row.innerHTML = '<button type="button" class="btn" data-mode="break"></button><button type="button" class="btn" data-mode="wildcard"></button>';
      var mine = [].slice.call(row.children);
      panel.insertBefore(row, rows[0] || panel.querySelector('#menuClose'));
      rows.forEach(function (r) { while (r.firstElementChild) row.appendChild(r.firstElementChild); r.remove(); });
      row.addEventListener('click', function (e) {
        var b = e.target.closest('[data-mode]');
        if (!b) return;
        closeMenu();
        openSettings(st(), function () {
          var s = st();
          cfg.save();
          if (card && !s.active && !(s.wild ? s.set.wildOn : s.set.on)) pass(); // switched off at its card
          h.refresh();
        }, cfg.defaults, b.dataset.mode);
      });
      h.refresh = function () {
        var set = st().set;
        mine[0].textContent = 'Mini games: ' + (set.on ? 'On' : 'Off');
        mine[1].textContent = 'Wildcards: ' + (set.wildOn ? 'On' : 'Off');
      };
    };
    h.refresh = function () {};
    /** For the Sheet's Notes column. */
    h.notes = function (teams) {
      return notes(st().awards, function (id) { var t = teams.filter(function (x) { return x.id === id; })[0]; return t ? 'T' + Kru.teamNo(t) : id; }) || undefined;
    };
    return h;
  }

  var api = {
    DEFAULTS: DEFAULTS, register: register, fix: fix, fresh: fresh, due: due, pickGame: pickGame,
    turnOrder: turnOrder, gamesFor: gamesFor, notes: notes, begin: begin, act: act, award: award, load: load, start: start, close: close,
    title: title, openSettings: openSettings, host: host, range: range,
  };
  window.KruMini = api;
})();
