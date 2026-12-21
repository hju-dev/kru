/* Compare Plinko: the rules as pure functions (KruPlinko), so they can be tested without a screen.
   The numbers come from plinko_config.json and the words from plinko_content.json (both unedited copies of Henry's files).

   One state object S moves through:
     setup -> ready -> speak -> (retry) -> graded -> dropped -> ready ... -> over
   The grade and the Plinko drop are separate: nothing in drop() touches the grade or the gradebook row. */
(function (root) {
  'use strict';

  var CATEGORIES = ['people', 'animals', 'objects'];
  var ROWS = 10; // peg rows: 10 left/right bounces end in exactly one of the 11 slots
  var MAX_UNDO = 30;

  // ---------- content checks ----------
  /** Just the parts of JSON Schema (draft-07) that plinko_content.schema.json uses. Returns a list of problems. */
  function validate(data, schema, path) {
    path = path || 'content';
    var out = [];
    if (schema.enum && schema.enum.indexOf(data) < 0) return [path + ': "' + data + '" is not one of ' + schema.enum.join(', ')];
    if (schema.type) {
      var is = Array.isArray(data) ? 'array' : data === null ? 'null' : typeof data;
      if (is !== schema.type) return [path + ': should be ' + schema.type + ', not ' + is];
    }
    if (schema.required) {
      schema.required.forEach(function (k) { if (!data || data[k] === undefined) out.push(path + ': "' + k + '" is missing'); });
    }
    if (schema.properties && data && typeof data === 'object') {
      Object.keys(schema.properties).forEach(function (k) {
        if (data[k] !== undefined) out = out.concat(validate(data[k], schema.properties[k], path + '.' + k));
      });
    }
    if (schema.items && Array.isArray(data)) {
      data.forEach(function (x, i) { out = out.concat(validate(x, schema.items, path + '[' + i + ']')); });
    }
    if (schema.minItems !== undefined && Array.isArray(data) && data.length < schema.minItems) out.push(path + ': needs at least ' + schema.minItems);
    return out;
  }

  /** The schema, plus: every adjective fits at least one category that has two subjects. */
  function checkContent(content, schema) {
    var out = validate(content, schema);
    if (out.length) return out;
    content.adjectives.forEach(function (a) {
      if (!a.applies.some(function (c) { return subjectsIn(content, c).length >= 2; })) out.push(a.id + ': no category with two subjects');
    });
    return out;
  }

  /** The numbers that the config writes inside sentences ("take min(30, ...)"), read once. Throws if the wording changed. */
  function rulesFrom(config) {
    function num(text, re, what) {
      var m = re.exec(String(text || ''));
      if (!m) throw new Error('config: could not read ' + what);
      return Number(m[1]);
    }
    var p = config.plinko;
    return {
      speakSeconds: config.turn.speakSeconds,
      retrySeconds: config.turn.retrySeconds,
      retries: config.turn.retryAfterMiss.allowed,
      maxAfterRetry: config.turn.retryAfterMiss.maxScoreAfterRetry,
      steal: num(p.effects.steal, /min\((\d+)/, 'the Steal amount'),
      halfSteal: num(config.drop.one, /Steal takes (\d+)/, 'the half Steal amount'),
      roundTo: num(config.drop.one, /multiple of (\d+)/, 'the half drop rounding'),
      cap: num(p.effects.double, /\+(\d+)/, 'the Double cap'),
      floor: p.scoreFloor,
      animMax: p.animationSecondsMax,
      slots: p.slots,
      everyDrops: p.levels.everyDrops,
      maxLevel: p.levels.max,
    };
  }

  /** A preset from the config as game settings. */
  function presetOpts(p) {
    return { subjectMode: p.subjectMode, unit7: !!p.unit7Only, types: (p.adjectiveTypes || []).slice() };
  }

  // ---------- random ----------
  /** The n-th number of a seeded stream (mulberry32), so a test (or an undo) gets the same drop again. */
  function seeded(seed, n) {
    var t = (seed + Math.imul(n + 1, 0x6d2b79f5)) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function any(list, random) { return list[Math.floor(random() * list.length)]; }

  // ---------- cards: two subjects from one category + one adjective ----------
  function subjectsIn(content, cat) { return content.subjects.filter(function (s) { return s.category === cat; }); }

  /** opts: { types: [] (empty = all), unit7: bool } */
  function adjectivesFor(content, opts, cat) {
    var types = (opts && opts.types) || [];
    return content.adjectives.filter(function (a) {
      if (opts && opts.unit7 && !a.unit7) return false;
      if (types.length && types.indexOf(a.type) < 0) return false;
      return !cat || a.applies.indexOf(cat) >= 0;
    });
  }

  /** The categories this setting can really deal (a filter can leave a category with no adjective). */
  function categoriesFor(content, opts) {
    var mode = (opts && opts.subjectMode) || 'mixed';
    return CATEGORIES.filter(function (c) {
      return (mode === 'mixed' || mode === c) && subjectsIn(content, c).length >= 2 && adjectivesFor(content, opts, c).length > 0;
    });
  }

  /** used = { adj: [ids], subj: [ids] }. No repeats until a pool runs out. Returns null when nothing fits the setting. */
  function dealCard(content, opts, used, random) {
    var cats = categoriesFor(content, opts);
    if (!cats.length) return null;
    var fresh = cats.filter(function (c) { return adjectivesFor(content, opts, c).some(function (a) { return used.adj.indexOf(a.id) < 0; }); });
    var cat = any(fresh.length ? fresh : cats, random);
    var all = adjectivesFor(content, opts, cat);
    var pool = all.filter(function (a) { return used.adj.indexOf(a.id) < 0; });
    var usedAdj = used.adj.slice();
    if (!pool.length) {
      pool = all;
      usedAdj = usedAdj.filter(function (id) { return !all.some(function (a) { return a.id === id; }); });
    }
    var adj = any(pool, random);
    var subjects = subjectsIn(content, cat);
    var left = subjects.filter(function (s) { return used.subj.indexOf(s.id) < 0; });
    var usedSubj = used.subj.slice();
    if (left.length < 2) {
      left = subjects;
      usedSubj = usedSubj.filter(function (id) { return !subjects.some(function (s) { return s.id === id; }); });
    }
    var a = any(left, random);
    var b = any(left.filter(function (s) { return s.id !== a.id; }), random);
    return { cat: cat, adj: adj.id, subj: [a.id, b.id], used: { adj: usedAdj.concat([adj.id]), subj: usedSubj.concat([a.id, b.id]) } };
  }

  // ---------- more or less ----------
  /** Only the long adjectives take "more", so only they get a MORE / LESS cue (random, half and half). */
  function directionFor(adj, random) {
    return adj.type === 'long' ? (random() < 0.5 ? 'more' : 'less') : null;
  }
  /** The answer key and the retry hint for a card: "more interesting" or, with a LESS cue, "less interesting". */
  function answerFor(adj, dir) { return dir === 'less' ? adj.comparative.replace(/^more /, 'less ') : adj.comparative; }
  function hintFor(adj, dir) { return dir === 'less' ? adj.retryHint.replace(/use more/, 'use less') : adj.retryHint; }

  // ---------- speakers ----------
  /** graded = { studentKey: true } from the gradebook. */
  function eligible(members, S, graded) {
    return (members || []).filter(function (m) {
      if (S.away.indexOf(m.key) >= 0 || S.spoken.indexOf(m.key) >= 0) return false;
      return S.opts.wheel !== 'ungraded' || !graded[m.key];
    });
  }
  /** Whose turn: the team due, or the other one when the team due has nobody left. -1 = everyone has spoken. */
  function nextSide(teams, S, graded) {
    if (eligible(teams[S.side].members, S, graded).length) return S.side;
    if (eligible(teams[1 - S.side].members, S, graded).length) return 1 - S.side;
    return -1;
  }

  // ---------- state ----------
  function fresh(seed, opts) {
    return {
      v: 2, phase: 'setup', started: false, opts: opts, seed: seed >>> 0, drops: 0, scores: [0, 0], dbl: [false, false], side: 0,
      spoken: [], away: [], used: { adj: [], subj: [] }, turn: null, endsAt: null, undo: [],
    };
  }

  /** Spin: choose the team, the student and the cards. random = Math.random in the game. */
  function spin(S, teams, graded, content, random) {
    if (S.phase !== 'ready') return false;
    var side = nextSide(teams, S, graded);
    if (side < 0) { S.phase = 'over'; return false; }
    var pool = eligible(teams[side].members, S, graded);
    var who = any(pool, random);
    var card = dealCard(content, S.opts, S.used, random);
    if (!card) return false;
    var dealt = content.adjectives.filter(function (a) { return a.id === card.adj; })[0];
    S.used = card.used;
    S.side = side;
    S.phase = 'speak';
    S.turn = {
      id: null, key: who.key, side: side, pool: pool.map(function (m) { return m.key; }),
      card: { cat: card.cat, adj: card.adj, subj: card.subj, dir: directionFor(dealt, random) },
      first: null, final: null, retried: false, reveal: false, drop: null, ends: null,
    };
    return true;
  }

  /** The student is not there: skip them (nothing is graded) and go back to the same team's Spin. */
  function notHere(S) {
    if (S.phase !== 'speak' || !S.turn) return false;
    S.away = S.away.concat([S.turn.key]);
    S.phase = 'ready';
    S.turn = null;
    return true;
  }

  function copy(x) { return JSON.parse(JSON.stringify(x)); }

  /** Everything Undo brings back (all of S except the undo stack) plus the gradebook row as it was. */
  function remember(S, rowId, row) {
    var undo = S.undo;
    S.undo = [];
    var state = copy(S);
    S.undo = undo.concat([{ state: state, rowId: rowId, row: row ? copy(row) : null }]).slice(-MAX_UNDO);
  }

  /**
   * The teacher's tap: 2, 1 or 0. rows = the gradebook rows (not changed here).
   * info = { id, date, session_id, class, team, student, subject_1, subject_2, adjective, adjective_type }
   * Returns the row to save, or null when a tap does not fit the stage.
   */
  function grade(S, tap, rules, rows, info) {
    if ((S.phase !== 'speak' && S.phase !== 'retry') || !S.turn) return null;
    if (tap !== 0 && tap !== 1 && tap !== 2) return null;
    var retry = S.phase === 'retry';
    var id = retry ? S.turn.id : info.id;
    var before = rows.filter(function (r) { return r.id === id; })[0] || null;
    remember(S, id, before);
    var t = S.turn;
    t.id = id;
    t.ends = null;
    if (retry) {
      t.retried = true;
      t.final = Math.min(tap, rules.maxAfterRetry);
      S.phase = 'graded';
    } else {
      t.first = tap;
      t.final = tap;
      S.spoken = S.spoken.concat([t.key]);
      S.phase = tap === 0 && rules.retries > 0 ? 'retry' : 'graded';
      if (S.phase === 'retry') t.reveal = false; // the second try starts with the answer hidden again
    }
    var row = before ? copy(before) : {
      id: id, key: t.key, date: info.date, session_id: info.session_id, class: info.class, team: info.team, student: info.student,
      subject_1: info.subject_1, subject_2: info.subject_2, adjective: info.adjective, adjective_type: info.adjective_type,
    };
    row.first_score = t.first;
    row.retried = t.retried;
    row.final_score = t.final;
    row.direction = t.card.dir || '';
    return row;
  }

  /** Show the answer to the class: the countdown stops, and the teacher can grade. */
  function reveal(S) {
    if ((S.phase !== 'speak' && S.phase !== 'retry') || !S.turn || S.turn.reveal) return false;
    S.turn.reveal = true;
    S.turn.ends = 0;
    return true;
  }

  /** No second try after all (the student stays on 0). */
  function skipRetry(S) {
    if (S.phase !== 'retry') return false;
    S.phase = 'graded';
    S.turn.ends = null;
    S.turn.reveal = true;
    return true;
  }

  /** 2 = full drop, 1 = half drop, 0 = none. */
  function reward(final) { return final === 2 ? 'full' : final === 1 ? 'half' : null; }

  // ---------- the Plinko drop ----------
  /** Weighted choice: r is a number in [0, 1). Returns the slot's position on the board (0..8). */
  function pickSlot(slots, r) {
    var total = slots.reduce(function (n, s) { return n + s.weight; }, 0);
    var at = r * total;
    for (var i = 0; i < slots.length; i++) {
      at -= slots[i].weight;
      if (at < 0) return i;
    }
    return slots.length - 1;
  }

  /** ROWS bounces (+1 right, -1 left) that end above slot number `slot`. */
  function pathTo(slot, random) {
    var steps = [];
    for (var i = 0; i < ROWS; i++) steps.push(i < slot ? 1 : -1);
    for (var j = steps.length - 1; j > 0; j--) {
      var k = Math.floor(random() * (j + 1)), x = steps[j];
      steps[j] = steps[k]; steps[k] = x;
    }
    return steps;
  }

  function halve(points, rules) { return Math.floor(points / 2 / rules.roundTo) * rules.roundTo; }

  /** The board's level: it goes up every few drops, and the points go with it (level 2 = double, 3 = triple). */
  function levelFor(drops, rules) { return Math.min(rules.maxLevel, 1 + Math.floor(drops / rules.everyDrops)); }

  /** The slots from left to right at a level: the config's order first, then moved around for each new level. */
  function board(rules, seed, level) {
    var slots = rules.slots.slice();
    if (level < 2) return slots;
    for (var i = slots.length - 1; i > 0; i--) {
      var j = Math.floor(seeded(seed ^ 0x5eed, level * 64 + i) * (i + 1)), x = slots[i];
      slots[i] = slots[j]; slots[j] = x;
    }
    return slots;
  }

  /**
   * What a slot is worth for this drop: times the level, halved for a half drop, then (points and Steal only, never a trap)
   * doubled and capped when the team has Double.
   */
  function slotValue(slot, rules, half, doubled, level) {
    var mult = level || 1, v;
    if (slot.kind === 'points') v = (half ? halve(slot.points, rules) : slot.points) * mult;
    else if (slot.kind === 'steal') v = (half ? rules.halfSteal : rules.steal) * mult;
    else if (slot.kind === 'lose' || slot.kind === 'gift') return (half ? halve(slot.amount, rules) : slot.amount) * mult;
    else return 0;
    return doubled ? Math.min(v * 2, rules.cap * mult) : v;
  }

  /**
   * The effect of landing on `slot`. opts = { half, double (the team has a Double waiting), own, other, level }.
   * A waiting Double is used by this drop whatever it lands on, except "drop again", which carries it to the next ball;
   * landing on Double again leaves one Double (never two). gain = what this team's score changed by.
   */
  function effect(slot, rules, opts) {
    var value = slotValue(slot, rules, opts.half, opts.double, opts.level);
    var own = opts.own, other = opts.other, moved;
    if (slot.kind === 'points') own += value;
    else if (slot.kind === 'steal') { moved = Math.min(value, other); own += moved; other -= moved; }
    else if (slot.kind === 'lose') own -= Math.min(value, own - rules.floor);
    else if (slot.kind === 'gift') { moved = Math.min(value, own - rules.floor); own -= moved; other += moved; }
    else if (slot.kind === 'swap') { own = opts.other; other = opts.own; }
    var again = slot.kind === 'again';
    return { own: own, other: other, gain: own - opts.own, double: slot.kind === 'double' || (again && !!opts.double), used: !!opts.double && !again };
  }

  /** Drop the ball for the graded turn (or the extra ball after "drop again"). The grade is read, never written. */
  function drop(S, rules) {
    var extra = S.phase === 'dropped' && !!S.turn && !!S.turn.drop && S.turn.drop.again;
    if (!extra && (S.phase !== 'graded' || !S.turn || S.turn.drop)) return null;
    var kind = reward(S.turn.final);
    if (!kind) return null;
    var side = S.turn.side, other = 1 - side;
    var random = (function (n) { return function () { return seeded(S.seed, n++); }; })(S.drops * 16);
    var level = extra ? S.turn.drop.level : levelFor(S.drops, rules); // the board holds still between a turn's two balls
    var slots = board(rules, S.seed, level);
    var slot = pickSlot(slots, random());
    var steps = pathTo(slot, random);
    var before = S.scores.slice();
    var hadDouble = S.dbl[side];
    var res = effect(slots[slot], rules, { half: kind === 'half', double: hadDouble, own: S.scores[side], other: S.scores[other], level: level });
    S.scores[side] = res.own;
    S.scores[other] = res.other;
    S.dbl[side] = res.double;
    S.drops += 1;
    S.turn.drop = {
      id: S.drops, slot: slot, kind: slots[slot].kind, level: level, steps: steps, half: kind === 'half', doubled: hadDouble,
      gain: res.gain, before: before, again: slots[slot].kind === 'again',
    };
    S.phase = 'dropped';
    return S.turn.drop;
  }

  /** The other team's turn. */
  function next(S) {
    if (!S.turn || (S.phase !== 'graded' && S.phase !== 'dropped')) return false;
    S.side = 1 - S.turn.side;
    S.turn = null;
    S.phase = 'ready';
    return true;
  }

  /** One tap: back to just before the last grade (its drop, scores, queue, Double and row go back with it). */
  function undo(S) {
    var last = S.undo.pop();
    if (!last) return null;
    var stack = S.undo;
    Object.keys(S).forEach(function (k) { delete S[k]; });
    Object.assign(S, copy(last.state));
    S.undo = stack;
    return { rowId: last.rowId, row: last.row };
  }

  /** The highest score wins; a tie shares first place. */
  function winners(scores) {
    if (scores[0] === scores[1]) return [0, 1];
    return [scores[0] > scores[1] ? 0 : 1];
  }
  /** What goes to the Sheet: place points (like Typhoon), never the game's hundreds, and nothing to do with grades. */
  function placePoints(scores) {
    if (!scores[0] && !scores[1]) return [0, 0];
    var w = winners(scores);
    return [0, 1].map(function (i) { return w.indexOf(i) >= 0 ? 5 : 3; });
  }

  // ---------- gradebook ----------
  function upsert(rows, row) {
    var out = rows.slice();
    for (var i = 0; i < out.length; i++) if (out[i].id === row.id) { out[i] = row; return out; }
    out.push(row);
    return out;
  }
  function without(rows, id) { return rows.filter(function (r) { return r.id !== id; }); }

  function gradedKeys(rows) {
    var out = {};
    rows.forEach(function (r) { out[r.key] = true; });
    return out;
  }

  function cell(value) {
    var s = Array.isArray(value) ? value.join('; ') : value === true ? 'yes' : value === false ? 'no' : value == null ? '' : String(value);
    // Excel reads a cell that starts with = + - @ as a formula ("-er missing" would show as #NAME?)
    if (/^[=+\-@\t]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  /** One row per turn, the config's columns, UTF-8 BOM so Excel shows Thai text, CRLF line ends. */
  function csv(rows, columns) {
    return '﻿' + [columns.join(',')].concat(rows.map(function (r) {
      return columns.map(function (c) { return cell(r[c]); }).join(',');
    })).join('\r\n') + '\r\n';
  }

  /**
   * Per student: turns, last and best score.
   * roster = [{ key, name }] for the class in front of Henry; students only in the gradebook are listed too.
   */
  function summary(rows, roster) {
    var byKey = {}, list = [];
    function add(key, name) {
      if (!byKey[key]) { byKey[key] = { key: key, name: name, turns: 0, last: null, best: null }; list.push(byKey[key]); }
      return byKey[key];
    }
    roster.forEach(function (m) { add(m.key, m.name); });
    rows.forEach(function (r) {
      var s = add(r.key, r.student);
      s.turns += 1;
      s.last = r.final_score;
      s.best = s.best === null ? r.final_score : Math.max(s.best, r.final_score);
    });
    return list;
  }
  /** Tab-separated, so it pastes into a spreadsheet as a table. */
  function summaryText(list) {
    var clean = function (v) { return String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' '); };
    return [['student', 'turns', 'last', 'best']].concat(list.map(function (s) {
      return [s.name, s.turns, s.last, s.best];
    })).map(function (r) { return r.map(clean).join('\t'); }).join('\n');
  }

  /**
   * What the class may see. The comparative is in it only after Henry taps Reveal (he grades after that).
   * names(key) -> student name; teams = [{ name, no, members }]
   */
  function publicView(S, content, rules, teams, names) {
    var view = {
      phase: S.phase,
      teams: teams.map(function (t, i) { return { name: t.name, no: t.no, score: S.scores[i], double: S.dbl[i], active: S.side === i }; }),
      level: levelFor(S.drops, rules),
      winners: winners(S.scores),
    };
    var t = S.turn;
    if (!t) return view;
    var adj = content.adjectives.filter(function (a) { return a.id === t.card.adj; })[0];
    var text = function (id) { return content.subjects.filter(function (s) { return s.id === id; })[0].text; };
    view.student = names(t.key);
    view.card = { subjects: t.card.subj.map(text), word: adj.word, dir: t.card.dir || null };
    view.turnKey = [S.side, t.card.adj, t.card.subj.join()].join('|'); // no student key in the class view
    view.ends = t.ends;
    view.final = t.final;
    view.retried = t.retried;
    view.wheel = { names: t.pool.map(names), index: t.pool.indexOf(t.key) };
    if (S.phase === 'retry' && !t.reveal) view.hint = hintFor(adj, t.card.dir);
    if (t.reveal) view.answer = answerFor(adj, t.card.dir);
    if (t.drop) {
      view.drop = t.drop;
      // the board shows what each slot is worth for THIS drop (level, halved, doubled)
      view.slots = board(rules, S.seed, t.drop.level).map(function (s) { return { kind: s.kind, points: s.points, value: slotValue(s, rules, t.drop.half, t.drop.doubled, t.drop.level) }; });
    }
    return view;
  }

  var api = {
    CATEGORIES: CATEGORIES, ROWS: ROWS, validate: validate, checkContent: checkContent, rulesFrom: rulesFrom, presetOpts: presetOpts, seeded: seeded, directionFor: directionFor, answerFor: answerFor, hintFor: hintFor,
    subjectsIn: subjectsIn, adjectivesFor: adjectivesFor, categoriesFor: categoriesFor, dealCard: dealCard, eligible: eligible, nextSide: nextSide,
    fresh: fresh, spin: spin, notHere: notHere, grade: grade, skipRetry: skipRetry, reveal: reveal, levelFor: levelFor, board: board, reward: reward, pickSlot: pickSlot, pathTo: pathTo,
    halve: halve, slotValue: slotValue, effect: effect, drop: drop, next: next, undo: undo, winners: winners, placePoints: placePoints,
    upsert: upsert, without: without, gradedKeys: gradedKeys, csv: csv, summary: summary, summaryText: summaryText, publicView: publicView,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KruPlinko = api;
})(typeof window !== 'undefined' ? window : globalThis);
