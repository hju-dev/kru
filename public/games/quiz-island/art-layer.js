/* Quiz Island scenery and effects (Henry's three-pass art plan, Dec 30). It draws the header sky and watches the map,
 * the team plates and the big pop-ups the game has drawn (MutationObserver); it never calls a rule or a timer. */
(function () {
  'use strict';
  function times(n, fn) { var out = ''; for (var i = 0; i < n; i++) out += fn(i); return out; }
  var bar = document.querySelector('.qi .bar');
  if (bar) bar.insertAdjacentHTML('afterbegin', '<svg class="qia-sky" viewBox="0 0 800 60" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
    '<rect width="800" height="60" fill="#2a86c8"/><rect y="22" width="800" height="38" fill="#63b6de"/><circle cx="560" cy="34" r="17" fill="#ffd25e"/><circle cx="560" cy="34" r="27" fill="#ffd25e" opacity=".3"/>' +
    times(6, function (i) { var x = i * 148 + 20, y = 12 + (i % 3) * 6; return '<g fill="#fff" opacity=".75"><ellipse cx="' + x + '" cy="' + y + '" rx="26" ry="7"/><ellipse cx="' + (x + 8) + '" cy="' + (y - 5) + '" rx="14" ry="8"/></g>'; }) +
    '<path d="M0 46h800v14H0z" fill="#0f6fa8"/>' +
    times(5, function (i) { var x = 60 + i * 175; return '<path d="M' + x + ' 46q30-22 60 0z" fill="#1f7a5a"/><path d="M' + (x + 30) + ' 36q4-12 2-18" stroke="#4a3218" stroke-width="3" fill="none"/><path d="M' + (x + 32) + ' 18q-12-6-18 4 12-2 18-4 12-8 18 3-12-1-18-3z" fill="#1f7a5a"/>'; }) +
    '<path d="M430 44h44l-8 9h-28zM450 44V20l20 18h-18" fill="#3a2414"/><path d="M450 22l18 16h-18z" fill="#fdf3dc"/>' +
    times(16, function (i) { return '<path d="M' + (i * 52) + ' 54q10-4 20 0" stroke="#bfefff" stroke-width="2" fill="none" opacity=".7"/>'; }) + '</svg>');

  var J = window.KruJuice;
  if (!J) return;
  function mid(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  var grid = document.getElementById('grid'), owners = null;
  if (grid) new MutationObserver(function () {
    var now = Array.prototype.map.call(grid.querySelectorAll('.isle'), function (i) { return i.classList.contains('owned') ? i.getAttribute('style') : ''; });
    if (owners && grid.getClientRects().length) now.forEach(function (o, i) {
      if (o === owners[i]) return;
      var at = mid(grid.children[i]);
      J.burst('splash', at.x, at.y + 6);
      if (o) J.burst('spark', at.x, at.y - 8);
    });
    owners = now;
  }).observe(grid, { childList: true });

  var legend = document.getElementById('legend');
  if (legend) new MutationObserver(function () {
    Array.prototype.forEach.call(legend.querySelectorAll('.g.up'), function (g) { var at = mid(g); J.burst('spark', at.x, at.y); });
  }).observe(legend, { childList: true });

  // the loud pop-ups land with a jolt
  var title = document.getElementById('fxTitle');
  if (title) new MutationObserver(function () {
    if (/CANNON|KABOOM|KRAKEN|VOLCANO|HURRICANE|TSUNAMI|AMBUSH|SINK|RAID FAILED/i.test(title.textContent)) J.jolt(document.querySelector('.fx-card'));
  }).observe(title, { childList: true, characterData: true, subtree: true });
})();
