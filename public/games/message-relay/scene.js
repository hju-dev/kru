/* Message Relay: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  var INK = 'stroke="#14111c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function p(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function c(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more === undefined ? INK : more) + '/>'; }
  function s(d, color, w) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function eye(x, y, r) { return c(x, y, r, '#fff') + c(x + 1.5, y + 1, r * 0.55, '#14111c', '') + c(x + 3, y - 1, r * 0.22, '#fff', ''); }
  function figure(box, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '"><ellipse cx="45" cy="142" rx="30" ry="5" fill="#000" opacity=".35"/>' + body + '</svg>'; }

  var hero = figure('0 0 90 150',
    s('M34 104 L18 118 L4 112 M56 104 L68 120 L64 136', '#14111c', 9) + s('M34 104 L18 118 L4 112 M56 104 L68 120 L64 136', '#f6f3ec', 4) + p('M0 104 q12 -4 10 12 l-10 -2 Z', '#3fa9f5') + p('M58 132 h16 q5 8 -4 9 h-13 Z', '#3fa9f5') +
    s('M18 74 L4 64 M72 74 L86 88', '#14111c', 8) + s('M18 74 L4 64 M72 74 L86 88', '#f6f3ec', 3.6) + c(3, 61, 6, '#f6f3ec') +
    p('M14 50 h62 v58 h-62 Z', '#f6f3ec') + p('M14 50 L45 74 L76 50 Z', '#dfe3ee') + eye(32, 82, 8) + eye(58, 82, 8) + p('M34 94 q11 11 22 0 Z', '#7a2430') +
    p('M22 50 q0 -24 23 -24 q23 0 23 24 Z', '#e0524a') + p('M62 44 h22 v8 h-22 Z', '#e0524a') + c(45, 38, 6, '#ffc94a') +
    p('M78 90 h12 v18 h-12 Z', '#ffc94a') + s('M0 86 h10 M0 96 h7', '#ffc94a', 3));

  window.KaPlace = {
    hero: hero,
    mid: function (d) {
      var mix = d.mix, path = d.path, rect = d.rect, times = d.times;
      var hills = path('M0 300 Q160 230 330 292 T660 280 T812 262 V375 H0 Z', mix('panel', 60, 'bg'));
      var trail = path('M40 250 C180 60 300 250 420 130 S660 60 770 150', 'fill="none" style="stroke:color-mix(in srgb, var(--fg) 30%, var(--bg));stroke-width:5;stroke-dasharray:12 14;stroke-linecap:round"');
      var plane = function (x, y, a, k) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + a + ') scale(' + k + ')">' + path('M-44 4 L44 -24 L8 30 L-2 12 Z', mix('fg', 34, 'bg')) + path('M-2 12 L44 -24 L-14 2 Z', mix('line', 85, 'bg')) + '</g>'; };
      var poles = times(5, function (i) { var x = 70 + i * 168; return rect(x, 214, 8, 122, mix('line', 65, 'bg')) + rect(x - 24, 224, 56, 7, mix('line', 65, 'bg')); }) + path('M46 224 Q130 250 214 224 T382 224 T550 224 T718 224 T812 230', 'fill="none" style="stroke:color-mix(in srgb, var(--line) 80%, var(--bg));stroke-width:3"');
      return hills + poles + trail + plane(116, 138, -8, 1.2) + plane(704, 110, 12, 1);
    },
    near: function (d) {
      var mix = d.mix, rect = d.rect, times = d.times;
      return rect(0, 336, 812, 39, mix('panel', 90, 'bg')) + rect(0, 334, 812, 4, mix('line', 80, 'bg')) + times(12, function (i) { return rect(i * 70 + 10, 342, 2, 33, mix('line', 50, 'bg')); });
    },
  };
})();
