/* Let Me Explain: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M32 100 L28 134 M58 100 L62 134', '#14111c', 9) + s('M32 100 L28 134 M58 100 L62 134', '#f6f3ec', 4) + p('M17 132 h15 v9 h-17 Z', '#ff6b5e') + p('M58 132 h15 l2 9 h-17 Z', '#ff6b5e') +
    s('M12 72 L2 88 M78 70 L88 50', '#14111c', 8) + s('M12 72 L2 88 M78 70 L88 50', '#f6f3ec', 3.6) + c(2, 90, 6, '#f6f3ec') + c(88, 47, 6, '#f6f3ec') +
    p('M10 26 h70 v76 h-70 Z', '#f6f3ec') + p('M6 20 h78 v9 h-78 Z', '#8a5ad0') + s('M18 40 h26 M18 48 h18', '#8d93a3', 3) + p('M54 44 h6 v14 h-6 Z M63 36 h6 v22 h-6 Z M45 50 h6 v8 h-6 Z', '#2ec4b6', '') +
    eye(33, 70, 8) + eye(57, 70, 8) + p('M33 86 q12 12 24 0 Z', '#7a2430'));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, rect = d.rect, path = d.path, circle = d.circle, times = d.times;
      var screen = rect(236, 60, 340, 190, mix('fg', 14, 'bg'), ' rx="12"') + rect(268, 92, 150, 14, mix('fg', 26, 'bg'), ' rx="6"') + times(3, function (i) { return rect(268, 130 + i * 30, 200 - i * 30, 9, mix('fg', 24, 'bg'), ' rx="4"'); }) + circle(516, 162, 38, mix('gold', 30, 'bg'));
      var spot = path('M40 0 h70 l90 330 h-220 Z', 'fill="url(#ka-light)"') + path('M702 0 h70 l60 330 h-220 Z', 'fill="url(#ka-light)"');
      var heads = times(10, function (i) { var x = i * 88 + 14; return circle(x, 306, 24, mix('panel', 65, 'bg')) + path('M' + (x - 40) + ' 375 q0 -46 40 -46 q40 0 40 46 Z', mix('panel', 65, 'bg')); });
      return spot + screen + heads;
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect;
      return rect(0, 362, 812, 13, mix('panel', 90, 'bg'));
    },
  };
})();
