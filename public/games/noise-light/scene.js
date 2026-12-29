/* Noise Light: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M32 112 L28 134 M58 112 L62 134', '#14111c', 9) + s('M32 112 L28 134 M58 112 L62 134', '#f6f3ec', 4) + p('M17 132 h15 v9 h-17 Z', '#2ec4b6') + p('M58 132 h15 l2 9 h-17 Z', '#2ec4b6') +
    p('M34 98 h22 v18 h-22 Z', '#8d93a3') + s('M34 104 h22 M34 110 h22', '#4a5064', 2) +
    p('M18 62 q0 -34 27 -34 q27 0 27 34 q0 16 -12 26 q-4 4 -4 12 h-22 q0 -8 -4 -12 q-12 -10 -12 -26 Z', '#ffd25e') + p('M25 56 q2 -18 17 -21 q-11 9 -11 23 Z', '#fff0b8', '') +
    s('M14 62 q0 -44 31 -44 q31 0 31 44', '#4a5064', 7) + p('M6 54 h14 v26 h-14 Z', '#e0524a') + p('M70 54 h14 v26 h-14 Z', '#e0524a') +
    eye(34, 60, 8) + eye(56, 60, 8) + c(45, 78, 6, '#7a2430') + s('M45 72 v26', '#14111c', 8) + s('M45 72 v26', '#f6f3ec', 4));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return times(29, function (i) { var h = 30 + Math.abs(Math.sin(i * 1.7)) * 150; return rect(i * 28 + 4, 336 - h, 18, h, mix(i % 3 === 0 ? 'gold' : 'line', 40, 'bg'), ' rx="5"'); });
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 336, 812, 39, mix('panel', 90, 'bg')) + rect(0, 334, 812, 4, mix('line', 80, 'bg')) + times(12, function (i) { return rect(i * 70 + 10, 342, 2, 33, mix('line', 50, 'bg')); });
    },
  };
})();
