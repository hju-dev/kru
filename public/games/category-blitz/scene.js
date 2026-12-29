/* Category Blitz: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M32 116 L26 134 M58 116 L66 134', '#14111c', 9) + s('M32 116 L26 134 M58 116 L66 134', '#f6f3ec', 4) + p('M15 132 h15 v9 h-17 Z', '#ff6b5e') + p('M62 132 h15 l2 9 h-17 Z', '#ff6b5e') +
    s('M14 86 L4 70 M76 86 L86 70', '#14111c', 8) + s('M14 86 L4 70 M76 86 L86 70', '#f6f3ec', 3.6) + c(4, 68, 6, '#f6f3ec') + c(86, 68, 6, '#f6f3ec') +
    p('M36 40 h20 v14 h-20 Z', '#8d93a3') + s('M46 40 q0 -18 16 -20', '#14111c', 7) + s('M46 40 q0 -18 16 -20', '#c9a36a', 3.6) +
    p('M66 4 l4 11 l11 -3 l-7 10 l9 8 l-12 1 l1 12 l-8 -9 l-8 8 l2 -12 l-11 -3 l11 -6 l-5 -10 l10 5 Z', '#ffc94a') + c(66, 20, 5, '#ff6b5e', '') +
    c(45, 86, 34, '#3d3a5c') + p('M20 80 q3 -19 21 -23 q-12 9 -13 25 Z', '#7a76a8', '') + eye(34, 80, 9) + eye(57, 80, 9) + s('M24 66 L40 70 M66 66 L51 70', '#f6f3ec', 3) +
    p('M33 100 q12 -9 25 0 q-4 11 -13 11 q-9 0 -12 -11 Z', '#7a2430') + s('M16 58 q-5 8 0 12', '#8fd0ff', 3.4));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, path = d.path, circle = d.circle, times = d.times;
      var burst = times(18, function (i) { var a = i * Math.PI / 9, b = a + 0.14; return path('M406 190 L' + (406 + Math.cos(a) * 520) + ' ' + (190 + Math.sin(a) * 520) + ' L' + (406 + Math.cos(b) * 520) + ' ' + (190 + Math.sin(b) * 520) + ' Z', mix('line', 30, 'bg')); });
      var letters = [['B', 84, 116, -14], ['M', 180, 250, 11], ['S', 718, 108, 12], ['T', 636, 254, -10]].map(function (t) {
        return '<g transform="translate(' + t[1] + ' ' + t[2] + ') rotate(' + t[3] + ')">' + circle(0, 0, 36, mix('panel', 90, 'bg')) + '<text y="14" text-anchor="middle" font-size="40" font-weight="800" ' + mix('gold', 50, 'bg') + '>' + t[0] + '</text></g>';
      }).join('');
      return burst + letters;
    },
    near: function (d) {
      var mix = d.mix, path = d.path, times = d.times, rect = d.rect;
      return rect(0, 346, 812, 29, mix('panel', 90, 'bg')) + times(29, function (i) { return path('M' + (i * 28) + ' 346 l14 -' + (10 + (i % 3) * 6) + ' l14 ' + (10 + (i % 3) * 6) + ' Z', mix('panel', 90, 'bg')); });
    },
  };
})();
