/* Battle of Wits title screen: an owl and a fox (the two sides) charge in with their boards, the boards clash, and a
   bonus card flips. window.KruTitleBW() -> the KruTitle.run options. */
(function () {
  'use strict';
  var INK = '#241638';
  function svg(body) { return '<svg viewBox="0 0 120 130" aria-hidden="true"><g stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' + body + '</g></svg>'; }
  function eyes(y) { return '<circle cx="46" cy="' + y + '" r="11" fill="#fff"/><circle cx="74" cy="' + y + '" r="11" fill="#fff"/><circle cx="49" cy="' + (y + 1) + '" r="5" fill="' + INK + '"/><circle cx="71" cy="' + (y + 1) + '" r="5" fill="' + INK + '"/><path d="M34 ' + (y - 17) + 'l22 9M86 ' + (y - 17) + 'l-22 9" fill="none" stroke-width="5"/>'; }
  function board(word) { return '<rect x="18" y="82" width="84" height="44" rx="6" fill="#fff"/><text x="60" y="113" text-anchor="middle" font-size="27" font-weight="800" fill="' + INK + '" stroke="none" font-family="sans-serif">' + word + '</text><circle cx="18" cy="104" r="8" fill="#ffd23f"/><circle cx="102" cy="104" r="8" fill="#ffd23f"/>'; }
  var OWL = svg('<path d="M24 92V34L18 8l26 14q16-8 32 0l26-14-6 26v58z" fill="#4cc9f0"/>' + eyes(48) + '<path d="M52 62h16l-8 13z" fill="#ffb703"/>' + board('YES!'));
  var FOX = svg('<path d="M22 46L16 4l32 22h24l32-22-6 42q4 30-38 50-42-20-38-50z" fill="#ff8a1f"/><path d="M34 62q26 4 52 0-4 22-26 32-22-10-26-32z" fill="#fff" stroke="none"/>' + eyes(48) + '<circle cx="60" cy="70" r="6" fill="' + INK + '"/>' + board('NO!'));
  function clash() { window.KruTitle.play([['square', 660, 220, 0, 0.2, 0.15], ['square', 880, 880, 0.25, 0.15, 0.12], ['triangle', 1175, 1175, 0.45, 0.5, 0.25]]); }

  // ---------- the How to play slides: this game's characters and a backdrop from its world ----------
  function many(n, fn) { var h = ''; for (var i = 0; i < n; i++) h += fn(i); return h; }
  function bare(s) { return String(s).replace(/(<svg[^>]*?) class="[^"]*"/, '$1'); }
  window.KruSlideArt = {
    heroes: function () { return [OWL, FOX]; },
    scene: '<path d="M60 0h90l150 375H-40z" fill="#4cc9f0" opacity=".16"/><path d="M662 0h90l100 375H512z" fill="#ff8a1f" opacity=".16"/>' +
      many(21, function (i) { return '<circle cx="' + (i * 40 + 6) + '" cy="366" r="6" fill="' + (i % 2 ? '#ffb703' : '#f6f3ec') + '" opacity=".6"/>'; })
  };

  window.KruTitleBW = function () {
    var scene =
      '<i class="bwt-beam" aria-hidden="true"></i><i class="bwt-beam two" aria-hidden="true"></i>' +
      '<div class="kt-head"><h1 class="kt-title">Battle of <b>Wits</b></h1><p class="kt-tag">Think. Write. Boards up!</p></div>' +
      '<div class="bwt-ring" aria-hidden="true"><span class="bwt-side left">' + OWL + '</span>' +
      '<span class="bwt-mid"><i class="bwt-spark"></i><b class="bwt-vs">VS</b><i class="bwt-card"><em class="face">?</em><em class="back">+2</em></i></span>' +
      '<span class="bwt-side right">' + FOX + '</span></div>';
    return { skin: 'bw', label: 'Battle of Wits', scene: scene, introMs: 2800, onStart: clash };
  };
})();
