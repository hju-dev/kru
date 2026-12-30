/* RedPoint effects (pass 3 of Henry's art plan): blasts, repair sparks, health bars that drain, gold that glints.
 * It compares the board the game has just drawn with the one before (MutationObserver); it never calls a rule or a timer. */
(function () {
  'use strict';
  var board = document.getElementById('board'), J = window.KruJuice;
  if (!board || !J) return;
  var hp = {}, width = {}, gold = {};
  function mid(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function number(text) { return Number(String(text).replace(/[^\d.]/g, '')) * (/k/i.test(text) ? 1000 : 1); }
  new MutationObserver(function () {
    var seen = board.getClientRects().length > 0, hit = false;
    Array.prototype.forEach.call(board.querySelectorAll('.bld'), function (b) {
      var key = b.dataset.t + ':' + b.dataset.k, m = /, (\d+) HP/.exec(b.getAttribute('aria-label') || ''), bar = b.querySelector('.hp i');
      if (!m || !bar) return;
      var now = Number(m[1]), was = hp[key], to = bar.style.width, from = width[key];
      hp[key] = now;
      width[key] = to;
      if (was === undefined || was === now) return;
      if (!J.calm) { bar.style.width = from; void bar.offsetWidth; bar.style.width = to; } // the new bar starts where the old one was
      if (!seen) return;
      var at = mid(b.querySelector('.ico'));
      if (now < was) {
        hit = true;
        J.burst('fire', at.x, at.y); J.burst('spark', at.x, at.y); J.burst('smoke', at.x + 20, at.y);
        var base = b.closest('.base');
        base.classList.add('ftx-hit');
      } else J.burst('heal', at.x + 30, at.y + 4);
    });
    if (hit) J.jolt(board);
    Array.prototype.forEach.call(board.querySelectorAll('.base'), function (base) {
      var el = base.querySelector('.gold');
      if (!el) return;
      var n = number(el.textContent), was = gold[base.dataset.t];
      gold[base.dataset.t] = n;
      if (seen && was !== undefined && n > was) { var at = mid(el); J.burst('spark', at.x, at.y); }
    });
  }).observe(board, { childList: true });
})();
