/* North Pole Grand Prix (the old Christmas Dash, Henry Nov 25): the winter version of the racing theme. It gives
   Race Board's code (race-board/app.js) the same API as race-board/racing.js, so both games play the same:
   ten animated winter rides (a team's colour is painted on its ride), Christmas puns for the pop-ups, Christmas versions of the
   12 chance cards and the two secret squares (same effects), and the overtaking scene on a snowy road.
   window.KruRacing = { count, SET, CHOICES, palette, upgrade(rides, rcol), name(i), vehicle(i, color), overtake(...), POOLS, ENC, CHANCE, SECRET, PREFIX, OVERTAKE }. */
(function () {
  'use strict';
  function shade(hex, amt) {
    var h = String(hex).replace('#', ''), n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16);
    var r = Math.max(0, Math.min(255, (n >> 16) + amt)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt)), b = Math.max(0, Math.min(255, (n & 255) + amt));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#A7D129', '#9B7BFF', '#4CC9F0', '#FF9EC7', '#FFB27A', '#7CE0B3', '#E8D38C']; // each ride has its own colour, so a team's colour = its ride's colour
  var REVEAL = { skin: 'workshop', title: 'Meet your rides!', sign: "SANTA'S WORKSHOP", labels: { open: 'Open the workshop ▶', who: 'gets', next: 'Next team ▶', start: 'Start the race ▶' } };
  var INK = '#1b2a3a', WOOD = '#8b5a2b', GOLD = '#e0b13c', SNOW = '#f7fbff', SKIN = '#ffd6b8', GLASS = '#cfe9ff';
  function wrap(inner) { return '<svg viewBox="0 0 160 90" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' + inner + '</g></svg>'; }
  function wheel(cx, cy, r) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#2a2a32"/><circle cx="' + cx + '" cy="' + cy + '" r="' + Math.round(r * 0.45) + '" fill="#d8dde6" stroke-width="2"/>'; }
  var NAMES = ["Santa's sleigh", 'Turbo snowmobile', 'Snowman on skis', 'Polar bear & penguin toboggan',
    'Yeti snowboard', 'Walrus snow tube', 'Elf snowplow', 'Kitten stocking rocket', 'Owl bauble balloon', 'Husky candy-cane scooter'];
  // Fine lines (faces, beard, texture) use .xr-fine; small pieces on the board hide the ones that only add noise.
  // Moving parts carry an xr- class; the loops are in christmas.css (off with Reduce Motion).
  function fine(inner, w) { return '<g stroke-width="' + (w || 1.4) + '">' + inner + '</g>'; }
  function dot(cx, cy, r, fill, more) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" stroke="none"' + (more || '') + '/>'; }
  function eye(cx, cy, r) {
    return '<g class="xr-blink"><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + r + '" ry="' + (r * 1.15).toFixed(1) + '" fill="#fff" stroke-width="1.3"/>' +
      dot(cx + r * 0.25, cy + r * 0.15, (r * 0.62).toFixed(1), INK) + dot(cx + r * 0.5, cy - r * 0.3, (r * 0.24).toFixed(1), '#fff') + '</g>';
  }
  function spray(x, y) { return '<g class="xr-puff" stroke="none" fill="#fff">' + dot(x, y, 3.5, '#fff') + dot(x + 6, y + 3, 2.5, '#fff') + dot(x - 3, y + 4, 2, '#fff') + '</g>'; }
  function thick(d, color, w) { return '<path d="' + d + '" fill="none" stroke-width="' + (w + 3) + '"/><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '"/>'; }
  var RED = '#e63946', FUR = '#a8683c', TAN = '#e9c39a', POLE = '#39ff14';

  var ART = [
    // 0 Santa's sleigh: Santa with a big curly beard, waving, and his sack of presents behind him
    function (c) { return wrap(
      spray(7, 74) +
      thick('M20 81H134Q155 80 151 62', GOLD, 4) + '<path d="M42 73V80M114 72V80" fill="none"/>' +
      '<path d="M16 56Q6 32 28 24L50 23Q74 30 66 56Z" fill="' + WOOD + '"/>' +
      fine('<rect x="22" y="10" width="14" height="16" rx="2" fill="' + RED + '"/><path d="M29 10v16M22 17h14" stroke="#fff" fill="none"/>' +
        '<rect x="39" y="6" width="15" height="19" rx="2" fill="#2f9e5a"/><path d="M46.500 6v19M39 15h15" stroke="' + GOLD + '" fill="none"/>' +
        '<rect x="56" y="14" width="11" height="12" rx="2" fill="#4cc9f0"/><path d="M61.500 14v12" stroke="#fff" fill="none"/>' +
        '<path class="xr-fine" d="M24 34q6 8 3 18M56 32q-5 10-1 20" fill="none"/>') +
      '<path d="M70 58Q72 40 92 40Q114 41 118 58Z" fill="' + RED + '"/>' +
      '<g class="xr-wave">' + thick('M110 50Q124 46 126 33', RED, 7) + fine('<path d="M122 36L131 37" stroke="#fff" stroke-width="4" fill="none"/><circle cx="127" cy="27" r="6" fill="#2f9e5a"/><path d="M122 29q-4 0-3-5 3 0 5 2" fill="#2f9e5a"/>') + '</g>' +
      '<path d="M20 54L122 54Q138 54 138 38L153 38Q158 63 134 74L40 74Q19 73 20 54Z" fill="' + c + '"/>' +
      fine('<path d="M27 60H122Q142 60 146 44" fill="none" stroke="' + GOLD + '" stroke-width="2.500"/><path class="xr-fine" d="M40 67q8 6 16 0t16 0 16 0 16 0 16 0" fill="none" stroke="#fff" stroke-width="2"/>') +
      '<g class="xr-bob">' + fine(
        '<circle cx="94" cy="29" r="13" fill="' + SKIN + '"/>' +
        '<path d="M80 29Q74 35 79 40Q73 46 81 49Q79 57 88 56Q91 65 97 59Q104 64 105 55Q114 55 109 48Q117 44 109 40Q114 34 108 29Q105 37 98 36L90 36Q83 37 80 29Z" fill="#fff"/>' +
        '<path class="xr-fine" d="M84 45q3 4 7 3M97 50q4 2 7-2M90 54q3 3 6 1M103 43q3 1 4-2" fill="none" stroke="#b9c7d6"/>' +
        '<path d="M90 42Q94 49 98 42Z" fill="#8c2f2f"/>' +
        '<path d="M94 37Q87 33 81 40Q87 45 94 40Q101 45 107 40Q101 33 94 37Z" fill="#fff"/>' +
        dot(84.500, 33, 2.600, '#ff8f8f') + dot(103.500, 33, 2.600, '#ff8f8f') +
        eye(89, 27, 2.800) + eye(99, 27, 2.800) +
        '<path d="M84.500 23q4-3.500 8.500-.500M95 22.500q4.500-3 8.500.500" fill="none" stroke="#fff" stroke-width="3"/>' +
        '<circle cx="94" cy="33.500" r="3.600" fill="#f4907c"/>' +
        '<path d="M81 20Q86 1 104 5Q117 9 117 22L108 14L108 20Z" fill="' + RED + '"/>' +
        '<path d="M79 18Q94 12 109 18L109 23Q94 18 79 23Z" fill="#fff"/>' +
        '<circle class="xr-flutter" cx="117" cy="23" r="4.500" fill="#fff"/>') + '</g>'); },
    // 1 Turbo snowmobile, driven by a red-nosed reindeer (our own design)
    function (c) { return wrap(
      '<g class="xr-flame" stroke="none"><path d="M18 43Q6 44 1 49Q8 50 3 53Q10 56 18 55Z" fill="#ff8a1f"/><path d="M18 46Q10 48 8 50Q12 53 18 53Z" fill="#ffe066"/></g>' +
      '<g class="xr-flame" stroke="none"><path d="M18 58Q8 59 2 64Q9 65 5 69Q12 71 18 69Z" fill="#ff8a1f"/><path d="M18 61Q11 63 9 65Q13 68 18 67Z" fill="#ffe066"/></g>' +
      '<rect x="30" y="64" width="58" height="16" rx="8" fill="#2b2b30"/>' + fine(dot(40, 72, 3.500, '#c9ced6') + dot(53, 72, 3.500, '#c9ced6') + dot(66, 72, 3.500, '#c9ced6') + dot(79, 72, 3.500, '#c9ced6')) +
      thick('M96 79Q136 83 153 68', GOLD, 4) + '<path d="M120 66L126 79" fill="none"/>' +
      '<g class="xr-bob"><path d="M60 52Q58 30 76 30Q90 32 90 52Z" fill="' + FUR + '"/>' +
      fine('<path class="xr-antler" d="M78 16L70 7M74 12L65 12M72 9L73 4M90 14L98 6M95 9L104 11M96 8L95 4" fill="none" stroke="#6b4423" stroke-width="3.200"/>' +
        '<path d="M73 20Q62 13 63 23Q68 28 76 26Z" fill="' + FUR + '"/><path class="xr-fine" d="M67 19q3 1 6 4" fill="none" stroke="#e79aa0"/>' +
        '<circle cx="85" cy="25" r="13.500" fill="' + FUR + '"/>' +
        '<ellipse cx="96" cy="32" rx="11" ry="8.500" fill="' + TAN + '"/>' +
        '<path d="M90 34Q96 42 104 34Z" fill="#8c2f2f"/><path class="xr-fine" d="M95 37.500q3-2 5 0" fill="none" stroke="#ff8f8f" stroke-width="2"/>' +
        eye(83, 21, 3.600) + eye(93.500, 20, 3.600) +
        '<path class="xr-fine" d="M79 15.500q3-2.500 7-1M91 13.500q4-1.500 7 1" fill="none"/>' +
        dot(105, 27.500, 10, '#ff3b30', ' class="xr-nose" opacity="0.35"') + '<circle cx="105" cy="27.500" r="5.800" fill="#ff2d2d"/>' + dot(103.300, 25.600, 1.700, '#fff') +
        '<path d="M70 38Q80 46 94 39L93 44Q81 51 71 43Z" fill="#2f9e5a"/><path class="xr-flutter" d="M72 40L54 34L58 41L52 45L71 45Z" fill="#2f9e5a"/>') + '</g>' +
      '<path d="M26 68Q26 48 50 48L92 48L112 52L140 56Q152 62 140 68Z" fill="' + c + '"/>' +
      fine('<path d="M34 60L128 61" fill="none" stroke="#fff" stroke-width="3"/><path d="M104 50L111 38L122 54Z" fill="' + GLASS + '"/><path d="M84 46Q98 40 106 44" fill="none" stroke="' + FUR + '" stroke-width="6"/><path d="M106 40v9" fill="none" stroke-width="3.500"/><circle cx="141" cy="61" r="3" fill="#ffe066"/>') +
      '<rect x="16" y="43" width="22" height="12" rx="3" fill="#aab4c3"/><rect x="16" y="58" width="22" height="12" rx="3" fill="#aab4c3"/>' +
      fine('<path d="M22 43v12M32 43v12M22 58v12M32 58v12" fill="none"/>')); },
    // 2 Snowman on one front ski, a bright green pole in each hand
    function (c) { return wrap(
      spray(10, 70) +
      '<g class="xr-push">' + thick('M52 40L34 78', POLE, 3.500) + fine('<path d="M29 73h11" stroke="' + POLE + '" stroke-width="3" fill="none"/>') + '</g>' +
      '<circle cx="80" cy="60" r="18" fill="' + SNOW + '"/>' +
      '<path d="M66 49Q80 43 94 49L97 66Q88 71 82 68L80 54L78 68Q72 71 63 66Z" fill="' + c + '"/>' +
      fine(dot(80, 57, 2.200, INK) + dot(80, 64, 2.200, INK)) +
      '<path d="M16 76L126 76Q146 76 151 63Q162 86 132 86L16 86Q9 81 16 76Z" fill="' + c + '"/>' +
      fine('<path class="xr-fine" d="M24 81H132" stroke="#fff" fill="none" stroke-width="2.500"/><path d="M68 72h24v5H68z" fill="#2a2a32"/>') +
      thick('M66 50L51 45', WOOD, 3) + thick('M94 50L111 45', WOOD, 3) +
      '<g class="xr-push">' + thick('M108 36L126 77', POLE, 3.500) + fine('<path d="M121 72h11" stroke="' + POLE + '" stroke-width="3" fill="none"/>') + '</g>' +
      fine('<circle cx="51" cy="45" r="4.500" fill="' + RED + '"/><circle cx="111" cy="45" r="4.500" fill="' + RED + '"/>') +
      '<g class="xr-bob"><circle cx="80" cy="30" r="16" fill="' + SNOW + '"/>' +
      fine(eye(74, 25, 3.400) + eye(86, 25, 3.400) +
        '<path d="M69.500 19q4-3 8-1M82.500 18q4-2 8 1" fill="none" stroke-width="1.800"/>' +
        dot(68, 33, 2.800, '#ffa3ad') + dot(91, 33, 2.800, '#ffa3ad') +
        '<path d="M72 36Q80 45 89 36Q80 40 72 36Z" fill="#8c2f2f"/>' +
        '<path d="M80 29L101 33L80 35Z" fill="#ff8a1f"/><path class="xr-fine" d="M86 31v3M92 32v2" fill="none"/>' +
        '<path d="M66 17h28M70 17V3h20v14" fill="#2a2a32" stroke-width="3"/><path d="M70 12h20" fill="none" stroke="' + c + '" stroke-width="4"/>' +
        '<path d="M65 41Q80 50 95 41L94 47Q80 56 66 47Z" fill="' + c + '"/><path class="xr-flutter" d="M68 45L48 54L54 58L50 64L71 50Z" fill="' + c + '"/>') + '</g>'); },
    // 3 Polar bear and penguin, sharing one toboggan
    function (c) { return wrap(
      spray(7, 64) +
      thick('M20 83H132Q150 83 154 73', GOLD, 3) +
      '<ellipse cx="50" cy="56" rx="24" ry="17" fill="' + SNOW + '"/>' +
      '<g class="xr-bob"><circle cx="43" cy="19" r="6.500" fill="' + SNOW + '"/><circle cx="70" cy="19" r="6.500" fill="' + SNOW + '"/>' +
      fine(dot(43, 19, 2.800, '#f2b5bd') + dot(70, 19, 2.800, '#f2b5bd')) +
      '<circle cx="56" cy="31" r="18" fill="' + SNOW + '"/>' +
      fine('<ellipse cx="62" cy="39" rx="10.500" ry="8" fill="#e3eef7"/>' +
        '<ellipse cx="64" cy="35" rx="4.200" ry="3.200" fill="' + INK + '"/>' + dot(62.800, 34, 1.100, '#fff') +
        '<path d="M64 38v3M57 42q7 6 13-1" fill="none" stroke-width="1.700"/>' +
        eye(50, 27, 3.400) + eye(66, 25, 3.400) +
        '<path class="xr-fine" d="M45 21q4-3 8-1M63 19q4-1 7 2" fill="none"/>' + dot(46, 36, 3, '#ffa3ad') +
        '<path d="M40 44Q56 55 73 44L72 51Q56 61 42 51Z" fill="' + RED + '"/><path class="xr-flutter" d="M43 49L22 52L28 57L22 62L45 56Z" fill="' + RED + '"/>') + '</g>' +
      '<g class="xr-bob xr-late"><ellipse cx="106" cy="46" rx="18" ry="23" fill="#1d2330"/>' +
      fine('<path d="M106 32Q97 24 93 34Q90 42 94 48Q92 66 106 66Q120 66 118 48Q122 42 119 34Q115 24 106 32Z" fill="' + SNOW + '"/>' +
        eye(100, 37, 3.400) + eye(112, 37, 3.400) +
        '<path d="M100 43Q106 40 112 43L106 50Z" fill="#ff8a1f"/><path class="xr-fine" d="M101.500 44h9" fill="none"/>' +
        dot(96, 45, 2.800, '#ffa3ad') + dot(116, 45, 2.800, '#ffa3ad') +
        '<path d="M92 26Q94 12 108 13Q120 15 121 27Q107 20 92 26Z" fill="#2f9e5a"/><circle class="xr-flutter" cx="108" cy="11" r="4" fill="#fff"/>' +
        '<path d="M92 53Q106 60 120 53L119 58Q106 66 93 58Z" fill="#2f9e5a"/>') +
      '<path class="xr-wave" d="M121 45Q138 36 136 27Q128 34 119 37Z" fill="#1d2330"/></g>' +
      '<path d="M14 64L130 64Q151 64 148 45Q166 71 136 80L26 80Q12 76 14 64Z" fill="' + c + '"/>' +
      fine('<path d="M24 72H134" fill="none" stroke="#fff" stroke-width="3"/><path class="xr-fine" d="M46 65v14M74 65v14M102 65v14" fill="none"/>') +
      fine('<ellipse cx="66" cy="63" rx="7" ry="5" fill="' + SNOW + '"/><ellipse cx="100" cy="64" rx="7" ry="3.500" fill="#ff8a1f"/>')); },
    // 4 Yeti on a snowboard, arms out for balance
    function (c) { return wrap(
      spray(8, 74) +
      '<path d="M14 72Q8 72 6 66Q14 76 30 76L128 76Q146 76 156 66Q154 83 132 84L32 84Q16 83 14 72Z" fill="' + c + '"/>' +
      fine('<path d="M30 80H134" fill="none" stroke="#fff" stroke-width="2.500"/>') +
      thick('M62 74L68 60', SNOW, 11) + thick('M100 74L94 60', SNOW, 11) +
      '<g class="xr-bob">' +
      '<g class="xr-push">' + thick('M62 45Q44 42 36 28', SNOW, 10) + '<circle cx="35" cy="26" r="6" fill="#bfe3f5"/></g>' +
      '<g class="xr-wave">' + thick('M100 45Q118 44 126 31', SNOW, 10) + '<circle cx="127" cy="29" r="6" fill="#bfe3f5"/></g>' +
      '<path d="M58 66Q52 44 62 30Q62 8 81 8Q100 8 100 30Q110 44 104 66Q93 71 89 65Q81 72 73 65Q68 71 58 66Z" fill="' + SNOW + '"/>' +
      fine('<path d="M66 29Q68 16 81 20Q94 16 96 29Q96 45 81 45Q66 45 66 29Z" fill="#bfe3f5"/>' +
        eye(75, 27, 3.400) + eye(88, 27, 3.400) +
        '<path class="xr-fine" d="M70 21q4-3 9-1M84 20q4-2 8 1" fill="none"/>' +
        '<ellipse cx="81.500" cy="33" rx="4" ry="3" fill="' + INK + '"/>' +
        '<path d="M73 37Q81 47 90 37Z" fill="#8c2f2f"/><path d="M76 37.500l2 3 2-3M84 37.500l2 3 2-3" fill="#fff" stroke="none"/>' +
        '<path class="xr-fine" d="M64 52l4 5M98 50l-4 6M76 57l3 4" fill="none"/>' +
        '<path d="M62 46Q81 56 101 46L100 53Q81 63 63 53Z" fill="' + c + '"/><path class="xr-flutter" d="M64 50L42 55L48 59L43 64L67 56Z" fill="' + c + '"/>') + '</g>'); },
    // 5 Walrus riding a snow tube
    function (c) { return wrap(
      spray(8, 72) +
      '<g class="xr-bob"><path d="M46 62Q44 32 68 28Q66 8 86 8Q108 8 106 32Q122 40 118 62Z" fill="#b07a5a"/>' +
      fine(eye(79, 21, 3.200) + eye(95, 21, 3.200) +
        '<path d="M80 37L82 55L87 38ZM96 37L96 55L102 37Z" fill="#fff"/>' +
        '<ellipse cx="81" cy="34" rx="11" ry="8" fill="#e3b79a"/><ellipse cx="99" cy="34" rx="11" ry="8" fill="#e3b79a"/>' +
        '<ellipse cx="90" cy="28" rx="5" ry="3.500" fill="' + INK + '"/>' +
        dot(77, 33, 1, INK) + dot(82, 36, 1, INK) + dot(98, 36, 1, INK) + dot(103, 33, 1, INK) +
        '<path d="M70 14Q74 0 92 3Q104 6 104 15Z" fill="' + RED + '"/><path d="M68 13Q86 8 105 14L104 19Q86 13 69 18Z" fill="#fff"/><circle class="xr-flutter" cx="68" cy="7" r="4.500" fill="#fff"/>') +
      '<g class="xr-wave"><path d="M108 52Q114 42 124 36Q136 24 146 24Q153 25 149 31Q154 34 149 39Q152 44 145 46Q134 56 116 60Z" fill="#b07a5a"/>' +
      fine('<path class="xr-fine" d="M134 36l13-7M137 41l13-3M137 46l9 0" fill="none"/>') + '</g></g>' +
      '<path d="M18 64Q20 49 46 52Q80 62 114 52Q142 49 144 64Q146 84 112 84L50 84Q16 84 18 64Z" fill="' + c + '"/>' +
      fine('<path d="M30 66Q80 76 132 66" fill="none" stroke="#fff" stroke-width="3"/><path class="xr-fine" d="M46 57l-4 25M80 62v21M116 57l4 25" fill="none"/>')); },
    // 6 An elf driving a snowplow
    function (c) { return wrap(
      '<g class="xr-puff" stroke="none">' + dot(14, 30, 5, '#dfe7f0') + dot(8, 23, 3.500, '#dfe7f0') + '</g>' +
      thick('M24 56V34', '#6b7688', 5) +
      '<g transform="translate(0 -6)"><g class="xr-bob">' + fine(
        '<path d="M66 37L50 31L63 26Z" fill="' + SKIN + '"/><path d="M90 37L106 31L93 26Z" fill="' + SKIN + '"/>' +
        '<circle cx="78" cy="33" r="14" fill="' + SKIN + '"/>' +
        eye(73, 31, 3.200) + eye(84, 31, 3.200) +
        dot(68, 39, 2.600, '#ff8f8f') + dot(89, 39, 2.600, '#ff8f8f') +
        '<path d="M72 40Q79 47 86 40Z" fill="#8c2f2f"/>' +
        '<path d="M63 25Q70 1 96 7Q106 10 110 20Q96 14 93 25Z" fill="#2f9e5a"/><path d="M62 22Q78 16 94 22L94 27Q78 21 63 27Z" fill="' + RED + '"/><circle class="xr-flutter" cx="110" cy="21" r="4.500" fill="' + GOLD + '"/>') + '</g></g>' +
      '<path d="M18 68L18 52L56 52L60 44L100 44L106 52L124 54L124 68Z" fill="' + c + '"/>' +
      fine('<path d="M103 45L112 30" fill="none" stroke-width="3.500"/><path d="M24 60H118" fill="none" stroke="#fff" stroke-width="3"/><circle cx="112" cy="58" r="3.500" fill="#ffe066"/>') +
      wheel(38, 72, 12) + wheel(98, 72, 12) +
      '<path d="M128 44Q156 56 152 84L128 84Q138 66 128 44Z" fill="#aab4c3"/>' + thick('M122 66L132 68', '#6b7688', 4) +
      '<g class="xr-puff" stroke="none">' + dot(153, 66, 4, '#fff') + dot(150, 57, 3, '#fff') + dot(156, 76, 3, '#fff') + '</g>'); },
    // 7 A kitten flying a rocket-powered Christmas stocking: it sits in the cuff, the heel at the back, the toe out in front
    function (c) { return wrap(
      '<g class="xr-flame" stroke="none"><path d="M42 62Q24 62 6 74Q18 73 12 83Q28 84 44 76Z" fill="#ff8a1f"/><path d="M42 66Q32 68 24 74Q34 78 43 74Z" fill="#ffe066"/></g>' +
      '<g class="xr-bob">' +
      '<path d="M56 22L53 4L69 11ZM92 22L95 4L79 11Z" fill="#ffa94d"/>' +
      fine('<path d="M57 16L56 9L63 12ZM91 16L92 9L85 12Z" fill="#ff8fa3"/>') +
      '<circle cx="74" cy="25" r="19" fill="#ffa94d"/>' +
      fine('<path class="xr-fine" d="M69 9v6M74 8v7M79 9v6" fill="none" stroke="#d97b1f" stroke-width="2.500"/>' +
        eye(66.500, 22, 4) + eye(82, 22, 4) +
        '<ellipse cx="74.500" cy="33" rx="9" ry="6.500" fill="#fff"/><path d="M71.500 30h6l-3 3.500Z" fill="#ff8fa3"/><path d="M74.500 33.500q-2 4-5 2M74.500 33.500q2 4 5 2" fill="none"/>' +
        '<path class="xr-fine" d="M60 31l-12-3M60 35l-11 2M89 31l12-3M89 35l11 2" fill="none"/>') + '</g>' +
      '<path d="M50 42L98 42L97 58Q104 62 122 62Q146 62 146 73Q146 85 124 85L66 85Q42 85 44 70Q45 62 51 58Z" fill="' + c + '"/>' +
      '<path d="M128 63Q146 63 146 73Q146 83 130 85Q120 74 128 63Z" fill="#fff"/><path d="M45 68Q60 66 63 85Q44 86 45 68Z" fill="#fff"/>' +
      '<rect x="45" y="39" width="58" height="13" rx="6" fill="#fff"/>' +
      fine('<ellipse cx="60" cy="40" rx="6.500" ry="4.500" fill="#ffa94d"/><ellipse cx="89" cy="40" rx="6.500" ry="4.500" fill="#ffa94d"/>' +
        '<path d="M74 63v14M68 66.500l12 7M80 66.500l-12 7M96 66v10M92 68.500l8 5M100 68.500l-8 5" fill="none" stroke="#fff" stroke-width="2.200"/>')); },
    // 8 A snowy owl under a giant bauble balloon
    function (c) { return wrap(
      spray(20, 62) +
      '<g class="xr-bob"><rect x="72" y="1" width="16" height="7" rx="2" fill="' + GOLD + '"/><circle cx="80" cy="21" r="17" fill="' + c + '"/>' +
      fine('<path d="M65 19Q80 27 95 19" fill="none" stroke="#fff" stroke-width="3"/><path class="xr-fine" d="M70 13q4-6 9-5" fill="none" stroke="#fff" stroke-width="2.500"/>') +
      fine('<path d="M67 32L58 65M93 32L102 65" fill="none" stroke="' + WOOD + '" stroke-width="2"/>') +
      '<g class="xr-wave xr-late">' + thick('M64 58Q50 56 46 44', SNOW, 8) + '</g><g class="xr-wave">' + thick('M96 58Q112 54 116 42', SNOW, 8) + '</g>' +
      '<circle cx="80" cy="52" r="15" fill="' + SNOW + '"/>' +
      fine(eye(73.500, 49, 4.600) + eye(86.500, 49, 4.600) + '<path d="M77 54h6l-3 7Z" fill="#ff8a1f"/><path class="xr-fine" d="M68 41l5 3M92 41l-5 3" fill="none"/>') +
      '<path d="M56 68H104L98 86H62Z" fill="' + WOOD + '"/><rect x="54" y="65" width="52" height="7" rx="3" fill="' + c + '"/>' +
      fine('<path class="xr-fine" d="M72 72l2 14M88 72l-2 14M59 79h42" fill="none"/>') + '</g>'); },
    // 9 A husky on a candy-cane scooter
    function (c) { return wrap(
      spray(8, 74) +
      thick('M30 72H112Q126 72 124 60L116 28Q114 18 126 18Q136 18 135 28', '#fff', 8) +
      '<path d="M40 68l6 8M58 68l6 8M76 68l6 8M94 68l6 8M118 46l7-4M115 33l8-4M126 14l3 8" fill="none" stroke="' + RED + '" stroke-width="3"/>' +
      '<g class="xr-bob"><path class="xr-flutter" d="M50 56Q28 54 30 36Q40 46 54 46Z" fill="#8b97a8"/>' +
      thick('M62 56L60 67', '#8b97a8', 9) + thick('M82 56L86 67', '#8b97a8', 9) +
      '<ellipse cx="68" cy="50" rx="21" ry="15" fill="#8b97a8"/>' +
      '<path d="M74 24L72 3L88 14ZM104 24L108 3L92 14Z" fill="#8b97a8"/><circle cx="89" cy="28" r="17" fill="#8b97a8"/>' +
      fine('<path d="M89 17Q84 28 75 28Q76 45 89 45Q103 45 103 28Q94 28 89 17Z" fill="#fff"/>' +
        eye(83, 27, 3.600) + eye(96, 27, 3.600) +
        '<ellipse cx="94" cy="35" rx="4" ry="3" fill="' + INK + '"/><path d="M89 39q4 4 9-1" fill="none"/><path d="M92 41q3 7 7 0Z" fill="#ff8fa3"/>') +
      '<path d="M72 40Q88 52 106 40L105 47Q88 58 74 47Z" fill="' + c + '"/><path class="xr-flutter" d="M74 45L52 40L56 46L50 50L76 52Z" fill="' + c + '"/>' +
      thick('M82 56L118 48', '#8b97a8', 7) + '</g>' +
      wheel(34, 77, 9) + wheel(112, 77, 9) + thick('M20 70H44', c, 6)); },
  ];
  function vehicle(i, color) { return ART[((i % ART.length) + ART.length) % ART.length](color || '#ffb703'); }
  function name(i) { return NAMES[((i % NAMES.length) + NAMES.length) % NAMES.length]; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /** The overtaking scene: team A's ride swooshes past team B's on a snowy road. */
  function overtake(ia, ca, na, ib, cb, nb) {
    return '<div class="ovt xmas"><i class="ovt-road"></i><i class="ovt-line"></i>' +
      '<div class="ovt-car b" style="--c:' + cb + '">' + vehicle(ib, cb) + '<em>' + esc(nb) + '</em></div>' +
      '<div class="ovt-car a" style="--c:' + ca + '">' + vehicle(ia, ca) + '<em>' + esc(na) + '</em></div>' +
      '<span class="ovt-wind"></span></div>';
  }

  var POOLS = {
    right: [['HO HO HO!', '{t} got it right!'], ['SANTA APPROVES!', '{t} is on the nice list!'], ['MERRY MAGIC!', 'Great answer, {t}!'], ['JOLLY GOOD!', '{t} knows their stuff!'],
      ['SLEIGH-TASTIC!', '{t} zooms ahead!'], ['WONDERFUL!', 'The elves cheer for {t}!'], ['GOLD STAR!', '{t} earns a Christmas star!'], ['FA LA LA LA!', 'Perfect, {t}!'],
      ['DING DING DING!', 'Bells ring for {t}!'], ['MERRY CORRECT!', 'Santa is proud of {t}!'], ['JINGLE ALL THE WAY!', '{t} is on a roll!'], ['REINDEER POWER!', '{t} flies down the track!']],
    riskWin: [['CHRISTMAS MIRACLE!', '{t} rolls 2 GOLDEN DICE!'], ['NORTH POLE JACKPOT!', '{t} rolls 2 GOLDEN DICE!'], ['SANTA SAYS YES!', '{t} rolls 2 GOLDEN DICE!']],
    go: [['SLEIGH RIDE!', '{t}: forward {n}!'], ['REINDEER BOOST!', '{t} zooms forward {n}!'], ['JINGLE SPEED!', '{t} jingles ahead {n}!'], ['SNOWY SLOPE!', '{t} slides forward {n}!'], ['CANDY CANE EXPRESS!', '{t}: forward {n}!']],
    back: [['SLIPPED ON THE ICE!', '{t}: back {n}!'], ['SNOWDRIFT!', '{t} gets stuck back {n}!'], ['BLIZZARD!', '{t} is blown back {n}!'], ['LUMP OF COAL!', '{t} drops back {n}!'], ['FROZEN PUDDLE!', '{t} skids back {n}!']],
    again: [['ROLL AGAIN!', '{t} gets another roll!'], ['SANTA SAYS GO!', '{t} rolls again!'], ['TWINKLE TWICE!', '{t} gets another roll!']],
    finish: [['HOME FOR CHRISTMAS!', '{t} finishes {place}!'], ['NORTH POLE REACHED!', '{t} finishes {place}!'], ['WRAPPED UP!', '{t} finishes {place}!']],
    shield: [['SNOW SHIELD!', '{t} does not move back!'], ['SNOWMAN GUARD!', '{t} stays on the track!']],
    skip: [['FROZEN!', '{t} misses this turn: {why}. Warm up and come back stronger!'], ['COCOA BREAK!', '{t} sits this one out: {why}. Back on the snowy track next turn!'], ['SNOWED IN!', '{t} loses a turn: {why}. Hang in there, Santa believes in you!']],
    bounce: [['EXACT FINISH!', '{t} overshot the North Pole and bounced back {n}. You must roll the exact number to arrive!'], ['TOO FAST!', '{t} zoomed past the North Pole and slid back {n}. To win, roll the exact number!'], ['WHOA, REINDEER!', '{t} overshot FINISH and rolls back {n}. Only an exact roll gets you home!']],
    free: [['FREE GIFT!', '{t} rolls for free!'], ['ELF TO THE RESCUE!', '{t} rolls for free!']],
  };
  var ENC = ['Santa still believes in you!', 'Keep your Christmas spirit up!', 'Good try! The elves are cheering!', 'Even Rudolph gets lost sometimes!',
    'Shake it off, team! Next time!', 'Keep going! The magic is coming!', "Great effort! Don't give up!", 'Santa says: try again next turn!'];

  var CHANCE = {
    back2: ['SNOWDRIFT!', 'A big snowdrift blocks the path! Slide back 2 squares.'],
    ahead3: ['REINDEER BURST!', 'The reindeer find a burst of speed! Zoom ahead 3 squares.'],
    ahead1: ['JINGLE TAILWIND!', 'A friendly breeze blows you along. Move ahead 1 square.'],
    roll2: ['DOUBLE JINGLE!', 'Santa rings the bells twice! Roll 2 dice right now.'],
    again: ['SANTA SAYS GO!', 'The elves wave you on! Roll again.'],
    dbl: ['MAGIC DUST!', 'Sprinkled with sleigh dust! Your next right answer rolls 2 dice.'],
    skip: ['HOT COCOA BREAK!', 'Time for a cocoa break by the fire: skip your next turn.'],
    mathsci: ['ELF HOMEWORK!', 'An elf hands you a puzzle: your next question is a math or science question.'],
    swap: ['SLEIGH SWITCH!', 'Time to overtake! Switch places with the team of your choice.'],
    shield: ['SNOW SHIELD!', 'A friendly snowman guards you 🛡: your next wrong answer does not move you back.'],
    others: ['SNOWBALL FIGHT!', 'A giant snowball fight breaks out! Every other team goes back 1 square.'],
    leap: ['CHIMNEY SHORTCUT!', 'You zoom down a secret chimney shortcut! Jump just past the team in front of you.'],
  };
  var SECRET = {
    trap: ['🧊 Secret snow trap!', '{t} gets stuck in a snowbank: skip the next turn.'],
    slide: ['🛷 Secret ski slope!', '{t} finds a secret ski slope and zooms forward {n} squares!'],
    trapSq: '🧊', slideSq: '🛷',
  };

  /* One pool for the reveal: a ride only repeats after all ten are out, and then in an unused colour. */
  var CHOICES = [{ id: 'all', label: 'All', sub: 'Every ride', pool: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }];
  /* A game saved when there were ten rides: every team keeps its colour and moves to a ride that is still here. */
  var SET = 'np4', OLD = [0, 1, 1, 2, 2, 3, 0, 3, 2, 1];
  function upgrade(rides, rcol) {
    Object.keys(rides).forEach(function (id) {
      var was = rides[id];
      rcol[id] = rcol[id] || COLORS[was % COLORS.length];
      rides[id] = OLD[was % OLD.length];
    });
  }

  window.KruRacing = {
    SET: SET, CHOICES: CHOICES, palette: COLORS, upgrade: upgrade,
    WHY: { skip: 'a hot cocoa break', trap: 'a snowbank trap' }, REVEAL: REVEAL, color: function (i) { return COLORS[((i % COLORS.length) + COLORS.length) % COLORS.length]; }, pool: NAMES.map(function (n, i) { return { name: n, color: COLORS[i % COLORS.length] }; }),
    count: ART.length, name: name, vehicle: vehicle, overtake: overtake, shade: shade, POOLS: POOLS, ENC: ENC, CHANCE: CHANCE, SECRET: SECRET,
    PREFIX: '🎄 ', OVERTAKE: { title: 'SLEIGH SWITCH!', verb: 'swooshes past' },
  };
})();
