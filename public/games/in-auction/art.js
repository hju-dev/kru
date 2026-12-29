/* InAuction pictures: every item is drawn here (original art, no photos). window.AuctionArt.item(key). */
(function () {
  'use strict';
  var O = ' stroke="#1c0d10" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  var ART = {
    box: { label: 'Box', body: '<path fill="#d9a86c" d="M18 40l42-14 42 14v48l-42 14-42-14z"/><path fill="#f0c58c" d="M18 40l42-14 42 14-42 14z"/><path fill="#c38f55" d="M60 54v48l42-14V40z"/><path fill="#f7dfb8" d="M36 34l42 14v18l-10 4V51L26 37z"/>' },
    crown: { label: 'Crown', body: '<path fill="#ffd23f" d="M20 90L14 34l26 24 20-36 20 36 26-24-6 56z"/><path fill="#e8a910" d="M20 90h80v12H20z"/><circle cx="60" cy="72" r="8" fill="#e0405e"/><circle cx="36" cy="76" r="5" fill="#4cc9f0"/><circle cx="84" cy="76" r="5" fill="#4cc9f0"/><circle cx="14" cy="34" r="6" fill="#ffd23f"/><circle cx="60" cy="22" r="6" fill="#ffd23f"/><circle cx="106" cy="34" r="6" fill="#ffd23f"/>' },
    sock: { label: 'Sock', body: '<path fill="#e9e4da" d="M44 14h34v48L56 92c-12 16-40 8-34-12 3-9 22-18 22-30z"/><path fill="#e0405e" d="M44 14h34v14H44z"/><path fill="#4cc9f0" d="M44 34h34v7H44zM24 76c14-2 22 8 24 22-12 8-32 0-24-22z"/><path fill="none" d="M92 30q9 8 0 16t0 16M106 38q7 7 0 14" />' },
    shorts: { label: 'Underwear', body: '<path fill="#f6f3ec" d="M16 34h88l-6 46-28 14-10-28-10 28-28-14z"/><path fill="#e0405e" d="M16 34h88l-2 14H18z"/><path fill="#e0405e" d="M36 58c4-6 12-2 8 5l-8 9-8-9c-4-7 4-11 8-5zM84 58c4-6 12-2 8 5l-8 9-8-9c-4-7 4-11 8-5z"/>' },
    duck: { label: 'Duck', body: '<path fill="#ffd23f" d="M22 66c0-4 8 0 16-2-12-8-12-36 14-36 20 0 24 20 16 32 14 2 26-6 34-10 6 24-10 48-40 48-24 0-40-14-40-32z"/><path fill="#ff8c32" d="M38 40l-24 6 24 10z"/><circle cx="48" cy="42" r="5" fill="#1c0d10"/><path fill="#f2b705" d="M56 78c10 10 28 8 34-6-10 0-24-2-34 6z"/>' },
    sword: { label: 'Sword', body: '<path fill="#dfe8ef" d="M98 14l8 8-52 60-16-16z"/><path fill="#a9bccb" d="M106 22L54 82l-8-8z"/><path fill="#ffd23f" d="M24 58l38 38-10 8-36-36z"/><path fill="#8a5a36" d="M26 82l12 12-18 16-10-10z"/><circle cx="14" cy="106" r="8" fill="#ffd23f"/>' },
    painting: { label: 'Painting', body: '<path fill="#ffd23f" d="M14 22h92v78H14z"/><path fill="#9fd8f0" d="M26 34h68v54H26z"/><circle cx="76" cy="48" r="8" fill="#fff1a8"/><path fill="#5aa66a" d="M26 88l22-30 16 18 12-10 18 22z"/><path fill="none" d="M46 22l14-12 14 12"/>' },
    vase: { label: 'Vase', body: '<path fill="#3f8fc4" d="M44 16h32l-6 18c20 10 28 26 24 44-3 16-14 28-18 28H44c-4 0-15-12-18-28-4-18 4-34 24-44z"/><path fill="#f6f3ec" d="M28 66q16-12 32 0t32 0l-1 12q-15 12-31 0t-31 0z"/><path fill="#ffd23f" d="M42 14h36v8H42z"/>' },
    chest: { label: 'Chest', body: '<path fill="#8a5a36" d="M16 58h88v44H16z"/><path fill="#a86d40" d="M16 58c0-22 14-32 30-32h28c16 0 30 10 30 32z"/><path fill="#ffd23f" d="M16 54h88v10H16zM28 30h10v72H28zM82 30h10v72H82z"/><path fill="#ffd23f" d="M50 58h20v22H50z"/><circle cx="60" cy="68" r="4" fill="#1c0d10"/>' },
    shoe: { label: 'Shoe', body: '<path fill="#e0405e" d="M14 50h28l14 16 34 8c14 3 18 12 16 22H14z"/><path fill="#f6f3ec" d="M12 92h96v12H12z"/><path fill="none" d="M46 60l-8 8M58 70l-8 8"/><path fill="#f6f3ec" d="M20 58h16v8H20z"/>' },
    phone: { label: 'Phone', body: '<path fill="#2b2f3a" d="M34 10h52a8 8 0 018 8v84a8 8 0 01-8 8H34a8 8 0 01-8-8V18a8 8 0 018-8z"/><path fill="#9fd8f0" d="M34 22h52v72H34z"/><path fill="none" d="M52 22l10 24-14 12 22 36"/><circle cx="60" cy="102" r="4" fill="#f6f3ec"/>' },
    trophy: { label: 'Trophy', body: '<path fill="none" stroke="#e8a910" stroke-width="8" d="M34 30H18c0 20 10 28 22 28M86 30h16c0 20-10 28-22 28"/><path fill="#ffd23f" d="M32 16h56v30c0 20-14 32-28 32S32 66 32 46z"/><path fill="#e8a910" d="M52 78h16v16H52z"/><path fill="#8a5a36" d="M36 94h48v14H36z"/>' },
    pizza: { label: 'Pizza', body: '<path fill="#ffd166" d="M16 28q44-18 88 0L60 110z"/><path fill="#c9823c" d="M16 28q44-18 88 0l-6 12q-38-14-76 0z"/><circle cx="46" cy="52" r="9" fill="#e0405e"/><circle cx="74" cy="56" r="9" fill="#e0405e"/><circle cx="60" cy="80" r="8" fill="#e0405e"/>' },
    rock: { label: 'Rock', body: '<path fill="#9a98a6" d="M18 92l8-36 22-24 30-4 22 26 6 30-20 16H38z"/><path fill="#b9b7c4" d="M26 56l22-24 30-4-18 22z"/><circle cx="52" cy="66" r="5" fill="#1c0d10"/><circle cx="78" cy="66" r="5" fill="#1c0d10"/><path fill="none" d="M56 82q9 7 18 0"/>' },
    hat: { label: 'Hat', body: '<path fill="#2b2f3a" d="M34 22h52l-4 62H38z"/><path fill="#e0405e" d="M37 66h46l-1 14H38z"/><ellipse cx="60" cy="88" rx="48" ry="12" fill="#2b2f3a"/>' },
  };
  // Pass 1 (Henry's three-pass art plan): per item, a top-left highlight, a bottom-right shadow and small details.
  // Drawn over the shapes above without outlines. hi/lo are see-through, so each takes the color underneath.
  function hi(d, o) { return '<path fill="#fff" opacity="' + (o || 0.45) + '" d="' + d + '"/>'; }
  function lo(d, o) { return '<path fill="#3a0f18" opacity="' + (o || 0.26) + '" d="' + d + '"/>'; }
  function dot(x, y, r, c, o) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (c || '#fff') + '" opacity="' + (o || 1) + '"/>'; }
  function ink(d, w, c, o) { return '<path fill="none" stroke="' + (c || '#1c0d10') + '" stroke-width="' + (w || 2) + '" opacity="' + (o || 0.45) + '" d="' + d + '"/>'; }
  function star(x, y, r) { return '<path class="au-glint" fill="#fff" d="M' + x + ' ' + (y - r) + 'q1 ' + (r - 1) + ' ' + r + ' ' + r + 'q-' + (r - 1) + ' 1 -' + r + ' ' + r + 'q-1 -' + (r - 1) + ' -' + r + ' -' + r + 'q' + (r - 1) + ' -1 ' + r + ' -' + r + 'z"/>'; }
  var TONES = {
    box: lo('M62 56l38-13v43l-38 13z') + hi('M23 40l37-12 14 5-38 13z') + ink('M24 48v34M31 51v34', 2) + ink('M70 80l22-8M70 88l22-8', 3, '#6d4526', 0.5) + hi('M20 45l4 1v36l-4-1z', 0.35),
    crown: hi('M23 42l5 5 5 40h-9z') + lo('M82 66l14-13-5 35H78z') + lo('M62 92h36v9H62z') + hi('M23 92h50v4H23z', 0.6) + dot(57, 69, 3, '#fff', 0.8) + dot(34, 74, 1.6) + dot(82, 74, 1.6) + ink('M26 96h6M44 96h6M70 96h6M88 96h6', 3, '#7a5200', 0.7) + star(30, 52, 8) + star(96, 24, 6),
    sock: hi('M48 46h7v18q-2 12-16 24-8 2-8-4 17-12 17-26z', 0.7) + lo('M68 48h8v14L57 90q-6 8-14 8 25-22 25-50z', 0.2) + ink('M50 16v10M58 16v10M66 16v10M72 16v10', 2, '#7a1228', 0.6) + ink('M34 80l8 4M32 88l10 4M38 96l6 1', 2, '#0d5c7c', 0.7),
    shorts: hi('M22 52h12l2 20-10-5z', 0.7) + lo('M82 52h18l-4 26-24 13-6-19q18-2 16-20z', 0.16) + ink('M60 50v22M24 40h72', 2) + dot(56, 41, 2.6, '#ffd23f') + dot(64, 41, 2.6, '#ffd23f') + ink('M36 62q3-3 6-1M78 62q3-3 6-1', 2, '#fff', 0.9),
    duck: hi('M42 34q10-8 20 0-10-2-18 6z', 0.7) + lo('M26 72q8 28 36 29 28 1 38-30-2 34-38 38-30 0-36-37z', 0.24) + dot(46, 40, 2) + hi('M20 45l16-3-2 6z', 0.5) + ink('M64 84q12 6 22 1M66 91q9 4 17 1', 2, '#8a5a00', 0.6) + ink('M10 108q10-5 20 0t20 0 20 0 20 0 20 0', 3, '#4cc9f0', 0.8),
    sword: hi('M97 19l4 4-48 54-4-4z', 0.9) + lo('M103 26L56 80l-4-4z', 0.3) + hi('M28 61l30 30-3 2-30-30z', 0.6) + ink('M24 86l10 10M20 90l10 10', 3, '#3d2210', 0.8) + dot(11, 103, 3, '#fff', 0.8) + dot(42, 78, 5, '#e0405e') + star(88, 28, 9),
    painting: hi('M17 25h86l-6 6H23v60l-6 6z', 0.55) + lo('M103 25v72H17l6-6h74V31z', 0.3) + hi('M28 36h28L28 70z', 0.28) + lo('M56 80l16-4 20 10H64z', 0.2) + dot(73, 45, 3) + ink('M34 46q5-5 10 0 5-5 10 0', 2, '#1c0d10', 0.55) + dot(20, 28, 2.5, '#8a5a00') + dot(100, 28, 2.5, '#8a5a00') + dot(20, 94, 2.5, '#8a5a00') + dot(100, 94, 2.5, '#8a5a00'),
    vase: hi('M42 42q-12 12-12 28 6-16 20-24z', 0.55) + lo('M78 44q18 12 18 32-2 20-18 28H66q22-14 20-36t-8-24z', 0.3) + ink('M34 92q26 10 52 0', 3, '#ffd23f', 1) + dot(44, 72, 3, '#e0405e') + dot(60, 67, 3, '#e0405e') + dot(76, 72, 3, '#e0405e') + hi('M46 16h14v4H46z', 0.7) + star(36, 50, 7),
    chest: hi('M22 56c1-16 8-24 18-26-6 8-9 16-9 26z', 0.35) + lo('M92 64h10v36H92zM62 64h18v36H62z', 0.24) + ink('M40 72h8M40 86h8M72 72h8M72 86h8M42 46h36', 2) + dot(33, 40, 2.4, '#7a5200') + dot(33, 92, 2.4, '#7a5200') + dot(87, 40, 2.4, '#7a5200') + dot(87, 92, 2.4, '#7a5200') + hi('M52 60h6v16h-6z', 0.5) + ink('M60 68v7', 3, '#1c0d10', 1) + star(30, 30, 7),
    shoe: hi('M18 62h20l12 16-30-2z', 0.3) + lo('M58 70l32 8q12 4 13 14H60z', 0.24) + ink('M18 98h84', 2) + ink('M26 100v3M40 100v3M54 100v3M68 100v3M82 100v3M96 100v3', 3) + ink('M48 58l12 10M54 64l-8 8M66 68l-8 8', 3, '#fff', 0.95) + dot(92, 84, 5, '#ffd23f'),
    phone: hi('M38 26h16L38 60z', 0.4) + lo('M78 14h10v92H78z', 0.3) + hi('M30 18q0-4 6-4h20v4H36q-3 1-3 5v60h-3z', 0.3) + ink('M62 46l18-6M48 58l-12 8M70 72l14 4', 2, '#1c0d10', 0.6) + dot(60, 16, 2.4, '#6b7280'),
    trophy: hi('M38 22h9v24q2 16 8 24-18-6-17-26z', 0.6) + lo('M74 18h12v30c-2 16-12 28-22 30q12-20 10-60z', 0.25) + hi('M40 97h24v3H40z', 0.35) + '<rect x="46" y="99" width="28" height="6" rx="1" fill="#ffd23f"/>' + '<path fill="#fff7c9" d="M60 30l4 9 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1z"/>' + star(40, 28, 8),
    pizza: hi('M24 40q10-4 20-5L32 60z', 0.5) + lo('M90 42L62 104l-4-8q20-24 24-56z', 0.2) + dot(43, 49, 2.6, '#fff', 0.5) + dot(71, 53, 2.6, '#fff', 0.5) + lo('M46 61a9 9 0 009-9 11 11 0 01-9 12zM74 65a9 9 0 009-9 11 11 0 01-9 12z', 0.3) + dot(62, 42, 3, '#3f8f4a') + dot(48, 72, 2.6, '#3f8f4a') + dot(70, 70, 3, '#3f8f4a') + ink('M30 24q4 3 8 0M58 19q4 3 8 0M84 23q3 3 7 0', 2, '#7a4310', 0.8),
    rock: hi('M30 54l18-18 24-3-16 14z', 0.4) + lo('M94 56l8 26-20 16H50q34-10 44-42z', 0.28) + ink('M34 70l8 6-4 10M82 34l-4 12 8 6', 2) + dot(49, 63, 1.8) + dot(75, 63, 1.8) + dot(42, 78, 4, '#f7a9a0', 0.8) + dot(90, 78, 4, '#f7a9a0', 0.8) + '<path fill="#6fbf5a" d="M62 24q8-12 18-8-2 12-18 8z"/>',
    hat: hi('M39 27h9l-2 52h-5z', 0.3) + lo('M74 26h9l-3 54H70z', 0.45) + hi('M20 84q18-9 40-9-24 4-36 13z', 0.25) + ink('M40 30h40', 2, '#fff', 0.35) + '<rect x="52" y="68" width="16" height="10" rx="2" fill="#ffd23f"/>' + '<path fill="#4cc9f0" d="M70 66q6-26 22-30-4 20-18 34z"/>',
  };
  function item(key) {
    var k = ART[key] ? key : 'box';
    return '<svg viewBox="0 0 120 120" aria-hidden="true"' + O + '><ellipse cx="60" cy="112" rx="42" ry="6" fill="#000" opacity=".32" stroke="none"/>' +
      ART[k].body + '<g stroke="none">' + TONES[k] + '</g></svg>';
  }
  window.AuctionArt = { item: item, keys: Object.keys(ART), label: function (k) { return (ART[k] || ART.box).label; } };
})();
