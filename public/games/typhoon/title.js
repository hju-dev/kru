/* Typhoon title screen: a storm spins up, lightning strikes, the grid tiles whirl in and some flip to show what can
   hide under a square. window.KruTitleTY(icons) -> the KruTitle.run options (icons = the game's tile icons). */
(function () {
  'use strict';
  function thunder() { window.KruTitle.play([['sawtooth', 90, 30, 0, 0.9, 0.35], ['square', 1200, 90, 0, 0.18, 0.15], ['triangle', 55, 40, 0.1, 1, 0.3]]); }
  var TILES = [['A1', ''], ['B2', 'treasure'], ['C3', ''], ['D4', 'typhoon'], ['E5', ''], ['B4', 'lightning'], ['C1', ''], ['D2', 'shield'], ['A3', '']];

  // ---------- the How to play slides: this game's characters and a backdrop from its world ----------
  function many(n, fn) { var h = ''; for (var i = 0; i < n; i++) h += fn(i); return h; }
  function bare(s) { return String(s).replace(/(<svg[^>]*?) class="[^"]*"/, '$1'); }
  window.KruSlideArt = {
    heroes: function () { var t = window.TyphoonArt; return [1, 3, 4, 5, 6].map(function (n) { return bare(t.prize(n)); }); },
    scene: many(4, function (i) { return '<g fill="#cfd8e6" opacity=".22"><ellipse cx="' + (90 + i * 220) + '" cy="' + (40 + i % 2 * 26) + '" rx="96" ry="30"/><ellipse cx="' + (140 + i * 220) + '" cy="' + (26 + i % 2 * 26) + '" rx="52" ry="24"/></g>'; }) +
      many(3, function (r) { var y = 318 + r * 18; return '<path d="M-20 ' + y + many(10, function () { return 'q22 -22 44 0t44 0'; }) + 'V375H-20z" fill="#3f8fc4" opacity="' + (0.3 + r * 0.18) + '"/>'; })
  };

  window.KruTitleTY = function (icons) {
    var rain = '';
    for (var i = 0; i < 28; i++) rain += '<i style="left:' + (i * 37 % 100) + '%;animation-delay:-' + (i * 0.13 % 0.8).toFixed(2) + 's"></i>';
    var tiles = TILES.map(function (t, n) {
      return '<span class="tyt-tile' + (t[1] ? ' flip ' + t[1] : '') + '" style="--d:' + (0.3 + n * 0.09).toFixed(2) + 's;--f:' + (2 + n * 0.08).toFixed(2) + 's;--x:' + (n % 2 ? 1 : -1) * (30 + n * 4) + 'vw">' +
        '<b>' + t[0] + '</b>' + (t[1] && icons[t[1]] ? '<em>' + icons[t[1]] + '</em>' : '') + '</span>';
    }).join('');
    var scene =
      '<i class="tyt-eye" aria-hidden="true"></i><div class="tyt-rain" aria-hidden="true">' + rain + '</div><i class="tyt-flash" aria-hidden="true"></i>' +
      '<div class="kt-head"><h1 class="kt-title">Ty<b>phoon</b></h1><p class="kt-tag">Answer, then call a square. Some squares bite.</p></div>' +
      '<div class="tyt-tiles" aria-hidden="true">' + tiles + '</div>';
    return { skin: 'ty', label: 'Typhoon', scene: scene, introMs: 2900, onStart: thunder, startLabel: 'SET UP' };
  };
})();
