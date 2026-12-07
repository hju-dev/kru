/**
 * Let Me Explain Workshop: the pure logic (no screen code), so Vitest can run it.
 *
 *   KruLesson.parseGroups(text, students) -> { groups: [[key]], unknown: [name], missing: [key] }
 *   KruLesson.parseWeak(text, students)   -> { weak: { key: [skill, skill] }, unknown: [name] }
 *   KruLesson.order(group, weak, skill)   -> the group's speaking order for one round (focus students first)
 *   KruLesson.lane(n)                     -> 'trio' (2-3 present) or 'quad' (4+ present)
 *   KruLesson.turnAt(plan, secs)          -> where a lane is after `secs`: { turn (0-based), part: talk | fb | done, left }
 *
 * students = [{ key, no, nick }] from the roster. Pasted lists come from Henry's own notes (on his phone only; nothing
 * here or in the repo holds real names). Skills: anxiety, posture ("Body"), gestures, eye ("Eye Contact"), voice.
 */
(function () {
  'use strict';
  var SKILLS = ['anxiety', 'posture', 'gestures', 'eye', 'voice'];
  var SKILL_RE = /\b(?:anxiety|body|posture|gestures?|eye[\s-]*contact|voice)\b/gi; // whole words: a name like "Nobody" is not a skill

  function skillOf(word) {
    var w = String(word).toLowerCase();
    if (w.indexOf('anx') === 0) return 'anxiety';
    if (w === 'body' || w === 'posture') return 'posture';
    if (w.indexOf('gesture') === 0) return 'gestures';
    if (w.indexOf('eye') === 0) return 'eye';
    if (w === 'voice') return 'voice';
    return null;
  }
  /** "S-Twenty Two" -> "stwentytwo" (spaces, hyphens, dots and capitals ignored) */
  function norm(s) { return String(s || '').toLowerCase().replace(/[\s\-.'’_]+/g, ''); }
  function stripParens(s) { return String(s).replace(/\([^)]*\)/g, ' '); }

  /** A name from Henry's list -> a roster key: the nickname (ignoring spaces, hyphens, dots and capitals), or the
   *  nickname + the student's number ("Student 25" = nickname Student, number 25) when two students share a nickname. */
  function matcher(students) {
    return function (raw) {
      var t = String(raw || '').trim();
      if (!t) return null;
      var n = norm(t), hits = students.filter(function (s) { return norm(s.nick) === n || (s.alias && norm(s.alias) === n); }); // alias = a name edited in Setup
      if (hits.length === 1) return hits[0].key;
      var m = /^(.*?)\s*(\d+)$/.exec(t);
      if (m) {
        var base = norm(m[1]), no = Number(m[2]);
        var byNo = students.filter(function (s) { return norm(s.nick) === base && Number(s.no) === no; });
        if (byNo.length === 1) return byNo[0].key;
        var nickNo = students.filter(function (s) { return norm(s.nick) === base; });
        if (nickNo.length === 1) return nickNo[0].key;
      }
      return null;
    };
  }

  /** "1\tName (Voice), Name (Gestures), Name (Eye Contact)" or "1 (4) Name (Voice), ..." -> groups of roster keys. */
  function parseGroups(text, students) {
    var find = matcher(students), groups = [], unknown = [], used = {};
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var body = stripParens(line);
      if (body.indexOf(',') < 0) return; // headers and blank lines ("Trios - 3/2", "Group", "Members ...")
      body = body.replace(/^\s*(?:trio|group)?\s*\d+\s*[.:)\-]?\s*/i, '');
      var g = [];
      body.split(',').forEach(function (part) {
        var name = part.replace(/\s+/g, ' ').trim();
        if (!name) return;
        var k = find(name);
        if (k && !used[k]) { used[k] = 1; g.push(k); } else if (!k) unknown.push(name);
      });
      if (g.length) groups.push(g);
    });
    var missing = students.filter(function (s) { return !used[s.key]; }).map(function (s) { return s.key; });
    return { groups: groups, unknown: unknown, missing: missing };
  }

  /** "Name\tGestures 20%\tEye Contact 40%" -> the first two different skills named on the line (ties included), in order. */
  function parseWeak(text, students) {
    var find = matcher(students), weak = {}, unknown = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var body = stripParens(line);
      SKILL_RE.lastIndex = 0;
      var first = SKILL_RE.exec(body);
      if (!first) return; // headers: "Student  Weakest  2nd weakest", "3/2 Weakness Scores"
      var name = body.slice(0, first.index).replace(/\s+/g, ' ').trim();
      if (!name || /^(student|name)$/i.test(name)) return;
      var skills = [], m;
      SKILL_RE.lastIndex = first.index;
      while ((m = SKILL_RE.exec(body))) { var sk = skillOf(m[0].replace(/[\s-]+/g, '')); if (sk && skills.indexOf(sk) < 0) skills.push(sk); }
      var k = find(name);
      if (!k) { unknown.push(name); return; }
      weak[k] = skills.slice(0, 2);
    });
    return { weak: weak, unknown: unknown };
  }

  /** Focus students for this round's skill speak first; everyone else keeps the group's own order. */
  function order(group, weak, skill) {
    var focus = [], rest = [];
    group.forEach(function (k) { ((weak && weak[k]) || []).indexOf(skill) >= 0 ? focus.push(k) : rest.push(k); });
    return focus.concat(rest);
  }

  function lane(n) { return n >= 4 ? 'quad' : 'trio'; }

  /** A lane's plan = [{ talk, fb }, ...]. Where is it after `secs` seconds? */
  function turnAt(plan, secs) {
    var t = Math.max(0, secs);
    for (var i = 0; i < plan.length; i++) {
      if (t < plan[i].talk) return { turn: i, part: 'talk', left: plan[i].talk - t };
      t -= plan[i].talk;
      if (t < plan[i].fb) return { turn: i, part: 'fb', left: plan[i].fb - t };
      t -= plan[i].fb;
    }
    return { turn: plan.length, part: 'done', left: 0 };
  }
  function rep(n, talk, fb) { var a = []; for (var i = 0; i < n; i++) a.push({ talk: talk, fb: fb }); return a; }
  // Turns in a 4:00 round: trios 3 x (60 + 20), groups of 4: 4 x (45 + 15). The 7:00 replay: 3 x (90 + 30) / 4 x (90 + 15).
  var PLANS = {
    round: { trio: rep(3, 60, 20), quad: rep(4, 45, 15) },
    replay: { trio: rep(3, 90, 30), quad: rep(4, 90, 15) },
  };

  var api = { SKILLS: SKILLS, skillOf: skillOf, norm: norm, matcher: matcher, parseGroups: parseGroups, parseWeak: parseWeak, order: order, lane: lane, turnAt: turnAt, PLANS: PLANS };
  if (typeof window !== 'undefined') window.KruLesson = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
