/* Chainlink title screen: three words drop in and hook together like links of a chain.
   window.KruTitleCL() -> the KruTitle.run options. */
(function () {
  'use strict';
  function chime() { window.KruTitle.play([['triangle', 523, 523, 0, 0.14, 0.2], ['triangle', 784, 784, 0.12, 0.14, 0.2], ['triangle', 1047, 1047, 0.24, 0.4, 0.22]]); }

  window.KruTitleCL = function () {
    var hero = (window.KaPlace && window.KaPlace.hero) || '';
    var words = ['RAIN', 'BOW', 'TIE'].map(function (w, i) {
      return '<b class="clt-word" style="--d:' + (0.5 + i * 0.45).toFixed(2) + 's">' + w + '</b>';
    }).join('<i class="clt-link" style="--d:1.9s"></i>');
    var scene =
      '<div class="kt-head"><h1 class="kt-title">Chain<b>link</b></h1><p class="kt-tag">Each word joins the next one.</p></div>' +
      '<div class="clt-floor" aria-hidden="true"><span class="clt-hero">' + hero + '</span><span class="clt-chain">' + words + '</span></div>';
    return { skin: 'cl', label: 'Chainlink', scene: scene, introMs: 2400, onStart: chime };
  };
})();
