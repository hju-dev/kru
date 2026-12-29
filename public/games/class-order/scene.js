/* Class Order: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M32 108 L28 134 M58 108 L62 134', '#14111c', 9) + s('M32 108 L28 134 M58 108 L62 134', '#f6f3ec', 4) + p('M17 132 h15 v9 h-17 Z', '#8a5ad0') + p('M58 132 h15 l2 9 h-17 Z', '#8a5ad0') +
    s('M14 80 L4 66 M76 80 L86 92', '#14111c', 8) + s('M14 80 L4 66 M76 80 L86 92', '#f6f3ec', 3.6) + c(4, 63, 6, '#f6f3ec') + c(87, 94, 6, '#f6f3ec') +
    p('M14 26 h62 v26 q-9 5 0 12 v46 h-62 v-46 q9 -7 0 -12 Z', '#ffd166') + p('M20 30 h9 v18 h-4 v54 h-5 Z', '#ffe7ac', '') + s('M16 58 h58', '#b5892c', 2, 'stroke-dasharray="4 4"') +
    s('M39 36 l8 -5 v18 M39 49 h16', '#14111c', 4) + eye(34, 72, 8) + eye(56, 72, 8) + p('M34 88 q11 12 22 0 Z', '#7a2430'));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, rect = d.rect, path = d.path, circle = d.circle, times = d.times;
      var posts = times(7, function (i) { var x = 40 + i * 122; return rect(x - 5, 236, 10, 100, mix('gold', 45, 'bg')) + circle(x, 232, 11, mix('gold', 65, 'bg')) + rect(x - 20, 332, 40, 9, mix('gold', 35, 'bg'), ' rx="4"'); });
      var rope = times(6, function (i) { var x = 40 + i * 122; return path('M' + x + ' 244 q61 52 122 0', 'fill="none" style="stroke:color-mix(in srgb, var(--line) 90%, var(--bg));stroke-width:9"'); });
      var nums = [['1', 100, 110, -8], ['2', 250, 84, 6], ['3', 560, 90, -5], ['4', 712, 120, 9]].map(function (t) {
        return '<g transform="translate(' + t[1] + ' ' + t[2] + ') rotate(' + t[3] + ')">' + rect(-32, -40, 64, 80, mix('panel', 85, 'bg'), ' rx="10"') + '<text y="17" text-anchor="middle" font-size="48" font-weight="800" ' + mix('fg', 30, 'bg') + '>' + t[0] + '</text></g>';
      }).join('');
      return nums + rope + posts;
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 336, 812, 39, mix('panel', 90, 'bg')) + rect(0, 334, 812, 4, mix('line', 80, 'bg')) + times(12, function (i) { return rect(i * 70 + 10, 342, 2, 33, mix('line', 50, 'bg')); });
    },
  };
})();
