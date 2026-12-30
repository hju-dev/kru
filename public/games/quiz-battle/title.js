/* Battle of Wits title screen: an owl and a fox (the two sides) charge in with their boards, the boards clash, and a
   bonus card flips. window.KruTitleBW() -> the KruTitle.run options. */
(function () {
  'use strict';
  // the owl and the fox are pictures in public/art (the owl is also on Home)
  function pic(name) { return '<svg viewBox="0 0 120 130" aria-hidden="true"><image href="/art/' + name + '.svg" width="120" height="130"/></svg>'; }
  var OWL = pic('quiz-battle');
  var FOX = pic('fox');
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
