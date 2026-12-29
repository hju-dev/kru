/* Team Builder & Scoreboard: its scene and character for the art layer (games/shared/kru-art.js). Paint only. */
(function () {
  'use strict';
  function trophy(d, x, y) {
    var path = d.path, inked = d.inked, contact = d.contact;
    var handle = 'M-26 -30 C-52 -32 -46 4 -18 6 M26 -30 C52 -32 46 4 18 6';
    return '<g transform="translate(' + x + ' ' + y + ')">' + contact(0, 62, 36) +
      '<path d="' + handle + '" fill="none" stroke="#000" stroke-width="10" opacity=".5"/><path d="' + handle + '" fill="none" style="stroke:var(--gold);stroke-width:5"/>' +
      path('M-30 -40 H30 C30 -6 18 16 0 18 C-18 16 -30 -6 -30 -40 Z', inked('gold', 100, '#000')) +
      path('M-24 -36 H-6 C-10 -16 -8 0 -2 12 C-16 6 -24 -14 -24 -36 Z', 'style="fill:color-mix(in srgb, var(--gold) 55%, #fff)"') +
      path('M14 -36 H24 C24 -12 16 6 4 14 C14 -2 16 -18 14 -36 Z', 'style="fill:color-mix(in srgb, var(--gold) 65%, #000)"') +
      path('M0 -28 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1 Z', inked('gold', 45, '#fff')) +
      path('M-7 18 H7 L10 38 H-10 Z', inked('gold', 80, '#000')) + path('M-24 38 H24 L28 60 H-28 Z', inked('line', 90, '#000')) +
      path('M-14 45 H14 V53 H-14 Z', inked('gold', 75, '#fff')) + '</g>';
  }
  function ball(d, x, y) {
    var path = d.path, circle = d.circle, inked = d.inked, contact = d.contact;
    return '<g transform="translate(' + x + ' ' + y + ')">' + contact(0, 24, 24) + circle(0, 0, 23, inked('fg', 92, '#000')) +
      path('M6 -20 A23 23 0 0 1 -12 19 C8 22 24 4 6 -20 Z', 'style="fill:#000;opacity:.22"') +
      path('M0 -9 L9 -2 L5 9 L-5 9 L-9 -2 Z', 'style="fill:#1a1822"') +
      path('M0 -9 V-22 M9 -2 L21 -8 M5 9 L13 19 M-5 9 L-13 19 M-9 -2 L-21 -8', 'fill="none" style="stroke:#1a1822;stroke-width:2"') +
      circle(-9, -12, 4, 'fill="#fff" opacity=".9"') + '</g>';
  }

  window.KaPlace = {
      mid: function (d) {
        var mix = d.mix;
        var times = d.times;
        var rect = d.rect;
        var circle = d.circle;
        var path = d.path;
        var lamps = [70, 742].map(function (x) {
          return rect(x - 3, 70, 6, 250, mix('line', 70, 'bg')) + rect(x - 28, 48, 56, 30, mix('line', 85, 'bg'), ' rx="6"') +
            times(8, function (i) { return circle(x - 18 + (i % 4) * 12, 57 + Math.floor(i / 4) * 12, 4, mix('gold', 60, 'fg')); }) +
            circle(x, 63, 70, 'fill="url(#ka-light)"');
        }).join('');
        var stands = times(4, function (row) {
          var y = 262 + row * 17;
          return rect(0, y, 812, 17, mix(row % 2 ? 'panel' : 'line', 45, 'bg')) +
            times(48, function (i) { // a fan: shoulders, head, and a light on the top left
              var x = i * 17 + (row % 2) * 8 + 4, shirt = (i * 7 + row) % 9 ? 'line' : 'gold';
              return path('M' + (x - 7) + ' ' + (y + 17) + ' q0 -10 7 -10 q7 0 7 10 Z', mix(shirt, 62, 'bg')) +
                circle(x, y + 3, 4.2, mix(shirt, 75, 'bg')) + circle(x - 1.4, y + 1.6, 1.4, mix('fg', 35, 'line'));
            });
        });
        return stands + lamps;
      },
      near: function (d) {
        var mix = d.mix;
        var times = d.times;
        var rect = d.rect;
        var path = d.path;
        return rect(0, 330, 812, 45, mix('panel', 80, 'bg')) + times(12, function (i) { return path('M' + (i * 72) + ' 330 h36 l-14 45 h-36 Z', mix('line', 35, 'panel')); }) +
          rect(0, 329, 812, 3, mix('fg', 40, 'bg')) + path('M336 375 Q406 332 476 375', 'fill="none" style="stroke:color-mix(in srgb, var(--fg) 30%, var(--bg));stroke-width:3"') + trophy(d, 716, 288) + ball(d, 658, 340);
      },
  };
})();
