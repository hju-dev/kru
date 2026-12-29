/* 20 Questions: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    p('M18 70 q0 -36 27 -36 q27 0 27 36 v36 q0 28 -27 28 q-27 0 -27 -28 Z', '#8a5a2b') + p('M24 70 q2 -26 18 -30 q-10 10 -10 34 v34 q-8 -6 -8 -18 Z', '#b9813f', '') +
    p('M28 98 q17 -10 34 0 q2 30 -17 32 q-19 -2 -17 -32 Z', '#e8c98a') + s('M34 104 l4 4 4 -4 M48 104 l4 4 4 -4 M41 115 l4 4 4 -4', '#b9813f', 2.4) +
    p('M18 76 q-16 18 -4 40 q10 -8 10 -22 Z', '#6b4420') +
    p('M14 40 q31 -16 62 0 l-6 8 q-25 -10 -50 0 Z', '#5b4a36') + p('M24 38 q0 -26 21 -26 q21 0 21 26 q-21 -8 -42 0 Z', '#77634a') + p('M25 32 q20 -7 40 0 l1 7 q-21 -8 -42 0 Z', '#4a2f1c', '') +
    c(32, 64, 13, '#f6f3ec') + c(58, 64, 13, '#f6f3ec') + eye(33, 64, 7) + eye(56, 64, 7) + p('M40 74 h10 l-5 11 Z', '#ffc94a') +
    s('M72 112 L62 98', '#14111c', 9) + s('M72 112 L62 98', '#6b4420', 4) + c(78, 90, 11, 'rgba(160,220,255,.55)', 'stroke="#ffc94a" stroke-width="5"') + s('M72 86 q3 -5 9 -4', '#fff', 2.4) +
    p('M70 100 q12 -2 12 12 q-10 6 -16 -2 Z', '#8a5a2b') +
    p('M28 132 l-4 9 h14 l-2 -9 Z', '#ffc94a') + p('M54 132 l-2 9 h14 l-4 -9 Z', '#ffc94a'));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, rect = d.rect, circle = d.circle, times = d.times;
      var moon = circle(672, 92, 70, 'fill="url(#ka-light)"') + circle(672, 92, 30, mix('fg', 45, 'bg')) + circle(662, 82, 7, mix('fg', 30, 'bg')) + circle(682, 101, 9, mix('fg', 30, 'bg'));
      var marks = [[120, 108, 64], [250, 168, 34], [556, 160, 44], [742, 190, 30], [404, 76, 26]].map(function (m) {
        return '<text x="' + m[0] + '" y="' + m[1] + '" font-size="' + m[2] + '" font-weight="800" text-anchor="middle" style="fill:color-mix(in srgb, var(--gold) 26%, var(--bg))">?</text>';
      }).join('');
      var city = times(14, function (i) {
        var h = 74 + (i * 47) % 92, x = i * 60 - 8;
        return rect(x, 340 - h, 54, h, mix('panel', 60, 'bg')) + rect(x, 340 - h, 54, 5, mix('line', 80, 'bg')) +
          times(6, function (j) { return rect(x + 9 + (j % 2) * 24, 352 - h + Math.floor(j / 2) * 20, 12, 10, mix((i + j) % 3 ? 'line' : 'gold', 55, 'bg')); });
      });
      return moon + marks + city;
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times, path = d.path;
      var roof = rect(0, 334, 812, 41, mix('panel', 90, 'bg')) + times(28, function (i) { return path('M' + i * 30 + ' 334 q15 16 30 0 Z', mix('line', 70, 'bg')); });
      var chimneys = [90, 610].map(function (x) { return rect(x, 306, 30, 30, mix('line', 85, 'bg')) + rect(x - 4, 300, 38, 9, mix('fg', 30, 'bg')); });
      return chimneys.join('') + roof;
    },
  };
})();
