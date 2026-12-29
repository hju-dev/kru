/* RedPoint title screen: a radar sweep, four bases rise, rockets cross and hit. window.KruTitleRP() -> the KruTitle.run
   options. Needs art.js (FtArt). */
(function () {
  'use strict';
  var COLORS = ['#FF6B6B', '#4CC9F0', '#FFB703', '#A7D129'];
  function alarm() { window.KruTitle.play([['square', 440, 880, 0, 0.3, 0.12], ['square', 440, 880, 0.34, 0.3, 0.12], ['sawtooth', 160, 40, 0.68, 0.6, 0.3]]); }

  // ---------- the How to play slides: this game's characters and a backdrop from its world ----------
  function many(n, fn) { var h = ''; for (var i = 0; i < n; i++) h += fn(i); return h; }
  function bare(s) { return String(s).replace(/(<svg[^>]*?) class="[^"]*"/, '$1'); }
  window.KruSlideArt = {
    heroes: function () { var A = window.FtArt; return [A.hq(), A.weapon('crude'), A.tower(), A.weapon('bomb'), A.depot()]; },
    scene: '<path d="M0 300l90-46 70 30 110-64 96 62 120-40 100 50 110-58 116 54v87H0z" fill="#59634a" opacity=".5"/>' +
      many(9, function (i) { var x = i * 96 + 18; return '<path d="M' + x + ' 350h40v-22h-8v8h-8v-8h-8v8h-8v-8h-8z" fill="#8d96a3" opacity=".55"/>'; }) + '<path d="M0 350h812v25H0z" fill="#3f4636"/>'
  };

  window.KruTitleRP = function () {
    var A = window.FtArt;
    var bases = COLORS.map(function (c, n) {
      return '<span class="rpt-base" style="--c:' + c + ';--d:' + (0.2 + n * 0.16).toFixed(2) + 's">' +
        '<i class="rpt-tower">' + A.tower() + '</i><i class="rpt-hq">' + A.hq(c) + '</i><i class="rpt-depot">' + A.depot() + '</i></span>';
    }).join('');
    var scene =
      '<i class="rpt-radar" aria-hidden="true"></i>' +
      '<div class="kt-head"><h1 class="kt-title"><b>Red</b>Point<i class="rpt-dot" aria-hidden="true"></i></h1><p class="kt-tag">Answer. Arm up. Defend your base.</p></div>' +
      '<div class="rpt-field" aria-hidden="true">' + bases +
      '<span class="rpt-rocket one">' + A.weapon('missile') + '</span><span class="rpt-rocket two">' + A.weapon('sarmat') + '</span>' +
      '<span class="rpt-boom one">' + A.boom() + '</span><span class="rpt-boom two">' + A.boom() + '</span></div>';
    return { skin: 'rp', label: 'RedPoint', scene: scene, introMs: 2800, onStart: alarm };
  };
})();
