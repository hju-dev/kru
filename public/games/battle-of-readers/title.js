/* Battle of Readers title screen: a big book opens, a bar chart climbs out of its pages, and a magnifying glass
   sweeps over it. window.KruTitleBR() -> the KruTitle.run options. */
(function () {
  'use strict';
  var INK = '#2a1114';
  function lines(x) { var h = ''; for (var i = 0; i < 5; i++) h += '<path d="M' + x + ' ' + (44 + i * 15) + 'h88"/>'; return h; }
  var BOOK = '<svg class="brt-book" viewBox="0 0 260 140" aria-hidden="true"><path d="M8 22q62-20 122 4 60-24 122-4v106q-62-16-122 8-60-24-122-8z" fill="#713a39"/>' +
    '<path d="M18 18q58-18 112 6v102q-54-22-112-8zM242 18q-58-18-112 6v102q54-22 112-8z" fill="#fdf3dc" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
    '<g stroke="#b9a27c" stroke-width="5" stroke-linecap="round" fill="none">' + lines(30) + lines(142) + '</g></svg>';
  var BARS = [46, 66, 92].map(function (h, i) { return '<i style="height:' + h + 'px;animation-delay:' + (1 + i * 0.2) + 's"></i>'; }).join('');
  var LENS = '<svg class="brt-lens" viewBox="0 0 80 90" aria-hidden="true"><circle cx="34" cy="34" r="27" fill="rgb(160 220 255 / 0.28)" stroke="#f2c14e" stroke-width="8"/><path d="M53 55l20 26" stroke="#f2c14e" stroke-width="11" stroke-linecap="round"/></svg>';
  function chime() { window.KruTitle.play([['triangle', 523, 523, 0, 0.18, 0.2], ['triangle', 659, 659, 0.15, 0.18, 0.2], ['triangle', 784, 1047, 0.3, 0.5, 0.25]]); }

  window.KruTitleBR = function () {
    var scene =
      '<div class="kt-head"><h1 class="kt-title">Battle of <b>Readers</b></h1><p class="kt-tag">Read. Think. Prove it!</p></div>' +
      '<div class="brt-desk" aria-hidden="true"><div class="brt-open">' + BOOK + '<div class="brt-bars">' + BARS + '</div>' + LENS + '</div></div>';
    return { skin: 'br', label: 'Battle of Readers', scene: scene, introMs: 2800, onStart: chime };
  };
})();
