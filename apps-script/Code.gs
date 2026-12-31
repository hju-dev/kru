/**
 * Kru back end — Google Apps Script for Henry's private Kru Sheet.
 *
 * Paste this whole file into the Sheet's Extensions → Apps Script editor.
 * Deploy steps are in apps-script/README.md.
 *
 * The app sends every request as a POST whose body is JSON (sent as plain text):
 *   { action: "bootstrap", key: "…", …other fields }
 * Every reply is JSON: { ok: true, … } or { ok: false, error: "…" }.
 *
 * No student data lives in this file. It only reads and writes the Sheet.
 */

var KRU_SCRIPT_VERSION = 13;

/** Tabs and their header rows. The script finds columns by header name, so you can reorder columns. */
var TABS = {
  Classes: ['Class', 'Archived', 'DefaultTeamSize', 'Order'],
  // Order (v9): where the student is in Henry's own list for the class (mixed classes repeat numbers).
  Rosters: ['Class', 'No', 'Nickname', 'Active', 'Order'],
  TeamSets: ['SetID', 'Class', 'Name', 'Team', 'No', 'Nickname', 'SavedAt'],
  Results: ['SessionID', 'Date', 'Time', 'Class', 'Game', 'Level', 'Mode', 'Team', 'No', 'Nickname',
    'Points', 'Rank', 'Teammates', 'Notes', 'Deleted', 'EditedAt', 'Order',
    // v12: answers judged right out of asked (team, and the student who was chosen), and the question set
    'TeamRight', 'TeamAsked', 'StudentRight', 'StudentAsked', 'QuestionSet'],
  Sessions: ['SessionID', 'Date', 'Class', 'Game', 'Level', 'Mode', 'TeamCount', 'TeacherTeamPoints',
    'SubmittedAt', 'Deleted', 'EditedAt'],
  // Quiz Battle question sets Henry types in (v6). A-D filled = multiple choice; A-D empty = short answer.
  Questions: ['Level', 'Set', 'Question', 'A', 'B', 'C', 'D', 'Answer', 'Double'],
  Content: ['Id', 'Type', 'Updated', 'Deleted', 'Data'],
  // Solo study page (v10, public /study/M32): one row per student. Practice only: scores come from the
  // student's own device, so they are not trustworthy for marks. Delete a row to remove a student.
  Study: ['Class', 'No', 'Nickname', 'Best', 'Runs', 'Correct', 'Answered', 'LastPlayed', 'Badges', 'LastRunId'],
};

/** Actions the app can call. Admin actions are added in Phase 2b. */
var ACTIONS = {
  ping: actionPing_,
  bootstrap: actionBootstrap_,
  submitResults: actionSubmitResults_,
  saveTeamSet: actionSaveTeamSet_,
  deleteTeamSet: actionDeleteTeamSet_,
  // admin dashboard
  results: actionResults_,
  syncContent: actionSyncContent_,
  updateSession: actionUpdateSession_,
  deleteSession: actionDeleteSession_,
  saveRoster: actionSaveRoster_,
  saveClass: actionSaveClass_,
  renameClass: actionRenameClass_,
};

/**
 * Actions the public study page may call WITHOUT the secret key (v10, v11). Students type any name they like
 * (no roster check), so the gates are: only the offered classes, a name length limit, a cap on how many
 * names one class can hold, a minimum gap between runs and score caps. Replies never contain a name.
 */
var PUBLIC_ACTIONS = {
  studyJoin: actionStudyJoin_,
  studySubmit: actionStudySubmit_,
  studyBoard: actionStudyBoard_,
};
var STUDY_CLASSES = { M32: 'M.3/2', M33: 'M.3/3' };
var STUDY_MAX_PLAYERS = 120;        // names per class; stops someone filling the Sheet with made-up names
var STUDY_NAME_MAX = 24;
var STUDY_RUN_LENGTH = 10;
var STUDY_MAX_RUN_SCORE = 500;      // the most one run of 10 questions can earn is 460
var STUDY_MAX_PER_ANSWER = 80;      // hardest question (40) x top streak bonus (2)
var STUDY_MIN_GAP_MS = 8000;        // a run takes longer than this, so faster repeats are spam
var STUDY_BADGES = ['first-run', 'streak-5', 'streak-10', 'perfect', 'all-tiers', 'runs-5'];

/** Columns written as plain text so Sheets doesn't turn "1/2" or a nickname into a date or number. */
var TEXT_COLUMNS = ['LastPlayed', 'Badges', 'LastRunId', 'SessionID', 'SetID', 'Class', 'Game', 'Level', 'Mode', 'Team', 'Name', 'Nickname', 'Teammates', 'Notes', 'QuestionSet'];

// ───────────────────────────── Content (flags, fixes, own question sets) ─────────────────────────────

var CONTENT_TYPES = ['flag', 'fix', 'set'];
var CONTENT_MAX_CHARS = 45000; // a Sheet cell holds 50,000

/** Pure: the newest of each id from the saved rows and the items just sent. Bad items are left out. */
function mergeContent_(saved, sent) {
  var byId = {};
  var order = [];
  saved.concat(sent).forEach(function (x) {
    if (!x || !/^[a-z0-9]{2,40}$/.test(String(x.id)) || CONTENT_TYPES.indexOf(x.type) < 0 || !x.data) return;
    var had = byId[x.id];
    if (!had) order.push(x.id);
    if (!had || Number(x.updated) >= Number(had.updated)) {
      byId[x.id] = { id: String(x.id), type: x.type, updated: Number(x.updated) || 0, deleted: !!x.deleted, data: x.data };
    }
  });
  return order.map(function (id) { return byId[id]; });
}

function actionSyncContent_(req) {
  var sent = Array.isArray(req.items) ? req.items : [];
  var tooBig = sent.filter(function (x) { return JSON.stringify((x && x.data) || '').length > CONTENT_MAX_CHARS; });
  if (tooBig.length) throw new Error('One question set is too big for the Sheet. Split it into two sets.');
  return withLock_(function () {
    var ss = SpreadsheetApp.getActive();
    var sh = ss.getSheetByName('Content') || ensureTab_(ss, 'Content', TABS.Content);
    var saved = readTable_(ss, 'Content').map(function (r) {
      var data = null;
      try { data = JSON.parse(r.Data); } catch (e) {}
      return { id: r.Id, type: r.Type, updated: r.Updated, deleted: r.Deleted === true || r.Deleted === 'TRUE', data: data };
    });
    var items = mergeContent_(saved, sent);
    var headers = headers_(sh);
    var rows = items.map(function (x) {
      var o = { Id: x.id, Type: x.type, Updated: x.updated, Deleted: x.deleted, Data: JSON.stringify(x.data) };
      return headers.map(function (h) { return h in o ? o[h] : ''; });
    });
    if (sent.length && rows.length) {
      sh.getRange(2, 1, rows.length, headers.length).setNumberFormat('@').setValues(rows);
    }
    return { ok: true, items: items };
  });
}

// ───────────────────────────── Web app entry points ─────────────────────────────

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'bad-request' });
  }
  try {
    if (Object.prototype.hasOwnProperty.call(PUBLIC_ACTIONS, req.action)) return json_(PUBLIC_ACTIONS[req.action](req));
    var keyProblem = checkKey_(req.key);
    if (keyProblem) return json_({ ok: false, error: keyProblem });
    var handler = ACTIONS[req.action];
    if (!handler) return json_({ ok: false, error: 'unknown-action', action: String(req.action) });
    return json_(handler(req));
  } catch (err) {
    return json_({ ok: false, error: 'script-error', message: String((err && err.message) || err) });
  }
}

/** Opening the URL in a browser just says the script is running. It never returns data. */
function doGet() {
  return json_({ ok: true, app: 'kru', version: KRU_SCRIPT_VERSION, message: 'Kru back end is running. Use the Kru app to connect.' });
}

// ───────────────────────────── Actions ─────────────────────────────

function actionPing_() {
  return { ok: true, app: 'kru', version: KRU_SCRIPT_VERSION };
}

function actionBootstrap_() {
  var ss = sheet_();
  var result = buildBootstrap_(
    readTable_(ss, 'Classes'),
    readTable_(ss, 'Rosters'),
    readTable_(ss, 'TeamSets')
  );
  var quiz = buildQuestions_(readTable_(ss, 'Questions'));
  result.questions = quiz.sets;
  result.questionProblems = quiz.problems;
  result.ok = true;
  result.version = KRU_SCRIPT_VERSION;
  result.sheetUrl = ss.getUrl();
  return result;
}

/**
 * Pure: Questions tab rows -> question sets per level, plus the rows that couldn't be used (and why).
 * Level accepts "M.1", "m1", "1"... Answer is a letter (A-D) or the text of a choice; for a
 * short-answer question (A-D empty) it is the answer to show. Double = tick box or "yes".
 */
function buildQuestions_(rows) {
  var sets = [];
  var byKey = {};
  var problems = [];
  rows.forEach(function (row, i) {
    var line = i + 2; // Sheet row number (row 1 is the header)
    var q = text_(row.Question);
    if (!q) return; // a row with no question is just skipped
    var m = text_(row.Level).match(/([123])/);
    if (!m) { problems.push({ row: line, problem: 'Level must be M.1, M.2 or M.3' }); return; }
    var level = 'M.' + m[1];
    var setName = text_(row.Set) || 'My questions';
    var choices = ['A', 'B', 'C', 'D'].map(function (k) { return text_(row[k]); });
    while (choices.length && choices[choices.length - 1] === '') choices.pop();
    if (choices.indexOf('') !== -1) { problems.push({ row: line, problem: 'Fill the choices in order (A, B, C, D) with no gaps' }); return; }
    var answer = text_(row.Answer);
    if (!answer) { problems.push({ row: line, problem: 'Answer is empty' }); return; }
    var item = { q: q, double: bool_(row.Double, false) };
    if (choices.length) {
      if (choices.length < 2) { problems.push({ row: line, problem: 'Multiple choice needs at least A and B' }); return; }
      var idx = /^[A-Da-d]$/.test(answer) ? 'ABCD'.indexOf(answer.toUpperCase()) : -1;
      if (idx === -1) {
        var lower = answer.toLowerCase();
        idx = choices.map(function (c) { return c.toLowerCase(); }).indexOf(lower);
      }
      if (idx < 0 || idx >= choices.length) { problems.push({ row: line, problem: 'Answer must be a letter that has a choice (A-' + 'ABCD'.charAt(choices.length - 1) + ')' }); return; }
      item.choices = choices;
      item.answer = idx;
    } else {
      item.answer = answer;
    }
    var key = level + '|' + setName.toLowerCase();
    var set = byKey[key];
    if (!set) { set = byKey[key] = { level: level, name: setName, questions: [] }; sets.push(set); }
    set.questions.push(item);
  });
  return { sets: sets, problems: problems };
}

/**
 * Saves one finished game: one Results row per student, one Sessions row.
 * Safe to send twice (e.g. after a timeout): a SessionID already in Sessions is not written again.
 */
function actionSubmitResults_(req) {
  var s = req.session;
  var rows = req.rows;
  if (!s || !s.id || !Array.isArray(rows)) throw new Error('submitResults needs a session and rows');
  return withLock_(function () {
    var ss = sheet_();
    var results = tab_(ss, 'Results');
    var sessions = tab_(ss, 'Sessions');
    var plan = planSubmission_(columnValues_(results, 'SessionID'), columnValues_(sessions, 'SessionID'), String(s.id));
    if (plan.duplicate) return { ok: true, duplicate: true, sessionId: s.id, rowsWritten: 0 };
    if (plan.writeResults && rows.length) {
      var orders = rosterOrders_(readTable_(ss, 'Rosters')).orders;
      appendObjects_(results, rows.map(function (r) {
        var o = { SessionID: s.id };
        Object.keys(r).forEach(function (k) { o[k] = r[k]; });
        o.Order = orderOf_(orders, r.Class, r.No, r.Nickname);
        return o;
      }));
    }
    appendObjects_(sessions, [{
      SessionID: s.id,
      Date: s.Date,
      Class: s.Class,
      Game: s.Game,
      Level: s.Level,
      Mode: s.Mode,
      TeamCount: s.TeamCount,
      TeacherTeamPoints: s.TeacherTeamPoints,
      SubmittedAt: new Date(),
    }]);
    tryClassTab_(ss, s.Class); // first results for a class: make its tab (never stops the submission)
    return { ok: true, duplicate: false, sessionId: s.id, rowsWritten: plan.writeResults ? rows.length : 0 };
  });
}

/**
 * Pure: decides what to write for a SessionID, given the IDs already in each tab.
 * Sessions is written last, so "in Sessions" means the whole submission already landed.
 * "In Results but not Sessions" means a previous attempt stopped halfway: only add the Sessions row.
 */
function planSubmission_(resultIds, sessionIds, id) {
  if (sessionIds.indexOf(id) !== -1) return { duplicate: true, writeResults: false };
  return { duplicate: false, writeResults: resultIds.indexOf(id) === -1 };
}

/** Saves (or replaces) a named team set: one TeamSets row per student. */
function actionSaveTeamSet_(req) {
  var set = req.set;
  if (!set || !set.id || !set.class || !Array.isArray(set.teams)) throw new Error('saveTeamSet needs a set');
  return withLock_(function () {
    var sh = tab_(sheet_(), 'TeamSets');
    deleteRowsWhere_(sh, 'SetID', String(set.id));
    var savedAt = new Date();
    var rows = [];
    set.teams.forEach(function (t) {
      (t.members || []).forEach(function (m) {
        rows.push({ SetID: set.id, Class: set.class, Name: set.name, Team: t.name, No: m.no, Nickname: m.nick, SavedAt: savedAt });
      });
    });
    if (rows.length) appendObjects_(sh, rows);
    return { ok: true, id: set.id, savedAt: savedAt.toISOString() };
  });
}

function actionDeleteTeamSet_(req) {
  if (!req.setId) throw new Error('deleteTeamSet needs a setId');
  return withLock_(function () {
    var removed = deleteRowsWhere_(tab_(sheet_(), 'TeamSets'), 'SetID', String(req.setId));
    return { ok: true, removed: removed };
  });
}

// ───────────────────────────── Admin dashboard actions ─────────────────────────────

/**
 * Sessions and their student rows, newest first, for the Results screen.
 * Filters (all optional): class, game, level, from, to ("YYYY-MM-DD"), includeDeleted.
 */
function actionResults_(req) {
  var ss = sheet_();
  var tz = ss.getSpreadsheetTimeZone();
  var out = filterResults_(readTable_(ss, 'Sessions'), readTable_(ss, 'Results'), req || {}, function (v, fmt) {
    return v instanceof Date ? Utilities.formatDate(v, tz, fmt) : text_(v);
  });
  out.ok = true;
  return out;
}

/** Pure: filters and shapes Sessions + Results rows. `fmt(value, pattern)` turns Sheet dates into text. */
function filterResults_(sessionRows, resultRows, f, fmt) {
  var classKey = f.class ? classKey_(f.class) : '';
  var sessions = [];
  var keep = {};
  sessionRows.forEach(function (r) {
    var id = text_(r.SessionID);
    if (!id) return;
    var s = {
      id: id,
      date: fmt(r.Date, 'yyyy-MM-dd'),
      class: text_(r.Class),
      game: text_(r.Game),
      level: text_(r.Level),
      mode: text_(r.Mode),
      teamCount: int_(r.TeamCount),
      teacherTeamPoints: r.TeacherTeamPoints === '' || r.TeacherTeamPoints == null ? null : Number(r.TeacherTeamPoints),
      submittedAt: r.SubmittedAt instanceof Date ? r.SubmittedAt.toISOString() : text_(r.SubmittedAt),
      deleted: bool_(r.Deleted, false),
      editedAt: r.EditedAt instanceof Date ? r.EditedAt.toISOString() : text_(r.EditedAt),
      time: '',
    };
    if (s.deleted && !f.includeDeleted) return;
    if (classKey && classKey_(s.class) !== classKey) return;
    if (f.game && s.game !== f.game) return;
    if (f.level && s.level !== f.level) return;
    if (f.from && s.date < f.from) return;
    if (f.to && s.date > f.to) return;
    keep[id] = s;
    sessions.push(s);
  });
  var rows = [];
  resultRows.forEach(function (r) {
    var s = keep[text_(r.SessionID)];
    if (!s) return;
    if (!s.time) s.time = fmt(r.Time, 'HH:mm');
    rows.push({
      s: s.id,
      team: text_(r.Team),
      no: int_(r.No),
      nick: text_(r.Nickname),
      points: Number(r.Points) || 0,
      rank: int_(r.Rank),
      notes: text_(r.Notes),
    });
  });
  sessions.sort(function (a, b) {
    return (b.date + b.time + b.submittedAt).localeCompare(a.date + a.time + a.submittedAt);
  });
  return { sessions: sessions, rows: rows };
}

/**
 * Corrects a session's scores: every member of a team gets the team's new points and rank.
 * teams: [{ team: "Team 2", points: 17, rank: 1 }], teacherTeamPoints optional.
 */
function actionUpdateSession_(req) {
  var id = String(req.sessionId || '');
  if (!id || !Array.isArray(req.teams)) throw new Error('updateSession needs sessionId and teams');
  var byTeam = {};
  req.teams.forEach(function (t) { byTeam[String(t.team)] = t; });
  return withLock_(function () {
    var ss = sheet_();
    var now = new Date();
    var changed = updateRows_(tab_(ss, 'Results'), function (r) { return String(r.SessionID) === id; }, function (r) {
      var t = byTeam[String(r.Team)];
      if (!t) return null;
      return { Points: Number(t.points) || 0, Rank: int_(t.rank), EditedAt: now };
    });
    updateRows_(tab_(ss, 'Sessions'), function (r) { return String(r.SessionID) === id; }, function () {
      var u = { EditedAt: now };
      if (req.teacherTeamPoints !== undefined) u.TeacherTeamPoints = req.teacherTeamPoints === null ? '' : Number(req.teacherTeamPoints);
      return u;
    });
    return { ok: true, rowsUpdated: changed };
  });
}

/** Soft delete (deleted: true) or restore (deleted: false) a session. Rows stay in the Sheet. */
function actionDeleteSession_(req) {
  var id = String(req.sessionId || '');
  if (!id) throw new Error('deleteSession needs sessionId');
  var flag = req.deleted === false ? '' : true;
  return withLock_(function () {
    var ss = sheet_();
    var now = new Date();
    var match = function (r) { return String(r.SessionID) === id; };
    var set = function () { return { Deleted: flag, EditedAt: now }; };
    var rows = updateRows_(tab_(ss, 'Results'), match, set);
    updateRows_(tab_(ss, 'Sessions'), match, set);
    return { ok: true, rowsUpdated: rows, deleted: flag === true };
  });
}

/** Replaces one class's rows in Rosters. students: [{ no, nick, active }]. Results history is untouched. */
function actionSaveRoster_(req) {
  var cls = text_(req.class);
  if (!cls || !Array.isArray(req.students)) throw new Error('saveRoster needs class and students');
  return withLock_(function () {
    var ss = sheet_();
    var sh = tab_(ss, 'Rosters');
    var key = classKey_(cls);
    var before = rosterOrders_(readTable_(ss, 'Rosters')).orders[key] || {};
    deleteRowsMatching_(sh, function (r) { return classKey_(r.Class) === key; });
    var students = req.students.filter(function (s) { return text_(s.nick) && int_(s.no) != null; });
    var order = keepOrders_(before, students);
    var rows = students.map(function (s, i) {
      return { Class: cls, No: int_(s.no), Nickname: text_(s.nick), Active: s.active !== false, Order: order[i] };
    });
    if (rows.length) appendObjects_(sh, rows);
    return { ok: true, saved: rows.length };
  });
}

/** Adds a class or changes its settings in the Classes tab (archived, default team size, order). */
function actionSaveClass_(req) {
  var cls = text_(req.class);
  if (!cls) throw new Error('saveClass needs a class');
  return withLock_(function () {
    var sh = tab_(sheet_(), 'Classes');
    var key = classKey_(cls);
    var update = function () {
      var u = {};
      if (req.archived !== undefined) u.Archived = req.archived ? true : '';
      if (req.defaultTeamSize !== undefined) u.DefaultTeamSize = req.defaultTeamSize ? int_(req.defaultTeamSize) : '';
      if (req.order !== undefined) u.Order = req.order === null ? '' : Number(req.order);
      return u;
    };
    var found = updateRows_(sh, function (r) { return classKey_(r.Class) === key; }, update);
    if (!found) {
      var row = update();
      row.Class = cls;
      appendObjects_(sh, [row]);
      tryClassTab_(sheet_(), cls);
    }
    return { ok: true, created: !found };
  });
}

/** Renames a class everywhere: Classes, Rosters, TeamSets, Results and Sessions. */
function actionRenameClass_(req) {
  var from = text_(req.from);
  var to = text_(req.to);
  if (!from || !to) throw new Error('renameClass needs from and to');
  return withLock_(function () {
    var ss = sheet_();
    var fromKey = classKey_(from);
    if (classKey_(to) !== fromKey) {
      var taken = readTable_(ss, 'Rosters').concat(readTable_(ss, 'Classes')).some(function (r) { return classKey_(r.Class) === classKey_(to); });
      if (taken) throw new Error('There is already a class called ' + to + '.');
    }
    var total = 0;
    ['Classes', 'Rosters', 'TeamSets', 'Results', 'Sessions'].forEach(function (name) {
      var sh = ss.getSheetByName(name);
      if (!sh) return;
      total += updateRows_(sh, function (r) { return classKey_(r.Class) === fromKey; }, function () { return { Class: to }; });
    });
    try { renameClassTab_(ss, from, to); } catch (err) { log_('Class tab not renamed: ' + err); }
    return { ok: true, rowsUpdated: total };
  });
}

/**
 * Pure function (no Sheet access) so it can be unit-tested.
 * Each argument is an array of row objects keyed by header name.
 */
function buildBootstrap_(classRows, rosterRows, teamSetRows) {
  var classes = {}; // keyed by classKey_ so "3/2 P" and "3/2p" are the same class as "3/2P"
  var classList = [];

  /** The spelling to show for a class: the first one seen (Classes tab first, then Rosters). */
  function canonical(name) {
    var c = classes[classKey_(name)];
    return c ? c.name : name;
  }

  function addClass(name, row, index) {
    var key = classKey_(name);
    if (classes[key]) return classes[key];
    var order = row && row.Order !== '' && row.Order != null ? Number(row.Order) : 1000 + index;
    var c = {
      name: name,
      archived: row ? bool_(row.Archived, false) : false,
      defaultTeamSize: row ? int_(row.DefaultTeamSize) : null,
      order: isFinite(order) ? order : 1000 + index,
    };
    classes[key] = c;
    classList.push(c);
    return c;
  }

  classRows.forEach(function (row, i) {
    var name = text_(row.Class);
    if (name) addClass(name, row, i);
  });

  var rosters = {};
  rosterRows.forEach(function (row) {
    var cls = text_(row.Class);
    var nick = text_(row.Nickname);
    var no = int_(row.No);
    if (!cls || !nick || no == null) return; // skip blank or half-filled rows
    // A class typed only in Rosters still appears (sorted after the Classes tab ones)
    cls = addClass(cls, null, 2000 + classList.length).name;
    (rosters[cls] = rosters[cls] || []).push({ no: no, nick: nick, active: bool_(row.Active, true) });
  });
  Object.keys(rosters).forEach(function (cls) {
    rosters[cls].sort(function (a, b) { return a.no - b.no; });
  });
  classList.forEach(function (c) { if (!rosters[c.name]) rosters[c.name] = []; });

  var sets = {};
  var setList = [];
  teamSetRows.forEach(function (row) {
    var id = text_(row.SetID);
    if (!id) return;
    var set = sets[id];
    if (!set) {
      set = sets[id] = { id: id, class: canonical(text_(row.Class)), name: text_(row.Name), savedAt: iso_(row.SavedAt), teams: [], _byName: {} };
      setList.push(set);
    }
    var teamName = text_(row.Team) || 'Team';
    var team = set._byName[teamName];
    if (!team) {
      team = set._byName[teamName] = { name: teamName, members: [] };
      set.teams.push(team);
    }
    var no = int_(row.No);
    if (no != null) team.members.push({ no: no, nick: text_(row.Nickname) });
  });
  setList.forEach(function (s) { delete s._byName; });

  return { classes: classList, rosters: rosters, teamSets: setList };
}

// ───────────────────────────── Setup (run by Henry) ─────────────────────────────


// ───────────────────────────── Study page (public, v10) ─────────────────────────────

/** "M.3/2" and "m32" both become "M32". */
function studyCode_(name) {
  return text_(name).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Nicknames match ignoring capitals, spaces, dots and hyphens. */
function nickKey_(name) {
  return text_(name).toLowerCase().replace(/[\s.\-_]+/g, '');
}

/**
 * Pure: cleans a name a student typed: no control characters, one space between words, at most 24 characters,
 * and no leading = + - @ (so the Sheet can never read it as a formula). Returns '' if nothing is left.
 */
function studyName_(raw) {
  var n = text_(raw).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ');
  n = n.replace(/^[=+\-@\s]+/, '');
  return n.slice(0, STUDY_NAME_MAX).trim();
}

/** Pure: who is playing: an offered class and a usable name, or null. */
function studyStudent_(code, nick) {
  code = studyCode_(code);
  if (!Object.prototype.hasOwnProperty.call(STUDY_CLASSES, code)) return null;
  var name = studyName_(nick);
  if (!name) return null;
  return { cls: STUDY_CLASSES[code], nick: name };
}

function studyBadgeList_(v) {
  return text_(v).split(',').map(function (b) { return b.trim(); }).filter(function (b) { return STUDY_BADGES.indexOf(b) !== -1; });
}

/** Pure: the class leaderboard with no names. Top 10 by best score (ties share a rank) plus this student. */
function studyBoardFor_(studyRows, st) {
  var code = studyCode_(st.cls);
  var rows = studyRows.filter(function (r) { return studyCode_(r.Class) === code && int_(r.Runs) > 0; });
  rows.sort(function (a, b) { return (int_(b.Best) || 0) - (int_(a.Best) || 0); });
  function isMe(r) { return nickKey_(r.Nickname) === nickKey_(st.nick); }
  function rankOf(best) { return 1 + rows.filter(function (r) { return (int_(r.Best) || 0) > best; }).length; }
  var top = rows.slice(0, 10).map(function (r) {
    var best = int_(r.Best) || 0;
    return { rank: rankOf(best), best: best, mine: isMe(r) };
  });
  var mine = null;
  rows.forEach(function (r) {
    if (!isMe(r)) return;
    var best = int_(r.Best) || 0;
    mine = { rank: rankOf(best), best: best, runs: int_(r.Runs) || 0, badges: studyBadgeList_(r.Badges) };
  });
  return { top: top, mine: mine, players: rows.length };
}

function actionStudyJoin_(req) {
  var ss = sheet_();
  var st = studyStudent_(req.cls, req.nick);
  if (!st) return { ok: false, error: 'no-match' };
  return { ok: true, nick: st.nick, board: studyBoardFor_(readTable_(ss, 'Study'), st) };
}

function actionStudyBoard_(req) {
  return actionStudyJoin_(req);
}

function actionStudySubmit_(req) {
  var score = int_(req.score), correct = int_(req.correct), answered = int_(req.answered);
  var runId = text_(req.runId);
  if (score == null || correct == null || answered == null || runId.length < 6 || runId.length > 40) return { ok: false, error: 'bad-run' };
  if (answered < 0 || answered > STUDY_RUN_LENGTH || correct < 0 || correct > answered ||
      score < 0 || score > STUDY_MAX_RUN_SCORE || score > correct * STUDY_MAX_PER_ANSWER) {
    return { ok: false, error: 'bad-run' };
  }
  var ss = sheet_();
  var st = studyStudent_(req.cls, req.nick);
  if (!st) return { ok: false, error: 'no-match' };
  var badgesIn = (Array.isArray(req.badges) ? req.badges : []).map(text_).filter(function (b) { return STUDY_BADGES.indexOf(b) !== -1; });
  return withLock_(function () {
    var sh = ensureTab_(ss, 'Study', TABS.Study);
    var rows = readTable_(ss, 'Study');
    var mine = null;
    rows.forEach(function (r) {
      if (studyCode_(r.Class) === studyCode_(st.cls) && nickKey_(r.Nickname) === nickKey_(st.nick)) mine = r;
    });
    var now = new Date();
    if (!mine && rows.filter(function (r) { return studyCode_(r.Class) === studyCode_(st.cls); }).length >= STUDY_MAX_PLAYERS) {
      return { ok: false, error: 'full' };
    }
    if (mine && text_(mine.LastRunId) === runId) {
      return { ok: true, duplicate: true, board: studyBoardFor_(rows, st) };
    }
    if (mine && mine.LastPlayed && STUDY_MIN_GAP_MS > 0 && now.getTime() - Date.parse(mine.LastPlayed) < STUDY_MIN_GAP_MS) {
      return { ok: false, error: 'too-fast' };
    }
    var badges = mine ? studyBadgeList_(mine.Badges) : [];
    badgesIn.forEach(function (b) { if (badges.indexOf(b) === -1) badges.push(b); });
    var next = {
      Class: st.cls, No: '', Nickname: st.nick,
      Best: Math.max(score, mine ? int_(mine.Best) || 0 : 0),
      Runs: (mine ? int_(mine.Runs) || 0 : 0) + 1,
      Correct: (mine ? int_(mine.Correct) || 0 : 0) + correct,
      Answered: (mine ? int_(mine.Answered) || 0 : 0) + answered,
      LastPlayed: now.toISOString(), Badges: badges.join(','), LastRunId: runId,
    };
    if (mine) {
      updateRows_(sh, function (r) {
        return studyCode_(r.Class) === studyCode_(st.cls) && nickKey_(r.Nickname) === nickKey_(st.nick);
      }, function () { return next; });
    } else {
      appendObjects_(sh, [next]);
    }
    return { ok: true, duplicate: false, board: studyBoardFor_(readTable_(ss, 'Study'), st) };
  });
}

/** Adds a "Kru" menu to the Sheet. Runs automatically when the Sheet opens. */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Kru')
    .addItem('Set up tabs', 'setup')
    .addItem('Show my key', 'showKey')
    .addItem('Make a new key', 'makeNewKey')
    .addToUi();
}

/**
 * Creates any missing tabs and header columns, and makes a secret key if there isn't one.
 * Safe to run again: it never deletes or moves your data.
 */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var props = PropertiesService.getScriptProperties();
  props.setProperty('KRU_SHEET_ID', ss.getId());

  Object.keys(TABS).forEach(function (name) {
    var sh = ensureTab_(ss, name, TABS[name]);
    protectClassColumn_(ss, sh);
  });
  fillRosterOrder_(ss);
  fillResultsOrder_(ss);
  ensureSummaryTab_(ss);
  ensureClassTabs_(ss);
  formatRosters_(ss.getSheetByName('Rosters'));
  formatQuestions_(ss.getSheetByName('Questions'));
  removeEmptyDefaultSheet_(ss);

  var key = props.getProperty('KRU_KEY');
  var isNew = !key;
  if (isNew) {
    key = newKey_();
    props.setProperty('KRU_KEY', key);
  }
  tellHenry_('Kru is set up',
    'Tabs are ready.\n\n' + (isNew ? 'Your new secret key is:\n\n' : 'Your secret key is still:\n\n') + key +
    '\n\nNext: Deploy → New deployment → Web app (see README). Type this key into the Kru app.');
}

function showKey() {
  var key = PropertiesService.getScriptProperties().getProperty('KRU_KEY');
  tellHenry_('Kru secret key', key ? key : 'No key yet. Use Kru → Set up tabs first.');
}

/** Use this if the key might have leaked. The app will need the new key on every device. */
function makeNewKey() {
  var key = newKey_();
  PropertiesService.getScriptProperties().setProperty('KRU_KEY', key);
  tellHenry_('New Kru key', 'Your new key is:\n\n' + key + '\n\nThe old key no longer works. Sign in again in the Kru app.');
}

// ───────────────────────────── Helpers ─────────────────────────────

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Returns an error code, or '' if the key is right. */
function checkKey_(given) {
  var real = PropertiesService.getScriptProperties().getProperty('KRU_KEY');
  if (!real) return 'not-set-up';
  if (typeof given !== 'string' || given.length !== real.length) return 'unauthorised';
  var diff = 0;
  for (var i = 0; i < real.length; i++) diff |= real.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0 ? '' : 'unauthorised';
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  var id = PropertiesService.getScriptProperties().getProperty('KRU_SHEET_ID');
  if (!id) throw new Error('Run Kru → Set up tabs in the Sheet first.');
  return SpreadsheetApp.openById(id);
}

/** Reads a tab into an array of objects keyed by the header row. Missing tab = no rows. */
function readTable_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  var values = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var headers = values[0].map(function (h) { return String(h).trim(); });
  var dates = dateStyle_(ss);
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var obj = {};
    var empty = true;
    for (var c = 0; c < headers.length; c++) {
      if (!headers[c]) continue;
      // Sheets turns a typed class like "1/2" into a date; turn it back into "1/2"
      obj[headers[c]] = headers[c] === 'Class' ? classText_(values[r][c], dates) : values[r][c];
      if (values[r][c] !== '' && values[r][c] != null) empty = false;
    }
    if (!empty) rows.push(obj);
  }
  return rows;
}

/** Runs fn while holding the script lock, so two quick submissions (phone + laptop) can't interleave. */
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function tab_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh) throw new Error('The ' + name + ' tab is missing. In the Sheet, use Kru → Set up tabs.');
  return sh;
}

function headers_(sh) {
  return sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(function (h) { return String(h).trim(); });
}

/** All values in one column (by header name), as text, without the header. */
function columnValues_(sh, header) {
  var col = headers_(sh).indexOf(header) + 1;
  if (col < 1 || sh.getLastRow() < 2) return [];
  return sh.getRange(2, col, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); });
}

/** Pure: turns row objects into a grid matching the header order. Unknown fields are ignored. */
function objectsToValues_(headers, objects) {
  return objects.map(function (o) {
    return headers.map(function (h) { return h && o[h] != null ? o[h] : ''; });
  });
}

/** Appends row objects under the matching headers in one write. Text columns stay text. */
function appendObjects_(sh, objects) {
  var headers = headers_(sh);
  var values = objectsToValues_(headers, objects);
  var start = sh.getLastRow() + 1;
  var needed = start + values.length - 1 - sh.getMaxRows();
  if (needed > 0) sh.insertRowsAfter(sh.getMaxRows(), needed);
  headers.forEach(function (h, i) {
    if (TEXT_COLUMNS.indexOf(h) !== -1) sh.getRange(start, i + 1, values.length, 1).setNumberFormat('@');
  });
  sh.getRange(start, 1, values.length, headers.length).setValues(values);
}

/**
 * Updates rows in place. `match(rowObject)` picks rows; `change(rowObject)` returns
 * { Header: newValue } (or null to skip). Only changed rows are written. Returns how many rows changed.
 */
function updateRows_(sh, match, change) {
  if (sh.getLastRow() < 2) return 0;
  var headers = headers_(sh);
  var values = sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).getValues();
  var count = 0;
  values.forEach(function (line, i) {
    var obj = {};
    headers.forEach(function (h, c) { if (h) obj[h] = line[c]; });
    if (!match(obj)) return;
    var u = change(obj);
    if (!u) return;
    var any = false;
    Object.keys(u).forEach(function (h) {
      var c = headers.indexOf(h);
      if (c === -1) return;
      line[c] = u[h];
      any = true;
    });
    if (!any) return;
    sh.getRange(i + 2, 1, 1, headers.length).setValues([line]);
    count++;
  });
  return count;
}

/** Deletes every row where match(rowObject) is true. Returns how many were deleted. */
function deleteRowsMatching_(sh, match) {
  if (sh.getLastRow() < 2) return 0;
  var headers = headers_(sh);
  var values = sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).getValues();
  var removed = 0;
  for (var i = values.length - 1; i >= 0; i--) {
    var obj = {};
    headers.forEach(function (h, c) { if (h) obj[h] = values[i][c]; });
    if (!match(obj)) continue;
    var end = i;
    var nextMatches = function (k) {
      var o = {};
      headers.forEach(function (h, c) { if (h) o[h] = values[k][c]; });
      return match(o);
    };
    while (i - 1 >= 0 && nextMatches(i - 1)) i--;
    sh.deleteRows(i + 2, end - i + 1);
    removed += end - i + 1;
  }
  return removed;
}

/** Deletes every row whose column `header` equals `value`. Returns how many were deleted. */
function deleteRowsWhere_(sh, header, value) {
  var col = headers_(sh).indexOf(header) + 1;
  if (col < 1 || sh.getLastRow() < 2) return 0;
  var values = sh.getRange(2, col, sh.getLastRow() - 1, 1).getValues();
  var removed = 0;
  // bottom-up so row numbers stay valid; delete runs of matching rows together
  for (var i = values.length - 1; i >= 0; i--) {
    if (String(values[i][0]) !== value) continue;
    var end = i;
    while (i - 1 >= 0 && String(values[i - 1][0]) === value) i--;
    sh.deleteRows(i + 2, end - i + 1);
    removed += end - i + 1;
  }
  return removed;
}

function ensureTab_(ss, name, headers) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  var lastCol = Math.max(sh.getLastColumn(), 1);
  var existing = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); });
  var isBlank = existing.every(function (h) { return h === ''; });
  if (isBlank) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    // add any missing columns at the end; never reorder Henry's columns
    var missing = headers.filter(function (h) { return existing.indexOf(h) === -1; });
    if (missing.length) sh.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
  }
  sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold');
  sh.setFrozenRows(1);
  return sh;
}

/**
 * Class names like "1/2" look like dates to Google Sheets. This sets the Class column to plain
 * text (so new entries stay as typed) and turns any already-converted dates back into "1/2".
 */
function protectClassColumn_(ss, sh) {
  var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
  var col = headers.indexOf('Class') + 1;
  if (col < 1) return;
  var rows = Math.max(sh.getMaxRows() - 1, 1);
  var range = sh.getRange(2, col, rows, 1);
  var dates = dateStyle_(ss);
  var values = range.getValues();
  var changed = false;
  var fixed = values.map(function (row) {
    if (row[0] instanceof Date) {
      changed = true;
      return [classText_(row[0], dates)];
    }
    return [row[0]];
  });
  range.setNumberFormat('@');
  if (changed) range.setValues(fixed);
}

/** How this Sheet reads typed dates: month first (US) or day first (Thailand, UK, …). */
function dateStyle_(ss) {
  var locale = String(ss.getSpreadsheetLocale() || '');
  return {
    monthFirst: /^(en_US|es_US|en_PH|fil_PH)/.test(locale),
    timeZone: ss.getSpreadsheetTimeZone(),
  };
}

/** A Class cell as text. If Sheets turned "1/2" into a date, rebuild "1/2" the way it was typed. */
function classText_(v, dates) {
  if (!(v instanceof Date)) return text_(v);
  var day, month;
  if (typeof Utilities !== 'undefined' && dates && dates.timeZone) {
    day = Number(Utilities.formatDate(v, dates.timeZone, 'd'));
    month = Number(Utilities.formatDate(v, dates.timeZone, 'M'));
  } else {
    day = v.getDate();
    month = v.getMonth() + 1;
  }
  return dates && dates.monthFirst ? month + '/' + day : day + '/' + month;
}

var SUMMARY_NOTE_ = 'Kru Summary: totals from the Results tab (deleted games are left out). It updates by itself. ' +
  'Kru writes this tab, so changes here are replaced when you run Kru → Set up tabs.';

/** Column letter for a 1-based column number (1 → A, 27 → AA). */
function colLetter_(n) {
  var s = '';
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/**
 * The Summary tab's formulas, built from where the columns really are in Results (Henry may have
 * moved them). Two tables: points per student (with number of games), and points per class.
 * Returns null if Results is missing a column the formulas need.
 */
function summaryFormulas_(resultsHeaders) {
  var h = resultsHeaders.map(function (x) { return String(x).trim(); });
  var col = function (name) { var i = h.indexOf(name); return i < 0 ? null : colLetter_(i + 1); };
  var C = col('Class'), N = col('No'), K = col('Nickname'), P = col('Points'), D = col('Deleted'), O = col('Order');
  if (!C || !N || !K || !P || !D) return null;
  var range = 'Results!A1:' + colLetter_(h.length);
  var who = [C].concat(O ? [O] : []).concat([N, K]).join(', ');
  var kept = P + ' is not null and (' + D + ' is null or ' + D + ' = false)';
  return {
    students: '=IFERROR(QUERY(' + range + ', "select ' + who + ', sum(' + P + '), count(' + P + ') where ' + kept +
      ' group by ' + who + ' order by ' + C + ', ' + (O ? O + ', ' : '') + N +
      ' label ' + C + ' \'Class\', ' + (O ? O + ' \'Order\', ' : '') + N + ' \'No\', ' + K + ' \'Nickname\', sum(' + P + ') \'Total points\', count(' + P + ') \'Games\'", 1), "No results yet")',
    classes: '=IFERROR(QUERY(' + range + ', "select ' + C + ', sum(' + P + ') where ' + kept + ' group by ' + C + ' order by ' + C +
      ' label ' + C + ' \'Class\', sum(' + P + ') \'Total points\'", 1), "")',
  };
}

/**
 * Summary tab: student totals and class totals, as live formulas over Results.
 * Only writes the tab if it's new, empty, or still Kru's own (A1 starts with "Kru Summary" or the
 * old "Student totals" placeholder), so a tab Henry made himself is never overwritten.
 */
function ensureSummaryTab_(ss) {
  var sh = ss.getSheetByName('Summary') || ss.insertSheet('Summary');
  var a1 = String(sh.getRange('A1').getValue());
  var ours = a1 === '' || a1.indexOf('Kru Summary') === 0 || a1.indexOf('Student totals') === 0;
  if (!ours) return;
  var results = ss.getSheetByName('Results');
  if (!results) return;
  var f = summaryFormulas_(results.getRange(1, 1, 1, results.getLastColumn()).getValues()[0]);
  sh.clear();
  sh.getRange('A1').setValue(f ? SUMMARY_NOTE_ : 'Kru Summary: the Results tab is missing a column (Class, No, Nickname, Points or Deleted). Run Kru → Set up tabs.');
  if (!f) return;
  sh.getRange('A3').setFormula(f.students);
  sh.getRange('H3').setFormula(f.classes);
  sh.getRange('3:3').setFontWeight('bold');
  sh.setFrozenRows(3);
}

// ───────────────────────────── Roster order (v9) ─────────────────────────────
// Mixed classes (M.2, M.3) repeat student numbers, so Henry's own order for a class lives in the
// Rosters tab's Order column, and every Results row gets a copy he can sort by.

/** A student within a class: number + nickname (spaces and capitals ignored). */
function studentKey_(no, nick) {
  return String(int_(no)) + '|' + text_(nick).replace(/\s+/g, '').toUpperCase();
}

/**
 * Pure: each class's order. A row's Order cell wins. A row without one comes next after the highest
 * number so far in its class, so with no Order column at all, the order is simply the order the
 * students appear in the Rosters tab.
 * Returns { orders: { classKey: { studentKey: order } }, missing: how many rows had no Order }.
 */
function rosterOrders_(rows) {
  var orders = {}, max = {}, missing = 0;
  var valid = function (r) { return classKey_(r.Class) && int_(r.No) != null && text_(r.Nickname); };
  rows.forEach(function (r) {
    var o = int_(r.Order), k = classKey_(r.Class);
    if (valid(r) && o != null && o > 0) max[k] = Math.max(max[k] || 0, o);
  });
  rows.forEach(function (r) {
    if (!valid(r)) return;
    var k = classKey_(r.Class), o = int_(r.Order);
    if (o == null || o <= 0) { o = (max[k] || 0) + 1; max[k] = o; missing++; }
    (orders[k] = orders[k] || {})[studentKey_(r.No, r.Nickname)] = o;
  });
  return { orders: orders, missing: missing };
}

/** A student's Order, or '' if they aren't on the roster (anymore). */
function orderOf_(orders, cls, no, nick) {
  var m = orders[classKey_(cls)];
  var o = m && m[studentKey_(no, nick)];
  return o || '';
}

/**
 * Pure: Orders for a roster saved from the app, keeping everyone's place. Matched by number +
 * nickname; a renamed student keeps their place when only one student had that number; anyone new
 * goes to the end. before: { studentKey: order } for the class. Returns one order per student.
 */
function keepOrders_(before, students) {
  var max = 0, used = {}, byNo = {};
  Object.keys(before).forEach(function (k) {
    max = Math.max(max, before[k]);
    var no = k.split('|')[0];
    (byNo[no] = byNo[no] || []).push(before[k]);
  });
  var out = students.map(function (s) {
    var o = before[studentKey_(s.no, s.nick)];
    if (o && !used[o]) { used[o] = true; return o; }
    return null;
  });
  return out.map(function (o, i) {
    if (o) return o;
    var same = byNo[String(int_(students[i].no))] || [];
    if (same.length === 1 && !used[same[0]]) { used[same[0]] = true; return same[0]; }
    return ++max;
  });
}

/** Set up tabs: fill blank Order cells in Rosters (the order the students are listed in). */
function fillRosterOrder_(ss) {
  var sh = ss.getSheetByName('Rosters');
  if (!sh || headers_(sh).indexOf('Order') < 0) return;
  var r = rosterOrders_(readTable_(ss, 'Rosters'));
  if (!r.missing) return;
  updateRows_(sh, function (row) { var o = int_(row.Order); return o == null || o <= 0; }, function (row) {
    var o = orderOf_(r.orders, row.Class, row.No, row.Nickname);
    return o ? { Order: o } : null;
  });
}

/** Set up tabs: give results sent before v9 their students' Order. */
function fillResultsOrder_(ss) {
  var sh = ss.getSheetByName('Results');
  if (!sh || headers_(sh).indexOf('Order') < 0) return;
  var orders = rosterOrders_(readTable_(ss, 'Rosters')).orders;
  updateRows_(sh, function (row) { return int_(row.Order) == null; }, function (row) {
    var o = orderOf_(orders, row.Class, row.No, row.Nickname);
    return o ? { Order: o } : null;
  });
}

// ───────────────────────────── Class tabs (v8) ─────────────────────────────
// One tab per class ("1/2", "M.3", …) with that class's student totals and games, as live formulas
// over Results. Results stays the one master copy: the app edits, deletes and renames there.

var CLASS_TAB_NOTE_ = 'Kru class tab: ';

/** The tab name for a class, or null if it can't have one (empty, too long, or a Kru tab's name). */
function classTabName_(cls) {
  var name = text_(cls);
  if (!name || name.length > 100) return null; // 100: Google Sheets' limit for a tab name
  var reserved = Object.keys(TABS).concat(['Summary']).some(function (t) { return t.toUpperCase() === name.toUpperCase(); });
  return reserved ? null : name;
}

/**
 * A class tab's two formulas, built from where the columns really are in Results.
 * Rows match the class the way the app does (spaces and capitals ignored); deleted games are left out.
 *   students: Order · No · Nickname · Total points · Games, in Henry's order (Order, v9)
 *   games:    Date · Game · Level · Team · Order · No · Nickname · Points · Rank, newest first
 * Returns null if Results is missing a column the formulas need.
 */
function classTabFormulas_(resultsHeaders, cls) {
  var h = resultsHeaders.map(function (x) { return String(x).trim(); });
  var idx = function (name) { var i = h.indexOf(name); return i < 0 ? null : i + 1; };
  var C = idx('Class'), N = idx('No'), K = idx('Nickname'), P = idx('Points'), D = idx('Deleted');
  if (!C || !N || !K || !P || !D) return null;
  var whole = function (i) { return 'Results!' + colLetter_(i) + '2:' + colLetter_(i); };
  var key = classKey_(cls).replace(/"/g, '');
  var data = 'FILTER(Results!A2:' + colLetter_(h.length) + ', SUBSTITUTE(UPPER(' + whole(C) + '), " ", "") = "' + key + '", ' +
    whole(P) + ' <> "", ' + whole(D) + ' <> TRUE)';
  var c = function (i) { return 'Col' + i; };
  var shown = ['Date', 'Game', 'Level', 'Team', 'Order', 'No', 'Nickname', 'Points', 'Rank'].filter(function (x) { return idx(x); });
  var O = idx('Order'); // v9: Henry's order for the class (sort by it to copy grades)
  var who = (O ? [O] : []).concat([N, K]).map(c).join(', ');
  var order = ['Date', 'Time'].filter(function (x) { return idx(x); }).map(function (x) { return c(idx(x)) + ' desc'; });
  return {
    students: '=IFERROR(QUERY(' + data + ', "select ' + who + ', sum(' + c(P) + '), count(' + c(P) + ')' +
      ' group by ' + who + ' order by ' + (O ? c(O) + ', ' : '') + c(N) +
      ' label ' + (O ? c(O) + " 'Order', " : '') + c(N) + " 'No', " + c(K) + " 'Nickname', sum(" + c(P) + ") 'Total points', count(" + c(P) + ") 'Games'\", 0), \"No results yet\")",
    games: '=IFERROR(QUERY(' + data + ', "select ' + shown.map(function (x) { return c(idx(x)); }).join(', ') +
      (order.length ? ' order by ' + order.join(', ') : '') +
      ' label ' + shown.map(function (x) { return c(idx(x)) + " '" + x + "'"; }).join(', ') + '", 0), "")',
  };
}

/** Is this tab one Kru wrote (or an empty one Kru may fill)? */
function isOwnClassTab_(sh) {
  var a1 = String(sh.getRange('A1').getValue());
  return a1 === '' || a1.indexOf(CLASS_TAB_NOTE_) === 0;
}

/**
 * Makes (or refreshes) one class's tab. A new tab goes at the end. A tab with the class's name that
 * Henry made himself is never touched. onlyIfMissing: leave an existing tab as it is.
 */
function ensureClassTab_(ss, cls, onlyIfMissing) {
  var name = classTabName_(cls);
  if (!name) return false;
  var sh = ss.getSheetByName(name);
  if (sh && (onlyIfMissing || !isOwnClassTab_(sh))) return false;
  var results = ss.getSheetByName('Results');
  if (!results) return false;
  var f = classTabFormulas_(results.getRange(1, 1, 1, results.getLastColumn()).getValues()[0], name);
  if (!sh) sh = ss.insertSheet(name, ss.getNumSheets());
  sh.clear();
  sh.getRange('A1').setValue(f
    ? CLASS_TAB_NOTE_ + name + '. Student totals (left) and games, newest first (right), from the Results tab. Deleted games are left out. ' +
      'It updates by itself. Kru writes this tab, so changes here are replaced when you run Kru → Set up tabs.'
    : CLASS_TAB_NOTE_ + name + '. The Results tab is missing a column (Class, No, Nickname, Points or Deleted). Run Kru → Set up tabs.');
  if (!f) return true;
  sh.getRange('A3').setFormula(f.students);
  sh.getRange('G3').setFormula(f.games);
  sh.getRange('3:3').setFontWeight('bold');
  sh.setFrozenRows(3);
  return true;
}

/** Set up tabs: a tab for every class that isn't archived, in the app's class order. */
function ensureClassTabs_(ss) {
  buildBootstrap_(readTable_(ss, 'Classes'), readTable_(ss, 'Rosters'), []).classes
    .filter(function (c) { return !c.archived; })
    .sort(function (a, b) { return a.order - b.order; })
    .forEach(function (c) { ensureClassTab_(ss, c.name, false); });
}

/** Never lets a class-tab problem stop a submission or a new class. */
function tryClassTab_(ss, cls) {
  try { ensureClassTab_(ss, cls, true); } catch (err) { log_('Class tab not made for ' + cls + ': ' + err); }
}

/** Rename class: rename its tab too (only Kru's own), and point the formulas at the new name. */
function renameClassTab_(ss, from, to) {
  var fromKey = classKey_(from);
  var name = classTabName_(to);
  var old = ss.getSheets().filter(function (sh) { return classKey_(sh.getName()) === fromKey && isOwnClassTab_(sh); })[0];
  if (!old || !name) return;
  var clash = ss.getSheetByName(name);
  if (clash && clash !== old) return; // a tab with the new name already exists: leave both alone
  old.setName(name);
  ensureClassTab_(ss, name, false);
}

function log_(msg) {
  try { Logger.log(msg); } catch (e) { /* no Logger (tests) */ }
}

/** Active column = tick boxes; No column = whole numbers. */
function formatRosters_(sh) {
  if (!sh) return;
  var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var activeCol = headers.indexOf('Active') + 1;
  if (activeCol > 0) {
    sh.getRange(2, activeCol, 999, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
  }
}

/** Questions tab: plain text everywhere (so "1/2" stays "1/2"), tick boxes in Double. */
function formatQuestions_(sh) {
  if (!sh) return;
  var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  headers.forEach(function (h, i) {
    var range = sh.getRange(2, i + 1, 999, 1);
    if (String(h).trim() === 'Double') range.setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
    else range.setNumberFormat('@');
  });
}

function removeEmptyDefaultSheet_(ss) {
  ['Sheet1', 'ชีต1'].forEach(function (n) {
    var sh = ss.getSheetByName(n);
    if (sh && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
}

/** Shows a message box in the Sheet; falls back to the execution log when run from the editor. */
function tellHenry_(title, message) {
  Logger.log(title + '\n' + message);
  try {
    SpreadsheetApp.getUi().alert(title, message, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (err) {
    // no Sheet window (run from the script editor): the message is in View → Logs / Execution log
  }
}

/** A random key like "k7m2p-xq9rt-b4hwz-3nfd8" (no 0/o/1/l to avoid typing mistakes). */
function newKey_() {
  var alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  var hex = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  var out = '';
  for (var i = 0; i < 20; i++) {
    out += alphabet[parseInt(hex.substr(i * 2, 2), 16) % alphabet.length];
    if (i % 5 === 4 && i < 19) out += '-';
  }
  return out;
}

/** Class names match ignoring spaces and capitals: "3/2 P" = "3/2p" = "3/2P". */
function classKey_(name) {
  return text_(name).replace(/\s+/g, '').toUpperCase();
}

function text_(v) {
  return v == null ? '' : String(v).trim();
}

function int_(v) {
  if (v === '' || v == null) return null;
  var n = Number(v);
  return isFinite(n) ? Math.round(n) : null;
}

/** Tick boxes give true/false; typed text like "no" or "FALSE" also works. Blank = fallback. */
function bool_(v, fallback) {
  if (v === true || v === false) return v;
  var s = text_(v).toLowerCase();
  if (s === '') return fallback;
  return !(s === 'false' || s === 'no' || s === 'n' || s === '0');
}

function iso_(v) {
  if (v instanceof Date) return v.toISOString();
  var s = text_(v);
  return s || null;
}
