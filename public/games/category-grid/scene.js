/* Scattergories: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  window.KaPlace = {
      mid: function (d) {
        var mix = d.mix;
        var rect = d.rect;
        var path = d.path;
        var hills = path('M0 300 Q110 214 232 292 T470 280 T690 262 T812 286 V375 H0 Z', mix('panel', 55, 'bg'));
        var letters = [['A', 40, 262, -9], ['Q', 104, 280, 7], ['M', 712, 246, 8], ['Z', 770, 272, -7], ['K', 650, 280, -4]].map(function (b) {
          return '<g transform="translate(' + b[1] + ' ' + b[2] + ') rotate(' + b[3] + ')">' +
            rect(-24, -24, 48, 48, mix('line', 75, 'bg'), ' rx="8"') + rect(-24, -24, 48, 8, mix('fg', 22, 'line'), ' rx="4"') +
            rect(-24, 16, 48, 8, mix('bg', 45, 'line'), ' rx="4"') +
            '<text y="11" text-anchor="middle" font-size="30" font-weight="800" ' + mix('gold', 55, 'line') + '>' + b[0] + '</text></g>';
        }).join('');
        return hills + letters;
      },
      near: function (d) {
        var mix = d.mix;
        var times = d.times;
        var path = d.path;
        return path('M0 340 Q150 312 300 338 T600 334 T812 330 V375 H0 Z', mix('panel', 90, 'bg')) +
          times(30, function (i) { var x = (i * 29 + 6) % 812, y = 348 + (i * 11) % 24; return path('M' + x + ' ' + y + ' l3 -11 l3 11 l4 -8 l1 8 Z', mix('line', 80, 'gold')); });
      },
    hero: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 150"><ellipse cx="45" cy="142" rx="27" ry="5" fill="#000" opacity=".35"/><path d="M24 34 H66 V112 L45 138 L24 112 Z" fill="#ffc53d" stroke="#111" stroke-width="3" stroke-linejoin="round"/><path d="M27 37 H36 V111 H27 Z" fill="#ffe08a"/><path d="M55 37 H63 V111 H55 Z" fill="#c98a10"/><path d="M24 112 L45 138 L66 112 Q59 119 52 112 Q45 119 38 112 Q31 119 24 112 Z" fill="#f0d3a4" stroke="#111" stroke-width="3" stroke-linejoin="round"/><path d="M37 128 L45 138 L53 128 Q45 132 37 128 Z" fill="#222"/><path d="M24 34 V22 Q24 8 45 8 Q66 8 66 22 V34 Z" fill="#ff8fa3" stroke="#111" stroke-width="3" stroke-linejoin="round"/><path d="M30 20 Q34 12 46 12" stroke="#ffc7d0" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M22 32 H68 V46 H22 Z" fill="#c9ced8" stroke="#111" stroke-width="3" stroke-linejoin="round"/><path d="M25 36 H65 M25 42 H65" stroke="#7d8494" stroke-width="2"/><circle cx="36" cy="66" r="9" fill="#fff" stroke="#111" stroke-width="2.5"/><circle cx="55" cy="66" r="9" fill="#fff" stroke="#111" stroke-width="2.5"/><circle cx="38" cy="67" r="4.5" fill="#111"/><circle cx="57" cy="67" r="4.5" fill="#111"/><circle cx="39.5" cy="65" r="1.6" fill="#fff"/><circle cx="58.5" cy="65" r="1.6" fill="#fff"/><path d="M35 83 Q45 96 56 83 Z" fill="#7a2430" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/><circle cx="30" cy="82" r="4" fill="#ff8a70" opacity=".8"/><circle cx="61" cy="82" r="4" fill="#ff8a70" opacity=".8"/></svg>',
  };
})();
