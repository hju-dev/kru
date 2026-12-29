/* Relic Raiders title screen: night in the jungle temple. The five relics drop in and the chest bursts open.
 * window.KruTitleRR(art, relics) -> the KruTitle.run options. */
(function () {
  'use strict';
  function fanfare() { window.KruTitle.play([['triangle', 392, 392, 0, 0.18, 0.25], ['triangle', 523, 523, 0.14, 0.18, 0.25], ['triangle', 659, 659, 0.28, 0.2, 0.25], ['triangle', 784, 784, 0.42, 0.6, 0.3], ['sine', 98, 49, 0, 0.8, 0.3]]); }

  window.KruTitleRR = function (art, relics) {
    var stones = relics.map(function (r, i) {
      return '<span class="rrt-relic" style="--tc:' + r.color + ';--d:' + (0.3 + i * 0.14).toFixed(2) + 's">' + art.symbol(r) + '</span>';
    }).join('');
    var scene =
      art.scene() +
      '<i class="rrt-glow" aria-hidden="true"></i>' +
      '<div class="kt-head"><h1 class="kt-title">Relic <b>Raiders</b></h1><p class="kt-tag">Dig it up. Trade for it. Put it together.</p></div>' +
      '<div class="rrt-relics" aria-hidden="true">' + stones + '</div>' +
      '<div class="rrt-chest" aria-hidden="true"><span class="rrt-shut">' + art.chest(false) + '</span><span class="rrt-open">' + art.chest(true) + '</span></div>';
    return { skin: 'rr', label: 'Relic Raiders', scene: scene, introMs: 2500, onStart: fanfare };
  };
})();
