/* Relic Raiders: the chest rules, with no screen code (tested in tests/relicRaiders.test.ts).
 *
 * Teams sit in a circle and are numbered 0 to n-1 in that order. Each team owns one relic of 5 tiles, but its chest
 * holds only 3 of them: one of its own tiles is in the chest of the team before it (i - 1) and one in the chest of the
 * team before that (i - 2). Seen from a chest: 3 own tiles, 1 of team i+1 and 1 of team i+2. So no team can finish its
 * relic from its own chest. Which two numbers a team gives away changes every game.
 *
 * Each chest also holds a 3-coin card and 2 power-ups. The order in a chest is fixed when it is dealt, so undoing a
 * draw and drawing again gives the same item (nobody can reroll). Nothing here changes the list it is given. */
(function () {
  'use strict';

  var RELICS = [
    { id: 'sun', name: 'Sun', color: '#ffb703', symbol: 'sun' },
    { id: 'serpent', name: 'Serpent', color: '#3ecf6e', symbol: 'serpent' },
    { id: 'moon', name: 'Moon', color: '#8ab4ff', symbol: 'moon' },
    { id: 'eagle', name: 'Eagle', color: '#ff6b5e', symbol: 'eagle' },
    { id: 'star', name: 'Star', color: '#c58bff', symbol: 'star' },
  ];
  var POWERS = ['shield', 'compass', 'hourglass', 'whip'];
  var TILES = [1, 2, 3, 4, 5];
  var MIN_TEAMS = 3, MAX_TEAMS = 5, COIN_CARD = 3;

  /** A small seeded random number generator (mulberry32), so tests get the same chests every time. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, random) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1)), x = a[i];
      a[i] = a[j];
      a[j] = x;
    }
    return a;
  }

  /** The chests of a new game: one list of items per team, the next item to come out first.
   *  Items: { type: 'tile', relic, n } (relic = the owner's index) | { type: 'coins', n: 3 } | { type: 'power', kind } */
  function deal(teams, random) {
    if (!(teams >= MIN_TEAMS && teams <= MAX_TEAMS && teams === Math.floor(teams))) {
      throw new Error('Relic Raiders needs 3, 4 or 5 teams');
    }
    random = random || Math.random;
    // a balanced power-up deck: no kind appears more than once more often than another
    var kinds = shuffle(POWERS, random), deck = [];
    for (var p = 0; p < teams * 2; p++) deck.push(kinds[p % kinds.length]);
    deck = shuffle(deck, random);

    var chests = [];
    for (var c = 0; c < teams; c++) {
      chests.push([{ type: 'coins', n: COIN_CARD }, { type: 'power', kind: deck[c * 2] }, { type: 'power', kind: deck[c * 2 + 1] }]);
    }
    for (var owner = 0; owner < teams; owner++) {
      var numbers = shuffle(TILES, random);
      for (var k = 0; k < numbers.length; k++) {
        var back = k === 3 ? 1 : k === 4 ? 2 : 0; // the 4th and 5th go one and two places back round the circle
        chests[(owner - back + teams) % teams].push({ type: 'tile', relic: owner, n: numbers[k] });
      }
    }
    return chests.map(function (chest) { return shuffle(chest, random); });
  }

  /** Open a team's chest once: -> { item, chests }. item is null when that chest is empty. */
  function draw(chests, team) {
    var chest = chests[team];
    if (!chest) throw new Error('No such team: ' + team);
    if (!chest.length) return { item: null, chests: chests };
    var next = chests.slice();
    next[team] = chest.slice(1);
    return { item: chest[0], chests: next };
  }

  var api = {
    RELICS: RELICS, POWERS: POWERS, TILES: TILES, MIN_TEAMS: MIN_TEAMS, MAX_TEAMS: MAX_TEAMS, COIN_CARD: COIN_CARD,
    rng: rng, shuffle: shuffle, deal: deal, draw: draw,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.RelicLogic = api;
})();
