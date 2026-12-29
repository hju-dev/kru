/* Relic Raiders drawings: original inline SVG, no image files, so it all works offline. */
(function () {
  'use strict';
  var INK = '#1b160d';
  function svg(box, body, cls) { return '<svg class="' + (cls || 'art') + '" viewBox="' + box + '" aria-hidden="true">' + body + '</svg>'; }
  var line = ' stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';

  // each relic's emblem, drawn inside 64 x 64
  var SYMBOLS = {
    sun: function (c) {
      var rays = '';
      for (var i = 0; i < 8; i++) rays += '<path d="M32 3 L37 14 L27 14 Z" transform="rotate(' + i * 45 + ' 32 32)" fill="' + c + '"' + line + '/>';
      return rays + '<circle cx="32" cy="32" r="14" fill="' + c + '"' + line + '/>';
    },
    serpent: function (c) {
      return '<path d="M14 54 C4 40 26 38 34 36 C48 33 46 22 34 22 C22 22 20 10 34 9" fill="none" stroke="' + INK + '" stroke-width="13" stroke-linecap="round"/>' +
        '<path d="M14 54 C4 40 26 38 34 36 C48 33 46 22 34 22 C22 22 20 10 34 9" fill="none" stroke="' + c + '" stroke-width="7" stroke-linecap="round"/>' +
        '<ellipse cx="42" cy="10" rx="11" ry="8" fill="' + c + '"' + line + '/><circle cx="45" cy="8" r="2.4" fill="' + INK + '"/>' +
        '<path d="M53 11 l8 2 m-8 -2 l7 -4" fill="none" stroke="#ff6b5e" stroke-width="2.4" stroke-linecap="round"/>';
    },
    moon: function (c) {
      return '<path d="M40 5 C16 6 6 22 8 35 C10 52 30 64 48 54 C28 54 20 42 21 30 C22 18 29 9 40 5 Z" fill="' + c + '"' + line + '/>' +
        '<path d="M46 20 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" fill="' + c + '"' + line + '/>';
    },
    eagle: function (c) {
      return '<path d="M32 22 C24 10 10 8 3 12 C6 16 8 17 11 18 C8 20 7 21 6 23 C10 24 12 24 15 24 C13 27 13 28 12 30 C18 31 23 31 27 34 L24 54 L32 49 L40 54 L37 34 C41 31 46 31 52 30 C51 28 51 27 49 24 C52 24 54 24 58 23 C57 21 56 20 53 18 C56 17 58 16 61 12 C54 8 40 10 32 22 Z" fill="' + c + '"' + line + '/>' +
        '<circle cx="32" cy="21" r="8" fill="' + c + '"' + line + '/><path d="M29 24 L32 30 L35 24 Z" fill="#ffc94a"' + line + '/>';
    },
    star: function (c) {
      return '<path d="M32 4 L40 23 L61 25 L45 39 L50 59 L32 48 L14 59 L19 39 L3 25 L24 23 Z" fill="' + c + '"' + line + '/>' +
        '<circle cx="32" cy="34" r="6" fill="#f6f3ec"' + line + '/>';
    },
  };
  function symbol(relic) { return svg('0 0 64 64', SYMBOLS[relic.symbol](relic.color)); }

  /** A stone tile with the owner's emblem and the piece number. */
  function tile(relic, n) {
    return svg('0 0 100 100',
      '<path d="M10 6 H90 L96 14 V90 L88 96 H12 L4 88 V12 Z" fill="#b9a888"' + line + '/>' +
      '<path d="M14 14 H86 V86 H14 Z" fill="#d8c9a6" stroke="' + relic.color + '" stroke-width="5"/>' +
      '<g transform="translate(20 16) scale(.94)">' + SYMBOLS[relic.symbol](relic.color) + '</g>' +
      '<circle cx="76" cy="76" r="17" fill="' + INK + '"/><text x="76" y="85" text-anchor="middle" font-size="26" font-weight="800" fill="#f6f3ec">' + n + '</text>');
  }

  function chest(open) {
    var body = '<path d="M14 58 H126 V104 H14 Z" fill="#8a5a2b"' + line + '/><path d="M32 58 V104 M108 58 V104" stroke="#ffc94a" stroke-width="7"/>';
    var lid = open
      ? '<path d="M14 58 L22 20 C50 4 90 4 118 20 L126 58 Z" fill="#3a2412"' + line + '/><path d="M22 54 C40 40 100 40 118 54 Z" fill="#ffc94a"/>' +
        '<path d="M70 6 V-2 M40 14 L34 6 M100 14 L106 6" stroke="#ffe7a3" stroke-width="4" stroke-linecap="round"/>'
      : '<path d="M14 58 C14 30 34 18 70 18 C106 18 126 30 126 58 Z" fill="#a06a33"' + line + '/><path d="M32 57 C32 36 38 26 44 22 M108 57 C108 36 102 26 96 22" fill="none" stroke="#ffc94a" stroke-width="7"/>';
    return svg('0 -6 140 114', body + lid + '<rect x="58" y="50" width="24" height="26" rx="4" fill="#ffc94a"' + line + '/><circle cx="70" cy="61" r="4" fill="' + INK + '"/><path d="M70 63 v6"' + line + '/>');
  }

  function coin(cls) {
    return svg('0 0 64 64', '<circle cx="32" cy="32" r="28" fill="#ffc94a"' + line + '/><circle cx="32" cy="32" r="19" fill="none" stroke="#9c6b10" stroke-width="4"/><path d="M32 20 L40 32 L32 44 L24 32 Z" fill="#9c6b10"/>', cls);
  }

  var POWER = {
    shield: '<path d="M32 4 L56 12 V32 C56 47 46 56 32 61 C18 56 8 47 8 32 V12 Z" fill="#8ab4ff"' + line + '/><circle cx="32" cy="24" r="8" fill="#ffc94a"' + line + '/><path d="M25 48 L28 33 H36 L39 48 Z" fill="#ffc94a"' + line + '/>',
    compass: '<circle cx="32" cy="34" r="26" fill="#f3ead2"' + line + '/><path d="M32 14 L39 34 H25 Z" fill="#ff6b5e"' + line + '/><path d="M32 54 L25 34 H39 Z" fill="#6c7788"' + line + '/><circle cx="32" cy="7" r="4" fill="#ffc94a"' + line + '/>',
    hourglass: '<path d="M14 5 H50 M14 59 H50" stroke="#ffc94a" stroke-width="7" stroke-linecap="round"/><path d="M18 9 H46 C46 22 36 28 36 32 C36 36 46 42 46 55 H18 C18 42 28 36 28 32 C28 28 18 22 18 9 Z" fill="#bfe9ff"' + line + '/><path d="M23 53 C25 44 39 44 41 53 Z M24 17 H40 L32 27 Z" fill="#e0a43c"/>',
    whip: '<path d="M14 52 C2 30 24 14 36 22 C48 30 34 46 26 38 C20 30 34 8 58 12" fill="none" stroke="#c98a4b" stroke-width="6" stroke-linecap="round"/><path d="M12 49 L24 61" stroke="' + INK + '" stroke-width="12" stroke-linecap="round"/><path d="M13 50 L23 60" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/>',
  };
  function power(kind, cls) { return svg('0 0 64 64', POWER[kind], cls); }
  function tileIcon() { return svg('0 0 24 24', '<path d="M3 3 H21 V21 H3 Z" fill="#d8c9a6" stroke="' + INK + '" stroke-width="2"/><path d="M8 8 h8 v8 h-8 Z" fill="#8a7a58"/>', 'ic'); }

  function powerIcon() { return svg('0 0 24 24', '<path d="M13 2 L4 14 H11 L10 22 L20 9 H13 Z" fill="#8ab4ff" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>', 'ic'); }

  window.RelicArt = { powerIcon: powerIcon, symbol: symbol, tile: tile, chest: chest, coin: coin, power: power, tileIcon: tileIcon };
})();
