/* Relic Raiders drawings: original inline SVG, no image files, so it all works offline. */
(function () {
  'use strict';
  var INK = '#1b160d';
  function svg(box, body, cls) { return '<svg class="' + (cls || 'art') + '" viewBox="' + box + '" aria-hidden="true">' + body + '</svg>'; }
  var line = ' stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';

  /** A lighter (t > 0) or darker (t < 0) tone of a #rrggbb color: every object is drawn in base, light and shadow. */
  function tone(hex, t) {
    var to = t > 0 ? 255 : 0, a = Math.abs(t);
    return '#' + [1, 3, 5].map(function (i) {
      var v = parseInt(hex.substr(i, 2), 16);
      return ('0' + Math.round(v + (to - v) * a).toString(16)).slice(-2);
    }).join('');
  }
  function path(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '"' + (more || '') + '/>'; }
  function circle(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"' + (more || '') + '/>'; }
  function stroke(d, color, w, more) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (more || '') + '/>'; }
  /** The soft contact shadow an object stands on. */
  function shadow(x, y, rx, ry) {
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="#000" opacity=".22"/>' +
      '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx * 0.68 + '" ry="' + ry * 0.62 + '" fill="#000" opacity=".22"/>';
  }
  function times(n, fn) { var out = ''; for (var i = 0; i < n; i++) out += fn(i); return out; }

  // each relic's emblem, drawn inside 64 x 64
  var SYMBOLS = {
    sun: function (c) {
      var lo = tone(c, -0.35), hi = tone(c, 0.55);
      return times(8, function (i) { return path('M32 5 L35.5 17 L28.5 17 Z', lo, line + ' transform="rotate(' + (i * 45 + 22.5) + ' 32 32)"'); }) +
        times(8, function (i) {
          return '<g transform="rotate(' + i * 45 + ' 32 32)">' + path('M32 2 L38.5 17 L25.5 17 Z', c, line) + stroke('M32 6 V15', hi, 2) + '</g>';
        }) +
        circle(32, 32, 16, lo, line) + circle(32, 32, 13, c) + circle(32, 32, 9, 'none', ' stroke="' + lo + '" stroke-width="1.6" stroke-dasharray="2.4 2.3"') +
        circle(32, 32, 5.5, hi, ' stroke="' + lo + '" stroke-width="1.6"') + stroke('M23 27 Q32 18 41 27', hi, 2.4) + stroke('M23 38 Q32 46 41 38', lo, 2.4);
    },
    serpent: function (c) {
      var lo = tone(c, -0.45), hi = tone(c, 0.55), body = 'M14 54 C4 40 26 38 34 36 C48 33 46 22 34 22 C22 22 20 10 34 9';
      return stroke(body, INK, 15) + stroke(body, lo, 10) + stroke(body, c, 7) +
        stroke(body, lo, 7, ' stroke-dasharray="1.6 4.4"') + stroke(body, hi, 2, ' transform="translate(0 -2)"') +
        path('M31 9 C33 0 50 0 54 9 C55 14 49 19 41 18 C34 18 30 14 31 9 Z', c, line) + stroke('M36 6 Q42 2 49 6', hi, 2) + stroke('M36 14 Q43 17 49 13', lo, 2) +
        circle(45, 9, 3.6, '#ffe27a', ' stroke="' + INK + '" stroke-width="1.6"') + '<ellipse cx="45" cy="9" rx="1.1" ry="2.6" fill="' + INK + '"/>' +
        circle(52, 10, 0.9, INK) + stroke('M54 12 L60 15 L64 13 M60 15 L62 19', '#ff6b5e', 2.2);
    },
    moon: function (c) { // a full moon with craters, shaded in whole rings: never a crescent, not even a shadow shaped like one
      var lo = tone(c, -0.35), hi = tone(c, 0.6), rim = ' stroke="' + tone(c, -0.5) + '" stroke-width="1.6"';
      var craters = [[23, 23, 6], [40, 37, 8], [24, 43, 4.5], [42, 20, 3.4]].map(function (k) {
        return circle(k[0], k[1], k[2] + 1.4, hi) + circle(k[0], k[1], k[2], lo, rim) + circle(k[0], k[1], k[2] * 0.45, tone(c, -0.2));
      }).join('');
      return circle(32, 32, 27, 'none', ' stroke="' + hi + '" stroke-width="1.6" opacity=".55"') + circle(32, 32, 23, c, line) +
        circle(32, 32, 19.5, 'none', ' stroke="' + hi + '" stroke-width="2"') + craters +
        [[33, 14, 1.4], [15, 33, 1.8], [52, 27, 1.2], [33, 50, 1.6], [31, 30, 1.1]].map(function (k) { return circle(k[0], k[1], k[2], lo); }).join('');
    },
    eagle: function (c) {
      var lo = tone(c, -0.42), hi = tone(c, 0.45);
      return path('M32 22 C24 10 10 8 3 12 C6 16 8 17 11 18 C8 20 7 21 6 23 C10 24 12 24 15 24 C13 27 13 28 12 30 C18 31 23 31 27 34 L24 54 L32 49 L40 54 L37 34 C41 31 46 31 52 30 C51 28 51 27 49 24 C52 24 54 24 58 23 C57 21 56 20 53 18 C56 17 58 16 61 12 C54 8 40 10 32 22 Z', c, line) +
        stroke('M8 13 C18 11 26 15 31 23 M56 13 C46 11 38 15 33 23', hi, 2.4) +
        stroke('M13 18 C19 18 24 21 28 26 M17 24 C21 25 24 27 27 30 M51 18 C45 18 40 21 36 26 M47 24 C43 25 40 27 37 30', lo, 2) +
        path('M28 34 L36 34 L37 44 L27 44 Z', lo) + stroke('M29 42 L27 51 M32 41 V47 M35 42 L37 51', INK, 1.6) +
        stroke('M27 45 l-4 4 m4 -4 l1 5 M37 45 l4 4 m-4 -4 l-1 5', '#ffc94a', 2.2) +
        circle(32, 21, 8.5, '#f6f3ec', line) + stroke('M26 19 Q32 13 38 19', '#ffffff', 2) +
        circle(28.6, 20, 1.9, INK) + circle(35.4, 20, 1.9, INK) + stroke('M26 16.5 L30.5 18.2 M38 16.5 L33.5 18.2', INK, 1.6) +
        path('M28.5 23.5 L35.5 23.5 L32 31 Z', '#ffc94a', line) + stroke('M30.5 25 L32 28', '#fff3b0', 1.4);
    },
    star: function (c) {
      var pts = [[32, 4], [40, 23], [61, 25], [45, 39], [50, 59], [32, 48], [14, 59], [19, 39], [3, 25], [24, 23]];
      var facets = times(5, function (i) {
        var tip = pts[i * 2], left = pts[(i * 2 + 9) % 10], right = pts[i * 2 + 1];
        return path('M32 34 L' + left + ' L' + tip + ' Z', tone(c, 0.35)) + path('M32 34 L' + tip + ' L' + right + ' Z', tone(c, -0.25));
      });
      return facets + path('M' + pts.join(' L') + ' Z', 'none', line) + circle(32, 34, 8, '#ffc94a', line) + circle(32, 34, 5, '#f6f3ec') +
        circle(30, 32, 1.8, '#ffffff') + times(5, function (i) { return circle(32, 13, 1.5, '#ffffff', ' transform="rotate(' + i * 72 + ' 32 34)"'); });
    },
  };
  function symbol(relic) { return svg('0 0 64 64', shadow(32, 60, 21, 3.6) + SYMBOLS[relic.symbol](relic.color)); }

  /** A stone tile with the owner's emblem and the piece number. */
  function tile(relic, n) {
    return svg('0 0 100 100',
      shadow(50, 96, 46, 4) +
      path('M10 4 H90 L96 12 V86 L88 93 H12 L4 86 V12 Z', '#a8956f', line) +
      path('M10 4 H90 L96 12 L86 14 H14 L4 12 Z', '#e4d7b6') + path('M4 86 L14 84 H86 L96 86 L88 93 H12 Z', '#7d6c4c') +
      path('M14 14 H86 V84 H14 Z', '#d8c9a6', ' stroke="' + INK + '" stroke-width="2"') +
      path('M17 17 H83 V81 H17 Z', 'none', ' stroke="' + relic.color + '" stroke-width="4"') +
      speckles(n * 7) + stroke('M14 62 l9 4 l3 8 M86 30 l-8 5 l-2 7', '#8f7c58', 1.6) +
      circle(21, 21, 2.6, '#ffc94a', ' stroke="' + INK + '" stroke-width="1.4"') + circle(79, 21, 2.6, '#ffc94a', ' stroke="' + INK + '" stroke-width="1.4"') +
      '<g transform="translate(21 18) scale(.9)">' + SYMBOLS[relic.symbol](relic.color) + '</g>' +
      circle(76, 76, 17, INK, ' stroke="#ffc94a" stroke-width="2.4"') + '<text x="76" y="85" text-anchor="middle" font-size="26" font-weight="800" fill="#f6f3ec">' + n + '</text>');
  }

  var GOLD = '#ffc94a', GOLD_LO = '#9c6b10', GOLD_HI = '#fff0a0';
  function rivet(x, y) { return circle(x, y, 2.6, GOLD_HI, ' stroke="' + INK + '" stroke-width="1.6"'); }
  function jewel(x, y, c) {
    return path('M' + x + ' ' + (y - 7) + ' l7 7 -7 7 -7 -7 Z', c, ' stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"') +
      path('M' + x + ' ' + (y - 5) + ' l4.5 5 h-9 Z', tone(c, 0.55));
  }
  function disc(x, y) { // a coin lying in the treasure
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="11" ry="6" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="1.8"/>' +
      '<ellipse cx="' + x + '" cy="' + (y - 0.8) + '" rx="6.5" ry="3" fill="none" stroke="' + GOLD_LO + '" stroke-width="1.4"/>';
  }
  function chest(open) {
    var wood = '#8a5a2b', woodLo = '#5c3a19', woodHi = '#b9813f';
    var body = shadow(70, 104, 66, 6) +
      path('M14 58 H126 V104 H14 Z', wood, line) + path('M14 58 H126 V66 H14 Z', woodHi) + path('M14 92 H126 V104 H14 Z', woodLo) +
      stroke('M14 75 H126 M14 90 H126', INK, 1.6) + stroke('M42 70 q8 -3 16 0 M86 83 q9 3 18 0 M40 97 q7 -2 14 1 M90 70 q6 2 12 0', woodLo, 1.6) +
      circle(48, 83, 1.8, woodLo) + circle(95, 97, 1.8, '#3a2412') +
      [32, 108].map(function (x) { return stroke('M' + x + ' 59 V103', INK, 11) + stroke('M' + x + ' 59 V103', GOLD, 7) + stroke('M' + (x - 2) + ' 61 V101', GOLD_HI, 1.6) + rivet(x, 66) + rivet(x, 96); }).join('') +
      stroke('M15 59 H125', INK, 9) + stroke('M15 59 H125', GOLD, 5) +
      [[14, 104, 1, -1], [126, 104, -1, -1]].map(function (k) { return path('M' + k[0] + ' ' + k[1] + ' h' + 13 * k[2] + ' l' + -5 * k[2] + ' ' + 5 * k[3] + ' h' + -3 * k[2] + ' v' + 8 * k[3] + ' l' + -5 * k[2] + ' ' + 2 * k[3] + ' Z', GOLD, ' stroke="' + INK + '" stroke-width="2"'); }).join('');
    var lid = open
      ? path('M14 58 L22 16 C50 0 90 0 118 16 L126 58 Z', '#3a2412', line) + path('M24 54 L30 22 C52 10 88 10 110 22 L116 54 Z', '#57351b') +
        stroke('M48 16 L46 54 M70 12 V54 M92 16 L94 54', '#3a2412', 2) + stroke('M22 16 C50 0 90 0 118 16', GOLD, 5) +
        path('M18 59 C30 40 46 36 60 42 C72 30 96 34 104 46 C114 46 120 52 124 59 Z', GOLD, line) +
        disc(34, 52) + disc(52, 46) + disc(80, 40) + disc(98, 49) + disc(66, 52) + disc(90, 55) + disc(112, 55) + disc(44, 56) +
        jewel(64, 41, '#3fd0e0') + jewel(94, 39, '#ff6b5e') + jewel(30, 46, '#3ecf6e') +
        [[58, 26], [100, 27], [36, 31]].map(function (k) { return path('M' + k[0] + ' ' + (k[1] - 7) + ' q1 6 7 7 q-6 1 -7 7 q-1 -6 -7 -7 q6 -1 7 -7 Z', GOLD_HI); }).join('') +
        stroke('M70 4 V-3 M40 10 L34 2 M100 10 L106 2', '#ffe7a3', 4)
      : path('M14 58 C14 28 34 16 70 16 C106 16 126 28 126 58 Z', '#a06a33', line) +
        stroke('M24 40 C36 24 56 20 70 20 C90 20 108 26 117 40', woodHi, 5) + stroke('M17 46 H123', woodLo, 2) + stroke('M26 32 H114', woodLo, 1.6) +
        stroke('M44 39 q8 -3 16 0 M84 51 q8 2 16 -1', woodLo, 1.6) +
        ['M32 57 C32 36 38 24 45 20', 'M108 57 C108 36 102 24 95 20'].map(function (d) { return stroke(d, INK, 11) + stroke(d, GOLD, 7) + stroke(d, GOLD_HI, 1.6); }).join('') +
        rivet(33, 50) + rivet(35, 36) + rivet(107, 50) + rivet(105, 36);
    var lock = path('M57 50 H83 V70 Q83 79 70 82 Q57 79 57 70 Z', GOLD, line) + path('M61 53 H79 V58 H61 Z', GOLD_HI) +
      circle(70, 63, 4.6, INK) + path('M68 64 h4 l2 10 h-8 Z', INK) + rivet(62, 70) + rivet(78, 70);
    return svg('0 -6 140 118', body + lid + lock);
  }

  function coin(cls) {
    return svg('0 0 64 64', shadow(32, 61, 22, 3) + circle(32, 31, 29, GOLD_LO, line) + circle(32, 30, 27, GOLD) +
      circle(32, 30, 24.5, 'none', ' stroke="' + GOLD_LO + '" stroke-width="3" stroke-dasharray="1.8 2.6"') +
      circle(32, 30, 19, '#ffd96e', ' stroke="' + GOLD_LO + '" stroke-width="2.4"') +
      path('M32 16 L43 30 L32 44 L21 30 Z', '#e0a81e', ' stroke="' + GOLD_LO + '" stroke-width="2.4" stroke-linejoin="round"') +
      path('M32 16 L43 30 H21 Z', GOLD_HI) + circle(32, 30, 3.4, GOLD_LO) + stroke('M12 22 Q17 11 28 8', '#ffffff', 3), cls);
  }

  var POWER = {
    shield: function () {
      return path('M32 3 L57 11 V31 C57 47 46 56 32 61 C18 56 7 47 7 31 V11 Z', '#5b7fd0', line) + path('M32 8 L52 15 V31 C52 44 43 51 32 56 C21 51 12 44 12 31 V15 Z', '#8ab4ff') +
        path('M32 8 L52 15 V24 C40 19 24 19 12 24 V15 Z', '#c3d8ff') + circle(32, 24, 8, GOLD, line) + circle(30, 22, 2.4, GOLD_HI) +
        path('M25 49 L28 33 H36 L39 49 Z', GOLD, line) + stroke('M30 37 L29 46', GOLD_HI, 1.8) + [[13, 17], [51, 17], [17, 42], [47, 42]].map(function (k) { return rivet(k[0], k[1]); }).join('');
    },
    compass: function () {
      return circle(32, 7, 4.6, 'none', ' stroke="' + GOLD + '" stroke-width="3.4"') + circle(32, 35, 26, GOLD_LO, line) + circle(32, 34, 24.5, GOLD) + circle(32, 34, 20, '#f3ead2', ' stroke="' + INK + '" stroke-width="2"') +
        times(16, function (i) { return stroke('M32 16 V' + (i % 4 ? 18.5 : 21), INK, 1.4, ' transform="rotate(' + i * 22.5 + ' 32 34)"'); }) +
        '<g transform="rotate(34 32 34)">' + path('M32 17 L38 34 H26 Z', '#ff6b5e', ' stroke="' + INK + '" stroke-width="2"') + path('M32 17 L32 34 H26 Z', '#ff9a90') +
        path('M32 51 L26 34 H38 Z', '#6c7788', ' stroke="' + INK + '" stroke-width="2"') + path('M32 51 L32 34 H38 Z', '#4c5565') + '</g>' +
        circle(32, 34, 3.6, GOLD, ' stroke="' + INK + '" stroke-width="1.8"') + stroke('M15 25 Q19 17 28 14', '#ffffff', 2.6);
    },
    hourglass: function () {
      return path('M18 10 H46 C46 22 36 28 36 32 C36 36 46 42 46 54 H18 C18 42 28 36 28 32 C28 28 18 22 18 10 Z', '#bfe9ff', line) +
        path('M23 53 C25 43 39 43 41 53 Z', '#e0a43c') + path('M28 49 C30 45 34 45 36 49 Z', '#ffd27a') + path('M23 18 H41 L32 28 Z', '#e0a43c') +
        stroke('M32 29 V46', '#e0a43c', 1.8, ' stroke-dasharray="3 3"') + stroke('M22 13 C22 21 27 25 29 29', '#ffffff', 2.4) +
        [[3, 7], [54, 61]].map(function (k) { return path('M10 ' + k[0] + ' H54 V' + (k[0] + 8) + ' H10 Z', GOLD, line) + stroke('M13 ' + (k[0] + 2.4) + ' H51', GOLD_HI, 1.8) + stroke('M13 ' + (k[0] + 6) + ' H51', GOLD_LO, 1.8); }).join('') +
        stroke('M13 12 V53 M51 12 V53', INK, 5) + stroke('M13 12 V53 M51 12 V53', '#8a5a2b', 2.6);
    },
    whip: function () {
      var lash = 'M14 52 C2 30 24 14 36 22 C48 30 34 46 26 38 C20 30 34 8 58 12';
      return stroke(lash, INK, 9) + stroke(lash, '#8a5a2b', 6) + stroke(lash, '#c98a4b', 4, ' stroke-dasharray="4 2.4"') + stroke(lash, '#f0c088', 1.2, ' transform="translate(0 -1.4)"') +
        stroke('M58 12 l5 -3 M58 12 l5 2', '#c98a4b', 1.8) + stroke('M12 49 L24 61', INK, 12) + stroke('M13 50 L23 60', '#8a5a2b', 7.5) +
        stroke('M13 55 l5 -5 M17 59 l5 -5', GOLD, 2.4) + circle(24, 61, 3.4, GOLD, ' stroke="' + INK + '" stroke-width="1.8"');
    },
  };
  function power(kind, cls) { return svg('0 0 64 64', shadow(32, 61, 22, 3) + POWER[kind](), cls); }
  function tileIcon() { return svg('0 0 24 24', '<path d="M3 3 H21 V21 H3 Z" fill="#d8c9a6" stroke="' + INK + '" stroke-width="2"/><path d="M8 8 h8 v8 h-8 Z" fill="#8a7a58"/>', 'ic'); }

  function powerIcon() { return svg('0 0 24 24', '<path d="M13 2 L4 14 H11 L10 22 L20 9 H13 Z" fill="#8ab4ff" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>', 'ic'); }

  // ---------- the relic picture, cut into 5 square pieces (phase 4) ----------
  // A band runs across all five: the height where it leaves one piece is where it enters the next, and no two joins are
  // at the same height, so the order can be worked out. The stone floor shows which way is up.
  var JOINS = [[50, 30, 40, 68, 58, 44], [44, 66, 56, 32, 40, 62], [62, 48, 30, 40, 68, 54], [36, 50, 68, 58, 32, 46], [56, 68, 44, 34, 52, 30]];
  var dark = ' fill="none" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  var GLYPHS = [
    '<path d="M2 28 L9 19 H12 L15 12 H18 L21 19 H24 L30 28 Z"' + dark + '/>',
    '<path d="M2 16 C10 4 22 4 30 16 C22 28 10 28 2 16 Z"' + dark + '/><circle cx="16" cy="16" r="5" fill="' + INK + '"/>',
    '<path d="M16 16 C20 12 24 20 16 22 C6 24 6 8 18 8 C32 8 30 30 12 29"' + dark + '/>',
    '<path d="M10 4 H22 M12 4 C12 10 4 12 6 20 C8 29 24 29 26 20 C28 12 20 10 20 4"' + dark + '/>',
    '<path d="M6 28 C4 10 16 4 28 4 C28 18 20 28 6 28 Z M6 28 L20 12"' + dark + '/>',
  ];
  // the little stone sits in a corner, so it jumps to the other side when a piece is flipped
  var GEMS = [[14, 86], [14, 14], [86, 14], [86, 86], [14, 86]];
  // Light and shade on a piece run top to bottom only: a mirrored piece must not be given away by its shading.
  function gem(x, y) {
    var at = function (d) { return 'M' + x + ' ' + (y - d) + ' l' + d + ' ' + d + ' ' + -d + ' ' + d + ' ' + -d + ' ' + -d + ' Z'; };
    return path(at(13), '#1f97a8', line) + path('M' + (x - 11) + ' ' + y + ' L' + x + ' ' + (y - 11) + ' L' + (x + 11) + ' ' + y + ' Z', '#7fe9f3') +
      path(at(6), '#3fd0e0') + path('M' + x + ' ' + (y - 6) + ' l5 5 h-10 Z', '#d6fbff');
  }
  /** Grain, pits and chips in the stone, the same every time for one seed. */
  function speckles(seed) {
    var x = seed * 7919 + 13;
    function next(n) { x = (x * 48271) % 2147483647; return x % n; }
    return times(34, function (i) {
      return circle(4 + next(92), 4 + next(92), (6 + next(12)) / 10, i % 3 ? '#a8956f' : '#efe4c6');
    });
  }
  /** Piece n (1-5) of relic number r; back = the trick face, a mirror picture. */
  function piece(relic, r, n, back) {
    var i = n - 1, a = JOINS[r][i], b = JOINS[r][i + 1], g = GEMS[r], c = relic.color;
    var band = 'M-6 ' + a + ' H0 C50 ' + a + ' 50 ' + b + ' 100 ' + b + ' H106';
    var own = i === (r + 2) % 5, y = (a + b) / 2 < 50 ? 68 : 26;
    var mark = own
      ? '<g transform="translate(-18 -18) scale(.57)">' + SYMBOLS[relic.symbol](c) + '</g>'
      : '<g transform="translate(-16 -16)"><g transform="translate(0 2.4)" opacity=".85">' + GLYPHS[(i + r) % 5].split(INK).join('#fbf3da') + '</g>' + GLYPHS[(i + r) % 5] + '</g>';
    var joints = [14 + (i * 7) % 11, 43 + (i * 5) % 9, 72 + (i * 3) % 13];
    var face = '<rect width="100" height="100" fill="#d8c9a6"/><rect width="100" height="10" fill="#e6dab9"/>' + speckles(r * 5 + n) +
      // the carved floor: what shows which way is up
      '<rect y="82" width="100" height="18" fill="#9a855c"/>' + stroke('M0 82 H100', INK, 2) + stroke('M0 84.6 H100', '#c6b287', 2) + stroke('M0 98 H100', '#6f5d3c', 4) +
      joints.map(function (x) { return stroke('M' + x + ' 85 V97', '#5f4f31', 2); }).join('') + stroke('M' + (joints[1] + 9) + ' 85 l4 5 -3 4', '#5f4f31', 1.2) +
      // the inlaid band: a cut channel, enamel, a lit edge and gold studs
      stroke(band, '#8f7c58', 22) + stroke(band, INK, 17) + stroke(band, tone(c, -0.35), 12) + stroke(band, c, 9, ' transform="translate(0 -1)"') +
      stroke(band, tone(c, 0.6), 2.4, ' transform="translate(0 -3.6)"') + stroke(band, '#fff3b0', 2.6, ' stroke-dasharray="0.1 14"') +
      '<g transform="translate(50 ' + y + ')">' + shadow(0, own ? 16 : 17, 17, 3) + mark + '</g>' +
      gem(g[0], g[1]);
    return svg('0 0 100 100', back ? '<g transform="translate(100 0) scale(-1 1)">' + face + '</g>' : face, 'art piece-art');
  }

  window.RelicArt = { piece: piece, powerIcon: powerIcon, symbol: symbol, tile: tile, chest: chest, coin: coin, power: power, tileIcon: tileIcon };
})();
