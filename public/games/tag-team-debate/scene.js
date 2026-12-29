/* Tag-Team Debate: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M38 112 L32 134 M54 110 L62 134', '#14111c', 9) + s('M38 112 L32 134 M54 110 L62 134', '#f6f3ec', 4) + p('M22 132 h16 v9 h-18 Z', '#3a4a9a') + p('M58 132 h16 l2 9 h-18 Z', '#3a4a9a') +
    p('M14 66 L64 34 V116 L14 90 Z', '#ff6b5e') + p('M18 68 L60 42 V60 L18 76 Z', '#ff9a90', '') + p('M20 88 L60 108 V96 L20 82 Z', '#c23a30', '') +
    p('M64 28 q18 10 18 47 q0 37 -18 47 Z', '#f6f3ec') + p('M68 40 q9 9 9 35 q0 26 -9 35 Z', '#c23a30', '') + p('M4 68 h12 v20 h-12 Z', '#ffc94a') + p('M24 92 l8 22 h12 l-6 -18 Z', '#ffc94a') +
    eye(30, 70, 8) + eye(50, 66, 8) + s('M22 56 L36 62 M58 50 L44 57', '#14111c', 3.4) + p('M32 86 q10 -8 20 -2 q-6 14 -20 2 Z', '#5a141a') +
    s('M84 44 l5 -6 M86 72 h4 M84 102 l5 6', '#ffc94a', 3.4));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, path = d.path, rect = d.rect, circle = d.circle;
      var podium = function (x, color) {
        var fill = 'style="fill:color-mix(in srgb, ' + color + ' 38%, var(--bg))"';
        return path('M' + (x - 62) + ' 170 H' + (x + 62) + ' L' + (x + 46) + ' 330 H' + (x - 46) + ' Z', fill) + rect(x - 70, 158, 140, 14, fill, ' rx="5"') +
          circle(x, 112, 26, fill) + path('M' + (x - 34) + ' 158 q0 -26 34 -26 q34 0 34 26 Z', fill);
      };
      var bolt = path('M424 60 L370 186 H408 L386 300 L452 150 H412 L446 60 Z', 'style="fill:color-mix(in srgb, var(--gold) 32%, var(--bg))"');
      return podium(120, '#3fa9f5') + podium(692, '#ff6b5e') + bolt;
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times, path = d.path;
      return rect(0, 330, 812, 45, mix('panel', 85, 'bg')) + rect(0, 328, 812, 4, mix('fg', 28, 'bg')) +
        times(10, function (i) { return path('M' + (i * 90) + ' 332 l-30 43 h14 l30 -43 Z', mix('line', 55, 'bg')); });
    },
  };
})();
