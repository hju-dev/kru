/* Gossip Circle: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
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
    p('M20 108 l-12 24 l18 -12 Z', '#3fa9f5') + p('M18 58 q0 -36 27 -36 q27 0 27 36 v26 q0 34 -27 34 q-27 0 -27 -34 Z', '#2ec46a') +
    p('M28 72 q17 -10 34 0 q4 38 -17 40 q-21 -2 -17 -40 Z', '#ffe08a') + p('M34 24 q2 -18 14 -20 q-4 8 0 10 q6 -8 14 -6 q-8 4 -8 14 Z', '#ff6b5e') +
    p('M14 66 q-12 14 0 34 q10 -8 8 -30 Z', '#1f9c50') + p('M76 66 q12 14 0 34 q-10 -8 -8 -30 Z', '#1f9c50') +
    eye(32, 48, 9) + eye(58, 48, 9) + p('M34 58 h22 q0 18 -11 22 q-11 -4 -11 -22 Z', '#ffa033') + s('M37 68 q8 5 16 0', '#14111c', 2.4));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, rect = d.rect, path = d.path, circle = d.circle, times = d.times;
      var bubble = function (x, y, w, h, tone, a, dir) { return rect(x, y, w, h, mix(tone, a, 'bg'), ' rx="24"') + path('M' + (x + w / 2) + ' ' + (y + h - 2) + ' l' + dir * 30 + ' 26 l' + dir * -6 + ' -28 Z', mix(tone, a, 'bg')) + [0, 1, 2].map(function (i) { return circle(x + w / 2 - 22 + i * 22, y + h / 2, 6, mix('fg', 32, 'bg')); }).join(''); };
      var fence = times(21, function (i) { var x = i * 40 + 6; return path('M' + x + ' 340 V280 l12 -14 l12 14 V340 Z', mix('panel', 75, 'bg')); }) + rect(0, 296, 812, 9, mix('line', 55, 'bg'));
      return bubble(60, 80, 160, 80, 'line', 80, 1) + bubble(560, 66, 150, 76, 'gold', 30, -1) + bubble(330, 120, 130, 66, 'line', 55, 1) + fence;
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 336, 812, 39, mix('panel', 90, 'bg')) + rect(0, 334, 812, 4, mix('line', 80, 'bg')) + times(12, function (i) { return rect(i * 70 + 10, 342, 2, 33, mix('line', 50, 'bg')); });
    },
  };
})();
