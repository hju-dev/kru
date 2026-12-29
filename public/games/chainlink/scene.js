/* Chainlink: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M28 108 L24 134 M62 108 L66 134', '#14111c', 9) + s('M28 108 L24 134 M62 108 L66 134', '#f6f3ec', 4) + p('M13 132 h15 v9 h-17 Z', '#ff6b5e') + p('M62 132 h15 l2 9 h-17 Z', '#ff6b5e') +
    s('M31 62 m-22 0 a22 30 0 1 0 44 0 a22 30 0 1 0 -44 0', '#14111c', 15) + s('M31 62 m-22 0 a22 30 0 1 0 44 0 a22 30 0 1 0 -44 0', '#ffc94a', 10) +
    s('M59 86 m-22 0 a22 30 0 1 0 44 0 a22 30 0 1 0 -44 0', '#14111c', 15) + s('M59 86 m-22 0 a22 30 0 1 0 44 0 a22 30 0 1 0 -44 0', '#8fd0ff', 10) +
    s('M14 52 q3 -14 13 -18', '#fff', 3) +
    eye(22, 34, 8) + eye(42, 34, 8) + eye(50, 58, 8) + eye(70, 58, 8) + s('M26 46 q6 6 12 0 M54 70 q6 6 12 0', '#14111c', 2.6) +
    s('M80 30 l6 -8 M84 44 h6 M10 104 l-6 6', '#ffc94a', 3.2));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, times = d.times, path = d.path;
      var chain = function (x, n, tone) {
        return times(n, function (i) { var y = i * 30 - 10; return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + (i % 2 ? 6 : 14) + '" ry="21" fill="none" style="stroke:color-mix(in srgb, var(--' + tone + ') 55%, var(--bg));stroke-width:7"/>'; });
      };
      return chain(70, 7, 'line') + chain(160, 4, 'gold') + chain(650, 5, 'gold') + chain(742, 8, 'line') +
        path('M0 318 Q200 262 406 312 T812 296 V375 H0 Z', mix('panel', 65, 'bg'));
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 336, 812, 39, mix('panel', 90, 'bg')) + times(17, function (i) { return '<ellipse cx="' + (i * 50 + 6) + '" cy="354" rx="30" ry="9" fill="none" style="stroke:color-mix(in srgb, var(--line) 80%, var(--bg));stroke-width:5"/>'; });
    },
  };
})();
