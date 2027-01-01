// RedPoint initiative screens (Henry, Dec 29): the cards a team chooses from, the Yes / No screen with the
// strengths apart from the drawbacks, and the first question "does any team want to be the Tyrant?".
(function () {
  'use strict';

  // emblems, drawn in the initiative's own color
  var EMBLEM = {
    patriot: '<path d="M32 4l24 9v18c0 15-10 24-24 29C18 55 8 46 8 31V13z" class="f"/><path d="M32 16l4.6 10 10.9 1.2-8.1 7.4 2.3 10.8L32 39.9l-9.7 5.5 2.3-10.8-8.1-7.4L27.4 26z" fill="#fff"/>',
    officer: '<path d="M18 4h10l4 14 4-14h10L38 30H26z" class="f"/><circle cx="32" cy="42" r="18" class="f"/><circle cx="32" cy="42" r="12" fill="none" stroke="#fff" stroke-width="3"/><path d="M26 45l6-6 6 6M26 39l6-6 6 6" fill="none" stroke="#fff" stroke-width="3.5"/>',
    brigadier: '<circle cx="28" cy="40" r="20" class="f"/><path d="M36 20l8-8 8 8-8 8z" class="f"/><path d="M48 16c4-2 6-6 4-10" fill="none" stroke="#fff" stroke-width="3"/><path d="M55 3l1 6 6-1-5 4 3 5-6-3" fill="#ffd23f"/><path d="M16 36a13 13 0 0 1 10-9" fill="none" stroke="#fff" stroke-width="4"/>',
    inquisitor: '<path d="M4 30C12 16 22 10 32 10s20 6 28 20c-8 14-18 20-28 20S12 44 4 30z" class="f"/><circle cx="32" cy="30" r="12" fill="#fff"/><circle cx="32" cy="30" r="6" fill="#141d26"/><circle cx="14" cy="54" r="6" fill="#ffd23f"/><circle cx="32" cy="57" r="6" fill="#ffd23f"/><circle cx="50" cy="54" r="6" fill="#ffd23f"/>',
    vanguard: '<path d="M32 4l24 9v18c0 15-10 24-24 29C18 55 8 46 8 31V13z" class="f"/><path d="M32 46S18 38 18 28a7.5 7.5 0 0 1 14-4 7.5 7.5 0 0 1 14 4c0 10-14 18-14 18z" fill="#fff"/>',
    tyrant: '<path d="M6 18l14 12L32 8l12 22 14-12-6 32H12z" class="f"/><path d="M12 54h40v7H12z" class="f"/><circle cx="6" cy="17" r="4" fill="#ffd23f"/><circle cx="32" cy="7" r="4" fill="#ffd23f"/><circle cx="58" cy="17" r="4" fill="#ffd23f"/><path d="M32 31l6 8-6 8-6-8z" fill="#ffd23f"/>',
  };
  function emblem(id) {
    var it = FtInit.get(id);
    return '<svg class="emb" viewBox="0 0 64 64" aria-hidden="true" style="--i:' + it.color + '">' + EMBLEM[id] + '</svg>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function tags(it) { return it.tags.map(function (t) { return '<span class="itag">' + t + '</span>'; }).join(''); }

  var el = null, onTap = null;
  function root() {
    if (el) return el;
    el = document.createElement('div');
    el.className = 'ipick'; el.id = 'ipick'; el.hidden = true;
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (b && !b.disabled && onTap) onTap(b.dataset.act, b.dataset.id || '');
    });
    return el;
  }
  function show(html, tap) {
    var r = root();
    r.innerHTML = html; r.hidden = false; onTap = tap;
  }
  var timer = 0;
  function close() { clearTimeout(timer); if (el) el.hidden = true; onTap = null; }

  function head(o, line) {
    return '<div class="ip-head"><b style="color:' + o.color + '">' + esc(o.team) + '</b><span>' + line + '</span></div>';
  }
  /** Luck says who chooses next: the light hops over the teams and stops. o: { teams: [{ id, name, color }], winner, tick(won), done() } */
  function spin(o) {
    clearTimeout(timer);
    show('<div class="ip-head"><span id="ipSpinLine">Who chooses next?</span></div><div class="ip-spin">' + o.teams.map(function (t) {
      return '<div class="ip-team" style="--c:' + t.color + '">' + esc(t.name) + '</div>';
    }).join('') + '</div><button class="ip-none ip-go" data-act="go" disabled>Choose ▶</button>', function (act) { if (act === 'go') o.done(); });
    var tiles = el.querySelectorAll('.ip-spin .ip-team'), n = tiles.length;
    var win = o.teams.map(function (t) { return t.id; }).indexOf(o.winner);
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var steps = still ? win : n * 4 + win, i = still ? win : 0;
    (function hop() {
      for (var j = 0; j < n; j++) tiles[j].classList.toggle('on', j === i % n);
      if (i >= steps) {
        tiles[win].classList.add('won');
        el.querySelector('#ipSpinLine').textContent = o.teams[win].name + ' chooses!';
        el.querySelector('.ip-go').disabled = false;
        o.tick(true);
        return;
      }
      i++; o.tick(false);
      timer = setTimeout(hop, 70 + 260 * Math.pow(i / steps, 3));
    })();
  }
  /** o: { team, color, locked: { id: reason }, done(id or '') } */
  function cards(o) {
    var locked = o.locked || {};
    show(head(o, 'choose your initiative') + '<div class="ip-grid">' + FtInit.LIST.map(function (it) {
      var why = locked[it.id];
      return '<button class="icard' + (it.id === 'tyrant' ? ' tyrant' : '') + '" data-act="card" data-id="' + it.id + '" style="--i:' + it.color + '"' + (why ? ' disabled' : '') + '>' +
        emblem(it.id) + '<span class="ic-title">' + it.title + '</span><b class="ic-name">' + it.name + '</b>' +
        '<span class="ic-tags">' + (why ? '<span class="itag">' + why + '</span>' : tags(it)) + '</span></button>';
    }).join('') + '</div><button class="ip-none" data-act="none">None</button>', function (act, id) {
      if (act === 'none') { o.done(''); return; }
      detail({ id: id, question: 'Select this initiative?', yes: function () { o.done(id); }, no: function () { cards(o); } });
    });
  }
  /** The description screen. o: { id, question, yes, no } asks; without yes it only shows, with a Close button (o.no). */
  function detail(o) {
    var it = FtInit.get(o.id);
    function list(cls, label, items) {
      return '<div class="id-col ' + cls + '"><h3>' + label + '</h3><ul>' + items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>';
    }
    show('<div class="idetail" role="dialog" style="--i:' + it.color + '">' +
      '<h2 class="id-q">' + o.question + '</h2>' +
      '<div class="id-body"><div class="id-who">' + emblem(it.id) + '<span class="ic-title">' + it.title + '</span><b class="ic-name">' + it.name + '</b><span class="ic-tags">' + tags(it) + '</span></div>' +
      list('good', 'Strengths', it.good) + list('bad', 'Drawbacks', it.bad) + '</div>' +
      '<div class="id-foot">' + (o.yes ? '<button class="btn id-no" data-act="no">No</button><button class="btn gold id-yes" data-act="yes">Yes</button>' : '<button class="btn gold id-yes" data-act="no">Close</button>') + '</div></div>',
      function (act) {
        if (act === 'yes') o.yes(); else if (act === 'no') o.no();
      });
    fit();
  }
  /** long descriptions shrink until nothing is cut off */
  function fit() {
    var body = el.querySelector('.id-body');
    if (!body) return;
    var size = 18;
    body.style.fontSize = size + 'px';
    while (size > 13 && body.scrollHeight > body.clientHeight + 1) body.style.fontSize = --size + 'px';
  }
  window.addEventListener('resize', function () { if (el && !el.hidden) fit(); });
  /** The first question of a game. o: { teams: [{ id, name, color }], done(teamId or '') } */
  function tyrant(o) {
    var it = FtInit.get('tyrant');
    function ask() {
      show('<div class="ip-head"><span>Does a team want to be</span><b style="color:' + it.color + '">The Tyrant?</b></div>' +
        '<div class="ip-ask" style="--i:' + it.color + '">' + emblem('tyrant') + '<p>One team, twice as strong. The other three are allied against it.</p></div>' +
        '<div class="ip-teams">' + o.teams.map(function (t) {
          return '<button class="ip-team" data-act="team" data-id="' + esc(t.id) + '" style="--c:' + t.color + '">' + esc(t.name) + '</button>';
        }).join('') + '</div><button class="ip-none" data-act="none">No Tyrant</button>', function (act, id) {
        if (act === 'none') { o.done(''); return; }
        var t = o.teams.filter(function (x) { return x.id === id; })[0];
        detail({ id: 'tyrant', question: esc(t.name) + ': be the Tyrant?', yes: function () { o.done(id); }, no: ask });
      });
    }
    ask();
  }

  window.FtPick = { spin: spin, cards: cards, detail: detail, tyrant: tyrant, close: close, emblem: emblem };
})();
