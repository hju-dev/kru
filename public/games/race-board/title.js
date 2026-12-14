/* Quiz Grand Prix title screen: start lights go red, then green, and the racers drive in past the road hazards.
   window.KruTitleGP() -> the KruTitle.run options (scene, timing, start sound). Needs racing.js. */
(function () {
  'use strict';
  var INK = '#14202b';
  function die(pips) {
    var at = { 4: [[14, 14], [34, 14], [14, 34], [34, 34]], 6: [[14, 12], [14, 24], [14, 36], [34, 12], [34, 24], [34, 36]] };
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="3" width="42" height="42" rx="10" fill="#ffd23f" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M9 14Q10 8 18 8" fill="none" stroke="#fff6c8" stroke-width="3" stroke-linecap="round"/>' +
      at[pips].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="' + INK + '"/>'; }).join('') + '</svg>';
  }
  var OIL = '<svg viewBox="0 0 90 30" aria-hidden="true"><path d="M8 18Q4 6 28 8Q44 0 60 8Q86 6 84 18Q88 28 62 25Q44 31 28 25Q4 30 8 18Z" fill="#06080c" stroke="#9b7bff" stroke-width="2.5"/><path d="M24 14Q34 9 46 13" fill="none" stroke="#9b7bff" stroke-width="3" stroke-linecap="round"/></svg>';
  var BARRIER = '<svg viewBox="0 0 70 40" aria-hidden="true"><path d="M12 24L8 38M58 24L62 38" stroke="#c9ced6" stroke-width="5" stroke-linecap="round"/><rect x="3" y="8" width="64" height="18" rx="4" fill="#fff" stroke="' + INK + '" stroke-width="3"/>' +
    '<path d="M12 9L4 25H14L22 9ZM34 9L26 25H36L44 9ZM56 9L48 25H58L66 9Z" fill="#e63946"/></svg>';

  /** A rising engine rev, inside the START tap (iPhone allows sound only there). */
  function rev() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      var audio = new AC(), t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(70, t);
      o.frequency.exponentialRampToValueAtTime(320, t + 0.7);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      o.connect(g).connect(audio.destination);
      o.onended = function () { audio.close(); };
      o.start(t);
      o.stop(t + 0.85);
    } catch (e) {}
  }

  window.KruTitleGP = function () {
    var R = window.KruRacing;
    var rides = R.CHOICES[0].pool.slice();
    for (var j = rides.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var x = rides[j]; rides[j] = rides[k]; rides[k] = x; }
    var lights = '';
    for (var i = 0; i < 5; i++) lights += '<i style="--d:' + (0.25 + i * 0.22).toFixed(2) + 's"></i>';
    var scene =
      '<div class="gpt-lights" aria-hidden="true">' + lights + '</div>' +
      '<div class="gpt-head">' +
      '<span class="gpt-die left">' + die(6) + '</span>' +
      '<h1 class="gpt-title">QUIZ <b>GRAND PRIX</b></h1>' +
      '<span class="gpt-die right">' + die(4) + '</span>' +
      '<p class="gpt-tag">Answer right. Roll the dice. Race to the finish!</p>' +
      '</div>' +
      '<div class="gpt-road" aria-hidden="true"><i class="gpt-lane"></i>' +
      '<div class="gpt-cars">' + rides.slice(0, 5).map(function (idx, n) {
        return '<span class="gpt-car" style="--d:' + (1.35 + (4 - n) * 0.13).toFixed(2) + 's">' + R.vehicle(idx, R.color(idx)) + '</span>';
      }).join('') + '</div>' +
      '<span class="gpt-trap oil">' + OIL + '</span><span class="gpt-trap block">' + BARRIER + '</span><span class="gpt-chance">?</span>' +
      '<i class="gpt-flag"></i></div>';
    return { skin: 'gp', label: 'Quiz Grand Prix', scene: scene, introMs: 2400, onStart: rev };
  };
})();
