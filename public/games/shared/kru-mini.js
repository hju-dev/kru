/**
 * Kru mini games (Henry, Dec 2026): short games a board game can stop for. One shared system, any host.
 *
 *   KruMini.register({ id, name, load, setup, act, view })       // a mini game (kru-memory.js)
 *   KruMini.load(level, unitId) -> promise of the content         // once, at the host's start
 *   KruMini.start({ mode, teams, order, activeTeamId, level, classId, sessionId,
 *                   store, content, color, save, onAward(teamId, points, reason), onDone() })
 *   KruMini.openSettings(store, onChange)
 *
 * `mode` is 'break' (between rounds) today; 'wildcard' (1v1) uses the same call later.
 * `store` lives inside the host's saved state (S.mini), so ONE save writes a mini game's step, the points it gave
 * and what is left, together: a reload can never pay twice. onAward must only change the host's scores (no save);
 * onDone must save. The host keeps its timers stopped and holds the next turn until onDone.
 */
(function () {
  'use strict';
  var DEFAULTS = { on: false, every: 2, turns: 1, size: '4x4', persistent: true, match: 20, clear: 30 };
  var GAMES = {}, ORDER = [];

  function register(def) { if (!GAMES[def.id]) ORDER.push(def.id); GAMES[def.id] = def; }

  // ---------- rules (no screen code, tested in tests/miniGames.test.ts) ----------
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  /** The saved part, filled in. `defaults` = the host's own point scale. */
  function fix(store, defaults) {
    var s = store || {};
    s.set = Object.assign({}, DEFAULTS, defaults || {}, s.set || {});
    s.active = s.active || null;
    s.data = s.data || {};
    s.picked = s.picked || {};
    s.awards = s.awards || [];
    s.last = s.last || null;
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
  /** One line for the Sheet's Notes: "Mini game: Memory Tiles (T1 +40, T3 +20)". '' when nothing was won. */
  function notes(awards, label) {
    var groups = [];
    (awards || []).forEach(function (a) {
      var head = (a.mode === 'wildcard' ? 'Wildcard: ' : 'Mini game: ') + a.name;
      var g = groups.filter(function (x) { return x.head === head; })[0];
      if (!g) groups.push(g = { head: head, teams: [], pts: {} });
      if (g.pts[a.teamId] === undefined) { g.teams.push(a.teamId); g.pts[a.teamId] = 0; }
      g.pts[a.teamId] += a.points;
    });
    return groups.map(function (g) {
      return g.head + ' (' + g.teams.map(function (id) { return label(id) + ' +' + g.pts[id]; }).join(', ') + ')';
    }).join(' · ');
  }
  /** Points for a team: recorded in the store and handed to the host, both before the same save. */
  function award(req, teamId, points, reason) {
    var a = req.store.active;
    if (!a || !points) return;
    var name = GAMES[a.game].name;
    req.store.awards.push({ game: a.game, name: name, mode: a.mode, teamId: teamId, points: points });
    req.onAward(teamId, points, (a.mode === 'wildcard' ? 'Wildcard: ' : 'Mini game: ') + name + (reason ? ' (' + reason + ')' : ''));
  }
  /** Sets up a new mini game in the store. false = none has content, so the host just goes on. */
  function begin(req, random) {
    var pool = ORDER.slice();
    while (pool.length) {
      var id = pickGame(pool, req.store.last, random);
      var state = GAMES[id].setup(req, random || Math.random);
      if (state) {
        state.game = id;
        state.mode = req.mode;
        req.store.active = state;
        req.store.last = id;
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
  function draw() {
    if (!req) return;
    var a = req.store.active, g = GAMES[a.game];
    var v = g.view(req, { badge: badge, team: team, now: Date.now() });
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
    draw();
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
    if (b) { b.classList.remove('armed'); b.textContent = 'Skip mini game'; }
  }
  function show() {
    box = document.createElement('div');
    box.className = 'km';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Mini game: ' + title(req.store.active.game));
    box.innerHTML = '<div class="km-main"></div><div class="km-side"><div class="km-info" aria-live="polite"></div>' +
      '<button type="button" class="btn ghost km-skip">Skip mini game</button></div>';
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
  function openSettings(store, onChange, defaults) {
    var back = document.createElement('div');
    back.className = 'backdrop km-setback';
    back.innerHTML = '<div class="menu km-set" role="dialog" aria-label="Mini games"></div>';
    document.body.appendChild(back);
    var panel = back.firstChild;
    function seg(key, list) {
      return '<div class="km-seg">' + list.map(function (o) {
        return '<button type="button" class="btn" data-k="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (String(store.set[key]) === String(o[0])) + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    }
    function row(label, control) { return '<div class="km-row"><span class="menu-label">' + label + '</span>' + control + '</div>'; }
    function render() {
      panel.innerHTML = '<div class="km-rows">' +
        row('Mini games', seg('on', [[false, 'Off'], [true, 'On']])) +
        row('After every', seg('every', [[1, '1 round'], [2, '2'], [3, '3']])) +
        row('Turns per team', seg('turns', [[1, '1'], [2, '2']])) +
        row('Tiles', seg('size', [['4x4', '8 pairs'], ['3x4', '6 pairs']])) +
        row('Keep the board', seg('persistent', [[true, 'On'], [false, 'Off']])) +
        row('A match', '<div data-step="match"></div>') +
        row('Board cleared', '<div data-step="clear"></div>') +
        '</div><button type="button" class="btn gold" data-close>Done</button>';
      ['match', 'clear'].forEach(function (key) {
        // a host that scores in tens steps in fives; a host that scores in ones steps in ones
        var unit = Object.assign({}, DEFAULTS, defaults)[key] >= 20 ? 5 : 1;
        KruMenu.stepper(panel.querySelector('[data-step="' + key + '"]'), store.set[key], function (v) { store.set[key] = v; onChange(); },
          { min: unit, max: unit === 5 ? 200 : 20, step: unit, label: key === 'match' ? 'points for a match' : 'points for a cleared board' });
      });
    }
    back.addEventListener('click', function (e) {
      if (e.target === back || e.target.closest('[data-close]')) { back.remove(); return; }
      var b = e.target.closest('[data-k]');
      if (!b) return;
      var v = b.dataset.v;
      store.set[b.dataset.k] = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? Number(v) : v;
      onChange();
      render();
    });
    render();
  }

  var api = {
    DEFAULTS: DEFAULTS, register: register, fix: fix, fresh: fresh, due: due, pickGame: pickGame,
    turnOrder: turnOrder, notes: notes, begin: begin, act: act, award: award, load: load, start: start, close: close,
    title: title, openSettings: openSettings,
  };
  window.KruMini = api;
})();
