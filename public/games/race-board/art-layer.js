/* Grand Prix scenery and effects (Henry's three-pass art plan, Dec 30), for Quiz Grand Prix and North Pole Grand Prix
 * (<body data-gp="race" | "xmas">). It draws the header scenery and watches the track the game has drawn
 * (MutationObserver); it never calls a rule, a timer or the saved state. */
(function () {
  'use strict';
  var xmas = document.body.dataset.gp === 'xmas';
  function times(n, fn) { var out = ''; for (var i = 0; i < n; i++) out += fn(i); return out; }

  // ---------- the header: far sky, middle (grandstand or mountains), near (barrier or snow bank) ----------
  function raceScene() {
    var flags = ['#e63946', '#ffd23f', '#4cc9f0', '#f4f1ea'];
    return '<rect width="800" height="60" fill="#1a2140"/><rect y="24" width="800" height="36" fill="#232b52"/>' +
      times(30, function (i) { return '<circle cx="' + ((i * 137) % 800) + '" cy="' + ((i * 29) % 22 + 3) + '" r="1" fill="#fff" opacity=".6"/>'; }) +
      // grandstand with a crowd
      '<path d="M0 50V26h800v24z" fill="#2b3050"/><path d="M0 26h800" stroke="#f4f1ea" stroke-width="2" opacity=".35"/>' +
      times(140, function (i) { var x = (i * 23) % 800, row = i % 3; return '<circle cx="' + x + '" cy="' + (32 + row * 6 + (i % 2)) + '" r="2.6" fill="' + flags[(i * 7) % 4] + '" opacity=".45"/>'; }) +
      times(9, function (i) { var x = 40 + i * 92; return '<path d="M' + x + ' 26V6" stroke="#9aa0bd" stroke-width="2"/><path d="M' + x + ' 6h18l-5 5 5 5h-18z" fill="' + flags[i % 4] + '" opacity=".8"/>'; }) +
      // the barrier
      '<path d="M0 50h800v10H0z" fill="#f4f1ea"/>' + times(20, function (i) { return '<path d="M' + (i * 40) + ' 50h20l-6 10h-20z" fill="#e63946"/>'; });
  }
  function snowScene() {
    return '<rect width="800" height="60" fill="#0c2233"/>' +
      '<path d="M0 22q100-24 210 -8t230-6q120-18 230 4t130-2v18q-120-14-240 2t-250 0q-150 -16-310 8z" fill="#3fbf7f" opacity=".22"/>' +
      times(34, function (i) { return '<circle cx="' + ((i * 131) % 800) + '" cy="' + ((i * 37) % 34 + 3) + '" r="1.1" fill="#fff" opacity=".7"/>'; }) +
      '<circle cx="640" cy="17" r="9" fill="#fff6d8"/><circle cx="644" cy="14" r="2" fill="#e8dcb4"/>' +
      times(7, function (i) { var x = i * 130 - 30; return '<path d="M' + x + ' 56L' + (x + 70) + ' ' + (18 + (i % 3) * 6) + 'L' + (x + 145) + ' 56z" fill="#24496a"/><path d="M' + (x + 56) + ' ' + (28 + (i % 3) * 5) + 'L' + (x + 70) + ' ' + (18 + (i % 3) * 6) + 'L' + (x + 86) + ' ' + (29 + (i % 3) * 5) + 'l-9 -3-7 5-6-4z" fill="#eef6ff"/>'; }) +
      times(22, function (i) { var x = 14 + i * 37 + (i % 3) * 6, y = 56 - (i % 2) * 4; return '<path d="M' + x + ' ' + (y - 24) + 'l9 13h-5l8 11h-24l8-11h-5z" fill="#14503a"/><path d="M' + x + ' ' + (y - 24) + 'l4 6h-8z" fill="#eef6ff"/>'; }) +
      '<path d="M0 54q50-7 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0v6H0z" fill="#eef6ff"/>';
  }
  var bar = document.querySelector('.rb .bar');
  if (bar) bar.insertAdjacentHTML('afterbegin', '<svg class="gpa-sky" viewBox="0 0 800 60" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' + (xmas ? snowScene() : raceScene()) + '</svg>');

  // ---------- effects: read where the pieces are after each redraw ----------
  var track = document.getElementById('track'), J = window.KruJuice;
  if (!track || !J) return;
  var spots = new Map(), crashed = false, seeded = false;
  function centre(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom - 4, width: r.width }; }
  new MutationObserver(function () {
    if (!track.offsetParent && !track.getClientRects().length) return;
    Array.prototype.forEach.call(track.querySelectorAll('.piece[title]'), function (piece) {
      var key = piece.getAttribute('title'), at = centre(piece), was = spots.get(key);
      spots.set(key, at);
      if (!was || !at.width || (Math.abs(was.x - at.x) < 6 && Math.abs(was.y - at.y) < 6)) return;
      // the trail is left where the piece has just been
      if (piece.classList.contains('boost')) J.burst(xmas ? 'ice' : 'fire', was.x, was.y - 4);
      else J.burst(xmas ? 'snow' : 'dust', was.x, was.y);
    });
    var hit = track.querySelector('.piece.crash');
    if (hit && !crashed) { var c = centre(hit); J.burst('smoke', c.x, c.y - 4); J.burst('spark', c.x, c.y - 6); J.jolt(track); }
    crashed = !!hit;
    var home = track.querySelector('.finish .piece');
    if (home && !track.dataset.home && seeded) { var f = centre(home); J.burst('confetti', f.x, f.y - 10); }
    track.dataset.home = home ? '1' : '';
    seeded = true;
  }).observe(track, { childList: true });

  // the die slams down: a jolt and a puff as it lands
  var box = document.getElementById('diceBack'), words = document.getElementById('diceText');
  if (box && words) new MutationObserver(function () {
    if (box.hidden || !/rolled/i.test(words.textContent)) return;
    var die = document.getElementById('die'), r = die.getBoundingClientRect();
    J.burst('spark', r.left + r.width / 2, r.bottom - 6);
    J.jolt(document.querySelector('.rb'));
  }).observe(words, { childList: true, characterData: true, subtree: true });
})();
