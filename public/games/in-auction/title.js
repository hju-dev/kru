/* InAuction title screen: the wheel turns behind five lots. window.KruTitleAU() -> the KruTitle.run options. */
(function () {
  'use strict';
  function bang() { window.KruTitle.play([['square', 220, 60, 0, 0.14, 0.3], ['square', 220, 60, 0.22, 0.2, 0.3], ['triangle', 660, 660, 0.45, 0.35, 0.2]]); }
  window.KruTitleAU = function () {
    var A = window.AuctionArt;
    var scene = '<i class="aut-wheel" aria-hidden="true"></i><i class="aut-beam left" aria-hidden="true"></i><i class="aut-beam right" aria-hidden="true"></i>' +
      '<span class="aut-man" aria-hidden="true">' + window.AuctionSet.auctioneer() + '</span>' +
      '<div class="kt-head"><h1 class="kt-title">In<b>Auction</b></h1><p class="kt-tag">Bid with answers. Pay with gold. Hope it is not a sock.</p></div>' +
      '<div class="aut-row" aria-hidden="true">' + ['crown', 'shorts', 'duck', 'sock', 'chest'].map(function (k, i) { return '<span style="--d:' + (0.4 + i * 0.18) + 's">' + A.item(k) + '</span>'; }).join('') + '</div>';
    return { skin: 'au', label: 'InAuction', scene: scene, introMs: 2000, onStart: bang, startLabel: 'SET UP' };
  };
})();
