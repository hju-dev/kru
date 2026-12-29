/* InAuction (Henry, Dec 29 2026). An item is on stage; the wheel picks a team, which bids by answering a question; at
 * the hammer the holder pays the price and receives the item's secret value. Rules in logic.js, pictures in art.js,
 * starter items in items.json. Items Henry adds stay on the phone for every class (Kru.saveShared). */
(function () {
  'use strict';
  var L = window.AuctionLogic, A = window.AuctionArt, C = L.CFG;
  var $ = function (id) { return document.getElementById(id); };
  var COLORS = ['#FF6B6B', '#4CC9F0', '#7CE07C', '#FFB703'];
  var LEVELS = ['easy', 'regular', 'hard', 'impossible'];
  var NAMES = { easy: 'Easy', regular: 'Regular', hard: 'Hard', impossible: 'Impossible' };
  var S = null, players = [], QUESTIONS = [], STARTER = [], INTRO = [], SHARED = { items: [], only: false }, KEEP = {};
  var spinning = false, spinTimer = 0, angle = 0, paused = false, last = 0, sinceSave = 0, lastBeep = -1, audio = null, revealTimer = 0, soldShown = false, sure = '';
  var editing = { art: 'box' };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function save() { Kru.saveState(S); sinceSave = 0; }
  function ids() { return players.map(function (t) { return t.id; }); }
  function team(id) { return players.filter(function (t) { return t.id === id; })[0]; }
  function color(id) { var i = ids().indexOf(id); return COLORS[(i < 0 ? 0 : i) % COLORS.length]; }
  function badge(id) { return Kru.badge(team(id), color(id)); }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
  function time(ms) { var s = Math.ceil(Math.max(0, ms) / 1000); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }

  // ---------- items ----------
  function allItems() { return SHARED.only && SHARED.items.length ? SHARED.items : SHARED.items.concat(STARTER.filter(function (s) { return !SHARED.items.some(function (m) { return m.id === s.id; }); })); }
  function byId(id) { return SHARED.items.concat(STARTER).filter(function (x) { return x.id === id; })[0]; }
  function item() { return byId(S.order[S.lot]) || { id: 'gone', name: 'Mystery Box', desc: 'Nobody remembers what is inside.', value: 0, art: 'box' }; }
  function saveShared() { Kru.saveShared(SHARED); }

  // ---------- sound (after a tap) ----------
  function unlockAudio() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
  }
  function tone(freqs, gap, dur, type, vol) {
    if (!audio) return;
    try {
      freqs.forEach(function (f, i) {
        var t = audio.currentTime + i * gap, o = audio.createOscillator(), g = audio.createGain();
        o.type = type || 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur + 0.05);
      });
    } catch (e) {}
  }
  function gavel() { tone([180, 180, 120], 0.2, 0.14, 'square', 0.3); }

  // ---------- questions ----------
  function levels() {
    var have = LEVELS.filter(function (t) { return QUESTIONS.some(function (q) { return q.difficulty === t; }); });
    var on = have.filter(function (t) { return KruQuiz.tierOn(S.tiersOff, t); });
    return on.length ? on : have;
  }
  function question() { return S.q && QUESTIONS.filter(function (q) { return q.id === S.q.id; })[0]; }
  function pickQuestion(teamId) {
    var tiers = L.affordable(S, teamId, levels());
    var pool = QUESTIONS.filter(function (q) { return tiers.indexOf(q.difficulty) >= 0; });
    var fresh = pool.filter(function (q) { return S.used.indexOf(q.id) < 0; });
    if (!fresh.length) { S.used = S.used.filter(function (id) { return !pool.some(function (q) { return q.id === id; }); }); fresh = pool; }
    return fresh[Math.floor(Math.random() * fresh.length)];
  }

  // ---------- who answers ----------
  function pickStudent(teamId, avoid) {
    var members = (team(teamId) || {}).members || [];
    if (!S.who || !members.length) return null;
    KEEP.went = KEEP.went || {};
    var key = window.KruPicker.rotate(KEEP.went, members.map(function (m) { return m.key; }), avoid);
    var m = members.filter(function (x) { return x.key === key; })[0];
    return m ? { key: m.key, nick: m.nick } : null;
  }

  // ---------- history ----------
  function remember() {
    var h = S.history; delete S.history;
    h.push(JSON.stringify(S));
    if (h.length > 10) h.shift();
    S.history = h;
  }
  function undo() {
    if (!S.history.length) return;
    var h = S.history, back = JSON.parse(h.pop());
    stopSpin(); clearTimeout(revealTimer); soldShown = false;
    back.history = h;
    S = back;
    if (S.phase === 'offer' || S.phase === 'question') { S.phase = 'open'; S.turn = null; S.q = null; }
    if (S.phase === 'open' && S.left < C.lastSecs * 1000) S.left = C.lastSecs * 1000; // a taken-back hammer gets its last seconds again
    save(); render(true);
  }

  // ---------- the auction ----------
  function start() {
    var items = allItems();
    if (!items.length) return;
    unlockAudio();
    S.order = L.order(items, KEEP.seen);
    S.lot = 0; S.phase = 'ready';
    save(); render(true);
  }
  function open() { unlockAudio(); S.phase = 'open'; last = Date.now(); tone([523, 659, 784], 0.09, 0.2); save(); render(); }

  function stopSpin() { spinning = false; clearTimeout(spinTimer); $('stage').classList.remove('spinning'); }
  function spin() {
    if (spinning || S.phase !== 'open') return;
    unlockAudio();
    sure = '';
    var r = L.spin(S, ids(), levels());
    if (!r) return;
    spinning = true;
    $('stage').classList.add('spinning');
    renderControls();
    var n = players.length, seg = segments(), size = 360 / seg;
    var at = ids().indexOf(r.id), choices = [];
    for (var i = at; i < seg; i += n) choices.push(i);
    var stop = choices[Math.floor(Math.random() * choices.length)];
    var target = -(stop * size + size / 2);
    angle = angle + 720 + ((((target - angle) % 360) + 360) % 360);
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('wheel').style.transition = calm ? 'none' : 'transform 1.4s cubic-bezier(0.15, 0.7, 0.15, 1)';
    $('wheel').style.transform = 'rotate(' + angle + 'deg)';
    [0, 90, 190, 310, 460, 650, 900, 1180].forEach(function (ms) { setTimeout(function () { if (spinning) tone([880], 0, 0.04, 'square', 0.1); }, ms); });
    spinTimer = setTimeout(function () {
      tone([784, 1046], 0.1, 0.25);
      spinTimer = setTimeout(function () { stopSpin(); S.bag = r.bag; offer(r.id, false); }, 500);
    }, calm ? 100 : 1400);
  }
  function offer(teamId, jumped) {
    var q = pickQuestion(teamId);
    if (!q) return;
    remember();
    sure = '';
    if (jumped) S.jumped[teamId] = true;
    S.turn = teamId; S.q = { id: q.id, shown: false, who: pickStudent(teamId) };
    S.phase = 'offer';
    save(); render();
  }
  function bid() {
    if (S.phase !== 'offer') return;
    unlockAudio();
    S.used.push(S.q.id);
    if (S.q.who) { window.KruPicker.took(KEEP.went, S.q.who.key); Kru.saveKeep(KEEP); }
    S.phase = 'question';
    save(); render();
  }
  function pass() { if (S.phase === 'offer') back(); }
  /** The turn is over without a new price: back to the floor, or the hammer when the time is gone. */
  function back() {
    S.turn = null; S.q = null; S.phase = 'open';
    if (S.left <= 0) return sell();
    save(); render();
  }
  function judge(ok) {
    if (S.phase !== 'question') return;
    var q = question(), id = S.turn;
    remember();
    Kru.count(S, id, S.q.who && S.q.who.key, ok);
    if (ok && q) {
      L.win(S, id, q.difficulty);
      tone([659, 880, 1175], 0.08, 0.22);
    } else tone([330, 220], 0.12, 0.25, 'sawtooth', 0.18);
    back();
  }
  function sell() {
    if (S.phase === 'sold' || S.phase === 'over') return;
    stopSpin(); remember();
    S.turn = null; S.q = null;
    var it = item();
    L.hammer(S, it);
    KEEP.seen = (KEEP.seen || []).filter(function (x) { return x !== it.id; }).concat([it.id]).slice(-200);
    Kru.saveKeep(KEEP);
    soldShown = false;
    gavel();
    save(); render();
  }
  function next() {
    if (S.phase !== 'sold') return;
    soldShown = false;
    L.nextLot(S);
    save(); render(true);
    if (S.phase === 'over') setTimeout(function () { if (S.phase === 'over') KruEnd.show(); }, 900);
  }

  // ---------- the clock ----------
  function running() { return S && !spinning && !paused && $('menuBack').hidden && $('items').hidden && (S.phase === 'open' || S.phase === 'offer' || S.phase === 'question') && !(window.KruIntro && KruIntro.isOpen()) && !document.querySelector('.kro, .kp, .ke'); }
  function tick() {
    var now = Date.now(), dt = Math.min(1000, now - last);
    last = now;
    if (!running() || S.left <= 0) return;
    S.left = Math.max(0, S.left - dt);
    sinceSave += dt;
    var s = Math.ceil(S.left / 1000);
    if (s <= C.lastSecs && s > 0 && s !== lastBeep) { lastBeep = s; tone([660], 0, 0.07, 'square', 0.12); }
    renderClock();
    if (S.left === 0 && S.phase === 'open') sell();
    else if (sinceSave > 2000) save();
  }

  // ---------- drawing ----------
  function segments() { var n = players.length; return n * Math.max(2, Math.ceil(12 / n)); }
  function drawWheel() {
    var seg = segments(), size = 360 / seg, h = '<svg viewBox="-100 -100 200 200">' + window.AuctionSet.rim();
    var pt = function (deg, r) { var a = (deg - 90) * Math.PI / 180; return (Math.cos(a) * r).toFixed(2) + ' ' + (Math.sin(a) * r).toFixed(2); };
    var arc = function (from, to, out, inn) { return 'M' + pt(from, out) + 'A' + out + ' ' + out + ' 0 0 1 ' + pt(to, out) + 'L' + pt(to, inn) + 'A' + inn + ' ' + inn + ' 0 0 0 ' + pt(from, inn) + 'Z'; };
    for (var i = 0; i < seg; i++) {
      var id = ids()[i % players.length], from = i * size, to = from + size;
      h += '<path d="' + arc(from, to, 88, 58) + '" fill="' + color(id) + '" stroke="#2a1408" stroke-width="1.5"/>';
      // a lit outer edge and a shaded inner edge on each wedge, then a peg where two wedges meet
      h += '<path d="' + arc(from, to, 87, 81) + '" fill="#fff" opacity=".3"/><path d="' + arc(from, to, 64, 58) + '" fill="#000" opacity=".22"/>';
      h += '<text transform="rotate(' + (from + size / 2) + ')" y="-68" text-anchor="middle" font-size="15" font-weight="800" fill="#111" stroke="#fff" stroke-width="3" stroke-opacity=".55" paint-order="stroke">' + esc(Kru.teamNo(team(id))) + '</text>';
      h += '<circle cx="' + pt(from, 88).replace(' ', '" cy="') + '" r="2.6" fill="#f6f3ec" stroke="#2a1408" stroke-width="1"/>';
    }
    $('wheel').innerHTML = h + window.AuctionSet.hub() + '</svg>';
    fitWheel();
  }
  function fitWheel() {
    var box = $('wheelBox'), r = Math.min(box.clientHeight, ($('stage').clientWidth / 2) - 4), w = $('wheel').style;
    w.width = w.height = (r * 2) + 'px';
    w.left = -r + 'px';
    w.top = (box.clientHeight - r) + 'px';
    $('pointer').style.top = (box.offsetTop + box.clientHeight - r - 6) + 'px';
  }
  function renderClock() {
    var hot = (S.phase === 'open' || S.phase === 'offer' || S.phase === 'question') && S.left <= C.lastSecs * 1000;
    var label = S.phase === 'ready' ? 'Time for this item' : S.phase === 'sold' || S.phase === 'over' ? 'Sold' : !hot ? 'In auction for' : S.left <= 0 ? 'Last call' : S.left > 5000 ? 'Going once…' : 'Going twice…';
    $('clock').textContent = time(S.left);
    $('clockLabel').textContent = label;
    $('clockBox').classList.toggle('hot', hot);
    var t = $('ask').querySelector('.t');
    if (t) { t.textContent = time(S.left); t.classList.toggle('hot', hot); }
  }
  function renderControls() {
    var h = '';
    if (S.phase === 'ready') h = '<span class="left"></span><button class="btn go big" data-a="open">Start ▶</button>';
    else if (S.phase === 'open') {
      var can = ids().some(function (id) { return L.canBid(S, id, levels()); });
      h = '<span class="left">' + (S.history.length ? '<button class="btn ghost" data-a="undo">↶ Undo</button>' : '') +
        '<button class="btn ghost" data-a="sell"' + (spinning ? ' disabled' : '') + '>' + (sure === 'sell' ? 'Tap again' : S.holder ? '🔨 Sold!' : 'Skip item') + '</button></span>' +
        '<button class="btn go big" data-a="spin"' + (spinning || !can ? ' disabled' : '') + '>Spin ⟳</button>';
    } else if (S.phase === 'sold') h = '';
    else if (S.phase === 'over') h = '<span class="left"><button class="btn ghost" data-a="undo">↶ Undo</button>' + (S.order.length > S.lot ? '<button class="btn ghost" data-a="more">One more item</button>' : '') + '</span><button class="btn go big" data-a="end">Winners ▶</button>';
    $('controls').innerHTML = h;
  }
  function renderStage(fresh) {
    var over = S.phase === 'over', it = over ? null : item();
    var art = over ? '' : A.item(it.art);
    if (fresh || $('itemArt').dataset.id !== (over ? '' : it.id)) {
      $('itemArt').dataset.id = over ? '' : it.id;
      $('itemArt').innerHTML = art;
      $('itemArt').classList.remove('in'); void $('itemArt').offsetWidth; $('itemArt').classList.add('in');
    }
    var lots = Math.min(S.lots, S.order.length);
    $('card').innerHTML = over ? '<div class="n">Auction closed</div><h1>No more items</h1><p>The richest team wins.</p>'
      : '<div class="n">Item ' + (S.lot + 1) + ' of ' + lots + '</div><h1>' + esc(it.name) + '</h1><p>' + esc(it.desc) + '</p>';
    $('price').innerHTML = S.phase !== 'open' && S.phase !== 'offer' && S.phase !== 'question' ? ''
      : '<b>' + fmt(S.price) + '</b><small>' + (S.holder ? badge(S.holder) + ' holds it' : 'no bid yet') + '</small>';
    $('teams').innerHTML = players.map(function (t) {
      var n = (S.won[t.id] || []).length, holds = S.holder === t.id && S.phase !== 'sold';
      var jump = S.phase === 'open' && !S.jumped[t.id] && L.canBid(S, t.id, levels());
      return '<button class="au-team' + (holds ? ' holds' : '') + '" style="--c:' + color(t.id) + '" data-team="' + esc(t.id) + '">' + Kru.badge(t, color(t.id)) +
        (sure === t.id ? '<span class="flag">TAP AGAIN TO BID</span>' : holds ? '<span class="flag">HOLDS</span>' : '<span class="won">' + (n ? n + (n === 1 ? ' item' : ' items') : jump && players.length < 4 ? 'tap to jump in' : '') + '</span>') +
        '<b>' + fmt(S.gold[t.id]) + '</b></button>';
    }).join('');
  }
  function head(id, extra) {
    return '<div class="au-head">' + badge(id) + '<span>' + extra + '</span>' + (S.q && S.q.who ? '<span class="who">· ' + esc(S.q.who.nick) + '</span>' : '') + '<span class="t">' + time(S.left) + '</span></div>';
  }
  function fitAsk() {
    var mid = $('ask').querySelector('.au-mid'), q = $('ask').querySelector('.au-q');
    if (!mid || !q) return;
    for (var size = 30; size >= 18; size -= 2) {
      q.style.fontSize = size + 'px';
      var o = $('ask').querySelector('.au-opts');
      if (o) o.style.fontSize = Math.min(20, Math.max(16, size - 6)) + 'px';
      if (mid.scrollHeight <= mid.clientHeight) break;
    }
  }
  function renderAsk() {
    var el = $('ask'), q = question();
    el.hidden = !(S.phase === 'offer' || S.phase === 'question') || !q;
    if (el.hidden) { el.innerHTML = ''; return; }
    var price = L.bidPrice(S, q.difficulty);
    if (S.phase === 'offer') {
      el.innerHTML = head(S.turn, 'Team ' + esc(Kru.teamNo(team(S.turn))) + ', your turn') +
        '<div class="au-mid"><div class="au-sub">' + esc(item().name) + ' · ' + NAMES[q.difficulty] + ' question</div><div class="au-big">Bid ' + fmt(price) + '?</div>' +
        '<div class="au-sub">You have ' + fmt(S.gold[S.turn]) + ' gold. You only pay if you still hold it at the end.</div></div>' +
        '<div class="au-foot">' + (S.q.who && team(S.turn).members.length > 1 ? '<button class="btn ghost first" data-a="other">⟳ Other student</button>' : '') +
        '<button class="btn white" data-a="pass">Pass</button><button class="btn yes" data-a="bid">BID ▶</button></div>';
      return;
    }
    var shown = S.q.shown, mc = q.type === 'mc';
    var body = '<div class="au-q">' + esc(q.prompt) + '</div>';
    if (mc) body += '<div class="au-opts">' + q.options.map(function (o, i) { var letter = 'ABCD'.charAt(i); return '<div class="' + (shown ? (letter === q.answer_letter ? 'right' : 'off') : '') + '">' + letter + '. ' + esc(o) + '</div>'; }).join('') + '</div>';
    else if (q.type === 'tf') body += '<div class="au-sub">True or false?</div>';
    if (shown) body += (mc ? '' : '<div class="au-answer">' + esc(q.answer) + '</div>') + (q.explanation ? '<div class="au-why">' + esc(q.explanation) + '</div>' : '');
    el.innerHTML = head(S.turn, 'Bid ' + fmt(price)) + '<div class="au-mid">' + body + '</div>' +
      '<div class="au-foot">' + (shown ? '<button class="btn no" data-a="no">✗ Wrong</button><button class="btn yes" data-a="yes">✓ Right</button>' : '<button class="btn white" data-a="reveal-q">Reveal</button>') + '</div>';
    fitAsk();
  }
  function renderSold() {
    var el = $('sold');
    el.hidden = S.phase !== 'sold' || !S.sale;
    if (el.hidden) { el.innerHTML = ''; return; }
    var sale = S.sale, it = byId(sale.item) || item(), net = sale.value - sale.price;
    var top = sale.team ? '<div class="stamp">SOLD!</div><div class="au-row au-big">' + badge(sale.team) + '<span>pays ' + fmt(sale.price) + '</span></div>' : '<div class="stamp">NO SALE</div><div class="au-sub">Nobody bid.</div>';
    el.innerHTML = '<div class="au-head"><span>' + esc(it.name) + '</span></div><div class="au-mid">' + top +
      '<div class="au-row"><div class="art">' + A.item(it.art) + '</div><div><div class="au-sub">' + (soldShown ? 'Real value' : 'It is really worth…') + '</div><div class="au-value">' + (soldShown ? fmt(sale.value) : '?') + '</div>' +
      (soldShown && sale.team ? '<div class="au-net ' + (net >= 0 ? 'up' : 'down') + '">' + (net >= 0 ? 'Profit +' + fmt(net) : 'Loss −' + fmt(-net)) + '</div>' : '') + '</div></div></div>' +
      '<div class="au-foot"><button class="btn ghost first" data-a="undo">↶ Undo</button>' + (soldShown ? '<button class="btn yes" data-a="next">Next ▶</button>' : '<button class="btn yes" data-a="reveal">Value ▶</button>') + '</div>';
  }
  /** The value counts up to the truth. */
  function reveal() {
    if (soldShown || !S.sale) return;
    unlockAudio();
    soldShown = true;
    var target = S.sale.value, net = target - S.sale.price, step = 0, steps = 14;
    renderSold();
    var out = $('sold').querySelector('.au-value');
    (function up() {
      step++;
      out.textContent = fmt(Math.round(target * step / steps / 10) * 10 || 0);
      tone([300 + step * 40], 0, 0.05, 'square', 0.1);
      if (step < steps) revealTimer = setTimeout(up, 70);
      else { out.textContent = fmt(target); if (S.sale && S.sale.team) { if (net >= 0) tone([523, 659, 784, 1046], 0.1, 0.3); else tone([392, 330, 262, 196], 0.14, 0.3, 'sawtooth', 0.18); } }
    })();
  }

  // ---------- set up ----------
  function renderLobby() {
    var el = $('lobby');
    el.hidden = S.phase !== 'lobby';
    if (el.hidden) { el.innerHTML = ''; return; }
    var mine = SHARED.items.length;
    el.innerHTML = '<div class="au-head"><span>Set up the auction</span></div><div class="au-mid">' +
      '<div class="au-row"><div><span class="menu-label">Items</span><div class="menu-row" id="lobbyLots"></div></div><div><span class="menu-label">Time per item</span><div class="menu-row" id="lobbyTime"></div></div></div>' +
      '<div class="au-row"><button class="btn ghost" data-a="items">Your items (' + mine + ')</button>' +
      (mine ? '<button class="btn ghost" data-a="only" aria-pressed="' + !!SHARED.only + '">' + (SHARED.only ? '✓ ' : '') + 'Only my items</button>' : '') + '</div>' +
      '<div class="au-sub">' + allItems().length + ' items to draw from · ' + QUESTIONS.length + ' questions</div></div>' +
      '<div class="au-foot"><button class="btn ghost first" data-a="how">How to play</button><button class="btn ghost" data-a="menu">Settings</button><button class="btn yes" data-a="start">Start ▶</button></div>';
    lotControl($('lobbyLots')); timeControl($('lobbyTime'));
  }
  function lotControl(el) { KruMenu.stepper(el, S.lots, function (v) { S.lots = v; save(); renderStage(); }, { min: 1, max: 30, label: 'item' }); }
  function timeControl(el) { KruMenu.timer(el, S.secs, function (v) { S.secs = v; if (S.phase === 'lobby' || S.phase === 'ready') { S.left = v * 1000; renderClock(); } save(); }, { min: 30, max: 300 }); }

  // ---------- your items ----------
  function renderItems(io, message) {
    var el = $('items');
    if (io) {
      el.innerHTML = '<div class="au-head"><span>' + (io === 'out' ? 'Copy this text to the other phone' : 'Paste the items text here') + '</span></div>' +
        '<textarea class="io" id="ioText"' + (io === 'out' ? ' readonly' : '') + ' aria-label="Items as text">' + (io === 'out' ? esc(L.exportText(SHARED.items)) : '') + '</textarea>' +
        '<div class="au-err" id="ioErr" role="status"></div><div class="au-foot"><button class="btn ghost first" data-a="items">◀ Back</button>' +
        (io === 'out' ? '<button class="btn yes" data-a="copy">Copy</button>' : '<button class="btn yes" data-a="import">Add them</button>') + '</div>';
      return;
    }
    var e = editing;
    el.innerHTML = '<div class="au-head"><span>Your items</span><button class="btn ghost" data-a="export"' + (SHARED.items.length ? '' : ' disabled') + '>Export</button><button class="btn ghost" data-a="paste">Import</button><button class="btn yes" data-a="close">Done</button></div>' +
      '<div class="cols"><div class="form">' +
      '<div class="two"><input id="fName" maxlength="' + C.maxName + '" placeholder="Name (made-up owners only)" aria-label="Item name" value="' + esc(e.name || '') + '" />' +
      '<input id="fValue" inputmode="numeric" maxlength="6" placeholder="Value" aria-label="Real value in gold" value="' + esc(e.value == null ? '' : e.value) + '" /></div>' +
      '<input id="fDesc" maxlength="' + C.maxDesc + '" placeholder="Short description" aria-label="Description" value="' + esc(e.desc || '') + '" />' +
      '<div class="au-pics" role="group" aria-label="Picture">' + A.keys.map(function (k) { return '<button type="button" data-pic="' + k + '" aria-pressed="' + (e.art === k) + '" aria-label="' + A.label(k) + '">' + A.item(k) + '</button>'; }).join('') + '</div>' +
      '<div class="au-err" role="status">' + esc(message || '') + '</div>' +
      '<div class="au-row"><button class="btn yes" data-a="saveItem">' + (e.id ? 'Save changes' : 'Add item') + '</button>' + (e.id ? '<button class="btn ghost" data-a="newItem">Cancel</button>' : '') + '</div>' +
      '</div><div class="list">' + (SHARED.items.length ? SHARED.items.slice().reverse().map(function (x) {
        return '<div class="au-mine"><div class="pic">' + A.item(x.art) + '</div><span>' + esc(x.name) + ' · ' + fmt(x.value) + '</span><button class="btn ghost" data-edit="' + x.id + '">Edit</button><button class="btn ghost" data-del="' + x.id + '" aria-label="Delete ' + esc(x.name) + '">' + (sure === x.id ? 'Sure?' : '✕') + '</button></div>';
      }).join('') : '<div class="au-sub">Nothing added yet. The ' + STARTER.length + ' starter items are always here.</div>') + '</div></div>';
  }
  function readForm() {
    if (!$('fName')) return;
    editing.name = $('fName').value; editing.value = $('fValue').value; editing.desc = $('fDesc').value;
  }
  function openItems() { editing = { art: 'box' }; sure = ''; $('menuBack').hidden = true; renderItems(); $('items').hidden = false; }
  function closeItems() { $('items').hidden = true; $('items').innerHTML = ''; sure = ''; save(); render(); }
  function saveItem() {
    readForm();
    var c = L.clean(editing, A.keys);
    if (c.error) return renderItems(null, c.error);
    var list = editing.id ? SHARED.items.filter(function (x) { return x.id !== editing.id; }) : SHARED.items;
    SHARED.items = L.put(list, c.item);
    queue(c.item.id, editing.id);
    saveShared();
    editing = { art: 'box' };
    renderItems(null, 'Saved: ' + c.item.name);
  }
  /** An item added during an auction comes up next. A renamed one keeps its place. */
  function queue(id, old) {
    if (S.phase === 'lobby') return;
    var at = old ? S.order.indexOf(old) : -1;
    if (at >= 0) { S.order[at] = id; return; }
    if (S.order.indexOf(id) < 0) S.order.splice(Math.min(S.order.length, S.lot + 1), 0, id);
  }

  // ---------- everything ----------
  function render(fresh) {
    renderStage(fresh); renderClock(); renderControls(); renderAsk(); renderSold(); renderLobby();
  }
  function openMenu() {
    sure = '';
    var counts = {};
    QUESTIONS.forEach(function (q) { counts[q.difficulty] = (counts[q.difficulty] || 0) + 1; });
    KruQuiz.tierRow($('tierRow'), S.tiersOff, counts, function (off) { S.tiersOff = off; save(); });
    timeControl($('timeRow')); lotControl($('lotRow'));
    $('whoBtn').setAttribute('aria-pressed', !!S.who);
    $('whoBtn').textContent = (S.who ? '✓ ' : '') + 'Who answers?';
    $('newGame').textContent = 'New Game';
    $('menuBack').hidden = false;
  }
  function closeMenu() { $('menuBack').hidden = true; last = Date.now(); render(); }
  function newGame() {
    var b = $('newGame');
    if (b.textContent !== 'Tap again') { b.textContent = 'Tap again'; return; }
    stopSpin(); clearTimeout(revealTimer); soldShown = false;
    var old = S;
    S = L.fresh(ids(), { lots: old.lots, secs: old.secs });
    S.phase = 'lobby'; S.introDone = true; S.who = old.who; S.tiersOff = old.tiersOff; S.history = []; S.stats = { t: {}, m: {} };
    save(); $('menuBack').hidden = true; render(true);
  }

  var ACT = {
    start: start, open: open, spin: spin, undo: undo, bid: bid, pass: pass, reveal: reveal, next: next, items: openItems, close: closeItems, saveItem: saveItem,
    yes: function () { judge(true); }, no: function () { judge(false); }, menu: openMenu,
    how: function () { KruIntro.show(INTRO, { title: 'InAuction' }); },
    'reveal-q': function () { if (S.q) { S.q.shown = true; save(); renderAsk(); } },
    other: function () { S.q.who = pickStudent(S.turn, S.q.who && S.q.who.key); save(); renderAsk(); },
    sell: function () { if (sure !== 'sell') { sure = 'sell'; renderControls(); return; } sure = ''; sell(); },
    end: function () { KruEnd.show(); },
    more: function () { S.lots = S.lot + 1; S.phase = 'ready'; S.left = S.secs * 1000; S.price = C.open; S.holder = null; S.sale = null; S.jumped = {}; S.bag = []; save(); render(true); },
    only: function () { SHARED.only = !SHARED.only; saveShared(); renderLobby(); },
    newItem: function () { editing = { art: 'box' }; renderItems(); },
    export: function () { renderItems('out'); },
    paste: function () { renderItems('in'); },
    copy: function () {
      var t = $('ioText'); t.select();
      var done = function () { $('ioErr').textContent = 'Copied.'; };
      if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(done, function () { $('ioErr').textContent = 'Hold the text and tap Copy.'; });
      else { document.execCommand('copy'); done(); }
    },
    import: function () {
      var r = L.importText(SHARED.items, $('ioText').value, A.keys);
      if (r.error) { $('ioErr').textContent = r.error; return; }
      var had = SHARED.items.map(function (x) { return x.id; });
      SHARED.items = r.list; saveShared();
      SHARED.items.forEach(function (x) { if (had.indexOf(x.id) < 0) queue(x.id); });
      renderItems(null, 'Added ' + r.added + ' items.');
    },
  };

  document.addEventListener('click', function (e) {
    if (!S) return;
    var t = e.target.closest('button');
    if (!t || t.disabled || t.closest('.kt, .ki, .kro, .ke, .kp')) return;
    var a = t.dataset.a;
    if (a !== 'sell' && sure === 'sell') { sure = ''; renderControls(); }
    if (a && ACT[a]) return ACT[a]();
    if (t.id === 'more') return openMenu();
    if (t.id === 'menuClose') return closeMenu();
    if (t.id === 'newGame') return newGame();
    if (t.id === 'itemsBtn') return openItems();
    if (t.id === 'whoBtn') { S.who = !S.who; save(); return openMenu(); }
    if (t.id === 'howBtn') { closeMenu(); return ACT.how(); }
    if (t.id === 'teamsBtn') { closeMenu(); return KruRoster.open(ids()[0], { color: color, teams: ids() }); }
    if (t.dataset.pic) { readForm(); editing.art = t.dataset.pic; return renderItems(); }
    if (t.dataset.edit) { var x = byId(t.dataset.edit); editing = { id: x.id, name: x.name, desc: x.desc, value: x.value, art: x.art }; return renderItems(); }
    if (t.dataset.del) {
      var id = t.dataset.del;
      if (sure !== id) { readForm(); sure = id; return renderItems(); }
      sure = '';
      SHARED.items = SHARED.items.filter(function (y) { return y.id !== id; });
      if (S.phase !== 'lobby') S.order = S.order.filter(function (y, i) { return i <= S.lot || y !== id || !!byId(y); });
      saveShared(); return renderItems();
    }
    if (t.dataset.team && S.phase === 'open' && !spinning) {
      var tm = t.dataset.team;
      if (S.jumped[tm] || !L.canBid(S, tm, levels())) return;
      unlockAudio();
      if (sure !== tm) { sure = tm; return renderStage(); }
      sure = ''; return offer(tm, true);
    }
  });

  function fresh() {
    var s = L.fresh(ids());
    s.phase = 'lobby'; s.who = true; s.tiersOff = {}; s.history = []; s.stats = { t: {}, m: {} }; s.introDone = false;
    return s;
  }
  function getJson(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); }); }
  /** Any question pack from the Sets screen; with no choice, the Quiz Grand Prix questions for the level. */
  function loadQuestions(session) {
    var key = session.setKey || (session.unit ? 'unit' : 'bank'), level = session.level || 'M.2';
    return Promise.all([KruQuiz.load(level, session), getJson('/games/race-board/content.json')]).then(function (got) {
      var all = got[1].questions || {}, bank = all[all[level] ? level : 'M.2'] || [];
      var deck = window.TyphoonLogic.deckFor(key, { unit: got[0].unit, builtIn: got[0].builtIn, fromSheet: got[0].fromSheet, bank: bank });
      QUESTIONS = deck.length ? deck : window.TyphoonLogic.deckFor('bank', { bank: bank });
    });
  }

  window.addEventListener('resize', function () { if (S) { fitWheel(); fitAsk(); } });
  setInterval(function () { if (S) tick(); }, 200);
  Kru.onTeams(function () { if (S) render(); });
  Kru.onFinishRequest(function () { Kru.finish(S ? L.placePoints(S, ids()) : [], undefined, S ? S.stats : undefined); });

  var loading = Promise.all([getJson('items.json'), getJson('content.json')]);
  Kru.ready(function (session) {
    loading.then(function (got) {
      STARTER = got[0].items; INTRO = got[1].intro;
      players = Kru.allTeams().filter(function (t) { return !t.teacher; }).slice(0, 4);
      if (session.shared && Array.isArray(session.shared.items)) SHARED = { items: session.shared.items, only: !!session.shared.only };
      KEEP = session.keep || {};
      var saved = session.resume;
      S = saved && saved.v === 1 && saved.gold && ids().every(function (id) { return id in saved.gold; }) ? saved : fresh();
      return loadQuestions(session).then(function () {
        if (S.phase === 'offer' || S.phase === 'question') S.left = Math.max(S.left, C.lastSecs * 1000);
        drawWheel(); render(true); last = Date.now();
        KruEnd.setup({ standings: function () { return players.map(function (t) { return { name: t.name, points: S.gold[t.id] }; }); } });
        if (!S.introDone) KruTitle.run(Object.assign(window.KruTitleAU(), { slides: INTRO })).then(function () { S.introDone = true; save(); });
      });
    }).catch(function () {
      $('card').innerHTML = '<p>Could not load the game. Close it and open it again.</p>';
    });
  });
})();
