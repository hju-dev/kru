/* Quiz Island title screen: the ship sails in, islands rise with the pirate crew on them, the volcano smokes and the
   Kraken comes up out of the sea. window.KruTitleQI() -> the KruTitle.run options. Needs art.js (QIArt). */
(function () {
  'use strict';
  var SHIP = '<svg viewBox="0 0 150 130" aria-hidden="true"><g stroke="#2c1608" stroke-width="3" stroke-linejoin="round">' +
    '<path d="M74 92V8" stroke-width="5"/><path d="M70 14C42 22 30 48 28 76H70Z" fill="#f4efe2"/><path d="M78 18C104 28 118 50 120 74H78Z" fill="#fff"/>' +
    '<path d="M74 8l28 8-28 8z" fill="#d7263d"/><path d="M8 88H142L122 118H32Z" fill="#8a5a2b"/><path d="M14 98H136" fill="none" stroke="#c98a4b"/>' +
    '<circle cx="52" cy="108" r="5" fill="#ffd34d"/><circle cx="76" cy="108" r="5" fill="#ffd34d"/><circle cx="100" cy="108" r="5" fill="#ffd34d"/></g>' +
    '<circle cx="49" cy="52" r="10" fill="#1c1c22"/><circle cx="45" cy="50" r="2.4" fill="#fff"/><circle cx="53" cy="50" r="2.4" fill="#fff"/><path d="M38 66l22 8M38 74l22-8" stroke="#1c1c22" stroke-width="3"/></svg>';
  function horn() { window.KruTitle.play([['sawtooth', 147, 147, 0, 0.45, 0.2], ['sawtooth', 220, 220, 0.5, 0.8, 0.25], ['triangle', 110, 110, 0.5, 0.8, 0.2]]); }

  window.KruTitleQI = function () {
    var A = window.QIArt, pool = A.crewPool.map(function (c, i) { return i; });
    for (var j = pool.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var x = pool[j]; pool[j] = pool[k]; pool[k] = x; }
    var isles = [0, 2, 6].map(function (v, n) {
      return '<span class="qit-isle" style="--d:' + (0.25 + n * 0.25).toFixed(2) + 's">' +
        '<i class="qit-crew" style="--d:' + (1.7 + n * 0.18).toFixed(2) + 's">' + A.crew(pool[n], A.crewColor(pool[n])) + '</i>' + A.isleV(v, A.crewColor(pool[n])) + '</span>';
    }).join('');
    var scene =
      '<i class="qit-sun" aria-hidden="true"></i>' +
      '<div class="kt-head"><h1 class="kt-title">Quiz <b>Island</b></h1><p class="kt-tag">Answer. Claim islands. Grab the gold.</p></div>' +
      '<div class="qit-sea" aria-hidden="true">' +
      '<span class="qit-volcano">' + A.volcano() + '</span>' + isles +
      '<span class="qit-ship">' + SHIP + '</span><span class="qit-kraken">' + A.kraken() + '</span>' +
      '<i class="qit-wave back"></i><i class="qit-wave"></i></div>';
    return { skin: 'qi', label: 'Quiz Island', scene: scene, introMs: 2700, onStart: horn };
  };
})();
