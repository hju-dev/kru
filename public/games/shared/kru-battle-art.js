/* Battle games' characters and effects (Henry's three-pass art plan, Dec 30). It watches what the engine has drawn
 * (MutationObserver) and never calls a rule, a timer or the saved state. */
(function () {
  'use strict';
  var theme = document.body.dataset.bt;
  // Readers: an original bookworm in reading glasses (Wits uses its own two characters from title.js)
  var WORM = '<svg viewBox="0 0 120 130" aria-hidden="true" stroke="#2a1114" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M10 108h100v16H10z" fill="#8a3b3a"/><path d="M16 94h88v14H16z" fill="#3d5a78"/><path d="M20 112h80M24 99h70" stroke="#f2c14e"/>' +
    '<path d="M36 94c-6-26 4-36 16-34-10-42 44-56 52-24 6 26-14 34-30 34 4 8 2 16-4 24z" fill="#7cc95a"/>' +
    '<path d="M40 90c-3-14 2-22 8-24M60 66c-4-20 2-32 14-36" fill="none" stroke="#fff" stroke-width="4" opacity=".4"/><path d="M44 78h24M46 88h22" fill="none" opacity=".35"/>' +
    '<circle cx="68" cy="36" r="11" fill="#fff"/><circle cx="93" cy="36" r="11" fill="#fff"/><circle cx="70" cy="37" r="4.5" fill="#2a1114" stroke="none"/><circle cx="91" cy="37" r="4.5" fill="#2a1114" stroke="none"/>' +
    '<path d="M79 34h3M57 34l-8-4" fill="none"/><path d="M72 55q9 8 18 0" fill="none"/><path d="M70 14l-6-10M88 14l6-10" fill="none"/><circle cx="63" cy="4" r="3" fill="#f2c14e"/><circle cx="95" cy="4" r="3" fill="#f2c14e"/></svg>';
  function heroes() {
    if (theme === 'readers') return [WORM];
    return window.KruSlideArt && window.KruSlideArt.heroes ? window.KruSlideArt.heroes() : [];
  }
  var J = window.KruJuice;
  function mid(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function burst(kind, el) { if (J && el && el.getClientRects().length) { var at = mid(el); J.burst(kind, at.x, at.y); } }

  /** A character never covers words: it gets smaller, and leaves if there is still no room. */
  function keepClear(stage) {
    var words = [];
    Array.prototype.forEach.call(stage.querySelectorAll('.kbt-big, .kbt-sub'), function (el) {
      var r = document.createRange();
      r.selectNodeContents(el);
      words = words.concat(Array.prototype.slice.call(r.getClientRects()));
    });
    function covers(x) { var a = x.getBoundingClientRect(); return words.some(function (t) { return a.left < t.right && a.right > t.left && a.top < t.bottom && a.bottom > t.top; }); }
    Array.prototype.forEach.call(stage.querySelectorAll('.bta-hero'), function (x) {
      if (covers(x)) x.classList.add('small');
      if (covers(x)) x.style.display = 'none';
    });
  }
  function start(stage, strip) {
    var seen = '', scores = {}, tidy;
    function look() {
      var big = stage.querySelector('.kbt-big');
      if (big && !stage.querySelector('.bta-hero')) heroes().slice(0, 2).forEach(function (svg, i, all) {
        var d = document.createElement('div');
        d.className = 'bta-hero ' + (all.length === 1 || i ? 'right' : 'left');
        d.setAttribute('aria-hidden', 'true');
        d.innerHTML = svg;
        stage.appendChild(d);
      });
      clearTimeout(tidy);
      tidy = setTimeout(function () { keepClear(stage); }, 700); // after the title has landed
      // what has just come up (a redraw of the same screen does nothing)
      var now = big ? big.textContent : (stage.querySelector('.kbt-ans') || {}).textContent || '';
      if (now && now !== seen) setTimeout(function () {
        if (stage.querySelector('.kbt-ans')) burst('spark', stage.querySelector('.kbt-ans'));
        else if (/pens down/i.test(now)) J && J.jolt(stage);
        else if (/final/i.test(now)) burst('confetti', stage.querySelector('.kbt-big'));
      }, 120);
      seen = now;
    }
    new MutationObserver(look).observe(stage, { childList: true });
    look();

    // a bonus card turns over
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        var c = m.target;
        if (c.classList && c.classList.contains('kbt-card') && c.classList.contains('on') && !/(^| )on( |$)/.test(m.oldValue || '')) setTimeout(function () { burst('spark', c); }, 300);
      });
    }).observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });

    // a team's score goes up: its number pops with sparks
    if (strip) new MutationObserver(function () {
      Array.prototype.forEach.call(strip.querySelectorAll('.tile'), function (tile) {
        var tp = tile.querySelector('.tp'), key = tile.dataset.tm, n = Number(tp.textContent);
        if (scores[key] !== undefined && n > scores[key]) { tp.classList.add('bta-pop'); burst('spark', tp); }
        scores[key] = n;
      });
    }).observe(strip, { childList: true });
  }

  (function wait() {
    var stage = document.getElementById('kbtStage');
    if (stage) return start(stage, document.getElementById('kbtStrip'));
    var mo = new MutationObserver(function () { if (document.getElementById('kbtStage')) { mo.disconnect(); wait(); } });
    mo.observe(document.body, { childList: true, subtree: true });
  })();
})();
