/* Quiz Grand Prix (the old Quiz Dash, Henry Nov 25): the racing theme. One vehicle per team, racing puns for the
   pop-ups, racing versions of the chance and secret cards (same effects as before), and the overtaking scene.
   Christmas Dash does not load this file. window.KruRacing = { count, name(i), vehicle(i, color), overtake(...), POOLS, CHANCE, SECRET }. */
(function () {
  'use strict';
  function shade(hex, amt) {
    var h = String(hex).replace('#', ''), n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16);
    var r = Math.max(0, Math.min(255, (n >> 16) + amt)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt)), b = Math.max(0, Math.min(255, (n & 255) + amt));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  var INK = '#14202b', GLASS = '#cfe9ff';
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#A7D129', '#9B7BFF', '#4CC9F0', '#FF9EC7', '#FFB27A', '#7CE0B3', '#E8D38C']; // each ride has its own colour, so a team's colour = its ride's colour
  var REVEAL = { skin: 'garage', title: 'Meet your racers!', sign: 'GARAGE', labels: { open: 'Open the garage ▶', who: 'drives the', next: 'Next team ▶', start: 'Start the race ▶' } };
  function wheel(cx, cy, r) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#1b1b1f" stroke="' + INK + '" stroke-width="2"/><circle cx="' + cx + '" cy="' + cy + '" r="' + Math.round(r * 0.45) + '" fill="#c9ced6"/>';
  }
  function wrap(inner) { return '<svg viewBox="0 -8 160 98" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' + inner + '</g></svg>'; }
  // Dec 22: five vehicles are redrawn with moving parts (gr- classes; the loops are in style.css and stop with Reduce Motion)
  function spin(cx, cy, r) {
    var k = Math.round(r * 0.62);
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#1b1b1f" stroke="' + INK + '" stroke-width="2"/><g class="gr-spin"><circle cx="' + cx + '" cy="' + cy + '" r="' + k + '" fill="#c9ced6" stroke-width="1.5"/><path d="M' + (cx - k) + ' ' + cy + 'H' + (cx + k) + 'M' + cx + ' ' + (cy - k) + 'V' + (cy + k) + '" stroke="#5b6270" stroke-width="2" fill="none"/></g>';
  }
  function puff(x, y) { return '<g class="gr-puff" stroke="none"><circle cx="' + x + '" cy="' + y + '" r="4" fill="#e9edf2"/><circle cx="' + (x - 7) + '" cy="' + (y + 2) + '" r="3" fill="#e9edf2"/><circle cx="' + (x - 12) + '" cy="' + (y - 1) + '" r="2.2" fill="#e9edf2"/></g>'; }
  // Dec 22 (Henry): the five race vehicles carry characters with faces, like the North Pole rides. Fine lines use .gr-fine (hidden on small board pieces).
  function fine(inner, w) { return '<g class="gr-fine" stroke-width="' + (w || 1.4) + '">' + inner + '</g>'; }
  function dot(cx, cy, r, fill, more) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" stroke="none"' + (more || '') + '/>'; }
  function eye(cx, cy, r) {
    return '<g class="gr-eyes"><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + r + '" ry="' + (r * 1.15).toFixed(1) + '" fill="#fff" stroke-width="1.3"/>' +
      dot(cx + r * 0.25, cy + r * 0.15, (r * 0.62).toFixed(1), INK) + dot(cx + r * 0.5, cy - r * 0.3, (r * 0.24).toFixed(1), '#fff') + '</g>';
  }
  function thick(d, color, w) { return '<path d="' + d + '" fill="none" stroke-width="' + (w + 3) + '"/><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '"/>'; }
  var PINK = '#ffb3c1', SKIN = '#ffd6b8', RED = '#e63946';
  var NAMES = ['Giant sneaker', 'Flying pig buggy', 'Toilet racer', 'Biplane', 'Monster truck', 'Tuk-tuk', 'Tank', 'Rocket dragster', 'Giant snail'];
  var ART = [
    // 0 Giant sneaker
    function (c) { return wrap('<path d="M-4 44h12M-6 54h14M-2 64h10" stroke="#ffffff" stroke-opacity="0.7" fill="none"/><path d="M14 26L50 26L58 32Q92 34 112 46Q146 50 152 62L152 68L14 68Z" fill="' + c + '"/><path d="M26 26L44 12L54 26Z" fill="' + shade(c, -40) + '"/><path d="M20 52Q44 62 66 48" stroke="#fff" fill="none"/><path d="M60 48l10-10M76 50l10-10M92 54l10-10" stroke="#fff" fill="none"/><rect x="12" y="64" width="142" height="9" rx="4" fill="#f6f3ec"/>' + wheel(40, 78, 10) + wheel(126, 78, 10)); },
    // 1 Flying pig buggy
    function (c) { return wrap(
      puff(22, 76) +
      '<g class="gr-bob">' +
      '<path d="M24 58Q20 40 40 40L96 44L128 56L126 70L28 70Z" fill="' + c + '"/>' +
      fine('<path d="M32 62H120" stroke="#fff" fill="none" stroke-width="2.5"/><path d="M30 50q4-6 10-4" fill="none"/>') +
      '<path class="gr-tail" d="M28 46Q12 44 14 30Q22 26 24 34Q18 36 22 40" fill="none" stroke-width="3.5"/>' +
      '<g class="gr-flap"><path d="M70 42Q54 10 30 14Q38 26 52 44Z" fill="#fff"/>' + fine('<path d="M60 36Q48 22 38 20M56 40Q46 30 40 28" fill="none" stroke="#b9c7d6"/>') + '</g>' +
      '<circle cx="96" cy="32" r="21" fill="' + PINK + '"/>' +
      '<path d="M82 18L84 2L98 12Z" fill="' + shade(PINK, -28) + '"/><path d="M110 14L118 2L124 18Z" fill="' + shade(PINK, -28) + '"/>' +
      fine(dot(85, 6, 2.5, '#ff7a93') + dot(116, 7, 2.5, '#ff7a93')) +
      '<ellipse cx="112" cy="38" rx="13" ry="10" fill="' + shade(PINK, -14) + '"/><ellipse cx="108" cy="38" rx="2.2" ry="3.4" fill="' + INK + '" stroke="none"/><ellipse cx="117" cy="38" rx="2.2" ry="3.4" fill="' + INK + '" stroke="none"/>' +
      '<path d="M104 46Q112 52 120 46" fill="none" stroke-width="2.2"/>' + dot(88, 38, 4.5, '#ff8fa6') +
      '<path d="M82 24Q96 14 110 24" fill="none" stroke="' + RED + '" stroke-width="7"/><path d="M82 24Q96 14 110 24" fill="none" stroke-width="1.2" stroke="' + INK + '"/>' +
      '<circle cx="94" cy="28" r="9" fill="#cfe9ff"/>' + eye(95, 28, 4.6) + '<circle cx="94" cy="28" r="9" fill="none"/>' +
      '<path class="gr-flutter" d="M80 44L56 50L62 56L50 62L82 54Z" fill="#ffd166"/></g>' +
      '<rect x="40" y="68" width="76" height="9" rx="4" fill="' + shade(c, -45) + '"/>' + spin(52, 79, 11) + spin(108, 79, 11) +
      dot(130, 60, 4, '#fff6a8', ' class="gr-blink"')); },
    // 2 Toilet racer
    function (c) { return wrap(
      puff(14, 62) +
      '<g class="gr-bob">' +
      '<rect x="16" y="14" width="36" height="40" rx="6" fill="#f6f3ec"/><path d="M24 22h20" fill="none"/>' +
      '<g class="gr-wave"><path d="M20 12L8 6" stroke-width="4" fill="none"/><circle cx="7" cy="6" r="4" fill="#c9ced6" stroke-width="2"/></g>' +
      '<rect x="34" y="54" width="62" height="14" rx="4" fill="#f6f3ec"/>' +
      '<path d="M44 40Q54 22 82 22Q102 22 102 36L128 42Q132 62 102 64H70Q46 64 44 40Z" fill="' + c + '"/>' +
      fine('<path d="M56 58H100" stroke="#fff" fill="none" stroke-width="2.5"/>') +
      '<rect x="40" y="36" width="92" height="10" rx="5" fill="#f6f3ec"/>' +
      '<circle cx="80" cy="14" r="12" fill="' + SKIN + '"/><path d="M68 12Q80-4 92 12Z" fill="' + RED + '"/><path d="M68 12H94" stroke-width="2.5" fill="none"/>' +
      eye(77, 15, 3.6) + eye(88, 15, 3.6) + '<path d="M76 21Q82 26 89 21" fill="none" stroke-width="2"/>' + dot(72, 20, 2.4, '#ffa3ad') + dot(93, 20, 2.4, '#ffa3ad') +
      '<path class="gr-flutter" d="M70 26L40 24L44 32L36 38L68 33Z" fill="#fff" stroke-width="2"/>' +
      '<path d="M92 28L110 30" stroke-width="4" fill="none"/><circle cx="114" cy="31" r="5" fill="#c9ced6" stroke-width="2"/>' +
      '</g>' + spin(50, 77, 11) + spin(110, 77, 11) + dot(132, 50, 4, '#fff6a8', ' class="gr-blink"')); },
    // 3 Biplane
    function (c) { return wrap('<path d="M64 30V54M104 30V54" fill="none" stroke="#c9ced6" stroke-width="3"/><path d="M26 46L8 24L28 36Z" fill="' + shade(c, -40) + '"/><path d="M14 52L30 46L30 52Z" fill="' + shade(c, -40) + '"/><path d="M20 48Q20 38 36 38L122 40Q142 42 142 50Q142 60 122 60L36 60Q20 60 20 48Z" fill="' + c + '"/><circle cx="84" cy="38" r="8" fill="#f4c542"/><path d="M76 36Q84 28 92 36" fill="#6b4a2b"/><rect x="40" y="52" width="82" height="7" rx="3" fill="#e8ecf3"/><rect x="42" y="22" width="86" height="8" rx="4" fill="#e8ecf3"/><path d="M142 36L146 64" stroke="#8a8f99" stroke-width="4" fill="none"/><path d="M80 60L74 74M104 60L110 74" fill="none" stroke="#c9ced6" stroke-width="4"/>' + wheel(74, 78, 9) + wheel(110, 78, 9)); },
    // 4 Monster truck (skull, flames and a lightning bolt)
    function (c) { return wrap('<rect x="22" y="34" width="116" height="26" rx="8" fill="' + c + '"/><path d="M62 34L72 16L110 16L122 34Z" fill="' + shade(c, -30) + '"/><path d="M74 20L106 20L114 34L68 34Z" fill="' + GLASS + '"/><path d="M24 59Q28 47 34 55Q36 44 42 55Q46 49 50 59Z" fill="#ff8a1f" stroke-width="1.5"/><circle cx="44" cy="43" r="8" fill="#f6f3ec" stroke-width="1.5"/><rect x="39" y="48" width="10" height="5" rx="2" fill="#f6f3ec" stroke-width="1.5"/><circle cx="41" cy="43" r="2.2" fill="#14202b" stroke="none"/><circle cx="47" cy="43" r="2.2" fill="#14202b" stroke="none"/><path d="M42 50v3M46 50v3" stroke-width="1"/><path d="M130 37L120 51L127 51L122 60L136 45L129 45Z" fill="#ffe066" stroke-width="1.5"/><path d="M40 60L40 66M122 60L122 66" />' + wheel(40, 68, 20) + wheel(122, 68, 20)); },
    // 5 Tuk-tuk (Bangkok style: dark canopy, open back seat, yellow cab)
    function (c) { return wrap(
      puff(7, 74) +
      '<g class="gr-bob">' +
      '<path d="M12 22V58M92 24V58" stroke="#c9ced6" stroke-width="3.5" fill="none"/>' +
      '<rect x="12" y="34" width="9" height="22" rx="3" fill="#5b3a1e"/>' +
      '<rect x="8" y="55" width="90" height="20" rx="4" fill="' + c + '"/>' + fine('<path d="M10 62h86" stroke="#ffe066" stroke-width="2.5" fill="none"/>') +
      '<circle cx="48" cy="40" r="8.5" fill="' + SKIN + '"/><path d="M40 38Q48 28 56 38Z" fill="#2f9e5a" stroke-width="2"/>' + eye(45, 41, 2.8) + eye(53, 41, 2.8) + '<path d="M45 46Q49 49 54 46" fill="none" stroke-width="1.6"/>' +
      '<path d="M40 50Q48 46 56 50L56 56H40Z" fill="#ff5a8a" stroke-width="2"/>' +
      '<g class="gr-wave"><path d="M60 52Q68 42 66 30" stroke-width="4.5" fill="none"/><circle cx="66" cy="28" r="4" fill="' + SKIN + '" stroke-width="2"/></g>' +
      '<rect x="22" y="48" width="34" height="8" rx="2" fill="#b9c4e0" stroke-width="2"/>' +
      '<path d="M98 58Q108 52 118 58L118 64L98 64Z" fill="#f4e842" stroke-width="2"/>' +
      '<path d="M112 56L124 28L136 28L141 56L148 60L148 74L112 74Z" fill="' + c + '"/><path d="M114 54L124 28L136 28L139 54Z" fill="#f4e842"/>' +
      '<path d="M126 32L134 32L136 46L122 46Z" fill="' + GLASS + '" stroke-width="2"/>' + dot(130, 39, 3.5, SKIN) + eye(131, 38, 1.6) +
      '<path d="M4 15Q70 7 142 22L140 31Q70 22 4 24Z" fill="#4b5578"/>' +
      '<g class="gr-sway"><path d="M12 24v6M26 22v7M40 21v6M54 20v7M68 20v6M82 20v7M96 21v6M110 22v7M124 23v6" stroke="#ff5a8a" stroke-width="2.5" fill="none"/></g>' +
      '<path d="M124 22L126 14L134 14L135 24Z" fill="#f6f3ec" stroke-width="2"/>' +
      dot(149, 63, 4.5, '#fff6a8', ' class="gr-blink"') + '</g>' +
      '<path d="M18 68Q34 50 50 68Z" fill="#c9ced6"/>' + spin(34, 76, 13) + spin(136, 78, 10)); },
    // 6 Tank
    function (c) { return wrap(
      puff(8, 58) +
      '<g class="gr-recoil"><rect x="104" y="30" width="46" height="8" rx="3" fill="#5b6270"/><rect x="146" y="27" width="9" height="14" rx="2" fill="#5b6270"/></g>' +
      '<g class="gr-flash" stroke="none"><path d="M156 34L168 28L164 34L168 40Z" fill="#ffd166"/></g>' +
      '<g class="gr-bob"><path d="M24 58L36 42L128 42L142 58Z" fill="' + c + '"/>' + fine('<path d="M32 52H134" stroke="' + shade(c, -40) + '" fill="none" stroke-width="2.5"/>') +
      '<path d="M58 42L66 26L106 26L114 42Z" fill="' + shade(c, -25) + '"/>' +
      '<path d="M84 46L86 51L92 51.5L87.5 55L89 60L84 57L79 60L80.5 55L76 51.5L82 51Z" fill="#fff" stroke-width="1.2"/>' +
      '<g transform="translate(86 26) scale(1.3) translate(-86 -26)"><circle cx="86" cy="22" r="10" fill="' + SKIN + '"/><path d="M75 20Q86 6 97 20Z" fill="#5b6a3a"/><path d="M74 20H98" stroke-width="3" fill="none"/><path d="M80 14L92 14" stroke="#7b8a4e" stroke-width="2" fill="none"/>' +
      eye(82, 24, 3) + eye(91, 24, 3) + '<path d="M82 29Q87 33 92 29" fill="none" stroke-width="1.8"/>' + dot(77, 28, 2.2, '#ffa3ad') + dot(96, 28, 2.2, '#ffa3ad') +
      '<g class="gr-wave"><path d="M96 28Q108 22 108 10" stroke-width="4.5" fill="none"/><circle cx="108" cy="8" r="4" fill="' + SKIN + '" stroke-width="2"/></g></g>' +
      '<path d="M44 42V22" stroke-width="2.5" fill="none"/><path class="gr-flutter" d="M44 22L66 24L60 30L66 36L44 34Z" fill="#d62f2f" stroke-width="2"/></g>' +
      '<rect x="10" y="58" width="136" height="22" rx="11" fill="#3a3f4a"/><path class="gr-tread" d="M16 59h124M16 79h124" stroke="#8a8f99" stroke-width="3" stroke-dasharray="6 8" fill="none"/>' +
      spin(30, 69, 7) + spin(56, 69, 7) + spin(82, 69, 7) + spin(108, 69, 7) + spin(130, 69, 7)); },
    // 7 Rocket dragster (flames shooting from the exhausts)
    function (c) { return wrap('<g transform="translate(20 4) scale(0.86)"><path d="M16 50Q-8 36 -14 48Q0 52 -12 56Q2 58 -10 64Q4 62 -6 70Q10 66 16 62Z" fill="#ff8a1f"/><path d="M16 53Q-2 46 -6 54Q4 56 -4 60Q8 60 16 58Z" fill="#ffe066" stroke-width="2"/><rect x="14" y="48" width="14" height="6" rx="2" fill="#8a8f99"/><rect x="14" y="58" width="14" height="6" rx="2" fill="#8a8f99"/><path d="M12 60L110 52Q150 54 156 62Q150 70 110 70L12 66Z" fill="' + c + '"/><path d="M22 58L32 38L46 56Z" fill="' + shade(c, -45) + '"/><circle cx="96" cy="52" r="8" fill="' + GLASS + '"/>' + wheel(34, 72, 10) + wheel(132, 72, 10) + '</g>'); },
    // 8 Giant snail
    function (c) { return wrap(
      '<path class="gr-trail" d="M2 80H34" stroke="#bfe3f5" stroke-width="3" stroke-dasharray="6 6" fill="none"/>' +
      '<g transform="translate(-2 6) scale(0.92)"><g class="gr-bob">' +
      '<path d="M16 76Q14 64 34 64L128 64Q152 64 150 76Q148 82 132 82L26 82Q16 82 16 76Z" fill="#cfd88a"/>' +
      fine('<path d="M30 74Q60 78 120 74" fill="none" stroke="#aebb62"/>') +
      '<circle cx="136" cy="58" r="21" fill="#cfd88a"/>' +
      '<g class="gr-feel"><path d="M130 42L128 20M143 42L150 20" fill="none" stroke="#cfd88a" stroke-width="5"/>' + '<circle cx="128" cy="17" r="7" fill="#fff"/><circle cx="151" cy="17" r="7" fill="#fff"/>' + eye(129, 17, 3.6) + eye(152, 17, 3.6) + '</g>' +
      '<path d="M127 63Q137 74 149 63" fill="none" stroke-width="3"/>' + dot(124, 62, 4.5, '#ffa3ad') + dot(150, 60, 3.6, '#ffa3ad') +
      '<circle cx="72" cy="44" r="30" fill="' + c + '"/>' + fine('<path d="M72 44m-19 0a19 19 0 1 1 19 19M72 44m-9 0a9 9 0 1 1 9 9" fill="none" stroke="' + shade(c, -55) + '" stroke-width="2.6"/><path d="M56 28Q64 20 74 20" stroke="#fff" fill="none" stroke-width="3" stroke-opacity="0.7"/>') +
      '<g transform="translate(72 14) scale(1.35) translate(-72 -14)"><circle cx="72" cy="12" r="10" fill="' + SKIN + '"/><path d="M60 11Q72-5 84 11Z" fill="#d62f2f"/><path d="M60 11H86" stroke-width="3" fill="none"/>' +
      eye(69, 14, 3) + eye(77, 14, 3) + '<path d="M68 19Q73 23 79 19" fill="none" stroke-width="1.8"/>' +
      '<g class="gr-wave"><path d="M82 18L100 8" stroke-width="4.5" fill="none"/><circle cx="102" cy="6" r="4" fill="' + SKIN + '" stroke-width="2"/></g></g>' +
      '</g></g>'); },
  ];

  /** The vehicle of team number i (0-based) in the team's colour, as an SVG string. */
  function vehicle(i, color) { return ART[((i % ART.length) + ART.length) % ART.length](color || '#ffb703'); }
  function name(i) { return NAMES[((i % NAMES.length) + NAMES.length) % NAMES.length]; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /** The overtaking scene for a banner: team A (index ia) blasts past team B (index ib). */
  function overtake(ia, ca, na, ib, cb, nb) {
    return '<div class="ovt"><i class="ovt-road"></i><i class="ovt-line"></i>' +
      '<div class="ovt-car b" style="--c:' + cb + '">' + vehicle(ib, cb) + '<em>' + esc(nb) + '</em></div>' +
      '<div class="ovt-car a" style="--c:' + ca + '">' + vehicle(ia, ca) + '<em>' + esc(na) + '</em></div>' +
      '<span class="ovt-wind"></span></div>';
  }

  // racing puns for the big pop-ups: [title, sub]; {t} = the team, {n} = squares, {place} = 1st / 2nd / 3rd / the race
  var POOLS = {
    right: [['PEDAL TO THE METAL!', '{t} floors it!'], ['VROOM VROOM!', '{t} hits the gas!'], ['GREEN LIGHT!', '{t} is off like a rocket!'], ['FULL THROTTLE!', 'Nothing can stop {t}!'],
      ['NITRO ON!', '{t} is burning rubber!'], ['LEFT IN THE DUST!', '{t} is racing ahead!'], ['TIRES SCREECHING!', '{t} takes the corner like a pro!'], ['ENGINES ROARING!', '{t} is on a roll!'],
      ['TURBO CHARGED!', 'Great driving, {t}!'], ['FAST AND FURIOUS!', '{t} knows the way!'], ['SHIFTING GEARS!', '{t} is in high gear!'], ['SMOOTH DRIVING!', '{t} owns the track!']],
    riskWin: [['NITRO RUSH!', '{t} rolls 2 GOLDEN DICE!'], ['ALL-IN OVERDRIVE!', '{t} rolls 2 GOLDEN DICE!'], ['RISK PAID OFF!', '{t} rolls 2 GOLDEN DICE!']],
    go: [['TURBO BOOST!', '{t}: forward {n}!'], ['NITRO STRIP!', '{t} rockets forward {n}!'], ['SPEED PAD!', '{t} zooms ahead {n}!'], ['SLIPSTREAM!', '{t} drafts forward {n}!'], ['GREEN FLAG ZONE!', '{t}: forward {n}!']],
    back: [['OIL SLICK!', '{t}: back {n}!'], ['FLAT TIRE!', '{t} drops back {n}!'], ['ROAD WORKS!', '{t} takes a detour back {n}!'], ['SPIN OUT!', '{t} spins back {n}!'], ['GRAVEL TRAP!', '{t} slides back {n}!']],
    again: [['ROLL AGAIN!', '{t} gets another roll!'], ['BONUS LAP!', '{t} rolls again!'], ['SECOND GEAR!', '{t} shifts up and rolls again!']],
    finish: [['FINISH LINE!', '{t} finishes {place}!'], ['CHECKERED FLAG!', '{t} finishes {place}!'], ['WHAT A RACE!', '{t} finishes {place}!']],
    shield: [['ROLL CAGE!', '{t} does not move back!'], ['AIRBAG!', '{t} stays on the track!']],
    skip: [['PIT STOP!', '{t} misses this turn: {why}. Your pit crew will have you roaring again soon!'], ['RED FLAG!', '{t} sits this one out: {why}. Back on the track next turn!'], ['TOWED TO THE PITS!', '{t} loses a turn: {why}. Hang in there, the race is long!']],
    bounce: [['EXACT FINISH!', '{t} overshot the finish and bounced back {n}. You must roll the exact number to cross the line!'], ['TOO FAST!', '{t} roared past the line and bounced back {n}. To win, roll the exact number!'], ['BRAKE, BRAKE!', '{t} overshot FINISH and rolls back {n}. Only an exact roll crosses the line!']],
    free: [['FREE LAP!', '{t} rolls for free!'], ['PIT CREW TO THE RESCUE!', '{t} rolls for free!']],
  };
  // wrong answers: INCORRECT plus an encouraging racing line
  var ENC = ['Just a flat tire! Fix it and roll on!', 'Pit stop time! You can still catch up!', 'Even Formula 1 drivers spin out!', 'Shake it off and keep racing!',
    'Check your mirrors: the race is far from over!', 'Time to refuel and try again!', 'A bumpy road, but the race is long!', 'Out of gas? Not for long!'];

  // chance cards: the same effects as before, told as a racing story ("then" is what happens)
  var CHANCE = {
    back2: ['FLAT TIRE!', 'A sharp stone cuts your tire! Limp back 2 squares.'],
    ahead3: ['SLIPSTREAM!', 'You catch the draft of the car in front! Zoom ahead 3 squares.'],
    ahead1: ['TAILWIND!', 'A little tailwind pushes you along. Move ahead 1 square.'],
    roll2: ['NITRO BOOST!', 'The crew bolts on a nitro boost! Roll 2 dice right now.'],
    again: ['GREEN LIGHT!', 'Green light all the way! Roll again.'],
    dbl: ['TWIN TURBO!', 'Twin turbo installed! Your next right answer rolls 2 dice.'],
    skip: ['PIT STOP!', 'Engine trouble! Your crew needs a pit stop: skip your next turn.'],
    mathsci: ['RACE ENGINEER!', 'Your race engineer calls on the radio: your next question is a math or science question.'],
    swap: ['OVERTAKE!', 'Time to overtake! Switch places with the team of your choice.'],
    shield: ['ROLL CAGE!', 'You fit a roll cage 🛡: your next wrong answer does not move you back.'],
    others: ['OIL SPILL!', 'Oil spill on the track! Every other team goes back 1 square.'],
    leap: ['HAIRPIN SHORTCUT!', 'You spot a shortcut through the hairpin! Jump just past the team in front of you.'],
  };
  var SECRET = {
    trap: ['🚧 Secret road block!', '{t} hits a hidden barrier and sits in the pits: skip the next turn.'],
    slide: ['🚀 Secret shortcut!', '{t} finds a hidden shortcut and zooms forward {n} squares!'],
    trapSq: '🚧', slideSq: '🚀',
  };

  /** One pool of five vehicles (Henry, Dec 22: pig buggy, toilet racer, tuk-tuk, tank, snail, redrawn and animated; earlier it was eight). A single choice = every team draws from it, no pick screen. */
  // Nov 26: the Giant sneaker (0) was taken out of the draw (its drawing stays, so an older saved race still shows it)
  var CHOICES = [{ id: 'all', label: 'All', sub: 'Every vehicle', pool: [1, 2, 5, 6, 8] }];
  window.KruRacing = { CHOICES: CHOICES, palette: COLORS, WHY: { skip: 'engine trouble and a pit stop', trap: 'a hidden road block' }, REVEAL: REVEAL, color: function (i) { return COLORS[((i % COLORS.length) + COLORS.length) % COLORS.length]; }, pool: NAMES.map(function (n, i) { return { name: n, color: COLORS[i % COLORS.length] }; }), PREFIX: '🏁 ', OVERTAKE: { title: 'OVERTAKE!', verb: 'blasts past' }, count: ART.length, name: name, vehicle: vehicle, overtake: overtake, shade: shade, POOLS: POOLS, ENC: ENC, CHANCE: CHANCE, SECRET: SECRET };
})();
