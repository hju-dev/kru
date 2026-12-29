/* InAuction (Henry, Dec 29 2026): the auction rules, with no page code (tests/inAuction.test.ts).
 * One item at a time. A team answers a question to bid: a right answer raises the price and that team holds the item.
 * At the hammer the holder pays the price and receives the item's hidden value. Highest gold wins. No debt. */
(function () {
  'use strict';
  var CFG = {
    startGold: 5000,
    open: 200, // every item opens at the same price, so the price never gives the value away
    raise: { easy: 100, regular: 200, hard: 400, impossible: 800 },
    secs: 120,
    lastSecs: 10, // a bid this late puts the clock back to 10
    lots: 6,
    placePoints: [5, 3, 2, 1],
    maxName: 24,
    maxDesc: 110,
    maxValue: 20000,
  };

  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  function fresh(teamIds, o) {
    o = o || {};
    var gold = {}, won = {};
    teamIds.forEach(function (id) { gold[id] = CFG.startGold; won[id] = []; });
    return {
      v: 1, phase: 'ready', gold: gold, won: won, order: [], lot: 0, lots: o.lots || CFG.lots, secs: o.secs || CFG.secs,
      left: (o.secs || CFG.secs) * 1000, price: CFG.open, holder: null, turn: null, bag: [], jumped: {}, q: null, used: [], sale: null,
    };
  }

  /** The price a team would pay if it bid and answered a question of this level. */
  function bidPrice(S, tier) { return S.price + (CFG.raise[tier] || CFG.raise.regular); }
  /** A team may bid when it is not already holding the item and has the gold for at least one of these levels. */
  function canBid(S, id, tiers) {
    if (S.holder === id) return false;
    return tiers.some(function (t) { return S.gold[id] >= bidPrice(S, t); });
  }
  /** The levels of question a team can afford right now. */
  function affordable(S, id, tiers) { return tiers.filter(function (t) { return S.gold[id] >= bidPrice(S, t); }); }

  /** One spin: a random team that has not had its turn in this cycle. When every team that can bid has had one,
   *  a new cycle starts. Returns { id, bag } or null when nobody can bid. */
  function spin(S, teamIds, tiers, random) {
    var can = teamIds.filter(function (id) { return canBid(S, id, tiers); });
    if (!can.length) return null;
    var bag = S.bag.filter(function (id) { return teamIds.indexOf(id) >= 0; });
    var left = can.filter(function (id) { return bag.indexOf(id) < 0; });
    if (!left.length) { bag = []; left = can; }
    var id = left[Math.floor((random || Math.random)() * left.length)];
    return { id: id, bag: bag.concat([id]) };
  }

  /** A right answer: the price goes up and the team holds the item. A late bid puts the clock back to 10 s. */
  function win(S, id, tier) {
    S.price = bidPrice(S, tier);
    S.holder = id;
    if (S.left < CFG.lastSecs * 1000) S.left = CFG.lastSecs * 1000;
  }

  /** The hammer falls: the holder pays the price and receives the value. No holder = no sale. */
  function hammer(S, item) {
    var sale = { item: item.id, value: item.value, team: S.holder, price: S.holder ? S.price : 0 };
    if (S.holder) {
      S.gold[S.holder] += item.value - S.price;
      S.won[S.holder].push(item.id);
    }
    S.sale = sale;
    S.phase = 'sold';
    S.left = 0;
    return sale;
  }

  /** The next item on stage, or the end of the auction. */
  function nextLot(S) {
    S.lot += 1;
    S.price = CFG.open; S.holder = null; S.turn = null; S.q = null; S.sale = null; S.jumped = {}; S.bag = [];
    S.left = S.secs * 1000;
    S.phase = S.lot >= Math.min(S.lots, S.order.length) ? 'over' : 'ready';
  }

  function shuffle(list, random) {
    var a = list.slice(), r = random || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /** The order the items come up: ones this class has not seen first, and among those, the ones added on the phone
   *  first (students want to see theirs). */
  function order(items, seen, random) {
    var old = seen || [];
    var group = function (it) { return (old.indexOf(it.id) < 0 ? 0 : 2) + (it.mine ? 0 : 1); };
    return shuffle(items, random).sort(function (a, b) { return group(a) - group(b); }).map(function (it) { return it.id; });
  }

  /** Sheet points by place (5/3/2/1, ties share the place). Nobody bought anything = 0 for everyone. */
  function placePoints(S, teamIds) {
    var played = teamIds.some(function (id) { return S.won[id] && S.won[id].length; });
    return teamIds.map(function (id) {
      var rank = 1 + teamIds.filter(function (other) { return S.gold[other] > S.gold[id]; }).length;
      return { teamId: id, points: played ? CFG.placePoints[Math.min(rank, CFG.placePoints.length) - 1] : 0 };
    });
  }

  // ---------- items Henry adds on the phone ----------
  function hashId(text) { var h = 0; for (var i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0; return 'm' + (h >>> 0).toString(36); }
  /** A clean item, or a sentence saying what is wrong with it. */
  function clean(raw, arts) {
    var name = String((raw && raw.name) || '').replace(/\s+/g, ' ').trim();
    var desc = String((raw && raw.desc) || '').replace(/\s+/g, ' ').trim();
    var text = String(raw && raw.value != null ? raw.value : '').replace(/[,\s]/g, '');
    var value = Number(text);
    if (!name) return { error: 'Give the item a name.' };
    if (name.length > CFG.maxName) return { error: 'The name is too long (' + CFG.maxName + ' letters).' };
    if (desc.length > CFG.maxDesc) return { error: 'The description is too long (' + CFG.maxDesc + ' letters).' };
    if (!/^\d+$/.test(text) || value > CFG.maxValue) return { error: 'The value is a number from 0 to ' + CFG.maxValue + '.' };
    var art = arts && arts.indexOf(raw.art) >= 0 ? raw.art : 'box';
    return { item: { id: hashId(name.toLowerCase()), name: name, desc: desc, value: value, art: art, mine: true } };
  }
  /** Add or replace (same name) in a list of Henry's items. */
  function put(list, item) { return list.filter(function (x) { return x.id !== item.id; }).concat([item]); }
  /** The text that carries Henry's items to another phone. */
  function exportText(list) { return JSON.stringify({ inAuction: 1, items: list.map(function (x) { return { name: x.name, desc: x.desc, value: x.value, art: x.art }; }) }); }
  /** Pasted export text -> the merged list, or a sentence saying why not. Bad items are left out. */
  function importText(list, text, arts) {
    var data;
    try { data = JSON.parse(String(text).trim()); } catch (e) { return { error: 'That is not InAuction item text.' }; }
    if (!data || data.inAuction !== 1 || !Array.isArray(data.items)) return { error: 'That is not InAuction item text.' };
    var out = list.slice(), added = 0;
    data.items.forEach(function (raw) {
      var c = clean(raw, arts);
      if (c.item) { out = put(out, c.item); added++; }
    });
    return added ? { list: out, added: added } : { error: 'No items could be read.' };
  }

  var api = {
    CFG: CFG, copy: copy, fresh: fresh, bidPrice: bidPrice, canBid: canBid, affordable: affordable, spin: spin, win: win, hammer: hammer,
    nextLot: nextLot, order: order, shuffle: shuffle, placePoints: placePoints, clean: clean, put: put, exportText: exportText, importText: importText,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.AuctionLogic = api;
})();
