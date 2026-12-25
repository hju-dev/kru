/** Temporary Tools entry to prove that tilt works on the iPhone, inside Kru's game frame, before Forehead is built. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var read = KruTilt.detector(), count = { down: 0, up: 0 }, events = 0, listening = false, audio = null, flash = null;

  function beep(freqs) {
    if (!audio) return;
    freqs.forEach(function (f, i) {
      var t = audio.currentTime + i * 0.12, o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.22);
    });
  }
  function hit(way) {
    count[way]++;
    $('down').textContent = count.down; $('up').textContent = count.up;
    $('word').textContent = way === 'down' ? 'CORRECT' : 'SKIP';
    $('stage').className = 'stage ' + way;
    beep(way === 'down' ? [660, 990] : [400, 260]);
    clearTimeout(flash);
    flash = setTimeout(function () { $('word').textContent = 'Hold it upright'; $('stage').className = 'stage'; }, 900);
  }
  function onMotion(e) {
    var g = e.accelerationIncludingGravity;
    if (!g || g.z === null) return;
    events++;
    $('z').textContent = g.z.toFixed(1);
    var way = read(g.z);
    if (way) hit(way);
  }
  function listen() {
    if (listening) return;
    listening = true;
    window.addEventListener('devicemotion', onMotion);
    $('start').hidden = true;
    $('word').textContent = 'Hold it upright';
    setTimeout(function () { if (!events) $('status').textContent = 'No motion data arrived.'; else $('status').textContent = 'Motion data is coming in.'; }, 1500);
  }
  function start() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
    var M = window.DeviceMotionEvent;
    if (!M) { $('status').textContent = 'This device has no motion sensor.'; return; }
    if (typeof M.requestPermission !== 'function') { $('status').textContent = 'No permission needed here.'; listen(); return; }
    M.requestPermission().then(function (answer) {
      $('status').textContent = 'Permission: ' + answer;
      if (answer === 'granted') listen();
      else $('status').textContent += '. Close Kru fully, open it and tap Start again.';
    }, function (err) { $('status').textContent = 'Permission failed: ' + (err && err.message || err); });
  }
  $('start').addEventListener('click', start);
  Kru.ready(function () {});
})();
