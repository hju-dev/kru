/* Battle of Wits (Henry, Nov 19; was Quiz Battle): teams write answers on one board per team. Rounds of 5 questions,
   30 / 45 / 60 s each, the next question comes by itself; then the class checks the answers together (answer +
   explanation), hidden bonuses are revealed, and each team's points are added. The screen and the flow are the
   shared Battle engine (games/shared/kru-battle.js).
   Question sets: built-in (content.json, 5 per level, each question with a "why"), "All topics, shuffled", the unit
   picked on the setup screen, Henry's own sets from the Questions tab of his Sheet (session.questions), and since Nov 30
   the writing tasks of the old Battle of Writers (writing.js: put in order, build, fix, punctuate, join, describe). */
(function () {
  'use strict';
  var contentReady = fetch('content.json').then(function (r) { return r.json(); });
  var storiesReady = fetch('/games/shared/stories.json').then(function (r) { return r.json(); });
  // Dec 16: the Midterm Review set (midterm.json); its first round is one of the Battle of Readers graphs
  var midtermReady = fetch('midterm.json').then(function (r) { return r.json(); });
  var graphsReady = fetch('/games/battle-of-readers/graphs.json').then(function (r) { return r.json(); });
  KruBattle.start({
    theme: 'arena',
    titleScreen: function () { return window.KruTitleBW(); },
    title: 'Battle of Wits',
    logo: 'Battle of <b>Wits</b>',
    // Wildcards between rounds: points for a duel and for each dot on a die
    mini: { bonus: 3, every: 1, wildCount: 2, pip: 0.25, cap: 5 },
    chart: function (c) { return window.KruGraph(c); },
    load: function (session) {
      return Promise.all([contentReady, KruQuiz.unit(session), storiesReady, midtermReady, graphsReady]).then(function (both) {
        var content = both[0], unit = both[1], stories = both[2] || {}, sets = [];
        var level = content[session.level] ? session.level : 'M.2';
        var builtIn = content[level].sets;
        var mid = both[3][session.level];
        if (mid) {
          var g = both[4][session.level].rounds[mid.graph];
          var onGraph = g.questions.map(function (q, i) { return Object.assign({ chart: g.chart }, (mid.swap || {})[i] || q); });
          var mids = [{ questions: onGraph }].concat(mid.rounds);
          sets.push({ key: 'midterm', group: 'Midterm Review', name: mid.name, sub: mids.length + ' rounds', secs: mid.secs, keepOrder: true, planned: mids.length, final: mid.final, rounds: mids });
        }
        if (unit) {
          var all = [].concat.apply([], unit.sets.map(function (s) { return s.questions; }));
          sets.push({ key: 'uall', group: unit.title, name: unit.title.replace(/^.*Unit \d+[^:]*: /, '') + ': all, shuffled', questions: all });
          unit.sets.forEach(function (s, i) { sets.push({ key: 'u:' + i, group: unit.title, name: s.name, questions: s.questions }); });
        }
        sets.push({ key: 'all', group: 'Built in', name: 'All topics, shuffled', questions: [].concat.apply([], builtIn.map(function (s) { return s.questions; })) });
        builtIn.forEach(function (s, i) { sets.push({ key: 'b:' + i, group: 'Built in', name: s.name, questions: s.questions }); });
        // Nov 30: the old Battle of Writers tasks are a "Writing" group of sets here (writing.js)
        if (window.KruWriting) sets = sets.concat(KruWriting.sets((content.writing || {})[level], stories[level], unit, String(session.id || '') + level));
        var sheet = Array.isArray(session.questions) ? session.questions.filter(function (s) { return s && Array.isArray(s.questions) && s.questions.length; }) : [];
        sheet.forEach(function (s, i) { sets.push({ key: 's:' + i, group: 'From your Sheet', name: s.name, questions: s.questions }); });
        return { sets: sets, hidden: content.hidden, final: ((content.final || {})[level] || []).concat((content.writingFinal || {})[level] || []), intro: KruIntro.forLevel(content, level), problems: Array.isArray(session.questionProblems) ? session.questionProblems : [] };
      });
    },
  });
})();
