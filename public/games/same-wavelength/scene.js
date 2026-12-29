/* Same Wavelength: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M32 116 L28 134 M58 116 L62 134', '#14111c', 9) + s('M32 116 L28 134 M58 116 L62 134', '#f6f3ec', 4) + p('M17 132 h15 v9 h-17 Z', '#ffc94a') + p('M58 132 h15 l2 9 h-17 Z', '#ffc94a') +
    p('M24 14 h9 v38 h-9 Z', '#4a5064') + c(28, 13, 6, '#ff6b5e') + p('M18 48 q0 -8 8 -8 h38 q8 0 8 8 v62 q0 8 -8 8 h-38 q-8 0 -8 -8 Z', '#3fa9f5') +
    p('M22 48 q1 -4 6 -4 h8 q-8 4 -8 12 v50 h-6 Z', '#8fd0ff', '') + p('M26 50 h38 v30 h-38 Z', '#d8f7e8') + eye(36, 62, 7) + eye(54, 62, 7) + s('M37 73 q8 7 16 0', '#14111c', 2.6) +
    s('M28 90 h34 M28 98 h34 M28 106 h34', '#14111c', 3.4) + p('M66 38 h8 v8 h-8 Z', '#ffc94a') +
    s('M76 58 q8 10 0 22 M83 50 q14 18 0 38', '#ffc94a', 3.2));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, path = d.path, circle = d.circle, rect = d.rect, times = d.times;
      var arc = function (x, y) { return times(4, function (i) { return circle(x, y, 34 + i * 34, 'fill="none" style="stroke:color-mix(in srgb, var(--line) ' + (75 - i * 14) + '%, var(--bg));stroke-width:5"'); }); };
      var mast = function (x, y) { return path('M' + x + ' ' + y + ' L' + (x - 34) + ' 340 M' + x + ' ' + y + ' L' + (x + 34) + ' 340 M' + (x - 14) + ' ' + (y + 90) + ' H' + (x + 14) + ' M' + (x - 25) + ' ' + (y + 150) + ' H' + (x + 25), 'fill="none" style="stroke:color-mix(in srgb, var(--fg) 26%, var(--bg));stroke-width:6"') + circle(x, y, 9, mix('gold', 70, 'bg')); };
      var wave = path('M0 250 q51 -60 102 0 t102 0 t102 0 t102 0 t102 0 t102 0 t102 0 t102 0', 'fill="none" style="stroke:color-mix(in srgb, var(--gold) 30%, var(--bg));stroke-width:5"');
      return arc(108, 140) + arc(704, 140) + wave + mast(108, 140) + mast(704, 140);
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 340, 812, 35, mix('panel', 90, 'bg')) + times(41, function (i) { var h = 6 + ((i * 7) % 5) * 5; return rect(i * 20 + 4, 368 - h, 9, h, mix(i % 3 ? 'line' : 'gold', 60, 'bg'), ' rx="2"'); });
    },
  };
})();
