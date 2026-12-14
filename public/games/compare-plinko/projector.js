/* Compare Plinko: the projector window. It only draws what the game window sends (the class's view): no controls, no answers. */
(function () {
  'use strict';
  var D = window.PlinkoDraw;
  var stage = document.getElementById('stage'), scores = document.getElementById('scores');
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || e.source !== window.opener || !e.data || e.data.type !== 'plinko:view') return;
    D.render(scores, stage, e.data.view, { spin: e.data.spin, drop: e.data.drop });
  });
  var clock = setInterval(function () { D.tick(stage, Date.now()); }, 200);
  window.addEventListener('pagehide', function () { clearInterval(clock); D.stop(); });
  if (window.opener) window.opener.postMessage({ type: 'plinko:hello' }, location.origin);
})();
