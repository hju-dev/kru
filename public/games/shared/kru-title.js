/**
 * KruTitle (Henry, Dec 2026): a full-screen cutscene title screen shown before a game. The scene plays, then START and
 * RULES fade in. RULES opens the How to play slides and comes back here; START goes into the game. A tap anywhere skips
 * the scene. Each game brings only its own picture; this file owns the timing, the buttons and the cleanup.
 *
 *   KruTitle.run({
 *     skin: 'gp',                 // class "kt-gp" for the game's own styles
 *     label: 'Quiz Grand Prix',   // screen reader name, and the heading over the slides
 *     scene: '<div>...</div>',    // the picture (CSS / SVG animation only)
 *     slides: [...],              // How to play slides (no slides = no RULES button)
 *     introMs: 2500,              // when the buttons appear
 *     onTap: function () {}       // optional: inside every tap except START (title music, which needs a tap)
 *     onClose: function () {}     // optional: the title screen has gone, however it was left
 *     onStart: function () {}     // optional: inside the START tap (a sound)
 *     startLabel: 'SET UP'        // optional: when a setup card follows the title screen (default 'START')
 *   }).then(begin)
 *
 * The settings gear (#more) stays on top, and Kru is told to keep its Home button solid (Kru.title).
 */
(function () {
  'use strict';
  var DEFAULT_MS = 2500, MAX_MS = 6000, GUARD_MS = 350;

  /** The rules of the screen with no page code: intro -> ready <-> rules, ready -> done. One timer, always cleared. */
  function flow(opts) {
    var ms = Number(opts.introMs);
    if (!isFinite(ms) || ms < 0) ms = DEFAULT_MS;
    ms = Math.min(ms, MAX_MS);
    var phase = 'intro', timer = null;
    function stop() { if (timer !== null) { opts.clear(timer); timer = null; } }
    function ready() {
      if (phase !== 'intro') return false;
      stop();
      phase = 'ready';
      opts.ready();
      return true;
    }
    return {
      phase: function () { return phase; },
      begin: function () { if (opts.calm || ms === 0) ready(); else timer = opts.set(ready, ms); },
      skip: ready,
      rules: function () { if (phase !== 'ready') return false; phase = 'rules'; return true; },
      back: function () { if (phase === 'rules') phase = 'ready'; },
      start: function () { if (phase !== 'ready') return false; stop(); phase = 'done'; return true; },
      close: function () { stop(); phase = 'done'; },
    };
  }

  var current = null;

  /** Short start sounds, played inside the START tap (iPhone allows sound only there). Each note:
   *  [wave, from Hz, to Hz, start s, length s, volume]. */
  function play(notes) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      var audio = new AC(), end = 0;
      notes.forEach(function (n) {
        var t = audio.currentTime + n[3], o = audio.createOscillator(), g = audio.createGain();
        o.type = n[0];
        o.frequency.setValueAtTime(n[1], t);
        o.frequency.exponentialRampToValueAtTime(n[2], t + n[4]);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(n[5], t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + n[4]);
        o.connect(g).connect(audio.destination);
        o.start(t);
        o.stop(t + n[4] + 0.05);
        end = Math.max(end, n[3] + n[4]);
      });
      window.setTimeout(function () { audio.close(); }, (end + 0.2) * 1000);
    } catch (e) {}
  }

  function shell(on) {
    document.body.classList.toggle('kt-on', on);
    if (window.Kru && window.Kru.title) window.Kru.title(on);
  }

  function close() {
    if (!current) return;
    current.flow.close();
    current.box.remove();
    if (current.done) current.done(); // the title music stops however the screen is left
    current = null;
    shell(false);
  }

  function run(cfg) {
    close();
    return new Promise(function (resolve) {
      var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      var slides = cfg.slides || [];
      var box = document.createElement('div');
      box.className = 'kt kt-' + (cfg.skin || 'plain');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', cfg.label || 'Title screen');
      box.innerHTML = '<div class="kt-scene">' + (cfg.scene || '') + '</div>' +
        '<div class="kt-btns">' +
        (slides.length ? '<button type="button" class="kt-btn kt-rules">RULES</button>' : '') +
        '<button type="button" class="kt-btn kt-start">' + (cfg.startLabel || 'START') + ' ▶</button></div>';
      var tapped = 0; // when a tap skipped the scene: the second half of a double tap must not press a button
      var f = flow({
        introMs: cfg.introMs,
        calm: calm,
        set: function (fn, ms) { return window.setTimeout(fn, ms); },
        clear: function (id) { window.clearTimeout(id); },
        ready: function () { box.classList.add('ready'); },
      });
      current = { box: box, flow: f, done: cfg.onClose };
      box.addEventListener('click', function (e) {
        if (cfg.onTap && !e.target.closest('.kt-start')) cfg.onTap(); // a sound that needs a tap first
        if (f.phase() === 'intro') {
          // jump every one-off animation to its end; the looping ones keep going
          (box.getAnimations ? box.getAnimations({ subtree: true }) : []).forEach(function (a) {
            try { if (isFinite(a.effect.getComputedTiming().endTime)) a.finish(); } catch (err) {}
          });
          tapped = Date.now();
          f.skip();
          return;
        }
        if (Date.now() - tapped < GUARD_MS) return;
        if (e.target.closest('.kt-rules')) {
          if (!f.rules()) return;
          window.KruIntro.show(slides, { title: cfg.label, done: 'Back to title' }).then(function () { f.back(); });
          return;
        }
        if (e.target.closest('.kt-start') && f.start()) {
          if (cfg.onStart) cfg.onStart();
          close();
          resolve();
        }
      });
      document.body.appendChild(box);
      shell(true);
      f.begin();
    });
  }

  window.KruTitle = { run: run, close: close, flow: flow, play: play, isOpen: function () { return !!current; } };
})();
