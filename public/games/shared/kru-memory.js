/**
 * Memory Tiles, a round-break mini game (kru-mini.js). Numbered face-down tiles; one random student per team calls two,
 * Henry taps them. A match counts when the student reads the pair or uses it in a sentence and Henry taps ✓.
 *
 * Pairs come from games/shared/pairs.json (per level), or from a unit that has `pairs: [{ name, pairs: [[a, b]] }]`.
 * The words under a face-down tile are never on the page. The board IS saved: a memory game has to remember where
 * everything was after a break or a reload.
 *
 * store.data.memory = { board, lastSet }    board = { set, name, size, tiles: [{ p, t } | { p, pic }], found: [p] }
 * store.active      = { order, i, step: pick | choose | check | miss | result, open, who, until, got, clearedBy }
 */
(function () {
  'use strict';
  var SIZES = { '4x4': { pairs: 8, cols: 4 }, '3x4': { pairs: 6, cols: 4 } };
  var HUDDLE = 10;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function shuffle(list, random) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  function size(key) { return SIZES[key] || SIZES['4x4']; }
  /** A new face-down board from one set, never the set used last time when another one is big enough. */
  function newBoard(sets, sizeKey, lastSet, random) {
    var need = size(sizeKey).pairs;
    var fit = (sets || []).filter(function (s) { return s.pairs && s.pairs.length >= need; });
    var others = fit.filter(function (s) { return s.id !== lastSet; });
    var list = others.length ? others : fit;
    if (!list.length) return null;
    var set = list[Math.floor(random() * list.length)];
    var tiles = [];
    shuffle(set.pairs, random).slice(0, need).forEach(function (pair, p) {
      tiles.push({ p: p, t: pair[0] });
      tiles.push(set.kind === 'picture' ? { p: p, pic: pair[1] } : { p: p, t: pair[1] });
    });
    return { set: set.id, name: set.name, size: SIZES[sizeKey] ? sizeKey : '4x4', tiles: shuffle(tiles, random), found: [] };
  }
  function cleared(board) { return board.found.length * 2 >= board.tiles.length; }

  function setup(req, random) {
    var set = req.store.set, mem = (req.store.data.memory = req.store.data.memory || {});
    var content = req.content && req.content.memory;
    if (!req.order.length) return null;
    if (!set.persistent || (mem.board && (mem.board.size !== set.size || cleared(mem.board)))) mem.board = null;
    if (!mem.board) {
      mem.board = newBoard(content, set.size, mem.lastSet, random);
      if (!mem.board) return null;
      mem.lastSet = mem.board.set;
    }
    return { order: req.order.slice(), i: 0, step: 'pick', open: [], who: '', until: 0, got: {}, clearedBy: null };
  }

  function nextTurn(a) {
    a.open = []; a.who = ''; a.until = 0;
    a.i++;
    a.step = a.i >= a.order.length ? 'result' : 'pick';
  }
  function act(req, action, value, ctx) {
    var a = req.store.active, mem = req.store.data.memory, board = mem.board, set = req.store.set;
    var me = a.order[a.i];
    if (action === 'picked' && a.step === 'pick') {
      a.who = value || ''; a.step = 'choose'; a.until = ctx.now + HUDDLE * 1000;
    } else if (action === 'tile' && a.step === 'choose') {
      var i = Number(value), tile = board.tiles[i];
      if (!tile || board.found.indexOf(tile.p) >= 0 || a.open.indexOf(i) >= 0) return;
      a.open.push(i);
      if (a.open.length === 2) a.step = board.tiles[a.open[0]].p === tile.p ? 'check' : 'miss';
    } else if (action === 'yes' && a.step === 'check') {
      board.found.push(board.tiles[a.open[0]].p);
      a.got[me] = (a.got[me] || 0) + set.match;
      ctx.award(me, set.match, 'match');
      if (cleared(board)) {
        a.clearedBy = me;
        a.got[me] += set.clear;
        ctx.award(me, set.clear, 'board cleared');
        mem.board = null; // a fresh one at the next break
        a.open = []; a.step = 'result';
      } else nextTurn(a);
    } else if (action === 'no' && a.step === 'check') nextTurn(a);
    else if (action === 'next' && a.step === 'miss') nextTurn(a);
  }

  // ---------- drawing ----------
  function face(tile, art) { return tile.pic ? '<span class="km-pic">' + ((art && art[tile.pic]) || esc(tile.pic)) + '</span>' : '<span class="km-word">' + esc(tile.t) + '</span>'; }
  function view(req, ui) {
    var a = req.store.active, mem = req.store.data.memory, board = mem.board, art = window.KruMiniArt;
    var who = a.order[Math.min(a.i, a.order.length - 1)], t = ui.team(who);
    var head = '<div class="km-title">Memory Tiles</div>';
    if (a.step === 'result') {
      var ids = Object.keys(a.got);
      var rows = ids.length ? ids.map(function (id) { return '<div class="km-score">' + ui.badge(id) + '<b>+' + a.got[id] + '</b></div>'; }).join('') : '<div class="km-none">No points this time.</div>';
      return {
        over: true,
        main: '<div class="km-result"><div class="km-big">' + (a.clearedBy ? 'Board cleared!' : 'Break over') + '</div><div class="km-scores">' + rows + '</div></div>',
        side: head + '<button type="button" class="btn gold km-go" data-a="done">Back to the game ▶</button>',
      };
    }
    var taking = a.step === 'choose';
    var main = '<div class="km-board" style="--cols:' + size(board.size).cols + ';--rows:' + board.tiles.length / size(board.size).cols + '">' + board.tiles.map(function (tile, i) {
      var found = board.found.indexOf(tile.p) >= 0, up = found || a.open.indexOf(i) >= 0;
      if (up) return '<div class="km-tile up' + (found ? ' found' : '') + '" role="img" aria-label="Tile ' + (i + 1) + (tile.pic ? ': picture of ' + esc(tile.pic) : ': ' + esc(tile.t)) + '">' + face(tile, art) + '</div>';
      return '<button type="button" class="km-tile down" data-a="tile" data-v="' + i + '"' + (taking ? '' : ' disabled') + ' aria-label="Tile ' + (i + 1) + '">' + (i + 1) + '</button>';
    }).join('') + '</div>';

    var turn = '<div class="km-turn">' + ui.badge(who) + '<span>' + esc(t ? t.name : '') + '</span></div>';
    var name = a.who ? '<div class="km-who">' + esc(a.who) + '</div>' : '';
    var body = '';
    if (a.step === 'pick') body = '<p class="km-hint">' + esc(board.name) + '</p><button type="button" class="btn gold km-go" data-a="pick">Pick a student</button>';
    else if (a.step === 'choose') body = '<div class="km-clock" data-until="' + a.until + '">' + Math.max(0, Math.ceil((a.until - ui.now) / 1000)) + '</div><p class="km-hint">Call two tile numbers.</p>';
    else if (a.step === 'check') body = '<p class="km-hint">A match! Read it or use it.</p><div class="km-judge"><button type="button" class="btn judge no" data-a="no" aria-label="Wrong">✗</button><button type="button" class="btn judge yes" data-a="yes" aria-label="Right">✓</button></div>';
    else body = '<p class="km-hint">Not a pair. Remember them!</p><button type="button" class="btn km-go" data-a="next">Next ▶</button>';
    return { main: main, side: head + turn + name + body, fit: fit };
  }
  /** Long words shrink until they fit their tile (never under 18 px, the size students can read). */
  function fit(box) {
    var list = box.querySelectorAll('.km-tile.up');
    for (var i = 0; i < list.length; i++) {
      var el = list[i], px = 22;
      el.style.fontSize = px + 'px';
      while (px > 18 && (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth)) el.style.fontSize = --px + 'px';
    }
  }

  // ---------- content ----------
  function getJson(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); }); }
  /** A unit's own pairs when it has them, else the built-in sets of the level. */
  function setsFor(builtIn, unit, level) {
    var own = unit && Array.isArray(unit.pairs) ? unit.pairs.filter(function (s) { return s && s.pairs; }) : [];
    if (own.length) return own.map(function (s, i) { return { id: 'unit' + i, name: s.name || 'Lesson pairs', kind: s.kind, pairs: s.pairs }; });
    var levels = (builtIn && builtIn.levels) || {};
    return levels[level] || levels['M.2'] || [];
  }
  function load(level, unitId) {
    return Promise.all([getJson('/games/shared/pairs.json'), unitId ? getJson('/units/' + unitId + '.json').catch(function () { return null; }) : null])
      .then(function (got) { return setsFor(got[0], got[1], level); });
  }

  KruMini.register({ id: 'memory', name: 'Memory Tiles', load: load, setup: setup, act: act, view: view });
  window.KruMemory = { SIZES: SIZES, HUDDLE: HUDDLE, newBoard: newBoard, cleared: cleared, setsFor: setsFor };
})();
