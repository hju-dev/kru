/* Compare Plinko title screen: a ball bounces down the pegs into the 100 while comparatives pop up beside the board.
   window.KruTitlePK() -> the KruTitle.run options. */
(function () {
  'use strict';
  var WORDS = [['big', 'bigger'], ['fast', 'faster'], ['happy', 'happier'], ['good', 'better']];
  var SLOTS = [['−20', 'bad'], ['10', ''], ['×2', 'bonus'], ['50', 'high'], ['100', 'top'], ['STEAL', 'bonus'], ['SWAP', 'swap'], ['AGAIN', 'bonus'], ['0', '']];
  function chime() { window.KruTitle.play([['triangle', 523, 523, 0, 0.14, 0.2], ['triangle', 659, 659, 0.1, 0.14, 0.2], ['triangle', 784, 784, 0.2, 0.14, 0.2], ['triangle', 1047, 1047, 0.3, 0.4, 0.22]]); }

  // ---------- the How to play slides: this game's characters and a backdrop from its world ----------
  function many(n, fn) { var h = ''; for (var i = 0; i < n; i++) h += fn(i); return h; }
  function bare(s) { return String(s).replace(/(<svg[^>]*?) class="[^"]*"/, '$1'); }
  var BALL = '<svg viewBox="0 0 120 130" aria-hidden="true"><g stroke="#14111c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M44 100l-8 20M76 100l8 20M24 66L8 52M96 66l16-14" fill="none"/><circle cx="60" cy="64" r="42" fill="#ffd166"/>' +
    '<circle cx="46" cy="56" r="10" fill="#fff"/><circle cx="74" cy="56" r="10" fill="#fff"/><circle cx="48" cy="58" r="4" fill="#14111c"/><circle cx="72" cy="58" r="4" fill="#14111c"/><path d="M42 76q18 22 36 0z" fill="#7a2430"/></g></svg>';
  window.KruSlideArt = {
    heroes: function () { return [BALL]; },
    scene: many(6, function (r) { return many(15 - (r % 2), function (i) { return '<circle cx="' + (i * 56 + 14 + (r % 2) * 28) + '" cy="' + (60 + r * 56) + '" r="6" fill="#f6f3ec" opacity=".25"/>'; }); })
  };

  window.KruTitlePK = function () {
    var pegs = '';
    for (var row = 0; row < 4; row++) {
      for (var i = 0; i < 9 - (row % 2); i++) pegs += '<circle cx="' + (30 + i * 60 + (row % 2) * 30) + '" cy="' + (18 + row * 30) + '" r="6"/>';
    }
    var slots = SLOTS.map(function (s, i) {
      return '<g class="tpk-slot ' + s[1] + '"><rect x="' + (i * 60 + 2) + '" y="134" width="56" height="62" rx="9"/><text x="' + (i * 60 + 30) + '" y="' + (s[0].length > 3 ? 171 : 175) + '" class="' + (s[0].length > 3 ? 'word' : '') + '">' + s[0] + '</text></g>';
    }).join('');
    var chip = function (w, i) { return '<b class="tpk-chip" style="--d:' + (1.9 + i * 0.16).toFixed(2) + 's"><small>' + w[0] + '</small>' + w[1] + '</b>'; };
    var scene =
      '<div class="kt-head"><h1 class="kt-title">Compare <b>Plinko</b></h1><p class="kt-tag">Say it. Compare it. Drop it.</p></div>' +
      '<div class="tpk-floor" aria-hidden="true"><span class="tpk-chips">' + chip(WORDS[0], 0) + chip(WORDS[1], 1) + '</span>' +
      '<svg class="tpk-board" viewBox="0 0 540 200"><g class="tpk-pegs">' + pegs + '</g>' + slots + '<circle class="tpk-ball" cx="270" cy="124" r="13"/></svg>' +
      '<span class="tpk-chips">' + chip(WORDS[2], 2) + chip(WORDS[3], 3) + '</span></div>';
    return { skin: 'pk', label: 'Compare Plinko', scene: scene, introMs: 2600, onStart: chime, startLabel: 'SET UP' }; // the setup screen has its own Start
  };
})();
