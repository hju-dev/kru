/* Name Picker: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    p('M26 66 q-14 -52 2 -54 q14 2 12 52 Z', '#f6f3ec') + p('M64 66 q14 -52 -2 -54 q-14 2 -12 52 Z', '#f6f3ec') + p('M29 58 q-7 -34 0 -38 q6 4 6 36 Z', '#ff9aa8', '') + p('M61 58 q7 -34 0 -38 q-6 4 -6 36 Z', '#ff9aa8', '') +
    p('M22 76 q0 -26 23 -26 q23 0 23 26 q0 22 -23 22 q-23 0 -23 -22 Z', '#f6f3ec') + eye(36, 70, 8) + eye(55, 70, 8) + p('M41 81 h8 l-4 5 Z', '#ff6b7a') + s('M45 86 q-3 5 -8 3 M45 86 q3 5 8 3', '#14111c', 2.2) + p('M42 90 h6 v5 h-6 Z', '#fff', 'stroke="#14111c" stroke-width="1.6"') +
    p('M16 96 h58 l-6 40 q-23 8 -46 0 Z', '#2b2440') + p('M22 100 h9 l2 34 l-7 -2 Z', '#4a3f6e', '') + p('M19 112 h52 l-1.6 12 h-48.8 Z', '#ff5f8f') +
    p('M6 92 q39 -10 78 0 q0 12 -39 12 q-39 0 -39 -12 Z', '#2b2440') + c(20, 93, 7, '#f6f3ec') + c(70, 93, 7, '#f6f3ec') +
    s('M80 40 v14 M73 47 h14 M8 34 v10 M3 39 h10', '#ffc94a', 3.2));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, path = d.path, rect = d.rect, circle = d.circle, times = d.times;
      var bunting = times(20, function (i) { var x = i * 42 - 8, y = 34 + Math.sin(i / 3) * 12; return path('M' + x + ' ' + y + ' h30 l-15 26 Z', mix(['gold', 'line', 'fg'][i % 3], i % 3 === 2 ? 28 : 55, 'bg')); });
      var wheel = circle(668, 214, 100, 'fill="none" style="stroke:color-mix(in srgb, var(--line) 85%, var(--bg));stroke-width:8"') +
        times(10, function (i) { var a = i * Math.PI / 5, x = 668 + Math.cos(a) * 100, y = 214 + Math.sin(a) * 100; return path('M668 214 L' + x + ' ' + y, 'style="stroke:color-mix(in srgb, var(--line) 70%, var(--bg));stroke-width:4"') + circle(x, y, 13, mix(i % 2 ? 'gold' : 'line', 55, 'bg')); }) +
        circle(668, 214, 14, mix('gold', 55, 'bg')) + path('M668 214 L622 340 H714 Z', 'fill="none" style="stroke:color-mix(in srgb, var(--line) 85%, var(--bg));stroke-width:7"');
      var tent = path('M20 340 V214 L122 138 L224 214 V340 Z', mix('panel', 85, 'bg')) + times(4, function (i) { return path('M122 138 L' + (28 + i * 56) + ' 214 V340 h28 V214 Z', mix('gold', 24, 'bg')); }) + path('M122 138 V112 l30 9 l-30 9', mix('gold', 60, 'bg'));
      return bunting + tent + wheel;
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times, circle = d.circle;
      return rect(0, 334, 812, 41, mix('panel', 90, 'bg')) + times(22, function (i) { return circle(i * 38 + 12, 334, 5, mix('gold', 65, 'bg')) + circle(i * 38 + 12, 334, 13, 'fill="url(#ka-light)"'); });
    },
  };
})();
