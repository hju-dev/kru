/**
 * KruWorld (Henry, Dec 31: "a next level video game, every screen"). Every game page loads this one file.
 *
 *  - puts the game's world behind it: a 3D picture rendered in Blender (public/world/<name>.webp)
 *  - starts the 3D effects (/fx3d/kru-fx3d.js): the air of that world, and celebrations
 *  - watches the page for things to celebrate (points, pop-ups, winners), so no game's code changes
 *
 * Only for the eyes: it never touches a game's rules, clock or saved state, and never takes a tap.
 */
(function () {
  'use strict';

  /** Which world each game lives in. A new game that is not listed gets the cosmos. */
  var WORLDS = {
    'race-board': 'race', 'board-race': 'race',
    'christmas-race-board': 'snow',
    'quiz-island': 'island',
    fortress: 'base',
    typhoon: 'storm',
    'relic-raiders': 'jungle',
    'in-auction': 'gala',
    'quiz-battle': 'arena', 'compare-plinko': 'arena', 'word-rush': 'arena', 'category-blitz': 'arena', 'dice-spinner': 'arena', scoreboard: 'arena',
    'category-grid': 'library', 'battle-of-readers': 'library', 'one-word-story': 'library', 'group-maker': 'library', 'let-me-explain': 'library',
    chainlink: 'lab', 'think-tank-showdown': 'lab', 'twenty-questions': 'lab', 'secret-message': 'lab',
    'same-wavelength': 'cosmos', 'talk-timer': 'cosmos', 'class-order': 'cosmos', 'noise-light': 'cosmos', 'message-relay': 'cosmos',
    'match-me': 'stage', 'tag-team': 'stage', 'tag-team-debate': 'stage', 'would-you-rather': 'stage', 'name-picker': 'stage',
    'hot-seat-vocab': 'stage', forehead: 'stage', 'off-limits': 'stage',
  };
  function worldFor(path) {
    var m = /\/games\/([a-z0-9-]+)\//.exec(String(path));
    return (m && WORLDS[m[1]]) || 'cosmos';
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { WORLDS: WORLDS, worldFor: worldFor };
  if (typeof document === 'undefined') return;

  var world = worldFor(window.location.pathname);
  var root = document.documentElement;
  root.classList.add('kw', 'kw-' + world);
  root.style.setProperty('--kw-plate', 'url("/world/' + world + '.webp")');

  var bg = document.createElement('div');
  bg.className = 'kw-bg';
  bg.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(bg, document.body.firstChild);

  var fx = null;
  import('/fx3d/kru-fx3d.js').then(function (mod) { fx = mod.start({ world: world }); }).catch(function () {});

  // ---------- where the last tap was: celebrations come out of it ----------
  var at = null;
  document.addEventListener('pointerdown', function (e) {
    at = { x: e.clientX, y: e.clientY };
    // a light runs across the button that was pressed
    var b = e.target.closest && e.target.closest('button');
    if (!b || b.disabled) return;
    b.classList.remove('kw-hit');
    void b.offsetWidth;
    b.classList.add('kw-hit');
    window.setTimeout(function () { b.classList.remove('kw-hit'); }, 500);
  }, true);
  function here() { return at || { x: window.innerWidth / 2, y: window.innerHeight / 2 }; }

  function burst(x, y, kind, n, power) { if (fx) fx.burst(x, y, kind, n, power); }
  /** Three shells across the top: a winner. */
  function fireworks() {
    [[0.2, 0.34, 'confetti'], [0.8, 0.3, 'star'], [0.5, 0.2, 'confetti']].forEach(function (s, i) {
      window.setTimeout(function () { burst(window.innerWidth * s[0], window.innerHeight * s[1], s[2], s[2] === 'star' ? 16 : 34, 1.1); }, i * 260);
    });
  }

  if (window.Kru && window.Kru.score) {
    var send = window.Kru.score;
    window.Kru.score = function (teamId, delta) {
      var out = send.apply(this, arguments);
      if (delta > 0) { var p = here(); burst(p.x, p.y, 'coin', Math.min(26, 8 + delta * 4), 0.8); }
      return out;
    };
  }

  // ---------- pop-ups and winners, seen from outside ----------
  var CHEER = '.kfx-card, .km-end-card, #fxBack:not([hidden]) .fx-card';
  var WIN = '.kp, .ke';
  var seen = new WeakSet();
  function visible(el) { return !el.closest('[hidden]') && el.getClientRects().length > 0; }
  var queued = false;
  var crowned = 0;
  function look() {
    queued = false;
    Array.prototype.forEach.call(document.querySelectorAll(WIN), function (el) {
      if (seen.has(el) || !visible(el)) return;
      seen.add(el);
      // one trophy per finish: opening the full score list right after the podium must not cover it
      if (Date.now() - crowned < 60000) return;
      crowned = Date.now();
      if (fx) fx.trophy();
      fireworks();
      window.setTimeout(fireworks, 1600);
    });
    Array.prototype.forEach.call(document.querySelectorAll(CHEER), function (el) {
      if (seen.has(el) || !visible(el)) return;
      seen.add(el);
      var bad = /bad|boom|lose|wrong/.test(el.className + ' ' + ((el.parentNode && el.parentNode.className) || ''));
      if (bad) return;
      burst(window.innerWidth * 0.14, window.innerHeight * 0.6, 'confetti', 20, 0.9);
      burst(window.innerWidth * 0.86, window.innerHeight * 0.6, 'star', 10, 0.9);
    });
  }
  new MutationObserver(function () {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(look);
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });

  window.KruWorld = { name: world, burst: burst, fireworks: fireworks };
})();
