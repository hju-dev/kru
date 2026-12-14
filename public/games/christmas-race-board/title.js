/* North Pole Grand Prix title screen: a snowy night, Santa drops in and the rides slide through the snow to the line.
   window.KruTitleNP() -> the KruTitle.run options. Needs xmas-rides.js (KruRacing) and xmas-art.js (XmasArt). */
(function () {
  'use strict';
  function jingle() { window.KruTitle.play([1319, 1319, 1319, 0, 1319, 1319, 1319, 0, 1319, 1568, 1047, 1175, 1319].map(function (f, i) { return f ? ['triangle', f, f, i * 0.13, 0.11, 0.22] : null; }).filter(Boolean)); }

  window.KruTitleNP = function () {
    var R = window.KruRacing, rides = [];
    for (var i = 0; i < R.count; i++) rides.push(i);
    for (var j = rides.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var x = rides[j]; rides[j] = rides[k]; rides[k] = x; }
    var line = rides.slice(0, 4).map(function (n, idx) {
      return '<span class="npt-ride" style="--d:' + (0.4 + (3 - idx) * 0.22).toFixed(2) + 's">' + R.vehicle(n, R.color(n)) + '</span>';
    }).join('');
    var snow = '';
    for (var f = 0; f < 34; f++) snow += '<i style="left:' + (f * 31 % 101) + '%;animation-delay:-' + (f * 0.29 % 3.2).toFixed(2) + 's;--s:' + (3 + f % 4) + 'px"></i>';
    var scene =
      '<div class="npt-snow" aria-hidden="true">' + snow + '</div>' +
      '<span class="npt-santa" aria-hidden="true">' + window.XmasArt.santa() + '</span>' +
      '<div class="kt-head"><p class="npt-over">North Pole</p><h1 class="kt-title">Grand <b>Prix</b></h1><p class="kt-tag">Answer right. Roll the dice. Race through the snow!</p></div>' +
      '<div class="npt-road" aria-hidden="true">' + line + '<i class="npt-finish"></i></div>';
    return { skin: 'np', label: 'North Pole Grand Prix', scene: scene, introMs: 2600, onStart: jingle };
  };
})();
