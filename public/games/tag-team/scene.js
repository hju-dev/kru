/* Tag-Team Talk: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M45 104 V132', '#14111c', 12) + s('M45 104 V132', '#8d93a3', 6) + p('M22 132 h46 v8 h-46 Z', '#4a5064') +
    s('M24 74 q-16 2 -18 -16 M66 74 q18 4 18 20', '#14111c', 8) + s('M24 74 q-16 2 -18 -16 M66 74 q18 4 18 20', '#f6f3ec', 3.6) + c(6, 56, 6, '#f6f3ec') + c(84, 96, 6, '#f6f3ec') +
    p('M28 84 h34 l-7 24 h-20 Z', '#2ec4b6') + p('M32 87 h8 l-1 18 h-3 Z', '#7fe9df', '') +
    p('M20 52 q0 -36 25 -36 q25 0 25 36 q0 34 -25 34 q-25 0 -25 -34 Z', '#c9ced8') + p('M26 50 q1 -26 17 -29 q-10 10 -10 30 v22 q-6 -7 -7 -23 Z', '#f0f3f8', '') +
    s('M24 36 H66 M21 50 H69 M22 66 H68 M34 20 V84 M56 20 V84', '#8d93a3', 1.6) + p('M19 74 h52 v12 h-52 Z', '#ffc94a') +
    eye(35, 46, 9) + eye(56, 46, 9) + p('M35 60 q10 18 22 0 Z', '#7a2430') + p('M41 68 q5 -4 10 0 q-5 6 -10 0 Z', '#ff7a8a', '') +
    s('M76 30 v-16 l10 -3 v15', '#ffc94a', 3.4) + c(73, 31, 4, '#ffc94a', '') + c(83, 27, 4, '#ffc94a', ''));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, path = d.path, circle = d.circle, rect = d.rect;
      var bubble = function (x, y, w, h, tone, dir) {
        return rect(x, y, w, h, mix(tone, 30, 'bg'), ' rx="22"') + path('M' + (x + w / 2) + ' ' + (y + h - 2) + ' l' + dir * 34 + ' 30 l' + dir * -8 + ' -32 Z', mix(tone, 30, 'bg')) +
          [0, 1, 2].map(function (i) { return circle(x + w / 2 - 24 + i * 24, y + h / 2, 7, mix('fg', 35, 'bg')); }).join('');
      };
      return bubble(56, 90, 170, 86, 'gold', 1) + bubble(588, 130, 160, 78, 'line', -1) + bubble(300, 40, 130, 64, 'line', 1);
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times, circle = d.circle;
      return rect(0, 326, 812, 49, mix('panel', 85, 'bg')) + rect(0, 322, 812, 6, mix('gold', 40, 'bg')) +
        times(14, function (i) { return circle(i * 62 + 20, 348, 4, mix('gold', 60, 'fg')) + circle(i * 62 + 20, 348, 14, 'fill="url(#ka-light)"'); });
    },
  };
})();
