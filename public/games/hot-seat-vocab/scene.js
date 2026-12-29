/* Hot Seat Vocab: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    p('M14 136 q-10 -30 8 -44 q-2 18 10 20 q-8 -34 16 -54 q-2 26 14 34 q12 -8 8 -22 q22 24 14 66 Z', '#ff9a2e') +
    p('M26 136 q-6 -20 8 -30 q0 14 10 14 q0 -22 12 -30 q0 18 10 26 q8 8 4 20 Z', '#ffd45a', '') +
    p('M18 128 h10 l-2 14 h-6 Z', '#6b4a24') + p('M62 128 h10 l-2 14 h-6 Z', '#6b4a24') +
    p('M16 74 q0 -34 29 -34 q29 0 29 34 V108 H16 Z', '#c8323c') + p('M22 74 q2 -26 20 -28 q-12 8 -12 30 V100 H22 Z', '#ee5a5a', '') +
    p('M6 96 q0 -12 11 -12 q11 0 11 12 V128 H8 Z', '#a8222e') + p('M62 96 q0 -12 11 -12 q11 0 11 12 L82 128 H62 Z', '#a8222e') +
    p('M26 108 H64 V130 H26 Z', '#e04048') + s('M30 112 H60', '#ff8a8a', 3) +
    c(31, 57, 2.6, '#ffc94a') + c(59, 57, 2.6, '#ffc94a') + c(45, 48, 2.6, '#ffc94a') +
    eye(36, 72, 8) + eye(55, 72, 8) + p('M37 90 q9 -7 18 0 q-9 9 -18 0 Z', '#4a0f16') +
    p('M74 50 q8 11 0 15 q-8 -4 0 -15 Z', '#8fd8ff') + p('M13 62 q6 9 0 12 q-6 -3 0 -12 Z', '#8fd8ff'));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, times = d.times, path = d.path, circle = d.circle, rect = d.rect;
      var cone = path('M340 0 L170 330 H642 L472 0 Z', 'style="fill:var(--gold);opacity:.07"');
      var folds = function (x0, dir) {
        return times(5, function (i) {
          var x = x0 + dir * i * 30;
          return path('M' + x + ' 0 h' + dir * 32 + ' q' + -dir * 10 + ' 170 ' + dir * 4 + ' 330 h' + -dir * 34 + ' Z', mix(i % 2 ? 'line' : 'panel', i % 2 ? 60 : 85, 'bg'));
        });
      };
      var valance = times(12, function (i) { return circle(i * 74 + 20, 2, 42, mix('line', 75, 'bg')); });
      var ropes = [150, 662].map(function (x) { return rect(x - 5, 150, 10, 40, mix('gold', 55, 'bg'), ' rx="4"') + circle(x, 196, 10, mix('gold', 65, 'bg')); });
      return cone + folds(0, 1) + folds(812, -1) + valance + ropes.join('');
    },
    near: function (d) {
      var mix = d.mix, times = d.times, rect = d.rect, circle = d.circle;
      var floor = rect(0, 318, 812, 57, mix('panel', 75, 'bg')) + times(9, function (i) { return rect(i * 96, 318, 3, 57, mix('line', 55, 'bg')); }) + rect(0, 316, 812, 4, mix('gold', 35, 'bg'));
      var lamps = times(13, function (i) { var x = i * 66 + 10; return circle(x, 356, 13, 'fill="url(#ka-light)"') + circle(x, 362, 5, mix('gold', 70, 'fg')); });
      return floor + lamps;
    },
  };
})();
