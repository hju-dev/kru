/**
 * Two-player (1-on-1) parts shared by the games (Henry, Dec 25; docs: the two-player games plan, phase 1).
 * No roster, no Sheet: two typed names and a level. A game keeps everything in its own saved state.
 *
 *  - No repeats: history = { name: [item ids] }. draw() / mark() / forget().
 *  - Equal turns: match = { i: turn number, turns, pts: [a, b] }. player(), over(), winner().
 *  - Undo: push(list, data) / pop(list).
 *  - Countdown: countdown(secs) is clock-based, so it survives a short sleep. A game with a hidden timer just
 *    never shows left(). ticker(c, onTick, onEnd) runs it.
 *  - Screens (HTML strings): cover(), btn(), setupHtml() + readNames(), passHtml(), resultHtml().
 *    The game handles the taps: data-act="start|ready|setup|rematch|undoEnd" and data-level.
 */
(function (root) {
  'use strict';
  var LEVELS = ['M.1', 'M.2', 'M.3'];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- no repeats ----------
  /** The same person however their name is typed. */
  function who(name) { return String(name).trim().toLowerCase(); }
  function had(history, name, id) { return (history[who(name)] || []).indexOf(id) >= 0; }
  function mark(history, names, id) {
    names.forEach(function (n) {
      var k = who(n), h = history[k] || (history[k] = []);
      if (h.indexOf(id) < 0) h.push(id);
    });
  }
  /**
   * n different items neither player has had, the least played by everyone first.
   * null = not enough left: the game asks before forget() starts the list again.
   */
  function draw(ids, names, history, n, random) {
    var fresh = ids.filter(function (id) { return !names.some(function (name) { return had(history, name, id); }); });
    if (fresh.length < n) return null;
    var total = function (id) { return Object.keys(history).reduce(function (sum, k) { return sum + (history[k].indexOf(id) >= 0 ? 1 : 0); }, 0); };
    var out = [];
    while (out.length < n) {
      var min = Math.min.apply(null, fresh.map(total));
      var least = fresh.filter(function (id) { return total(id) === min; });
      var id = least[Math.floor((random || Math.random)() * least.length)];
      out.push(id);
      fresh = fresh.filter(function (x) { return x !== id; });
    }
    return out;
  }
  /** Start these players' lists again (only the given items, so other lists keep their history). */
  function forget(history, names, ids) {
    names.forEach(function (n) {
      history[who(n)] = (history[who(n)] || []).filter(function (id) { return ids && ids.indexOf(id) < 0; });
    });
  }

  // ---------- equal turns ----------
  function match(turns) { return { i: 0, turns: turns || 2, pts: [0, 0] }; }
  /** Who is on this turn (0 or 1); the other player is 1 - player(m). */
  function player(m) { return m.i % 2; }
  function over(m) { return m.i >= (m.turns || 2) - 1; }
  /** 0 or 1, or null for a draw. */
  function winner(pts) { return pts[0] === pts[1] ? null : pts[0] > pts[1] ? 0 : 1; }

  // ---------- undo ----------
  function push(list, data) { list.push(JSON.stringify(data)); }
  function pop(list) { var last = list.pop(); return last ? JSON.parse(last) : null; }

  // ---------- countdown ----------
  function countdown(secs, now) {
    now = now || Date.now;
    var left = secs, endAt = null;
    var c = {
      left: function () { return Math.max(0, endAt === null ? left : (endAt - now()) / 1000); },
      running: function () { return endAt !== null && c.left() > 0; },
      start: function () { if (endAt === null && left > 0) endAt = now() + left * 1000; },
      pause: function () { left = c.left(); endAt = null; },
      reset: function (s) { left = s == null ? secs : s; endAt = null; },
    };
    return c;
  }
  /** Calls onTick(secondsLeft) while it runs and onEnd() once at zero. Returns stop(). */
  function ticker(c, onTick, onEnd) {
    var id = null;
    function stop() {
      clearInterval(id);
      root.document.removeEventListener('visibilitychange', step);
    }
    function step() {
      var left = c.left();
      if (onTick) onTick(left);
      if (left <= 0) { stop(); c.pause(); if (onEnd) onEnd(); }
    }
    c.start();
    id = setInterval(step, 200);
    root.document.addEventListener('visibilitychange', step);
    return function () { stop(); c.pause(); };
  }

  // ---------- screens ----------
  function cover(big, lines, acts) {
    return '<div class="cover"><div class="big">' + big + '</div>' + lines + '<div class="acts">' + acts + '</div></div>';
  }
  function btn(act, label, cls) { return '<button class="btn ' + (cls || '') + '" data-act="' + act + '">' + label + '</button>'; }
  /** o = { names, level, labels: [first name box, second name box] } */
  function setupHtml(o) {
    var names = o.names || ['', ''], labels = o.labels || ['Player 1', 'Player 2'];
    return cover('1-on-1', '<div class="names">' + [0, 1].map(function (i) {
      return '<label>' + esc(labels[i]) + '<input id="n' + i + '" maxlength="14" autocomplete="off" value="' + esc(names[i]) + '"></label>';
    }).join('') + '</div>' +
      '<div class="acts">' + LEVELS.map(function (l) { return '<button class="btn" data-level="' + l + '" aria-pressed="' + (l === o.level) + '">' + l + '</button>'; }).join('') + '</div>' +
      '<p id="nameErr" class="warn" hidden>Type two different names.</p>', btn('start', 'Start', 'gold'));
  }
  /** The two names from setupHtml(), as typed; ok = two different, non-empty names. */
  function readNames(doc) {
    var typed = [0, 1].map(function (i) { return doc.getElementById('n' + i).value; });
    var names = typed.map(function (n) { return n.trim(); });
    return { typed: typed, names: names, ok: !!names[0] && !!names[1] && who(names[0]) !== who(names[1]) };
  }
  /**
   * "Pass to [name]" before anything secret. o.lines = plain text; o.mirror = the TV must not see what comes next;
   * o.undo = offer to take back the tap that ended the turn (data-act="undoEnd").
   */
  function passHtml(o) {
    var lines = (o.mirror ? ['Stop mirroring first: Control Center → Screen Mirroring → Stop Mirroring.'] : []).concat(o.lines || []);
    return cover('Pass to ' + esc(o.to), lines.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join(''), (o.undo ? btn('undoEnd', 'Undo') : '') + btn('ready', 'Ready', 'gold'));
  }
  /** o.more = label of an extra button (data-act="more") that keeps the totals, e.g. "One more round". */
  function resultHtml(names, pts, o) {
    var w = winner(pts);
    return cover(w === null ? 'A draw' : esc(names[w]) + ' wins',
      '<div class="scores">' + names.map(function (n, i) { return '<div>' + esc(n) + '<b>' + pts[i] + '</b></div>'; }).join('') + '</div>',
      btn('undoEnd', 'Undo') + btn('setup', 'Change players') + (o && o.more ? btn('more', o.more) : '') + btn('rematch', 'Play again', 'gold'));
  }

  root.KruPair = {
    who: who, had: had, mark: mark, draw: draw, forget: forget,
    match: match, player: player, over: over, winner: winner,
    push: push, pop: pop, countdown: countdown, ticker: ticker,
    cover: cover, btn: btn, setupHtml: setupHtml, readNames: readNames, passHtml: passHtml, resultHtml: resultHtml,
  };
})(typeof window !== 'undefined' ? window : this);
