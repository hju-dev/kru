/* Off Limits: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M32 116 L28 134 M58 116 L62 134', '#14111c', 9) + s('M32 116 L28 134 M58 116 L62 134', '#f6f3ec', 4) + p('M17 132 h15 v9 h-17 Z', '#14111c') + p('M58 132 h15 l2 9 h-17 Z', '#14111c') +
    p('M36 24 q9 -8 18 0 l20 84 h-58 Z', '#ff8a3d') + p('M30 50 h30 l4 17 h-38 Z', '#f6f3ec') + p('M22 86 h46 l3 12 h-52 Z', '#f6f3ec') + p('M38 27 q3 -4 6 -3 l-15 80 h-7 Z', '#ffb27d', '') +
    p('M8 108 h74 v10 h-74 Z', '#e06a20') + s('M22 80 L6 74 M68 80 L84 66', '#14111c', 8) + s('M22 80 L6 74 M68 80 L84 66', '#f6f3ec', 3.6) + c(84, 62, 9, '#e0524a') + s('M79 62 h10', '#fff', 3) +
    eye(37, 76, 8) + eye(54, 76, 8) + s('M30 63 L42 68 M62 63 L49 68', '#14111c', 3) + s('M38 92 q7 -6 15 0', '#14111c', 3));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, rect = d.rect, path = d.path, circle = d.circle, times = d.times;
      var tape = function (y, a) { return '<g transform="rotate(' + a + ' 406 ' + y + ')">' + rect(-60, y, 940, 34, mix('gold', 42, 'bg')) + times(24, function (i) { return path('M' + (i * 40 - 60) + ' ' + y + ' h18 l-20 34 h-18 Z', mix('bg', 75, 'gold')); }) + '</g>'; };
      var signs = [[104, 208], [706, 214]].map(function (t) { return rect(t[0] - 5, t[1] + 30, 10, 100, mix('line', 70, 'bg')) + circle(t[0], t[1], 44, mix('line', 90, 'bg')) + rect(t[0] - 27, t[1] - 8, 54, 16, mix('fg', 45, 'bg'), ' rx="4"'); }).join('');
      return tape(72, -5) + tape(150, 4) + signs;
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 336, 812, 39, mix('panel', 90, 'bg')) + rect(0, 334, 812, 4, mix('line', 80, 'bg')) + times(12, function (i) { return rect(i * 70 + 10, 342, 2, 33, mix('line', 50, 'bg')); });
    },
  };
})();
