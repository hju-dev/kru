/* Match Me: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M24 104 L20 134 M66 104 L70 134', '#14111c', 9) + s('M24 104 L20 134 M66 104 L70 134', '#f6f3ec', 4) + p('M9 132 h15 v9 h-17 Z', '#8a5ad0') + p('M66 132 h15 l2 9 h-17 Z', '#8a5ad0') +
    p('M4 50 h14 q-4 -14 7 -14 q11 0 7 14 h13 v20 q14 -4 14 7 q0 11 -14 7 v24 h-41 Z', '#ff7a8a') +
    p('M45 50 h41 v58 h-41 v-24 q14 4 14 -7 q0 -11 -14 -7 Z', '#2ec4b6') + s('M9 56 h8 M75 56 h6', '#fff', 3) +
    eye(16, 64, 7) + eye(32, 64, 7) + eye(62, 64, 7) + eye(77, 64, 7) + s('M14 90 q10 9 20 0 M59 90 q10 9 20 0', '#14111c', 2.8) +
    p('M45 26 c-6 -12 -22 -2 -12 8 l12 10 l12 -10 c10 -10 -6 -20 -12 -8 Z', '#ffc94a'));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, path = d.path;
      var piece = function (x, y, rot, tone, amt) {
        return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')">' + path('M-36 -36 h24 q-8 -24 12 -24 q20 0 12 24 h24 v24 q24 -8 24 12 q0 20 -24 12 v24 h-72 Z', mix(tone, amt, 'bg')) + '</g>';
      };
      return piece(96, 112, -12, 'line', 75) + piece(188, 224, 10, 'gold', 26) + piece(66, 290, 6, 'line', 55) +
        piece(712, 100, 14, 'gold', 30) + piece(628, 230, -8, 'line', 75) + piece(748, 286, -16, 'gold', 22) + piece(406, 96, 8, 'line', 45);
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return times(17, function (i) { return rect(i * 50, 338, 48, 37, mix(i % 2 ? 'panel' : 'line', 75, 'bg'), ' rx="6"'); });
    },
  };
})();
