/* Compare Plinko paint and effects (Henry's three-pass art plan, Dec 30), for the game and the projector window.
 * It adds gradients, a rim of bulbs round the wheel and a shine on each slot, then follows the ball the game is
 * dropping (MutationObserver). It never moves the ball and never calls a rule or a timer. */
(function () {
  'use strict';
  var stage = document.getElementById('stage');
  if (!stage) return;
  var NS = 'http://www.w3.org/2000/svg';
  function stop(o, c) { return '<stop offset="' + o + '" stop-color="' + c + '"/>'; }
  document.body.insertAdjacentHTML('beforeend', '<svg class="pka-defs" aria-hidden="true"><defs>' +
    '<radialGradient id="pka-brass" cx=".35" cy=".3" r=".75">' + stop(0, '#fff6cf') + stop(0.5, '#e3a92f') + stop(1, '#7a4d05') + '</radialGradient>' +
    '<radialGradient id="pka-ball" cx=".35" cy=".3" r=".75">' + stop(0, '#ffffff') + stop(0.45, '#ffd25e') + stop(1, '#d9480f') + '</radialGradient>' +
    '<linearGradient id="pka-gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>' +
    '</defs></svg>');
  function add(parent, tag, attrs, before) {
    var el = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    parent.insertBefore(el, before || null);
    return el;
  }
  var J = window.KruJuice;
  function mid(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  var seenHit = null, steps = 0;
  var ballWatch = new MutationObserver(function (list) {
    if (J && ++steps % 6 === 0) { var at = mid(list[0].target); J.burst('trail', at.x, at.y); }
  });
  var dealt = '';
  function dress() {
    var cards = stage.querySelector('.pk-cards:not([data-pka])');
    if (cards) { // deal them in once, when they are new; not again on Reveal or a grade
      cards.setAttribute('data-pka', '');
      var words = Array.prototype.map.call(cards.querySelectorAll('.pk-card span'), function (s) { return s.textContent; }).join('|');
      if (words !== dealt) cards.classList.add('pka-deal');
      dealt = words;
    }
    var wheel = stage.querySelector('.pk-wheel:not([data-pka])');
    if (wheel) {
      wheel.setAttribute('data-pka', '');
      var point = wheel.querySelector('.pk-pointer');
      add(wheel, 'circle', { r: 205, 'class': 'pka-rim' }, point);
      add(wheel, 'circle', { r: 205, 'class': 'pka-bulbs' }, point);
    }
    var board = stage.querySelector('.pk-board:not([data-pka])');
    if (!board) return;
    board.setAttribute('data-pka', '');
    Array.prototype.forEach.call(board.querySelectorAll('.pk-slot'), function (slot) {
      var r = slot.querySelector('rect');
      add(slot, 'rect', { x: r.getAttribute('x'), y: r.getAttribute('y'), width: r.getAttribute('width'), height: r.getAttribute('height'), rx: 14, 'class': 'pka-shine' }, slot.querySelector('text'));
    });
    var ball = board.querySelector('.pk-ball');
    ballWatch.disconnect();
    steps = 0;
    ballWatch.observe(ball, { attributes: true, attributeFilter: ['cy'] });
    // the slot lights up when the ball lands: celebrate, or thud for a trap
    new MutationObserver(function () {
      var hit = board.querySelector('.pk-slot.hit');
      if (!hit || hit === seenHit || !J) return;
      seenHit = hit;
      var at = mid(hit);
      if (hit.classList.contains('lose') || hit.classList.contains('gift')) { J.burst('smoke', at.x, at.y); J.jolt(stage); }
      else { J.burst('confetti', at.x, at.y); J.burst('spark', at.x, at.y); }
    }).observe(board, { attributes: true, subtree: true, attributeFilter: ['class'] });
  }
  new MutationObserver(dress).observe(stage, { childList: true, subtree: true });
  dress();
})();
