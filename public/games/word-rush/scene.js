/* Word Rush: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M34 108 L22 126 L8 122 M56 108 L66 124 L64 138', '#14111c', 9) + s('M34 108 L22 126 L8 122 M56 108 L66 124 L64 138', '#f6f3ec', 4) + p('M2 116 q12 -4 12 10 l-12 1 Z', '#ff6b5e') + p('M58 134 h16 q5 8 -4 9 h-13 Z', '#ff6b5e') +
    s('M16 72 L4 60 L8 46 M74 72 L86 84 L80 96', '#14111c', 8) + s('M16 72 L4 60 L8 46 M74 72 L86 84 L80 96', '#f6f3ec', 3.6) + c(8, 44, 6, '#f6f3ec') + c(80, 98, 6, '#f6f3ec') +
    p('M38 24 h14 v14 h-14 Z', '#c9ced8') + p('M32 16 h26 v10 h-26 Z', '#ffc94a') + s('M70 44 l8 -8', '#14111c', 9) + s('M70 44 l8 -8', '#ffc94a', 5) +
    c(45, 74, 36, '#ffc94a') + c(45, 74, 29, '#f6f3ec') + s('M45 49 v5 M45 94 v5 M20 74 h5 M65 74 h5', '#8d93a3', 3) + s('M45 74 L62 58', '#ff6b5e', 4) +
    eye(35, 70, 8) + eye(54, 72, 8) + s('M26 58 L40 61 M63 60 L50 63', '#14111c', 3) + p('M35 86 q10 12 20 0 Z', '#7a2430') + p('M22 62 q4 -14 18 -18', 'none', 'stroke="#fff" stroke-width="3" stroke-linecap="round"') +
    s('M0 90 h12 M2 104 h16', '#ffc94a', 3));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, rect = d.rect, path = d.path;
      var tiles = [['W', 70, 118, -14], ['O', 150, 64, 10], ['R', 236, 136, -6], ['D', 560, 70, 12], ['S', 652, 140, -10], ['!', 744, 90, 8], ['A', 90, 232, 16], ['E', 722, 248, -16]].map(function (t) {
        return '<g transform="translate(' + t[1] + ' ' + t[2] + ') rotate(' + t[3] + ')">' + rect(-23, -23, 46, 46, mix('line', 75, 'bg'), ' rx="7"') + rect(-23, 15, 46, 8, mix('bg', 40, 'line'), ' rx="4"') +
          '<text y="10" text-anchor="middle" font-size="28" font-weight="800" ' + mix('gold', 55, 'line') + '>' + t[0] + '</text>' +
          path('M-58 -8 h24 M-66 4 h30 M-54 16 h20', 'fill="none" style="stroke:color-mix(in srgb, var(--fg) 24%, var(--bg));stroke-width:3;stroke-linecap:round"') + '</g>';
      }).join('');
      var sheet = '<g transform="translate(406 190) rotate(-7)">' + rect(-92, -110, 184, 220, mix('fg', 17, 'bg'), ' rx="8"') +
        [-72, -40, -8, 24, 56].map(function (y) { return rect(-70, y, 140, 5, mix('fg', 30, 'bg'), ' rx="2"'); }).join('') + '</g>';
      return sheet + tiles;
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 330, 812, 45, mix('panel', 90, 'bg')) + rect(0, 328, 812, 4, mix('line', 90, 'bg')) + times(6, function (i) { return rect(0, 336 + i * 7, 812, 1.5, mix('line', 45, 'panel')); });
    },
  };
})();
