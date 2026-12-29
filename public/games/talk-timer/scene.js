/* Talk Timer: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M32 112 L28 134 M58 112 L62 134', '#14111c', 9) + s('M32 112 L28 134 M58 112 L62 134', '#f6f3ec', 4) + p('M17 132 h15 v9 h-17 Z', '#ff6b5e') + p('M58 132 h15 l2 9 h-17 Z', '#ff6b5e') +
    p('M8 44 q4 -28 30 -24 Z', '#ffc94a') + p('M82 44 q-4 -28 -30 -24 Z', '#ffc94a') + s('M45 34 v-18', '#14111c', 6) + c(45, 14, 6, '#ff6b5e') +
    c(45, 76, 40, '#ff6b5e') + c(45, 76, 32, '#f6f3ec') + s('M45 48 v5 M45 99 v5 M17 76 h5 M68 76 h5', '#8d93a3', 3) + s('M45 76 L45 58 M45 76 L60 84', '#8d93a3', 4) +
    eye(33, 70, 8) + eye(57, 70, 8) + p('M34 90 q11 12 22 0 Z', '#7a2430') + s('M4 30 l-2 -10 M12 20 l-6 -9 M86 30 l2 -10 M78 20 l6 -9', '#ffc94a', 3));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, circle = d.circle, path = d.path;
      var clock = function (x, y, r, a, tone) {
        return circle(x, y, r, mix(tone, 55, 'bg')) + circle(x, y, r - 9, mix('panel', 80, 'bg')) +
          path('M' + x + ' ' + (y - r + 20) + ' V' + y + ' L' + (x + Math.cos(a) * r * 0.5) + ' ' + (y + Math.sin(a) * r * 0.5), 'fill="none" style="stroke:color-mix(in srgb, var(--fg) 40%, var(--bg));stroke-width:6;stroke-linecap:round"');
      };
      return clock(104, 130, 66, 0.6, 'line') + clock(214, 250, 40, 2.4, 'gold') + clock(704, 118, 58, -0.4, 'gold') + clock(626, 252, 44, 3.3, 'line') + clock(406, 76, 34, 1.2, 'line');
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 336, 812, 39, mix('panel', 90, 'bg')) + rect(0, 334, 812, 4, mix('line', 80, 'bg')) + times(12, function (i) { return rect(i * 70 + 10, 342, 2, 33, mix('line', 50, 'bg')); });
    },
  };
})();
