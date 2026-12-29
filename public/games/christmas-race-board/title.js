/* North Pole Grand Prix title screen: a snowy night, Santa drops in and the rides slide through the snow to the line.
   window.KruTitleNP() -> the KruTitle.run options. Needs xmas-rides.js (KruRacing) and xmas-art.js (XmasArt). Music: see startCarol. */
(function () {
  'use strict';
  /* The title music: "We Wish You a Merry Christmas" (traditional), in square waves like an 8-bit game. iPhone only
     allows sound after a tap, so it starts with the first tap on the title screen, loops, and stops on START. */
  var BEAT = 0.34; // one quarter note, seconds (3/4 time)
  // [note, beats]; the first note is the pick-up
  var CAROL = [
    ['D5', 1],
    ['G5', 1], ['G5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F#5', 0.5], ['E5', 1], ['E5', 1], ['E5', 1],
    ['A5', 1], ['A5', 0.5], ['B5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F#5', 1], ['D5', 1], ['D5', 1],
    ['B5', 1], ['B5', 0.5], ['C6', 0.5], ['B5', 0.5], ['A5', 0.5], ['G5', 1], ['E5', 1], ['D5', 0.5], ['D5', 0.5],
    ['E5', 1], ['A5', 1], ['F#5', 1], ['G5', 2],
  ];
  var STEPS = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  function hz(note) {
    var m = /^([A-G])(#?)(\d)$/.exec(note);
    return 440 * Math.pow(2, (STEPS[m[1]] + (m[2] ? 1 : 0)) / 12 + (Number(m[3]) - 4));
  }
  var song = null; // { audio, timer }
  function startCarol() {
    if (song) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      var audio = new AC();
      var mine = (song = { audio: audio, timer: 0 });
      var round = function (from) {
        var at = from;
        CAROL.forEach(function (n) {
          var long = n[1] * BEAT, o = audio.createOscillator(), g = audio.createGain();
          o.type = 'square';
          o.frequency.value = hz(n[0]);
          g.gain.setValueAtTime(0.09, at);
          g.gain.setValueAtTime(0.09, at + long * 0.7);
          g.gain.exponentialRampToValueAtTime(0.0001, at + long * 0.95);
          o.connect(g).connect(audio.destination);
          o.start(at);
          o.stop(at + long);
          at += long;
        });
        mine.timer = window.setTimeout(function () { if (song === mine) round(at + BEAT); }, (at - audio.currentTime - 0.3) * 1000);
      };
      round(audio.currentTime + 0.05);
    } catch (e) { song = null; }
  }
  function stopCarol() {
    if (!song) return;
    window.clearTimeout(song.timer);
    try { song.audio.close(); } catch (e) {}
    song = null;
  }

  /** START was the first tap: no carol has played yet, so its first line is the start sound. */
  function firstLine() {
    var at = 0;
    window.KruTitle.play(CAROL.slice(0, 8).map(function (n) {
      var long = n[1] * BEAT, note = ['square', hz(n[0]), hz(n[0]), at, long * 0.9, 0.09];
      at += long;
      return note;
    }));
  }

  // ---------- the How to play slides: this game's characters and a backdrop from its world ----------
  function many(n, fn) { var h = ''; for (var i = 0; i < n; i++) h += fn(i); return h; }
  function bare(s) { return String(s).replace(/(<svg[^>]*?) class="[^"]*"/, '$1'); }
  window.KruSlideArt = {
    heroes: function () { var R = window.KruRacing; return many(R.count, function (i) { return bare(R.vehicle(i, R.palette[i % R.palette.length])) + '|'; }).split('|').slice(0, -1); },
    scene: '<path d="M0 330q200-60 406-8t406-20v73H0z" fill="#e9f2f8" opacity=".55"/>' +
      [30, 96, 706, 776].map(function (x, i) { var h = 90 + i % 2 * 40; return '<path d="M' + x + ' ' + (330 - h) + 'l34 ' + h + 'h-68z" fill="#2f7d4c"/><path d="M' + x + ' ' + (330 - h) + 'l12 28q-12 10-24 0z" fill="#fff"/>'; }).join('') +
      many(40, function (i) { return '<circle cx="' + (i * 89 % 812) + '" cy="' + (i * 53 % 290) + '" r="' + (i % 3 + 1) + '" fill="#fff" opacity=".6"/>'; })
  };

  window.KruTitleNP = function () {
    var R = window.KruRacing, rides = [];
    for (var i = 0; i < R.count; i++) rides.push(i);
    for (var j = rides.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var x = rides[j]; rides[j] = rides[k]; rides[k] = x; }
    var line = rides.slice(0, 4).map(function (n, idx) {
      return '<span class="npt-ride" style="--d:' + (0.4 + (3 - idx) * 0.22).toFixed(2) + 's">' + R.vehicle(n, R.color(n)) + '</span>';
    }).join('');
    var snow = '';
    for (var f = 0; f < 34; f++) snow += '<i style="left:' + (f * 31 % 101) + '%;animation-delay:-' + (f * 0.29 % 3.2).toFixed(2) + 's;--s:' + (3 + f % 4) + 'px"></i>';
    var scene =
      '<div class="npt-snow" aria-hidden="true">' + snow + '</div>' +
      '<span class="npt-santa" aria-hidden="true">' + window.XmasArt.santa() + '</span>' +
      '<div class="kt-head"><p class="npt-over">North Pole</p><h1 class="kt-title">Grand <b>Prix</b></h1><p class="kt-tag">Answer right. Roll the dice. Race through the snow!</p></div>' +
      '<div class="npt-road" aria-hidden="true">' + line + '<i class="npt-finish"></i></div>';
    return { skin: 'np', label: 'North Pole Grand Prix', scene: scene, introMs: 2600, onTap: startCarol, onStart: function () { if (!song) firstLine(); }, onClose: stopCarol };
  };
})();
