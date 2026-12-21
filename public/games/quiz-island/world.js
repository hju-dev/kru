/* Quiz Island world (Dec 21): the drawn sea, islands and boats. Same look as the crew (thick dark outline, flat shaded colour,
   little details) and everything idles: palms sway, foam breathes, flags wave, smoke rises, boats sail, gulls glide.
   QIWorld.tile(kind, { c: cellNumber }) -> an <svg class="il"> for a map tile (viewBox 0 0 120 70).
   QIWorld.sea() -> the animated sea decoration that sits behind the island grid. Animation is in world.css. */
(function () {
  'use strict';
  var INK = '#1b2a3a';
  function o(w) { return ' stroke="' + INK + '" stroke-width="' + (w || 2) + '" stroke-linejoin="round" stroke-linecap="round"'; }
  function svg(cls, body) { return '<svg class="il ' + cls + '" viewBox="0 -6 120 76" preserveAspectRatio="xMidYMax meet" aria-hidden="true">' + body + '</svg>'; }
  function d(n) { return ' style="animation-delay:-' + ((n * 0.73) % 4).toFixed(2) + 's"'; }

  /** The shared sand base: foam ring, wet sand, dry sand, a bit of grass. */
  function sand(n, opt) {
    opt = opt || {};
    var rx = opt.rx || 46;
    return '<g class="il-foam"' + d(n) + '><ellipse cx="60" cy="50" rx="' + (rx + 9) + '" ry="17" fill="#fff" opacity="0.5"/><ellipse cx="60" cy="50" rx="' + (rx + 4) + '" ry="14.5" fill="#bff1ff" opacity="0.7"/></g>' +
      '<ellipse cx="60" cy="49" rx="' + rx + '" ry="13.5" fill="#d9b25f"' + o() + '/>' +
      '<ellipse cx="60" cy="46.4" rx="' + (rx - 3) + '" ry="11.5" fill="#f4dc92"/>' +
      '<path d="M22 44q10-6 20-6" stroke="#fff6cc" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.8"/>' +
      (opt.grass === false ? '' : '<ellipse cx="62" cy="42" rx="' + (rx * 0.5) + '" ry="6" fill="#5fcf7a"/><path d="M44 41q8-4 16-3" stroke="#9af0a8" stroke-width="2" fill="none" stroke-linecap="round"/>');
  }
  /** A palm: curved trunk and five fronds that sway from the crown. */
  function palm(x, y, s, n) {
    var fr = '', i, a = [-160, -120, -75, -30, 15];
    for (i = 0; i < a.length; i++) {
      fr += '<path transform="rotate(' + a[i] + ')" d="M0 0C8-9 22-9 28 1C20-2 10-2 0 0Z" fill="' + (i % 2 ? '#2fbf71' : '#3fd685') + '"' + o(1.6) + '/>';
    }
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M0 0C3-12 4-24 10-34" fill="none" stroke="' + INK + '" stroke-width="7.4" stroke-linecap="round"/><path d="M0 0C3-12 4-24 10-34" fill="none" stroke="#a9693a" stroke-width="4.2" stroke-linecap="round"/>' +
      '<path d="M2-8l5-1M4-16l5-1M6-24l5-1" stroke="#7a4a22" stroke-width="1.4" stroke-linecap="round"/>' +
      '<g class="il-palm"' + d(n) + ' style="animation-delay:-' + ((n * 0.9) % 3).toFixed(2) + 's"><g transform="translate(10 -34)">' + fr + '<circle cx="-2" cy="3" r="3.2" fill="#7a4b1f"' + o(1.2) + '/><circle cx="3" cy="4" r="3.2" fill="#8d5a28"' + o(1.2) + '/></g></g></g>';
  }
  function rocks(x, y) {
    return '<g transform="translate(' + x + ' ' + y + ')"><path d="M0 0l4-9 9-1 5 8z" fill="#9aa3b2"' + o(1.6) + '/><path d="M12 0l3-6 7 0 3 6z" fill="#b8c0cc"' + o(1.4) + '/></g>';
  }
  function crab(x, y, n) {
    return '<g class="il-crab" transform="translate(' + x + ' ' + y + ')"' + d(n) + '><ellipse cx="0" cy="0" rx="5.4" ry="3.4" fill="#ff6b4a"' + o(1.4) + '/><path d="M-5-1l-4-4M5-1l4-4" stroke="#ff6b4a" stroke-width="2.2" stroke-linecap="round"/><circle cx="-2" cy="-4" r="1.3" fill="#fff"' + o(0.8) + '/><circle cx="2" cy="-4" r="1.3" fill="#fff"' + o(0.8) + '/></g>';
  }
  function shells(x, y) {
    return '<g transform="translate(' + x + ' ' + y + ')"><path d="M0 0a5 4 0 0 1 10 0z" fill="#ff9ec7"' + o(1.2) + '/><path d="M5 0v-4M2.4 0l-1-3M7.6 0l1-3" stroke="#fff" stroke-width="0.9"/></g>';
  }
  function tent(x, y) {
    return '<g transform="translate(' + x + ' ' + y + ')"><path d="M0 0l9-16 9 16z" fill="#ef5b4b"' + o(1.8) + '/><path d="M9-16l-3 16M9-16l3 16" stroke="#fff" stroke-width="1.6" opacity="0.8"/><path d="M6 0l3-7 3 7z" fill="#5a2a14"/></g>';
  }
  /** A waving flag in a team colour. */
  function flag(x, y, c) {
    return '<g transform="translate(' + x + ' ' + y + ')"><path d="M0 0V-36" stroke="' + INK + '" stroke-width="4.6" stroke-linecap="round"/><path d="M0 0V-36" stroke="#e9d9b0" stroke-width="2" stroke-linecap="round"/><circle cx="0" cy="-37" r="2.6" fill="#f5b82e"' + o(1) + '/>' +
      '<g class="il-flag"><path d="M1-34C9-38 15-30 23-34L23-18C15-14 9-22 1-18Z" fill="' + c + '"' + o(2) + '/><path d="M3-31C9-33 14-28 20-31" stroke="#fff" stroke-width="1.6" fill="none" opacity="0.6" stroke-linecap="round"/></g></g>';
  }
  function sparkle(x, y, n, s) {
    return '<path class="il-spark"' + d(n) + ' transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')" d="M0-6l1.8 4.2L6 0l-4.2 1.8L0 6l-1.8-4.2L-6 0l4.2-1.8z" fill="#fff6b0"/>';
  }

  var VARIANTS = [
    function (n) { return palm(40, 43, 0.56, n) + shells(70, 48); },
    function (n) { return palm(34, 44, 0.42, n) + palm(78, 42, 0.58, n + 3); },
    function (n) { return rocks(78, 44) + palm(40, 43, 0.56, n) + crab(62, 50, n); },
    function (n) { return palm(76, 42, 0.56, n) + tent(34, 47); },
  ];
  function plain(c) { var n = c || 0; return svg('il-plain', sand(n) + VARIANTS[n % VARIANTS.length](n)); }

  function gem(c) {
    var n = c || 0;
    return svg('il-treasure', sand(n, { grass: false }) +
      '<ellipse cx="60" cy="44" rx="16" ry="5" fill="#c98a00"/><ellipse cx="60" cy="42" rx="16" ry="5" fill="#ffd34d"' + o(1.6) + '/>' +
      '<g class="il-gem"><path d="M46 28l7-9h14l7 9-14 16z" fill="#35c7ff"' + o(2.2) + '/><path d="M46 28h28M53 19l7 25 7-25M60 19v0" fill="none" stroke="#e8fbff" stroke-width="1.6" stroke-linejoin="round"/><path d="M53 28l7-9 7 9z" fill="#8fe6ff"/><path d="M50 26l4-4" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></g>' +
      sparkle(40, 22, n, 1.1) + sparkle(82, 26, n + 2, 0.9) + sparkle(64, 10, n + 4, 0.8));
  }
  /** A claimed island: the same island with a big flag in the team colour and a coloured ring in the foam. */
  function owned(c) {
    var n = c || 0;
    return svg('il-owned', '<ellipse class="il-ring" cx="60" cy="50" rx="58" ry="19" fill="none" stroke="var(--c)" stroke-width="3.4" opacity="0.95"/>' + sand(n) + VARIANTS[n % VARIANTS.length](n).replace(/<g class="il-crab"/g, '<g class="il-crab"') + flag(92, 46, 'var(--c)'));
  }
  function volcano(c) {
    var n = c || 0;
    return svg('il-volcano', '<g class="il-foam"' + d(n) + '><ellipse cx="60" cy="52" rx="52" ry="15" fill="#fff" opacity="0.4"/></g>' +
      '<ellipse cx="60" cy="52" rx="44" ry="12" fill="#3d3646"' + o() + '/>' +
      '<g class="il-smoke"><circle cx="58" cy="14" r="7" fill="#8e8896"/><circle cx="68" cy="8" r="6" fill="#a39daa"/><circle cx="52" cy="6" r="5" fill="#a39daa"/></g>' +
      '<g class="il-smoke b"><circle cx="64" cy="14" r="6" fill="#8e8896"/><circle cx="54" cy="10" r="5" fill="#a39daa"/></g>' +
      '<path d="M26 52l24-34h20l24 34z" fill="#6b4a3a"' + o(2.2) + '/><path d="M50 18h20l-4 7-6-3-5 6-5-5z" fill="#ff5a1f"' + o(1.4) + '/>' +
      '<path class="il-lava" d="M56 26c-2 10-8 16-10 24M64 28c3 8 8 14 12 22" fill="none" stroke="#ffb03a" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M34 46l8-12" stroke="#8a6350" stroke-width="2.4" stroke-linecap="round"/>');
  }
  function pirate(c) {
    var n = c || 0;
    return svg('il-pirate', '<g class="il-foam"' + d(n) + '><ellipse cx="60" cy="52" rx="50" ry="15" fill="#fff" opacity="0.4"/></g>' +
      '<ellipse cx="60" cy="50" rx="42" ry="12" fill="#3d3646"' + o() + '/><path d="M28 48l10-12 10 12zM70 48l9-9 9 9z" fill="#59506a"' + o(1.6) + '/>' +
      '<path d="M60 48V8" stroke="' + INK + '" stroke-width="4.6" stroke-linecap="round"/><path d="M60 48V8" stroke="#8a5a2b" stroke-width="2" stroke-linecap="round"/>' +
      '<g class="il-flag"><path d="M61 10C70 6 78 14 90 10L90 28C78 32 70 24 61 28Z" fill="#14141c"' + o(2) + '/><circle cx="74" cy="17" r="4.2" fill="#fff"/><path d="M68 24l12-6M68 18l12 6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g>');
  }
  function chest(c) {
    var n = c || 0;
    return svg('il-chest', sand(n, { grass: false }) +
      '<g class="il-chest"><path d="M38 44h44v-14H38z" fill="#a8622a"' + o(2.2) + '/><path d="M38 30c0-12 44-12 44 0z" fill="#c07a3a"' + o(2.2) + '/><path d="M38 36h44" stroke="#f5b82e" stroke-width="3.4"/><rect x="55" y="32" width="10" height="9" rx="2" fill="#ffd34d"' + o(1.4) + '/></g>' +
      '<path d="M40 30c6-4 34-4 40 0" fill="none" stroke="#ffd34d" stroke-width="3"/>' + sparkle(36, 22, n, 1) + sparkle(86, 24, n + 2, 0.9) + sparkle(60, 14, n + 3, 0.8));
  }
  function raid(c) {
    var n = c || 0;
    return svg('il-raid', sand(n, { grass: false }) +
      '<path d="M44 42l32-24M76 42L44 18" stroke="' + INK + '" stroke-width="7" stroke-linecap="round"/><path d="M44 42l32-24M76 42L44 18" stroke="#dfe6ee" stroke-width="3.4" stroke-linecap="round"/>' +
      '<path d="M40 40l8 4M80 40l-8 4" stroke="#f5b82e" stroke-width="4" stroke-linecap="round"/>');
  }
  /** The Kraken surfaces: a red head with eyes and waving tentacles. */
  function kraken(c) {
    var n = c || 0;
    return svg('il-kraken', '<ellipse cx="60" cy="54" rx="40" ry="10" fill="#0a5f8f" opacity="0.5"/>' +
      '<g class="il-tent"' + d(n) + '><path d="M30 56C14 52 12 36 22 30" fill="none" stroke="' + INK + '" stroke-width="9.6" stroke-linecap="round"/><path d="M30 56C14 52 12 36 22 30" fill="none" stroke="#e63946" stroke-width="6" stroke-linecap="round"/></g>' +
      '<g class="il-tent c"' + d(n) + '><path d="M44 56C40 63 32 62 30 69" fill="none" stroke="' + INK + '" stroke-width="8" stroke-linecap="round"/><path d="M44 56C40 63 32 62 30 69" fill="none" stroke="#c92e3d" stroke-width="4.6" stroke-linecap="round"/></g>' +
      '<g class="il-tent d"' + d(n) + '><path d="M76 56C80 63 88 62 90 69" fill="none" stroke="' + INK + '" stroke-width="8" stroke-linecap="round"/><path d="M76 56C80 63 88 62 90 69" fill="none" stroke="#c92e3d" stroke-width="4.6" stroke-linecap="round"/></g>' +
      '<g class="il-tent e"' + d(n) + '><path d="M36 54C26 60 16 58 12 66" fill="none" stroke="' + INK + '" stroke-width="8" stroke-linecap="round"/><path d="M36 54C26 60 16 58 12 66" fill="none" stroke="#c92e3d" stroke-width="4.6" stroke-linecap="round"/></g>' +
      '<g class="il-tent f"' + d(n) + '><path d="M84 54C94 60 104 58 108 66" fill="none" stroke="' + INK + '" stroke-width="8" stroke-linecap="round"/><path d="M84 54C94 60 104 58 108 66" fill="none" stroke="#c92e3d" stroke-width="4.6" stroke-linecap="round"/></g>' +
      '<g class="il-tent g"' + d(n) + '><path d="M53 57C52 64 47 66 48 70" fill="none" stroke="' + INK + '" stroke-width="8" stroke-linecap="round"/><path d="M53 57C52 64 47 66 48 70" fill="none" stroke="#c92e3d" stroke-width="4.6" stroke-linecap="round"/></g>' +
      '<g class="il-tent h"' + d(n) + '><path d="M67 57C68 64 73 66 72 70" fill="none" stroke="' + INK + '" stroke-width="8" stroke-linecap="round"/><path d="M67 57C68 64 73 66 72 70" fill="none" stroke="#c92e3d" stroke-width="4.6" stroke-linecap="round"/></g>' +
      '<g class="il-tent b"' + d(n) + '><path d="M90 56C106 52 108 36 98 30" fill="none" stroke="' + INK + '" stroke-width="9.6" stroke-linecap="round"/><path d="M90 56C106 52 108 36 98 30" fill="none" stroke="#e63946" stroke-width="6" stroke-linecap="round"/></g>' +
      '<g class="il-head"><path d="M34 52C30 20 46 8 60 8C74 8 90 20 86 52C76 58 44 58 34 52Z" fill="#e63946"' + o(2.4) + '/><path d="M46 16c-4 8-4 18 0 26M74 16c4 8 4 18 0 26" fill="none" stroke="#b3122a" stroke-width="2.4" opacity="0.7"/>' +
      '<circle cx="48" cy="34" r="8" fill="#fff"' + o(1.8) + '/><circle cx="72" cy="34" r="8" fill="#fff"' + o(1.8) + '/><g class="il-look"><circle cx="50" cy="36" r="4" fill="' + INK + '"/><circle cx="70" cy="36" r="4" fill="' + INK + '"/><circle cx="51.4" cy="34.4" r="1.4" fill="#fff"/><circle cx="71.4" cy="34.4" r="1.4" fill="#fff"/></g>' +
      '<path d="M38 22l16 6M82 22l-16 6" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/><path class="il-maw" d="M48 46q12 8 24 0" fill="#7a0f20"' + o(1.8) + '/><circle cx="40" cy="44" r="2.2" fill="#b3122a"/><circle cx="80" cy="44" r="2.2" fill="#b3122a"/></g>' +
      '<circle class="il-bub" cx="24" cy="48" r="3" fill="#cfeeff" opacity="0.8"/><circle class="il-bub b" cx="98" cy="46" r="2.4" fill="#cfeeff" opacity="0.8"/><circle class="il-bub c" cx="60" cy="62" r="2.2" fill="#cfeeff" opacity="0.8"/>');
  }
  function hurricane(c) {
    var n = c || 0;
    return svg('il-hurricane', '<ellipse cx="60" cy="54" rx="42" ry="10" fill="#0a5f8f" opacity="0.45"/><g class="il-spin"><path d="M60 28a4 4 0 1 1 8 0a9 9 0 1 1-18 0a15 15 0 1 1 30 0a21 21 0 1 1-42 0" fill="none" stroke="' + INK + '" stroke-width="8.4" stroke-linecap="round"/><path d="M60 28a4 4 0 1 1 8 0a9 9 0 1 1-18 0a15 15 0 1 1 30 0a21 21 0 1 1-42 0" fill="none" stroke="#e4f6ff" stroke-width="5" stroke-linecap="round"/></g>' +
      '<path d="M56 46l-8 10 8-3-2 9 10-12-7 2z" fill="#ffe27a"' + o(1.4) + '/>');
  }
  function tsunami(c) {
    var n = c || 0;
    return svg('il-tsunami', '<g class="il-surge"' + d(n) + '><path d="M10 58C14 30 40 8 70 14C92 18 98 36 86 40C80 30 66 28 62 40C74 42 78 52 74 58z" fill="#1d9bd8"' + o(2.4) + '/><path d="M20 56C26 38 42 24 62 24" fill="none" stroke="#7fd3ff" stroke-width="3" stroke-linecap="round"/><path d="M70 14c-10-2-20 2-26 8" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><circle cx="82" cy="22" r="2.4" fill="#fff"/><circle cx="90" cy="30" r="1.8" fill="#fff"/><circle cx="76" cy="12" r="1.8" fill="#fff"/></g>');
  }
  var KINDS = { plain: plain, owned: owned, treasure: gem, volcano: volcano, pirate: pirate, chest: chest, beard: chest, kidd: chest, raid: raid, kraken: kraken, hurricane: hurricane, tsunami: tsunami };
  function tile(kind, o2) { return (KINDS[kind] || plain)((o2 && o2.c) || 0); }


  // ---------- pop-up pictures: the same drawings, larger, on a patch of sea ----------
  var PROPS = [
    function (n) { return palm(46, 42, 0.95, n) + shells(70, 48); },
    function (n) { return '<g transform="translate(36 44)"><rect x="0" y="-18" width="30" height="18" fill="#c58a4e"' + o(2) + '/><path d="M-5-17l20-16 20 16z" fill="#e6b04a"' + o(2) + '/><rect x="11" y="-10" width="8" height="10" fill="#5a2a14"/></g>' + palm(82, 43, 0.6, n); },
    function (n) { return '<g transform="translate(46 44)"><path d="M3 0l4-34h12l4 34z" fill="#fff"' + o(2) + '/><path d="M5 -10h16l-1 8H6zM7 -24h12l-1 8H8z" fill="#d7263d"/><rect x="4" y="-42" width="18" height="8" fill="#2a3a4a"' + o(2) + '/><path d="M5 -42l8-10 8 10z" fill="#d7263d"' + o(2) + '/><path d="M22-38l26-8v16z" fill="#ffe27a" opacity="0.7"/></g>'; },
    function (n) { return tent(34, 46) + '<g transform="translate(76 46)"><path d="M-8 0l16-3M-8-3l16 3" stroke="#7a4a22" stroke-width="3.4" stroke-linecap="round"/><path class="il-smoke" d="M0-3c-7-5-3-12 0-19 2 6 9 8 5 19z" fill="#ff8a1f"' + o(1.2) + '/><path d="M0-3c-3-2-1-6 0-10 2 2 4 4 2 10z" fill="#ffd34d"/></g>'; },
    function (n) { return '<path d="M42 30l30 22M72 30L42 52" stroke="' + INK + '" stroke-width="10" stroke-linecap="round"/><path d="M42 30l30 22M72 30L42 52" stroke="#d7263d" stroke-width="6" stroke-linecap="round"/>' + palm(88, 43, 0.6, n); },
    function (n) { return palm(40, 43, 0.9, n) + '<g class="il-head" transform="translate(70 18)"><ellipse cx="0" cy="8" rx="6" ry="9" fill="#d7263d"' + o(1.6) + '/><circle cx="0" cy="-3" r="6" fill="#d7263d"' + o(1.6) + '/><path d="M5-3l8 3-7 3z" fill="#ffc94a"' + o(1.2) + '/><circle cx="1.6" cy="-4" r="1.6" fill="#fff"/><path d="M-5 10c-8 6-8 14-4 18 4-6 6-12 4-18z" fill="#2c7be5"' + o(1.2) + '/></g>'; },
    function (n) { return '<g transform="translate(50 44)"><path d="M0 0V-34" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/><path d="M-22-32a22 14 0 0 1 44 0z" fill="#ef5b4b"' + o(2) + '/><path d="M-8-32a8 12 0 0 1 8-12M6-32a8 12 0 0 0-6-12" fill="#fff" opacity="0.7"/></g><path d="M68 46l8-14h14l-4 14z" fill="#4cc9f0"' + o(1.6) + '/>'; },
    function (n) { return '<g transform="translate(40 44)"><rect x="0" y="-22" width="40" height="22" fill="#eed19a"' + o(2) + '/><path d="M0-22v-7h9v7M15-22v-7h9v7M31-22v-7h9v7" fill="#eed19a"' + o(2) + '/><path d="M14 0v-9a6 6 0 0 1 12 0v9z" fill="#a87c33"/></g>'; },
  ];
  function pop(kind, opt) {
    opt = opt || {};
    var i = opt.c || 0, c = opt.color || '#ffb703', sea = '<ellipse cx="60" cy="54" rx="58" ry="18" fill="#1d9bd8" opacity="0.5"/>', body;
    if (kind === 'isle') {
      body = sea + sand(i) + PROPS[i % PROPS.length](i) + flag(96, 46, c);
    } else {
      body = tile(kind, { c: i }).replace(/^<svg[^>]*>|<\/svg>$/g, '');
    }
    return '<svg class="il pop" viewBox="-4 -14 128 88" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="--c:' + c + '">' + body + '</svg>';
  }

  // ---------- the sea behind the islands: boats, gulls and a jumping dolphin ----------
  function sailboat(sail, hull, flagc) {
    return '<svg viewBox="0 0 60 56" aria-hidden="true"><g class="bt-rock"><path d="M6 40h48l-8 12H14z" fill="' + hull + '"' + o(2.2) + '/><path d="M8 44h44" stroke="#fff" stroke-width="2" opacity="0.6"/>' +
      '<path d="M30 40V6" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/><g class="bt-sail"><path d="M32 8C46 14 50 28 50 38H32z" fill="' + sail + '"' + o(2) + '/></g><g class="bt-sail b"><path d="M28 14C18 20 14 30 14 38h14z" fill="#fff"' + o(2) + '/></g>' +
      '<g class="bt-flag"><path d="M30 6l9 3-9 3z" fill="' + flagc + '"' + o(1.4) + '/></g>' +
      '<g class="bt-crew"><circle cx="42" cy="36" r="3.2" fill="#f0c39a"' + o(1.4) + '/><path d="M39 40q3-4 6 0z" fill="' + flagc + '"' + o(1.2) + '/></g></g>' +
      '<g class="bt-wake"><path d="M2 50q8 4 16 0M44 50q8 4 14 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></g></svg>';
  }
  function dolphin() {
    return '<svg viewBox="0 0 60 40" aria-hidden="true"><path d="M4 30C14 4 40 0 54 14C48 12 44 16 44 22C40 30 20 38 4 30z" fill="#7fa6c6"' + o(2) + '/><path d="M18 32C28 28 38 24 44 22C40 30 28 36 18 32z" fill="#e8f4fb"/><path d="M26 8l6-8 3 10z" fill="#6a93b3"' + o(1.6) + '/><circle cx="46" cy="14" r="1.8" fill="' + INK + '"/></svg>';
  }
  function gull() {
    return '<svg viewBox="0 0 40 20" aria-hidden="true"><path class="gl-wing" d="M2 14C10 2 16 4 20 12C24 4 30 2 38 14C30 8 24 10 20 16C16 10 10 8 2 14z" fill="#fff"' + o(1.6) + '/></svg>';
  }
  function sea() {
    return '<i class="sea-w a"></i><i class="sea-w b"></i>' +
      '<span class="boat b1">' + sailboat('#ffd34d', '#c0472f', '#ef5b4b') + '</span>' +
      '<span class="boat b2">' + sailboat('#ff9ec7', '#2f6fbf', '#ffd34d') + '</span>' +
      '<span class="boat b3">' + sailboat('#9af0a8', '#7a4a22', '#35c7ff') + '</span>' +
      '<span class="gull g1">' + gull() + '</span><span class="gull g2">' + gull() + '</span>' +
      '<span class="dolph">' + dolphin() + '</span>';
  }
  window.QIWorld = { tile: tile, sea: sea, pop: pop, isleCount: PROPS.length };
})();
