/**
 * Kru Game SDK — the contract between the Kru app (shell) and every game.
 *
 * In a game page:
 *   <script src="/sdk/kru.js"></script>
 *   Kru.ready(function (session) { ...build the game from session.teams, session.level... })
 *   Kru.saveState(state)                  // the shell keeps it; comes back as session.resume
 *   Kru.score(teamId, delta, reason)      // optional live log
 *   Kru.saveDay(data)                     // memory for this class today; comes back as session.day
 *   Kru.saveKeep(data)                    // memory for this class across lessons; comes back as session.keep
 *   Kru.saveShared(data)                  // kept on the phone for every class; comes back as session.shared
 *   Kru.onFinishRequest(function () { Kru.finish([{ teamId, points }], notes) })
 *   Kru.saveTeams()                       // Henry changed the students on the teams (kru-roster.js): Kru rewrites session.teams
 *   Kru.onTeams(function (teams) { ... }) // a game that shows names redraws them after such a change
 *   Kru.bench()                           // class students who are on no team (absent today or removed): they can be added
 *
 * Opened on its own (not inside Kru) or with ?mock=1, the game gets a fake class of 30
 * placeholder students. Extra mock options: &mode=solo  &level=M.1  &teams=6  &teacher=0  &unit=m3-rw-u5
 */
(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  var inFrame = window.parent !== window;
  var mock = params.get('mock') === '1' || !inFrame;
  var mockKey = 'kru-mock-state:' + location.pathname;
  var mockDayKey = 'kru-mock-day:' + location.pathname;
  var mockKeepKey = 'kru-mock-keep:' + location.pathname;
  var mockSharedKey = 'kru-mock-shared:' + location.pathname;
  var mockTeamsKey = 'kru-mock-teams:' + location.pathname;
  var teamCallbacks = [];

  var session = null;
  var readyCallbacks = [];
  var finishCallbacks = [];

  function post(msg) {
    if (!mock) window.parent.postMessage(msg, location.origin);
  }

  // ── Henry's fixes and flags (Dec 31). Both live on the phone in IndexedDB 'kru-content', shared with the app,
  //    which keeps them in step with the Sheet. Fixes are applied to every question file a game loads. ──
  var FIX_KEYS = ['q', 'prompt', 'topic', 'text', 'say', 'sentence', 'w', 'word', 'clue', 'a', 'c'];
  function norm(s) { return String(s).replace(/<[^>]*>/g, ' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); }

  /** A copy of `data` with the fixes made: { key, match, set, hidden }. key '' = a plain string in a list. */
  function applyFixes(data, fixes) {
    if (!fixes || !fixes.length) return data;
    var by = {};
    fixes.forEach(function (f) { by[f.key + '|' + f.match] = f; });
    function find(o) {
      for (var i = 0; i < FIX_KEYS.length; i++) {
        var v = o[FIX_KEYS[i]], f = typeof v === 'string' && by[FIX_KEYS[i] + '|' + norm(v)];
        if (f) return f;
      }
      return null;
    }
    function walk(node) {
      if (Array.isArray(node)) {
        var out = [];
        node.forEach(function (x) {
          if (typeof x === 'string') {
            var s = by['|' + norm(x)];
            if (!s) out.push(x); else if (!s.hidden) out.push(s.set.value);
            return;
          }
          var f = x && typeof x === 'object' && !Array.isArray(x) && find(x);
          if (!f || !f.hidden) out.push(walk(x));
        });
        return out;
      }
      if (!node || typeof node !== 'object') return node;
      var res = {}, fix = find(node);
      Object.keys(node).forEach(function (k) { res[k] = k === 'choices' || k === 'chips' ? node[k] : walk(node[k]); });
      // a question bank that states its own size (Typhoon) stays true after one is hidden
      if (Array.isArray(node.questions) && node.count === node.questions.length) res.count = res.questions.length;
      if (fix && !fix.hidden) Object.keys(fix.set).forEach(function (k) { res[k] = fix.set[k]; });
      return res;
    }
    return walk(data);
  }

  /** read-and-change the list of flags and fixes in one go; resolves [] where there is no IndexedDB */
  function items(change) {
    return new Promise(function (resolve) {
      if (!window.indexedDB) return resolve([]);
      var fail = function () { resolve([]); };
      try {
        var open = window.indexedDB.open('kru-content');
        open.onupgradeneeded = function () { open.result.createObjectStore('kv'); };
        open.onerror = fail;
        open.onsuccess = function () {
          try {
            var db = open.result, tx = db.transaction('kv', change ? 'readwrite' : 'readonly'), store = tx.objectStore('kv'), get = store.get('items'), list = [];
            get.onsuccess = function () {
              list = get.result || [];
              if (change) { list = change(list); store.put(list, 'items'); }
            };
            tx.oncomplete = function () { db.close(); resolve(list); };
            tx.onerror = tx.onabort = fail;
          } catch (e) { fail(); }
        };
      } catch (e) { fail(); }
    });
  }
  var fixesReady = items().then(function (list) {
    return list.filter(function (x) { return x.type === 'fix' && !x.deleted; }).map(function (x) { return x.data; });
  });

  if (window.fetch && window.indexedDB) {
    var realFetch = window.fetch.bind(window);
    window.fetch = function (url, opts) {
      return realFetch(url, opts).then(function (res) {
        if (!/\.json(\?|$)/.test(String(url))) return res;
        var json = res.json.bind(res);
        res.json = function () { return Promise.all([json(), fixesReady]).then(function (got) { return applyFixes(got[0], got[1]); }); };
        return res;
      });
    };
  }

  // The flag button, on every screen of every game (except the title screen): one tap marks what is on screen for
  // Content, a second takes it back. It takes the question or prompt when it knows the element (FLAG_AT), and
  // otherwise all the words of the layer in front, so no game is left out.
  var FLAG_AT = '[data-kq=q],.kbt-q,.rebus,.direct,.pk-card,.kbt-mat,.kbt-quote,.kbt-rq,.au-q,.rb-line,#q,.q,.prompt,#prompt,.topic-text,.opener,#word,#cat,.wyr,.cg,.phrase,.secret,.scale';
  var flagged = {};
  /** what makes two flags the same: the words, not the clocks and scores */
  function flagKey(text) { return String(text).replace(/\d+/g, '').replace(/\s+/g, ' ').trim(); }
  function visibleText(el) { return (el.innerText || '').replace(/\s+/g, ' ').trim(); }
  function onScreen() {
    if (document.body.classList.contains('kt-on')) return '';
    var parts = [];
    [].forEach.call(document.querySelectorAll(FLAG_AT), function (el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      var text = visibleText(el);
      if (hit && (el === hit || el.contains(hit)) && text && parts.indexOf(text) < 0) parts.push(text);
    });
    if (!parts.length) {
      var top = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
      while (top && top.parentElement && top.parentElement !== document.body) top = top.parentElement;
      parts = [visibleText(top || document.body) || visibleText(document.body)];
    }
    return parts.join(' / ').slice(0, 600);
  }
  function flagButton() {
    var slug = (/\/games\/([a-z0-9-]+)\//.exec(location.pathname) || [])[1];
    if (!slug || !window.indexedDB || !document.body) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'kruFlag';
    b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 21V4h11l-1 4 4 1v6H8v6z" fill="currentColor"/></svg>';
    // a narrow tab on the left edge: questions start further in than this, so it covers no words
    b.style.cssText = 'position:fixed;left:env(safe-area-inset-left,0px);top:50%;margin-top:-30px;width:24px;height:60px;z-index:2147483000;' +
      'display:none;align-items:center;justify-content:center;padding:0;border-radius:0 10px 10px 0;border:1px solid rgba(255,255,255,.35);border-left:0;background:rgba(0,0,0,.55);color:#fff;cursor:pointer';
    document.body.appendChild(b);
    var now = '';
    function paint() {
      now = onScreen();
      var on = !!(now && flagged[flagKey(now)]);
      b.style.display = now ? 'flex' : 'none';
      b.style.color = on ? '#ffb703' : '#fff';
      b.style.opacity = on ? '1' : '.6';
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', on ? 'Flagged for fixing. Tap to take back' : 'Flag what is on screen for fixing');
    }
    ['pointerdown', 'pointerup', 'touchstart'].forEach(function (t) { b.addEventListener(t, function (e) { e.stopPropagation(); }); });
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!now) return;
      var text = now, key = flagKey(text), had = flagged[key], at = Date.now();
      var id = had || 'f' + at.toString(36) + Math.random().toString(36).slice(2, 6);
      if (had) delete flagged[key]; else flagged[key] = id;
      items(function (list) {
        var rest = list.filter(function (x) { return x.id !== id; });
        rest.push({ id: id, type: 'flag', updated: at, deleted: !!had, data: { game: slug, level: (session && session.level) || '', unit: (session && session.unit) || '', text: text } });
        return rest;
      });
      paint();
    });
    items().then(function (list) {
      list.forEach(function (x) { if (x.type === 'flag' && !x.deleted && x.data.game === slug) flagged[flagKey(x.data.text)] = x.id; });
      paint();
    });
    setInterval(paint, 700);
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', flagButton);
    else flagButton();
  }

  function start(s) {
    if (s && s.questions && window.indexedDB && !s.fixed) {
      fixesReady.then(function (fixes) { s.questions = applyFixes(s.questions, fixes); s.fixed = true; start(s); });
      return;
    }
    session = s;
    Kru.session = s;
    readyCallbacks.splice(0).forEach(function (cb) { cb(s); });
  }

  function mockSession() {
    var mode = params.get('mode') === 'solo' ? 'solo' : 'group';
    var level = /^M\.[123]$/.test(params.get('level') || '') ? params.get('level') : 'M.2';
    var students = [];
    // &long=1: long student names, &long=2: long team names too (placeholders), to check that nothing gets cut off
    var long = params.get('long') === '1' || params.get('long') === '2', longTeams = params.get('long') === '2';
    for (var i = 1; i <= 30; i++) students.push({ no: i, nick: (long ? 'Student ' : 'S') + i });
    var teams;
    if (mode === 'solo') {
      teams = students.map(function (s) { return { id: 's' + s.no, name: s.nick, members: [s] }; });
    } else {
      var n = Math.max(2, Math.min(10, Number(params.get('teams')) || 6));
      teams = [];
      for (var t = 0; t < n; t++) teams.push({ id: 't' + (t + 1), name: (longTeams ? 'Super Team ' : 'Team ') + (t + 1), members: [] });
      students.forEach(function (s, k) { teams[k % n].members.push(s); });
    }
    // every member has a key (the shell gives real ones); three extra placeholder students sit on the bench
    teams.forEach(function (t) { t.members.forEach(function (m) { m.key = 'mock|' + m.no; }); });
    var bench = [31, 32, 33].map(function (no) { return { no: no, nick: (long ? 'Student ' : 'S') + no, key: 'mock|' + no }; });
    if (mode === 'group') {
      try {
        var kept = JSON.parse(sessionStorage.getItem(mockTeamsKey) || 'null');
        if (kept && kept.teams && kept.teams.length === teams.length) { teams = kept.teams; bench = kept.bench || []; }
      } catch (e) {}
    }
    var resume, day = null;
    try { resume = JSON.parse(sessionStorage.getItem(mockKey) || 'null') || undefined; } catch (e) {}
    try { day = JSON.parse(sessionStorage.getItem(mockDayKey) || 'null'); } catch (e) {}
    var keep = null;
    try { keep = JSON.parse(sessionStorage.getItem(mockKeepKey) || 'null'); } catch (e) {}
    var shared = null;
    try { shared = JSON.parse(sessionStorage.getItem(mockSharedKey) || 'null'); } catch (e) {}
    return {
      id: 'mock',
      class: 'M.' + level.slice(2) + '/1',
      level: level,
      unit: /^[a-z0-9-]+$/.test(params.get('unit') || '') ? params.get('unit') : null,
      mode: mode,
      teams: teams,
      bench: mode === 'group' ? bench : [],
      teacherTeam: params.get('teacher') === '0' ? null : { id: 't0', name: 'T. Henry' },
      resume: resume,
      day: day,
      keep: keep,
      shared: shared,
    };
  }

  // The iPhone may still be loading the fonts when a game first sizes its text. Wider letters can then push names and
  // questions out of their boxes, so every game sizes its text again (on 'resize') once the fonts are in.
  (function () {
    var fonts = typeof document !== 'undefined' && document.fonts;
    if (!fonts || !window.dispatchEvent) return;
    var again = function () { try { window.dispatchEvent(new Event('resize')); } catch (e) {} };
    if (fonts.ready) fonts.ready.then(again);
    if (fonts.addEventListener) fonts.addEventListener('loadingdone', again);
  })();

  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || e.source !== window.parent) return;
    var d = e.data || {};
    if (d.type === 'kru:init') start(d.session);
    // Kru's home → Finish goes straight to the score review (Henry, Dec 29): no podium, whatever is open in the game
    else if (d.type === 'kru:finish-request') finishCallbacks.forEach(function (cb) { cb(); });
  });

  var Kru = {
    applyFixes: applyFixes,
    norm: norm,

    /** true when running on its own for development */
    mock: mock,
    session: null,

    /** Calls cb(session) once the shell has sent the class, level and teams. */
    ready: function (cb) {
      if (session) cb(session);
      else readyCallbacks.push(cb);
    },

    /** Teams plus the teacher team (if playing), for building a scoreboard. */
    allTeams: function () {
      if (!session) return [];
      var list = session.teams.slice();
      if (session.teacherTeam) list.push({ id: session.teacherTeam.id, name: session.teacherTeam.name, members: [], teacher: true });
      return list;
    },

    /** A team's short label: its number ("Team 3" -> "3"), "T" for the teacher's team. */
    teamNo: function (t) {
      if (!t) return '';
      if (t.teacher) return 'T';
      var m = /(\d+)\s*$/.exec(t.name || '');
      return m ? m[1] : String(t.name || '?').charAt(0).toUpperCase();
    },
    /** Scoreboards (Henry, Nov 19): a team is a number in a circle of its color, not its name. */
    badge: function (t, color) {
      return '<i class="kteam" style="--kt:' + (color || '#ffb703') + '">' + Kru.teamNo(t) + '</i>';
    },

    saveState: function (state) {
      if (mock) {
        try { sessionStorage.setItem(mockKey, JSON.stringify(state)); } catch (e) {}
      } else post({ type: 'kru:state', state: state });
    },

    /** Remember something for this class for the rest of today (across games). */
    saveDay: function (data) {
      if (mock) {
        try { sessionStorage.setItem(mockDayKey, JSON.stringify(data)); } catch (e) {}
      } else post({ type: 'kru:day', data: data });
    },

    /** Remember something for this class across lessons (until the game resets it). */
    saveKeep: function (data) {
      if (mock) {
        try { sessionStorage.setItem(mockKeepKey, JSON.stringify(data)); } catch (e) {}
      } else post({ type: 'kru:keep', data: data });
    },

    /** Remember something on this phone for every class (InAuction: the items Henry adds). */
    saveShared: function (data) {
      if (mock) {
        try { sessionStorage.setItem(mockSharedKey, JSON.stringify(data)); } catch (e) {}
      } else post({ type: 'kru:shared', data: data });
    },

    /** Students of this class who are on no team (absent today, or taken off a team during the game). */
    bench: function () {
      return (session && session.bench) || [];
    },

    /** The students on the teams changed during the game (kru-roster.js moved, added or removed someone in
     *  session.teams). Kru rebuilds the session's teams from the member keys, so the Results rows follow. */
    saveTeams: function () {
      if (!session) return;
      if (mock) {
        try { sessionStorage.setItem(mockTeamsKey, JSON.stringify({ teams: session.teams, bench: session.bench || [] })); } catch (e) {}
      } else {
        post({ type: 'kru:teams', teams: session.teams.map(function (t) { return { id: t.id, keys: t.members.map(function (m) { return m.key; }) }; }) });
      }
      teamCallbacks.forEach(function (cb) { try { cb(session.teams); } catch (e) {} });
    },

    /** cb(teams) runs after Henry changes the students on the teams. */
    onTeams: function (cb) {
      teamCallbacks.push(cb);
    },

    /** A title screen is up: Kru keeps its Home button solid (it fades during play). */
    title: function (on) {
      if (!mock) post({ type: 'kru:title', on: !!on });
    },

    score: function (teamId, delta, reason) {
      post({ type: 'kru:score', teamId: teamId, delta: delta, reason: reason });
    },

    /** Count one judged answer in the game's saved state: state.stats = { t: { teamId: [right, asked] },
     *  m: { member.key: [right, asked] } }. memberKey = the chosen student's key, or nothing if nobody was picked. */
    count: function (state, teamId, memberKey, ok) {
      var st = state.stats || (state.stats = { t: {}, m: {} });
      [[st.t, teamId], [st.m, memberKey]].forEach(function (p) {
        if (!p[1]) return;
        var c = p[0][p[1]] || (p[0][p[1]] = [0, 0]);
        if (ok) c[0]++;
        c[1]++;
      });
    },

    finish: function (scores, notes, stats) {
      if (mock) console.log('[Kru mock] finish', scores, notes || '', stats || '');
      post({ type: 'kru:finish', scores: scores, notes: notes, stats: stats });
    },

    /** The game's own "End game" button: same as Henry tapping Kru's home → Finish. */
    endGame: function () {
      finishCallbacks.forEach(function (cb) { cb(); });
    },

    /** cb runs when Henry taps "Finish & review scores". It should call Kru.finish(...). */
    onFinishRequest: function (cb) {
      finishCallbacks.push(cb);
    },
  };

  window.Kru = Kru;

  if (mock) setTimeout(function () { start(mockSession()); }, 0);
  else post({ type: 'kru:ready' });
})();
