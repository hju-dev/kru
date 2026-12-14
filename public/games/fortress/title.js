/* RedPoint title screen: a radar sweep, four bases rise, rockets cross and hit. window.KruTitleRP() -> the KruTitle.run
   options. Needs art.js (FtArt). */
(function () {
  'use strict';
  var COLORS = ['#FF6B6B', '#4CC9F0', '#FFB703', '#A7D129'];
  function alarm() { window.KruTitle.play([['square', 440, 880, 0, 0.3, 0.12], ['square', 440, 880, 0.34, 0.3, 0.12], ['sawtooth', 160, 40, 0.68, 0.6, 0.3]]); }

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
