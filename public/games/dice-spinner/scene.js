/* Dice and Spinner: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M32 112 L28 134 M58 112 L62 134', '#14111c', 9) + s('M32 112 L28 134 M58 112 L62 134', '#f6f3ec', 4) + p('M17 132 h15 v9 h-17 Z', '#3fa9f5') + p('M58 132 h15 l2 9 h-17 Z', '#3fa9f5') +
    s('M16 82 L4 68 M74 82 L86 68', '#14111c', 8) + s('M16 82 L4 68 M74 82 L86 68', '#f6f3ec', 3.6) + c(4, 65, 6, '#f6f3ec') + c(86, 65, 6, '#f6f3ec') +
    p('M16 48 L34 32 H82 L66 48 Z', '#fff') + p('M66 48 L82 32 V98 L66 114 Z', '#c9ced8') + p('M16 48 H66 V114 H16 Z', '#f6f3ec') +
    c(28, 60, 4, '#e0524a', '') + c(54, 60, 4, '#e0524a', '') + eye(31, 78, 8) + eye(52, 78, 8) + p('M30 94 q12 14 24 0 Z', '#7a2430') + c(48, 40, 4, '#14111c', '') + c(74, 70, 4, '#14111c', ''));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, circle = d.circle, times = d.times, rect = d.rect;
      var coin = function (x, y, r) { return circle(x, y, r, mix('gold', 50, 'bg')) + circle(x, y, r - 8, mix('gold', 28, 'bg')) + '<text x="' + x + '" y="' + (y + r * 0.32) + '" text-anchor="middle" font-size="' + r * 0.9 + '" font-weight="800" ' + mix('gold', 55, 'bg') + '>?</text>'; };
      var die = function (x, y, a) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + a + ')">' + rect(-34, -34, 68, 68, mix('line', 80, 'bg'), ' rx="12"') + [[-16, -16], [0, 0], [16, 16]].map(function (p) { return circle(p[0], p[1], 6, mix('fg', 45, 'bg')); }).join('') + '</g>'; };
      return coin(98, 140, 52) + die(176, 262, -15) + die(690, 130, 18) + coin(644, 262, 40) + coin(752, 252, 26);
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 336, 812, 39, mix('panel', 90, 'bg')) + rect(0, 334, 812, 4, mix('line', 80, 'bg')) + times(12, function (i) { return rect(i * 70 + 10, 342, 2, 33, mix('line', 50, 'bg')); });
    },
  };
})();
