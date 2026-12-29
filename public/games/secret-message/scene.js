/* Secret Message: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M34 112 L30 134 M56 112 L60 134', '#14111c', 9) + s('M34 112 L30 134 M56 112 L60 134', '#f6f3ec', 4) + p('M20 132 h15 v9 h-18 Z', '#3a3a52') + p('M55 132 h15 l3 9 h-18 Z', '#3a3a52') +
    p('M10 52 h70 v62 h-70 Z', '#f2e3b8') + p('M10 52 L45 86 L80 52 Z', '#fff2cc') + s('M12 112 L38 80 M78 112 L52 80', '#c9b37a', 2) + c(45, 104, 8, '#e0524a') +
    p('M24 40 q0 -26 21 -26 q21 0 21 26 Z', '#4a4466') + p('M24 34 h42 v8 h-42 Z', '#e0524a') + p('M6 42 q39 -10 78 0 v8 q-39 -8 -78 0 Z', '#4a4466') +
    p('M22 60 h20 q-1 16 -10 16 q-10 0 -10 -16 Z', '#1d1a2b') + p('M48 60 h20 q0 16 -10 16 q-9 0 -10 -16 Z', '#1d1a2b') + s('M42 63 h6', '#14111c', 3) + s('M27 65 l5 -2 M53 65 l5 -2', '#fff', 2.4) +
    s('M36 90 q10 6 18 -2', '#14111c', 3));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, rect = d.rect, path = d.path, circle = d.circle;
      var houses = [[0, 190, 120], [126, 150, 96], [228, 214, 110], [500, 200, 100], [606, 140, 110], [722, 184, 90]].map(function (h) {
        return rect(h[0], h[1], h[2], 340 - h[1], mix('panel', 65, 'bg')) + path('M' + (h[0] - 6) + ' ' + h[1] + ' L' + (h[0] + h[2] / 2) + ' ' + (h[1] - 30) + ' L' + (h[0] + h[2] + 6) + ' ' + h[1] + ' Z', mix('line', 45, 'bg')) +
          rect(h[0] + 18, h[1] + 22, 16, 20, mix('gold', 45, 'bg')) + rect(h[0] + h[2] - 34, h[1] + 58, 16, 20, mix('gold', 30, 'bg'));
      }).join('');
      var lamp = function (x) { return rect(x - 4, 130, 8, 200, mix('line', 80, 'bg')) + circle(x, 124, 46, 'fill="url(#ka-light)"') + circle(x, 124, 12, mix('gold', 75, 'bg')); };
      return houses + lamp(368) + lamp(466);
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 334, 812, 41, mix('panel', 90, 'bg')) + times(14, function (i) { return rect(i * 62 + 8, 352, 36, 5, mix('fg', 24, 'bg'), ' rx="2"'); });
    },
  };
})();
