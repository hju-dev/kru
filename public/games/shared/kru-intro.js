/**
 * Kru "How to play" slides: big, short, one idea per slide, with an example. Shown before a game starts
 * and again from the game's ⋯ menu. Slides live in the game's content.json:
 *
 *   "intro": [ { "title": "...", "text": ["one short line", "another"], "example": { ... } } ]
 *   (a level section can have its own "intro" to replace the shared one)
 *
 * example (all parts optional):
 *   label:  small heading, e.g. "Example"
 *   chips:  ["went", "I", "school", "to"]       -> word tiles
 *   result: "I went to school."                  -> shown after an arrow, in green
 *   big:    "firefighter"  (+ tag: "PERSON")     -> one big card
 *   rows:   [["1st", "+3"], ["2nd", "+2"]]        -> two-column list
 *   note:   "small grey line"
 *   aside:  { title: "Additional power-ups:", items: ["50/50", "+20 s"] } -> a small list on the right
 *
 * A slide with "clip": "demos/fifty.mp4" (recorded by `npm run demos`) shows real gameplay on the left and the
 * title, text and buttons on the right.
 *
 * A slide with "later": "<key>" is not part of the walk-through before the game: it is in the rules menu, and the
 * game may show it the first time the rule happens.
 *
 * KruIntro.menu(slides) lists the slides that have a clip; tapping one replays it.
 *
 * Pictures: "[[coin]]" in any text is replaced by window.KruIntroIcons.coin (an SVG string a game provides).
 *
 * Use:  KruIntro.show(slides).then(start)      KruIntro.forLevel(content, level) -> slides
 */
(function () {
  'use strict';

  function esc(s) {
    var icons = window.KruIntroIcons || {};
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; })
      .replace(/\[\[([a-z0-9-]+)\]\]/g, function (m, k) { return icons[k] ? '<span class="ki-icon">' + icons[k] + '</span>' : m; });
  }

  function exampleHtml(ex) {
    if (!ex) return '';
    var h = '';
    if (ex.label) h += '<div class="ki-label">' + esc(ex.label) + '</div>';
    if (ex.big) h += '<div class="ki-big">' + (ex.tag ? '<span class="ki-tag">' + esc(ex.tag) + '</span>' : '') + '<span>' + esc(ex.big) + '</span></div>';
    if (ex.chips) h += '<div class="ki-chips">' + ex.chips.map(function (c) { return '<span class="ki-chip">' + esc(c) + '</span>'; }).join('') + '</div>';
    if (ex.rows) {
      h += '<div class="ki-rows">' + ex.rows.map(function (r) {
        return '<div class="ki-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
      }).join('') + '</div>';
    }
    if (ex.result) h += '<div class="ki-result"><span aria-hidden="true">→</span> ' + esc(ex.result) + '</div>';
    if (ex.note) h += '<div class="ki-note">' + esc(ex.note) + '</div>';
    if (ex.aside) {
      return '<div class="ki-ex ki-has-aside"><div class="ki-split">' + h + '</div><div class="ki-aside"><div class="ki-aside-t">' + esc(ex.aside.title || '') + '</div>' +
        (ex.aside.items || []).map(function (x) { return '<div>' + esc(x) + '</div>'; }).join('') + '</div></div>';
    }
    return '<div class="ki-ex">' + h + '</div>';
  }

  var box = null;

  // A clip is fetched whole and played from memory: Safari asks for videos in pieces, which the offline cache cannot give.
  var files = {};
  function showClip(video, src) {
    video.dataset.clip = src || '';
    video.controls = false;
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (!src) return;
    files[src] = files[src] || fetch(src).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.blob();
    }).then(function (b) { return URL.createObjectURL(b); }).catch(function () { delete files[src]; return src; });
    files[src].then(function (url) {
      if (video.dataset.clip !== src) return; // another slide by now
      video.src = url;
      var playing = video.play();
      // Low Power Mode blocks autoplay: show the play button instead
      if (playing) playing.catch(function () { if (video.dataset.clip === src) video.controls = true; });
    });
  }

  // A game with its own artwork may put it on the slides: window.KruSlideArt = { scene: svg, heroes: () => [svg, …] }.
  // One character per slide, in turn. A slide with a clip has no room for one.
  function decorate(box, i, hasClip) {
    var art = window.KruSlideArt;
    box.classList.toggle('ki-art', !!art);
    box.classList.toggle('ki-art-clip', !!art && hasClip);
    if (!art) return;
    if (!box.querySelector('.ki-hero')) {
      box.insertAdjacentHTML('afterbegin', '<div class="ki-scene" aria-hidden="true"><svg viewBox="0 0 812 375" preserveAspectRatio="xMidYMax slice">' + (art.scene || '') + '</svg></div><div class="ki-hero" aria-hidden="true"></div>');
    }
    var list = art.heroes ? art.heroes() : [];
    box.querySelector('.ki-hero').innerHTML = list.length ? list[i % list.length] : '';
  }

  function show(slides, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      if (!slides || !slides.length) return resolve();
      if (box) box.remove();
      var i = 0;
      box = document.createElement('div');
      box.className = 'ki';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', 'How to play');
      box.innerHTML =
        '<div class="ki-card">' +
        '<div class="ki-top"><span class="ki-game"></span><button class="ki-skip" type="button">Skip</button></div>' +
        '<video class="ki-clip" muted autoplay loop playsinline disableremoteplayback x-webkit-airplay="deny" aria-hidden="true" hidden></video>' +
        '<div class="ki-body" aria-live="polite"></div>' +
        '<div class="ki-nav">' +
        '<button class="ki-btn ki-back" type="button">◀ Back</button>' +
        '<span class="ki-dots"></span>' +
        '<button class="ki-btn ki-next" type="button">Next ▶</button>' +
        '</div></div>';
      box.classList.toggle('one', slides.length === 1); // a single rule: no Back, Skip or dots
      document.body.appendChild(box);
      var body = box.querySelector('.ki-body');
      var clip = box.querySelector('.ki-clip');
      clip.muted = true; // iOS only autoplays a video that is muted as a property too
      box.querySelector('.ki-game').textContent = opts.title || 'How to play';

      function fit() {
        // shrink everything a little until the slide fits the phone screen
        var size = 100;
        body.style.fontSize = '';
        while (size > 80 && body.scrollHeight > body.clientHeight + 1) { // 80%: text stays >= 18 px
          size -= 5;
          body.style.fontSize = size + '%';
        }
      }
      // the character gives its room back on a slide whose text would not fit beside it
      function layout() {
        box.classList.remove('ki-art-tight');
        fit();
        if (box.classList.contains('ki-art') && body.scrollHeight > body.clientHeight + 1) {
          box.classList.add('ki-art-tight');
          fit();
        }
      }
      function render() {
        var s = slides[i];
        var lines = Array.isArray(s.text) ? s.text : s.text ? [s.text] : [];
        body.innerHTML = '<h2 class="ki-title">' + esc(s.title || '') + '</h2>' +
          lines.map(function (t) { return '<p class="ki-text">' + esc(t) + '</p>'; }).join('') +
          exampleHtml(s.example);
        box.querySelector('.ki-card').classList.toggle('has-clip', !!s.clip);
        clip.hidden = !s.clip;
        showClip(clip, s.clip);
        decorate(box, i, !!s.clip);
        box.querySelector('.ki-dots').innerHTML = slides.map(function (_, k) { return '<i' + (k === i ? ' class="on"' : '') + '></i>'; }).join('');
        box.querySelector('.ki-back').disabled = i === 0;
        var last = i === slides.length - 1;
        var next = box.querySelector('.ki-next');
        next.textContent = last ? (opts.done || "Let's play! ▶") : 'Next ▶';
        next.classList.toggle('go', last);
        layout();
      }
      function close() {
        document.removeEventListener('keydown', onKey, true);
        window.removeEventListener('resize', layout);
        if (box) box.remove();
        box = null;
        resolve();
      }
      function onKey(e) {
        if (e.key === 'ArrowRight' || e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); go(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(-1); }
        else if (e.key === 'Escape') close();
      }
      function go(d) {
        if (d > 0 && i === slides.length - 1) return close();
        i = Math.max(0, Math.min(slides.length - 1, i + d));
        render();
      }
      box.querySelector('.ki-next').addEventListener('click', function () { go(1); });
      box.querySelector('.ki-back').addEventListener('click', function () { go(-1); });
      box.querySelector('.ki-skip').addEventListener('click', close);
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', layout);
      render();
    });
  }

  function menu(slides, opts) {
    opts = opts || {};
    var rules = (slides || []).filter(function (s) { return s.clip; });
    if (box) box.remove();
    box = document.createElement('div');
    box.className = 'ki ki-menu';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Rules');
    box.innerHTML = '<div class="ki-card"><div class="ki-top"><span class="ki-game">Tap a rule to watch it</span><button class="ki-skip" type="button">Close</button></div>' +
      '<div class="ki-list">' + rules.map(function (s, k) { return '<button class="ki-rule" type="button" data-rule="' + k + '">' + esc(s.title) + '</button>'; }).join('') + '</div></div>';
    if (rules.length > 20) box.classList.add('many'); // a long list: one more column so it fits without scrolling
    document.body.appendChild(box);
    box.querySelector('.ki-skip').addEventListener('click', function () { box.remove(); box = null; });
    box.querySelector('.ki-list').addEventListener('click', function (e) {
      var b = e.target.closest('[data-rule]');
      if (!b) return;
      show([rules[+b.dataset.rule]], { title: opts.title, done: 'Back to rules' }).then(function () { menu(slides, opts); });
    });
  }

  function forLevel(content, level) {
    if (!content) return [];
    var sec = content[level];
    return (sec && sec.intro) || content.intro || [];
  }

  window.KruIntro = { show: show, menu: menu, clip: showClip, forLevel: forLevel, isOpen: function () { return !!box; } };
})();
