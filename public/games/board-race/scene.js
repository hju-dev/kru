/* Board Race: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M36 112 L26 126 L12 124 M54 112 L62 128 L60 138', '#14111c', 9) + s('M36 112 L26 126 L12 124 M54 112 L62 128 L60 138', '#f6f3ec', 4) +
    p('M8 118 q10 -3 12 9 l-12 2 Z', '#4cc9f0') + p('M54 134 h16 q4 8 -4 9 h-12 Z', '#4cc9f0') +
    s('M26 72 L10 60 L12 46', '#14111c', 8) + s('M64 70 L78 82 L84 68', '#14111c', 8) + c(12, 44, 6, '#f6f3ec') + c(84, 66, 6, '#f6f3ec') +
    p('M26 36 H64 V108 Q64 116 56 116 H34 Q26 116 26 108 Z', '#f0503c') + p('M30 40 H38 V111 H30 Z', '#ff8a70', '') + p('M54 40 H60 V111 H54 Z', '#b32a1c', '') +
    p('M26 92 H64 V104 H26 Z', '#f6f3ec') + p('M30 36 H60 V22 H30 Z', '#d8d4cc') + p('M36 22 L40 6 H52 L54 22 Z', '#f0503c') +
    eye(38, 58, 9) + eye(56, 58, 9) + s('M32 45 L44 48 M62 45 L50 48', '#14111c', 3) + p('M36 74 Q46 86 56 74 Z', '#6b1f26') +
    s('M2 90 H16 M0 102 H18 M6 114 H16', '#f6f3ec', 3));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, rect = d.rect, circle = d.circle;
      var board = rect(120, 58, 572, 222, mix('fg', 26, 'bg'), ' rx="10"') + rect(130, 68, 552, 196, mix('fg', 13, 'bg'), ' rx="6"');
      var writing = ['M166 110 q22 -18 44 0 t44 0 t44 0', 'M166 146 h150', 'M166 176 h96', 'M520 120 l26 30 l44 -54', 'M486 190 q40 -26 80 0 t78 -4'].map(function (path, i) {
        return '<path d="' + path + '" fill="none" style="stroke:color-mix(in srgb, var(--gold) ' + (i % 2 ? 40 : 28) + '%, var(--bg));stroke-width:5;stroke-linecap:round"/>';
      }).join('');
      var tray = rect(150, 280, 512, 9, mix('line', 90, 'bg'), ' rx="3"') + [200, 236, 272, 560].map(function (x, i) { return rect(x, 272, 28, 8, mix(i % 2 ? 'gold' : 'fg', 45, 'bg'), ' rx="3"'); }).join('');
      var magnets = [[148, 84], [662, 84], [662, 248], [148, 248]].map(function (m) { return circle(m[0], m[1], 6, mix('gold', 55, 'bg')); }).join('');
      return board + writing + tray + magnets;
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      var lanes = times(4, function (i) { return rect(0, 312 + i * 16, 812, 14, mix(i % 2 ? 'line' : 'panel', 70, 'bg')); });
      var dashes = times(14, function (i) { return rect(i * 60 + 10, 326, 30, 3, mix('fg', 35, 'bg')) + rect(i * 60 + 40, 358, 30, 3, mix('fg', 35, 'bg')); });
      var finish = times(10, function (i) { return rect(730 + (i % 2) * 12, 312 + Math.floor(i / 2) * 13, 12, 13, mix('fg', 60, 'bg')); });
      return lanes + dashes + finish;
    },
  };
})();
