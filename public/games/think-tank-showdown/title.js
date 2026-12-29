/* Think Tank Showdown title screen: vault doors open on a glass tank where a brain in goggles floats with ideas, and
   the four round names drop in. window.KruTitleTT() -> the KruTitle.run options. */
(function () {
  'use strict';
  var INK = '#14202b';
  var BRAIN = '<svg viewBox="0 0 140 120" aria-hidden="true"><g stroke="' + INK + '" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M70 14c-14-12-34-6-36 8-18 0-24 18-14 30-12 14-2 34 16 34 4 16 24 20 34 10 10 10 30 6 34-10 18 0 28-20 16-34 10-12 4-30-14-30-2-14-22-20-36-8z" fill="#ff9ec7"/>' +
    '<path d="M70 16v24M40 34q14-2 14 12M100 34q-14-2-14 12M34 72q10-10 20-2M106 72q-10-10-20-2" fill="none" stroke="#c2527f"/>' +
    '<path d="M20 54h100" stroke-width="7" fill="none"/><circle cx="50" cy="55" r="15" fill="#bfe9ff"/><circle cx="90" cy="55" r="15" fill="#bfe9ff"/>' +
    '<circle cx="53" cy="57" r="5" fill="' + INK + '"/><circle cx="87" cy="57" r="5" fill="' + INK + '"/><path d="M56 80q14 14 28 0z" fill="#fff"/></g></svg>';
  var ROUNDS = ['Riddles', 'Rebus', 'Puzzles', 'Wager'];
  function vault() { window.KruTitle.play([['square', 110, 55, 0, 0.25, 0.2], ['sine', 330, 990, 0.25, 0.6, 0.2], ['sine', 1320, 1320, 0.8, 0.3, 0.15]]); }

  // ---------- the How to play slides: this game's characters and a backdrop from its world ----------
  function many(n, fn) { var h = ''; for (var i = 0; i < n; i++) h += fn(i); return h; }
  function bare(s) { return String(s).replace(/(<svg[^>]*?) class="[^"]*"/, '$1'); }
  window.KruSlideArt = {
    heroes: function () { return [BRAIN]; },
    scene: many(30, function (i) { return '<circle cx="' + (i * 97 % 812) + '" cy="' + (i * 61 % 375) + '" r="' + (4 + i % 5 * 4) + '" fill="none" stroke="#7fd4ff" stroke-width="2" opacity=".4"/>'; }) +
      '<path d="M0 362h812v13H0z" fill="#3b566e"/>' + many(11, function (i) { return '<circle cx="' + (i * 78 + 16) + '" cy="368" r="4" fill="#a8c4d8"/>'; })
  };

  window.KruTitleTT = function () {
    var bubbles = '';
    for (var i = 0; i < 12; i++) bubbles += '<i style="left:' + (6 + i * 37 % 86) + '%;animation-delay:-' + (i * 0.37 % 2.4).toFixed(2) + 's"></i>';
    var chips = ROUNDS.map(function (n, i) { return '<b class="ttt-chip" style="--d:' + (1.9 + i * 0.18).toFixed(2) + 's">' + n + '</b>'; });
    var scene =
      '<div class="kt-head"><h1 class="kt-title">Think Tank <b>Showdown</b></h1><p class="kt-tag">Think hard. Bet big. Beat the other teams.</p></div>' +
      '<div class="ttt-floor" aria-hidden="true"><span class="ttt-chips">' + chips[0] + chips[1] + '</span>' +
      '<span class="ttt-tank">' + bubbles + '<span class="ttt-brain">' + BRAIN + '</span></span>' +
      '<span class="ttt-chips">' + chips[2] + chips[3] + '</span></div>' +
      '<i class="ttt-door left" aria-hidden="true"></i><i class="ttt-door right" aria-hidden="true"></i>';
    return { skin: 'tt', label: 'Think Tank Showdown', scene: scene, introMs: 2800, onStart: vault };
  };
})();
