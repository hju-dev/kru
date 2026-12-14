/* Typhoon pop-up pictures (Henry, Dec 14): a cooler prize for more points. Full color, viewBox 0 0 120 120.
 * The star, trophy, crown and rocket come from the shared art (kru-fx-art.js). */
(function () {
  'use strict';
  function svg(body) { return '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + body + '</svg>'; }
  var coin = function () {
    return svg('<circle cx="60" cy="60" r="46" fill="#ffc94a" stroke="#b07a00" stroke-width="5"/><circle cx="60" cy="60" r="32" fill="none" stroke="#e0a800" stroke-width="5"/>' +
      '<path d="M60 40l6 13 14 2-10 10 3 14-13-7-13 7 3-14-10-10 14-2z" fill="#fff4b0"/><path d="M32 42c6-10 14-14 22-16" stroke="#fff4b0" stroke-width="6" fill="none" stroke-linecap="round"/>');
  };
  var gem = function () {
    return svg('<path d="M34 20h52l24 30-50 60-50-60z" fill="#4cc9f0" stroke="#0a5f80" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M10 50h100M34 20l10 30 16-30 16 30 10-30M44 50l16 60 16-60" stroke="#0a5f80" stroke-width="3" fill="none" stroke-linejoin="round"/><path d="M34 20l10 30H10z" fill="#bdefff"/><path d="M60 20l16 30H44z" fill="#8fe0ff"/>');
  };
  var check = function () {
    return svg('<circle cx="60" cy="60" r="46" fill="#3fbf7f" stroke="#14663f" stroke-width="4"/><path d="M36 62l16 17 33-37" stroke="#fff" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');
  };
  var PRIZES = [null, coin, 'star', gem, 'trophy', 'crown', 'rocket'];
  /** The prize picture for a tier (1-6) with its rays and sparks; more of both the higher it gets. */
  function prize(tier) {
    var p = PRIZES[tier] || coin, art = typeof p === 'function' ? p() : window.KruFxArt[p]();
    var sparks = '';
    for (var i = 0; i < (tier - 1) * 2; i++) sparks += '<i style="--a:' + Math.round(i * 360 / ((tier - 1) * 2)) + 'deg;--t:' + (i % 3) * 0.18 + 's"></i>';
    return '<div class="ty-prize t' + tier + '"><span class="rays"></span><span class="thing">' + art + '</span><span class="sparks">' + sparks + '</span></div>';
  }
  window.TyphoonArt = { check: check, prize: prize };
})();
