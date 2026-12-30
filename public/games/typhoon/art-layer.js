/* Typhoon weather and effects (Henry's three-pass art plan, Dec 30). It watches what the game has just drawn
 * (MutationObserver); it never calls a rule or a timer, and it only knows about squares that are already open. */
(function () {
  'use strict';
  document.body.insertAdjacentHTML('beforeend', '<div class="tya-weather" aria-hidden="true"></div>');
  var J = window.KruJuice, stage = document.getElementById('stage'), rail = document.getElementById('rail');
  if (!J) return;
  function mid(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  var last = '';
  if (stage) new MutationObserver(function () {
    var sq = stage.querySelector('.sq.flip');
    if (!sq) { last = ''; return; }
    var what = sq.getAttribute('aria-label');
    if (what === last) return;
    last = what;
    var at = mid(sq);
    if (sq.classList.contains('typhoon')) { J.burst('splash', at.x, at.y); J.burst('smoke', at.x, at.y); J.jolt(stage); }
    else if (sq.classList.contains('lightning')) { J.burst('spark', at.x, at.y); J.burst('ice', at.x, at.y); J.jolt(stage); }
    else if (sq.classList.contains('freeze')) J.burst('ice', at.x, at.y);
    else if (sq.classList.contains('pts')) J.burst('spark', at.x, at.y);
    else { J.burst('confetti', at.x, at.y); J.burst('spark', at.x, at.y); }
  }).observe(stage, { childList: true });

  var score = {};
  if (rail) new MutationObserver(function () {
    Array.prototype.forEach.call(rail.querySelectorAll('.score'), function (el) {
      var id = el.dataset.tm, n = Number(el.querySelector('b').textContent), was = score[id];
      score[id] = n;
      if (was === undefined || was === n) return;
      var at = mid(el);
      J.burst(n > was ? 'spark' : 'splash', at.x, at.y);
    });
  }).observe(rail, { childList: true });
})();
