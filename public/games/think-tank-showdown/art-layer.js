/* Think Tank Showdown effects (Henry's three-pass art plan, Dec 30): sparks on points, a thud when the doors meet.
 * It watches what the game has just drawn (MutationObserver); it never calls a rule or a timer. */
(function () {
  'use strict';
  var J = window.KruJuice, strip = document.getElementById('strip'), doors = document.getElementById('doors');
  if (!J) return;
  var score = {};
  if (strip) new MutationObserver(function () {
    Array.prototype.forEach.call(strip.querySelectorAll('.tile'), function (el) {
      var id = el.dataset.t, n = Number(el.querySelector('.tp').textContent), was = score[id];
      score[id] = n;
      if (was === undefined || was === n) return;
      var r = el.getBoundingClientRect();
      J.burst(n > was ? 'spark' : 'smoke', r.left + r.width / 2, r.top + 4);
      if (n > was) el.classList.add('tta-up');
    });
  }).observe(strip, { childList: true });
  var shut = false;
  if (doors) new MutationObserver(function () {
    var now = doors.classList.contains('closed');
    if (now === shut) return; // only once each time they meet
    shut = now;
    if (!now) return;
    J.burst('dust', window.innerWidth / 2, window.innerHeight - 20);
    J.jolt(document.querySelector('.tts')); // not the doors: this observer watches their classes
  }).observe(doors, { attributes: true, attributeFilter: ['class'] });
})();
