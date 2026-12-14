/**
 * Kru Wildcards (Henry, Dec 2026): short games a board game can stop for. One shared system, any host.
 * (Once two things, "mini games" and "Wildcards"; the file names still say mini.)
 *
 *   KruMini.register({ id, name, short, setup, act, view })     // one Wildcard game (kru-duels.js, kru-dice.js)
 *   KruMini.load(level, unitId) -> promise of the content       // once, at the host's start
 *   KruMini.start({ teams, order, activeTeamId, level, classId, sessionId,
 *                   store, content, color, save, onAward(teamId, points, reason), onDone() })
 *   KruMini.openSettings(store, onChange, defaults)
 *
 * set.when says when one comes up: 'surprise' (an event in the game, set.wildCount per game, for one team) or 'rounds'
 * (after every set.every rounds, activeTeamId null). Any game in the pool can come up either way.
 * `store` lives inside the host's saved state (S.mini), so ONE save writes a Wildcard's step, the points it gave
 * and what is left, together: a reload can never pay twice. onAward must only change the host's scores (no save);
 * onDone must save. The host keeps its timers stopped and holds the next turn until onDone.
 */
(function () {
  'use strict';
  var DEFAULTS = { on: false, when: 'surprise', every: 2, wildCount: 3, bonus: 30, pip: 2, cap: 0, off: {} };
  var GAMES = {}, ORDER = [];

  function register(def) { if (!GAMES[def.id]) ORDER.push(def.id); GAMES[def.id] = def; }

  // ---------- rules (no screen code, tested in tests/miniGames.test.ts) ----------
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  /** The saved part, filled in. `defaults` = the host's own point scale. */
  function fix(store, defaults) {
    var s = store || {};
    var had = s.set || {};
    s.set = Object.assign({}, DEFAULTS, defaults || {}, had);
    // a game saved when this was two switches: either one on = on; only the round breaks on = 'rounds'
    if (had.wildOn !== undefined) {
      s.set.on = !!(had.on || had.wildOn);
      s.set.when = had.on && !had.wildOn ? 'rounds' : 'surprise';
      delete s.set.wildOn;
    }
    s.set.off = Object.assign({}, s.set.off); // games switched off by name
    s.active = s.active || null;
    s.data = s.data || {};
    s.picked = s.picked || {};
    s.awards = s.awards || [];
    s.last = typeof s.last === 'string' ? s.last : (s.last && (s.last.wildcard || s.last.break)) || null; // the last game played
    s.played = s.played || (s.last ? [s.last] : []); // games already used; New Game starts empty
    s.wild = s.wild || null; s.due = !!s.due; s.used = s.used || 0; s.lastRound = s.lastRound || 0; // what host() keeps
    return s;
  }
  /** A new game keeps Henry's settings and nothing else. */
  function fresh(old, defaults) { return fix({ set: old && old.set ? copy(old.set) : undefined }, defaults); }
  function due(rounds, set) { return !!(set && set.on && set.when === 'rounds' && rounds > 0 && rounds % (set.every || 1) === 0); }
  /** Do events in the game bring one up? */
  function surprise(set) { return !!(set && set.on && set.when === 'surprise'); }
  /** Is a card that is waiting still wanted? `wild` = an event brought it up, else a round did. */
  function wanted(set, wild) { return !!(set && set.on && set.when === (wild ? 'surprise' : 'rounds')); }
  /** A random game from the pool that has not been played in this round of the list (`played`). When they have all
   *  had a turn a new round starts, still never the same game twice in a row when there are others. */
  function pickGame(pool, last, random, played) {
    var list = pool.filter(function (id) { return (played || []).indexOf(id) < 0; });
    if (!list.length || !played) list = pool.length > 1 ? pool.filter(function (id) { return id !== last; }) : pool;
    return list[Math.floor((random || Math.random)() * list.length)] || null;
  }
  /** The team order for a break: the main game's order, starting with the team that is next. */
  function turnOrder(ids, next) {
    var i = Math.max(0, ids.indexOf(next));
    return ids.slice(i).concat(ids.slice(0, i));
  }
  /** One line for the Sheet's Notes, team totals: "Wildcard: Lucky Draw, Dice (T1 +40, T3 +20)". The box holds 200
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
      var games = !named ? 'total' : names.length > 1 ? names.map(function (n) { return n === 'Dice Push Your Luck' ? 'Dice' : n; }).join(', ') : names[0];
      return 'Wildcard: ' + games + ' (' + teams.map(function (id) { return label(id) + ' +' + pts[id]; }).join(', ') + ')';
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
    var given = req.onAward(teamId, points, 'Wildcard: ' + name + (reason ? ' (' + reason + ')' : ''));
    if (typeof given === 'number') points = given;
    if (points) req.store.awards.push({ game: a.game, name: name, teamId: teamId, points: points });
  }
  /** Every Wildcard game, in the order they were registered. */
  function games() { return ORDER.slice(); }
  /** Sets up a new Wildcard in the store. false = none is switched on or can play, so the host just goes on. */
  function begin(req, random) {
    var pool = games().filter(function (id) { return !req.store.set.off[id]; });
    while (pool.length) {
      var id = pickGame(pool, req.store.last, random, req.store.played);
      var state = GAMES[id].setup(req, random || Math.random);
      if (state) {
        state.game = id;
        req.store.active = state;
        req.store.last = id;
        // picking one that was already used means the list has been gone through: start counting again
        req.store.played = req.store.played.indexOf(id) >= 0 ? [id] : req.store.played.concat(id);
        return true;
      }
      pool.splice(pool.indexOf(id), 1);
    }
    return false;
  }
  /** One tap. Returns true when the Wildcard is over (the store no longer holds one). */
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
  var SKIP = 'Skip Wildcard';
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
    if (b) { b.classList.remove('armed'); b.textContent = SKIP; }
  }
  function show() {
    box = document.createElement('div');
    box.className = 'km';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Wildcard: ' + title(req.store.active.game));
    box.innerHTML = '<div class="km-main"></div><div class="km-side"><div class="km-info" aria-live="polite"></div>' +
      '<button type="button" class="btn ghost km-skip">' + SKIP + '</button></div>';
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
  /** Opens a new Wildcard, or goes on with the saved one. */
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
    var base = key === 'pip' ? d.pip : d.bonus;
    var step = base >= 500 ? 250 : base >= 100 ? 25 : key === 'pip' ? 1 : base >= 20 ? 5 : 1;
    return { min: step, max: Math.max(step * 40, d[key] * 4), step: step };
  }
  function openSettings(store, onChange, defaults) {
    var back = document.createElement('div');
    back.className = 'backdrop km-setback';
    back.innerHTML = '<div class="menu km-set" role="dialog" aria-label="Wildcards"></div>';
    document.body.appendChild(back);
    var panel = back.firstChild;
    function seg(key, list) {
      return '<div class="km-seg">' + list.map(function (o) {
        return '<button type="button" class="btn" data-k="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (String(store.set[key]) === String(o[0])) + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    }
    function row(label, control) { return '<div class="km-row"><span class="menu-label">' + label + '</span>' + control + '</div>'; }
    function pool() {
      return '<div class="km-pool"><span class="menu-label">Games that can come up</span><div>' + games().map(function (id) {
        return '<button type="button" class="btn" data-game="' + id + '" aria-pressed="' + !store.set.off[id] + '">' + (GAMES[id].short || GAMES[id].name) + '</button>';
      }).join('') + '</div></div>';
    }
    var STEPS = { bonus: 'points for winning a duel', pip: 'points for each dot on a die' };
    function render() {
      var rows = row('Wildcards', seg('on', [[false, 'Off'], [true, 'On']])) +
        row('When', seg('when', [['surprise', 'Surprise'], ['rounds', 'Every few rounds']])) +
        (store.set.when === 'rounds'
          ? row('After every', seg('every', [[1, '1 round'], [2, '2'], [3, '3']]))
          : row('Per game', seg('wildCount', [[2, '2'], [3, '3'], [4, '4']]))) +
        row('Duel winner', '<div data-step="bonus"></div>') +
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

  // ---------- the shared host (Quiz Island, Grand Prix, RedPoint) ----------
  /**
   * A game marks what is due (round(), wildcard()) BEFORE it saves its turn, then calls show(): a card over the game,
   * then the Wildcard. Only the one that matches set.when does anything. Nothing else in the game changes, so a reload only has to call show() again.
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
      if (!surprise(s.set) || s.wild || todo <= 0 || (random || Math.random)() >= todo / Math.max(1, left)) return false;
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
      var s = st(), living = ids(), by = s.wild && living.indexOf(s.wild) >= 0 ? s.wild : null;
      if (!s.active) drop(); // saved with the new game
      removeCard();
      api.start({
        teams: cfg.teams(), order: turnOrder(living, by || living[0]), activeTeamId: by,
        level: cfg.level, classId: cfg.session && cfg.session.class, sessionId: cfg.session && cfg.session.sessionId,
        store: s, content: content, color: cfg.color, save: cfg.save,
        onAward: cfg.award,
        onDone: function () { cfg.after(); cfg.save(); open(); }, // a card left waiting comes next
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
      card.setAttribute('aria-label', 'Wildcard');
      card.innerHTML = '<div class="km-result">' + (t ? Kru.badge(t, cfg.color(t.id)) : '') + '<div class="km-wild">Wildcard!</div>' +
        '<div class="km-none">A game for bonus points.</div>' +
        '<button type="button" class="btn gold km-go" data-go>Start ▶</button><button type="button" class="btn ghost km-skip" data-skip>' + SKIP + '</button></div>';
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
    /** The menu entry. The game's own plain button rows join it in one four-wide grid, so the menu still fits a
     *  phone without scrolling. Call refresh() when the menu opens. */
    h.menu = function (panel, closeMenu) {
      var rows = [].filter.call(panel.children, function (el) {
        return el.classList.contains('menu-row') && !el.id && el.children.length && [].every.call(el.children, function (c) { return c.tagName === 'BUTTON'; });
      });
      var row = document.createElement('div');
      row.className = 'menu-row km-menu';
      row.innerHTML = '<button type="button" class="btn" data-wild></button>';
      var mine = row.firstElementChild;
      panel.insertBefore(row, rows[0] || panel.querySelector('#menuClose'));
      rows.forEach(function (r) { while (r.firstElementChild) row.appendChild(r.firstElementChild); r.remove(); });
      mine.addEventListener('click', function () {
        closeMenu();
        openSettings(st(), function () {
          var s = st();
          cfg.save();
          if (card && !s.active && !wanted(s.set, !!s.wild)) pass(); // switched off at its card
          h.refresh();
        }, cfg.defaults);
      });
      h.refresh = function () { mine.textContent = 'Wildcards: ' + (st().set.on ? 'On' : 'Off'); };
    };
    h.refresh = function () {};
    /** For the Sheet's Notes column. */
    h.notes = function (teams) {
      return notes(st().awards, function (id) { var t = teams.filter(function (x) { return x.id === id; })[0]; return t ? 'T' + Kru.teamNo(t) : id; }) || undefined;
    };
    return h;
  }

  var api = {
    DEFAULTS: DEFAULTS, register: register, fix: fix, fresh: fresh, due: due, surprise: surprise, wanted: wanted, pickGame: pickGame,
    turnOrder: turnOrder, games: games, notes: notes, begin: begin, act: act, award: award, load: load, start: start, close: close,
    title: title, openSettings: openSettings, host: host, range: range,
  };
  window.KruMini = api;
})();
