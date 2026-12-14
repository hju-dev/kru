/* Word Rush title screen: letters rain onto a chalkboard into the name, then a piece of chalk races past a
   stopwatch. window.KruTitleWR() -> the KruTitle.run options. */
(function () {
  'use strict';
  var INK = '#10201e';
  var CHALK = '<svg viewBox="0 0 120 130" aria-hidden="true"><g stroke="' + INK + '" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M44 108l-12 18M76 108l14 16M32 66L12 50M88 66l20-20" fill="none" stroke="#f7f3e8" stroke-width="7"/>' +
    '<rect x="32" y="8" width="56" height="104" rx="16" fill="#fff"/><path d="M32 82h56v14H32z" fill="#7fd3ff"/>' +
    '<circle cx="49" cy="42" r="6" fill="' + INK + '"/><circle cx="71" cy="42" r="6" fill="' + INK + '"/><path d="M46 58q14 18 28 0z" fill="#ff7b6b"/></g></svg>';
  var WATCH = '<svg viewBox="0 0 120 130" aria-hidden="true"><g stroke="' + INK + '" stroke-width="4" stroke-linecap="round">' +
    '<path d="M50 10h20M60 10v16M94 34l9-9" stroke="#ffd23f" stroke-width="7" fill="none"/><circle cx="60" cy="76" r="48" fill="#ffd23f"/><circle cx="60" cy="76" r="37" fill="#fff"/>' +
    '<path d="M60 46v8M60 98v8M30 76h8M82 76h8" fill="none"/><path class="wrt-hand" d="M60 76V52" stroke="#ff5a4f" stroke-width="6" fill="none"/><circle cx="60" cy="76" r="5" fill="' + INK + '"/></g></svg>';
  function ticks() { window.KruTitle.play([0, 1, 2, 3, 4].map(function (i) { return ['square', 520 + i * 130, 520 + i * 130, i * 0.1, 0.07, 0.14]; }).concat([['triangle', 1320, 1320, 0.55, 0.5, 0.25]])); }

  window.KruTitleWR = function () {
    var n = 0;
    function letters(word) {
      return word.split('').map(function (c) { n++; return '<i style="--d:' + (0.15 + n * 0.11).toFixed(2) + 's;--r:' + ((n * 47) % 60 - 30) + 'deg">' + c + '</i>'; }).join('');
    }
    var rain = 'ABCDEFGHIKLMNOPRSTUW'.split('').map(function (c, i) {
      return '<i style="left:' + (i * 29 % 97) + '%;animation-delay:-' + (i * 0.41 % 3).toFixed(2) + 's">' + c + '</i>';
    }).join('');
    var scene =
      '<div class="wrt-rain" aria-hidden="true">' + rain + '</div>' +
      '<div class="kt-head"><h1 class="wrt-title" aria-label="Word Rush"><span aria-hidden="true">' + letters('Word') + '</span> <b aria-hidden="true">' + letters('Rush') + '</b></h1>' +
      '<p class="kt-tag">Beat the clock. Fill the paper.</p></div>' +
      '<div class="wrt-track" aria-hidden="true"><span class="wrt-chalk">' + CHALK + '</span><span class="wrt-watch">' + WATCH + '</span></div>';
    return { skin: 'wr', label: 'Word Rush', scene: scene, introMs: 2800, onStart: ticks };
  };
})();
