/* Forehead: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M32 112 L28 134 M58 112 L62 134', '#14111c', 9) + s('M32 112 L28 134 M58 112 L62 134', '#f6f3ec', 4) + p('M17 132 h15 v9 h-17 Z', '#ffc94a') + p('M58 132 h15 l2 9 h-17 Z', '#ffc94a') +
    p('M16 74 q0 -34 29 -34 q29 0 29 34 v18 q0 26 -29 26 q-29 0 -29 -26 Z', '#ff9a6a') + p('M22 66 q3 -18 18 -22 q-12 10 -12 24 Z', '#ffc3a0', '') +
    s('M16 86 L4 66 L20 42 M74 86 L86 66 L70 42', '#14111c', 8) + s('M16 86 L4 66 L20 42 M74 86 L86 66 L70 42', '#f6f3ec', 3.6) +
    p('M18 14 h54 v34 h-54 Z', '#f6f3ec') + s('M36 26 q2 -7 9 -7 q9 0 8 7 q-1 4 -8 7 v3', '#8a5ad0', 4) + c(45, 42, 2.5, '#8a5ad0', '') +
    eye(34, 72, 9) + eye(57, 72, 9) + p('M32 90 q13 15 26 0 Z', '#7a2430'));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, path = d.path, circle = d.circle, rect = d.rect, times = d.times;
      var bunting = times(20, function (i) { var x = i * 42 - 8, y = 40 + Math.sin(i / 3) * 12; return path('M' + x + ' ' + y + ' h30 l-15 26 Z', mix(['gold', 'line', 'fg'][i % 3], i % 3 === 2 ? 28 : 55, 'bg')); });
      var cards = [[86, 168, -14], [190, 270, 9], [700, 150, 12], [612, 272, -8]].map(function (t) { return '<g transform="translate(' + t[0] + ' ' + t[1] + ') rotate(' + t[2] + ')">' + rect(-34, -46, 68, 92, mix('fg', 20, 'bg'), ' rx="10"') + '<text y="17" text-anchor="middle" font-size="50" font-weight="800" ' + mix('gold', 55, 'bg') + '>?</text></g>'; }).join('');
      return bunting + cards;
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 336, 812, 39, mix('panel', 90, 'bg')) + rect(0, 334, 812, 4, mix('line', 80, 'bg')) + times(12, function (i) { return rect(i * 70 + 10, 342, 2, 33, mix('line', 50, 'bg')); });
    },
  };
})();
