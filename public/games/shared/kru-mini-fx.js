/**
 * The noise and show of the Mini Games (Henry, Dec 2026): synthesized sounds, confetti and the big "what just
 * happened" pop-up. No files to load. The 'xmas' skin adds sleigh bells and snow-colored confetti.
 *   KruMiniFx.play('win', skin) · KruMiniFx.pop(box, { mood, title, sub, html }, skin) · KruMiniFx.confetti(box, skin)
 */
(function () {
  'use strict';
  var audio = null;
  /** Ambient: the sounds play over Spotify instead of stopping it (they follow the iPhone's silent switch). */
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('pointerdown', unlock, true);

  function note(f, at, dur, type, vol, to) {
    var t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.28, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function noise(at, dur, freq, vol, q) {
    var t = audio.currentTime + at, len = Math.max(1, Math.floor(audio.sampleRate * dur));
    var buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    var src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || 0.8;
    g.gain.value = vol || 0.4;
    src.connect(f); f.connect(g); g.connect(audio.destination);
    src.start(t);
  }
  function run(notes, gap, dur, type, vol) { notes.forEach(function (f, i) { note(f, i * gap, dur, type, vol); }); }
  /** Sleigh bells: a few very short, very high shakes. */
  function jingle(at) {
    for (var i = 0; i < 5; i++) { noise(at + i * 0.09, 0.07, 7200, 0.35, 6); note(2637, at + i * 0.09, 0.08, 'sine', 0.06); }
  }
  var SOUNDS = {
    open: function () { note(180, 0, 0.45, 'sawtooth', 0.12, 900); noise(0, 0.4, 1800, 0.25); run([523, 659, 784, 1047], 0.09, 0.25, 'square', 0.12); },
    tap: function () { note(660, 0, 0.08, 'square', 0.12); },
    tick: function () { note(900, 0, 0.04, 'square', 0.1); },
    land: function () { run([784, 1175], 0.08, 0.22, 'triangle', 0.3); },
    go: function () { run([392, 523, 659, 1047], 0.07, 0.2, 'square', 0.16); noise(0.2, 0.25, 3000, 0.3); },
    flip: function () { noise(0, 0.12, 2600, 0.5, 1.5); note(520, 0.02, 0.1, 'triangle', 0.15, 780); },
    good: function () { run([659, 784, 988, 1319], 0.07, 0.28, 'triangle', 0.32); },
    bad: function () { note(220, 0, 0.3, 'sawtooth', 0.2, 150); note(160, 0.22, 0.45, 'sawtooth', 0.22, 90); },
    win: function () { run([523, 523, 659, 784, 659, 784, 1047], 0.11, 0.3, 'square', 0.18); run([262, 392, 523], 0.26, 0.5, 'triangle', 0.25); noise(0.75, 0.6, 5000, 0.3); },
    draw: function () { run([523, 659, 523, 784], 0.14, 0.28, 'triangle', 0.3); },
    spin: function () { note(300, 0, 0.06, 'square', 0.1); },
    rattle: function () { for (var i = 0; i < 4; i++) noise(i * 0.045, 0.05, 1200 + Math.random() * 2200, 0.45, 3); },
    slam: function () { note(150, 0, 0.28, 'sine', 0.6, 45); noise(0, 0.18, 900, 0.6); },
    bust: function () { note(160, 0, 0.6, 'sawtooth', 0.35, 35); noise(0, 0.5, 700, 0.6); run([440, 370, 311, 233], 0.14, 0.3, 'square', 0.14); },
  };
  var JINGLES = { open: 1, land: 1, win: 1, draw: 1 };
  function play(name, skin) {
    if (!audio || !SOUNDS[name]) return;
    try {
      SOUNDS[name]();
      if (skin === 'xmas' && JINGLES[name]) jingle(name === 'win' ? 0.2 : 0);
    } catch (e) {}
  }

  function calm() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  var PIECES = { '': { chars: ['■', '●', '▲', '★'], colors: ['#FFB703', '#FF6B6B', '#2EC4B6', '#4CC9F0', '#9B7BFF', '#A7D129'] },
    xmas: { chars: ['❄', '★', '●', '❅'], colors: ['#ffffff', '#ffc94a', '#ef4b4b', '#3fbf7f', '#9ad8ff'] } };
  function confetti(box, skin) {
    if (!box || calm()) return;
    var p = PIECES[skin] || PIECES[''], html = '';
    for (var i = 0; i < 46; i++) {
      html += '<i style="left:' + Math.round(Math.random() * 100) + '%;color:' + p.colors[i % p.colors.length] + ';--d:' + (1.6 + Math.random() * 1.8).toFixed(2) +
        's;--w:' + (Math.random() * 0.7).toFixed(2) + 's;--x:' + Math.round(Math.random() * 120 - 60) + 'px;font-size:' + Math.round(12 + Math.random() * 14) + 'px">' + p.chars[i % p.chars.length] + '</i>';
    }
    var el = document.createElement('div');
    el.className = 'km-confetti';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = html;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 4200);
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /** A big card over the Mini Game that says what just happened. Tap it, or wait. */
  function pop(box, o, skin) {
    if (!box) return;
    var old = box.querySelector('.km-pop');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'km-pop ' + (o.mood || 'good');
    el.setAttribute('role', 'status');
    el.innerHTML = '<div class="km-pop-card">' + (o.html || '') + '<div class="km-pop-title">' + esc(o.title) + '</div>' + (o.sub ? '<div class="km-pop-sub">' + esc(o.sub) + '</div>' : '') + '</div>';
    el.addEventListener('click', function (e) { e.stopPropagation(); el.remove(); });
    box.appendChild(el);
    play(o.sound || (o.mood === 'bad' ? 'bad' : o.mood === 'flat' ? 'draw' : 'good'), skin);
    if (o.mood !== 'bad' && o.mood !== 'flat') confetti(el, skin);
    setTimeout(function () { el.remove(); }, o.wait || 1900);
  }

  window.KruMiniFx = { unlock: unlock, play: play, confetti: confetti, pop: pop, calm: calm };
})();
