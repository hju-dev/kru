/* One-Word Story: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    p('M62 124 q22 4 22 -18 l5 2 l-3 -12 l-8 10 l5 1 q0 10 -18 8 Z', '#5fbf5a') +
    p('M62 84 q28 -18 26 8 q-9 -5 -12 2 q-6 -5 -14 6 Z', '#8a5ad0') + p('M28 84 q-28 -18 -26 8 q9 -5 12 2 q6 -5 14 6 Z', '#8a5ad0') +
    p('M24 132 q-8 -52 21 -52 q29 0 21 52 Z', '#5fbf5a') + p('M34 132 q-4 -36 11 -38 q15 2 11 38 Z', '#ffe08a') + s('M36 106 h18 M36 117 h18', '#d9a93a', 2) +
    p('M30 22 l3 -14 l9 12 Z', '#ffc94a') + p('M60 22 l-3 -14 l-9 12 Z', '#ffc94a') +
    p('M18 52 q0 -34 27 -34 q27 0 27 34 q0 30 -27 30 q-27 0 -27 -30 Z', '#5fbf5a') + p('M24 46 q3 -20 18 -23 q-11 9 -12 24 Z', '#8fe08a', '') +
    eye(34, 45, 9) + eye(56, 45, 9) + p('M26 62 q19 -10 38 0 q-4 17 -19 17 q-15 0 -19 -17 Z', '#8fe08a') + c(38, 63, 2, '#14111c', '') + c(52, 63, 2, '#14111c', '') + s('M36 70 q9 7 18 0', '#14111c', 2.6) +
    p('M70 112 q4 -36 18 -48 q2 26 -12 46 Z', '#f6f3ec') + s('M72 116 L84 74', '#c9ced8', 1.8) + p('M62 106 q10 -6 14 4 q-6 10 -14 4 Z', '#5fbf5a') +
    p('M26 130 q-10 12 6 12 h8 l-2 -10 Z', '#5fbf5a') + p('M64 130 q10 12 -6 12 h-8 l2 -10 Z', '#5fbf5a'));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, path = d.path, rect = d.rect, circle = d.circle, times = d.times;
      var hills = path('M0 280 Q140 206 290 274 T560 262 T812 250 V375 H0 Z', mix('panel', 60, 'bg'));
      var castle = [[636, 150, 34, 120], [678, 188, 56, 82], [742, 164, 30, 106]].map(function (t) {
        return rect(t[0], t[1], t[2], t[3], mix('line', 70, 'bg')) + path('M' + (t[0] - 6) + ' ' + t[1] + ' L' + (t[0] + t[2] / 2) + ' ' + (t[1] - 42) + ' L' + (t[0] + t[2] + 6) + ' ' + t[1] + ' Z', mix('gold', 30, 'bg')) +
          rect(t[0] + t[2] / 2 - 5, t[1] + 18, 10, 16, mix('gold', 60, 'bg'), ' rx="5"');
      }).join('');
      var book = path('M60 200 Q110 176 158 204 Q206 176 256 200 V292 Q206 270 158 296 Q110 270 60 292 Z', mix('fg', 24, 'bg')) + path('M158 204 V296', 'fill="none" style="stroke:var(--line);stroke-width:4"') +
        times(5, function (i) { return rect(76, 216 + i * 14, 66, 4, mix('fg', 38, 'bg')) + rect(174, 216 + i * 14, 66, 4, mix('fg', 38, 'bg')); });
      var stars = [[300, 76], [380, 120], [470, 60], [96, 108], [560, 130]].map(function (k) { return path('M' + k[0] + ' ' + (k[1] - 12) + ' q2 10 12 12 q-10 2 -12 12 q-2 -10 -12 -12 q10 -2 12 -12 Z', mix('gold', 45, 'bg')); }).join('');
      return hills + castle + book + stars;
    },
    near: function (d) {
      var mix = d.mix, path = d.path, times = d.times;
      return path('M0 332 Q200 308 406 332 T812 326 V375 H0 Z', mix('panel', 92, 'bg')) +
        times(30, function (i) { var x = (i * 29 + 4) % 812, y = 346 + (i * 11) % 24; return path('M' + x + ' ' + y + ' l3 -11 l3 11 l4 -8 l1 8 Z', mix('line', 80, 'gold')); });
    },
  };
})();
