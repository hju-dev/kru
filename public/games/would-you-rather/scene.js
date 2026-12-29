/* Would You Rather?: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M66 124 q20 -2 16 -26 q-2 -10 6 -12', '#14111c', 12) + s('M66 124 q20 -2 16 -26 q-2 -10 6 -12', '#f29a3a', 7) +
    p('M22 132 q-6 -48 23 -48 q29 0 23 48 Z', '#f29a3a') + p('M33 132 q-2 -30 12 -32 q14 2 12 32 Z', '#ffe3b8') +
    s('M28 100 q-18 0 -20 -18', '#14111c', 11) + s('M62 100 q18 0 20 -18', '#14111c', 11) + s('M28 100 q-18 0 -20 -18', '#f29a3a', 6) + s('M62 100 q18 0 20 -18', '#f29a3a', 6) +
    c(8, 80, 7, '#ffe3b8') + c(82, 80, 7, '#ffe3b8') +
    p('M16 52 L14 22 L34 36 Z', '#f29a3a') + p('M74 52 L76 22 L56 36 Z', '#f29a3a') + p('M20 42 L19 29 L29 37 Z', '#ff9aa8', '') + p('M70 42 L71 29 L61 37 Z', '#ff9aa8', '') +
    p('M14 62 q0 -30 31 -30 q31 0 31 30 q0 26 -31 26 q-31 0 -31 -26 Z', '#f29a3a') + p('M20 56 q3 -18 22 -21 q-14 6 -15 24 Z', '#ffbe6e', '') + s('M38 34 l2 9 M45 33 v10 M52 34 l-2 9', '#c96f18', 3) +
    eye(33, 60, 9) + eye(57, 60, 9) + s('M24 46 q8 -6 16 -2 M50 40 q8 -2 16 6', '#14111c', 3) +
    p('M41 71 h8 l-4 5 Z', '#ff6b7a') + s('M45 76 q-2 6 -9 4 M45 76 q2 6 9 4', '#14111c', 2.4) + s('M24 72 L6 68 M24 78 L8 82 M66 72 L84 68 M66 78 L82 82', '#f6f3ec', 1.8) +
    p('M34 136 q-4 8 8 7 l2 -9 Z', '#ffe3b8') + p('M56 136 q4 8 -8 7 l-2 -9 Z', '#ffe3b8'));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, rect = d.rect, circle = d.circle, path = d.path;
      var hills = path('M0 262 Q130 188 262 252 T520 240 T812 232 V375 H0 Z', mix('panel', 60, 'bg'));
      var trees = [[64, 232], [126, 250], [690, 224], [756, 244]].map(function (t) {
        return rect(t[0] - 4, t[1], 8, 44, mix('line', 70, 'bg')) + circle(t[0], t[1] - 8, 24, mix('line', 65, 'bg')) + circle(t[0] - 8, t[1] - 16, 11, mix('fg', 16, 'line'));
      }).join('');
      var sign = rect(401, 112, 10, 190, mix('fg', 24, 'line')) +
        path('M400 124 H300 L280 142 L300 160 H400 Z', d.inked('gold', 45, 'var(--bg)')) + path('M412 168 H512 L532 186 L512 204 H412 Z', d.inked('line', 90, '#fff'));
      return hills + trees + sign;
    },
    near: function (d) {
      var mix = d.mix, path = d.path, times = d.times;
      var ground = path('M0 318 Q406 288 812 318 V375 H0 Z', mix('panel', 92, 'bg'));
      var road = path('M356 375 Q396 340 392 322 Q330 306 120 318 L150 302 Q330 290 406 308 Q482 290 662 302 L692 318 Q482 306 420 322 Q416 340 456 375 Z', mix('line', 85, 'bg'));
      var tufts = times(24, function (i) { var x = (i * 37 + 8) % 812, y = 346 + (i * 13) % 24; return path('M' + x + ' ' + y + ' l3 -10 l3 10 l4 -7 l1 7 Z', mix('line', 75, 'gold')); });
      return ground + road + tufts;
    },
  };
})();
