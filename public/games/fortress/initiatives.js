// RedPoint initiatives (Henry, Dec 29): an optional play style each team picks before its first turn.
// Data and pure rules only; app.js applies them and pick.js draws the screens.
// A "team" argument is the saved team state: { init, streak, revived, ascended }.
(function () {
  'use strict';

  var LIST = [
    {
      id: 'patriot', title: 'The Patriot', name: 'Achelous', color: '#c8202a', tags: ['Soloist Tank', 'DPS'],
      good: ['1.3x HP on every building', 'Every [LQ] or [Q] bomb you win comes with a free copy (not store buys)'],
      bad: ['No repair kits and no Repair reward: only your Depot heals you', 'No sacrificing a building to save your HQ'],
    },
    {
      id: 'officer', title: 'The Officer', name: 'Jadiel', color: '#8b3fd0', tags: ['HiSkill', 'DPS'],
      good: ['Question gold starts at 4x', 'Each right answer adds 2.5x, up to 9x'],
      bad: ['Hard and Impossible questions only', 'A wrong answer takes 2,000 HP from every building', 'A wrong answer resets your gold to 4x'],
    },
    {
      id: 'brigadier', title: 'The Brigadier', name: 'Hylda', color: '#d0741f', tags: ['Nuker'],
      good: ['All your bombs deal 1.35x damage'],
      bad: ['Bombs cost 1.35x more in the store'],
    },
    {
      id: 'inquisitor', title: 'The Inquisitor', name: 'Chryesis', color: '#c2b81a', tags: ['Economist Support'],
      good: ['Question gold is 5x', 'From round 3 it is 8x'],
      bad: ['Each store phase, 30% of your gold goes to your allies', 'Your bombs deal only 0.8x damage'],
    },
    {
      id: 'vanguard', title: 'The Vanguard', name: 'Hestia', color: '#12a5c9', tags: ['Defensive Support', 'Nuker'],
      good: ['1.5x healing', 'A bomb you share is not downgraded', 'Takes 4% of allies’ damage per bomb you hold (max 20%)',
        'HQ lost with no way back: revive once at half HP', 'Last 2 teams, revive unused: full heal, 1.2x HP and 1.5x damage'],
      bad: ['Only 0.8x HP', 'The last-2 form loses the revive and the extra healing'],
    },
    {
      id: 'tyrant', title: 'The Tyrant', name: 'Sushi', color: '#e0243a', tags: ['HiSkill', 'Soloist Nuker'],
      good: ['2x HP', 'Signal Jammers cannot stop you', 'Question gold is 5x, and 12x from round 3'],
      bad: ['The other 3 teams are allied against you', 'No other gold bonus counts (not even Risk It)'],
    },
  ];
  var BY = {};
  LIST.forEach(function (x) { BY[x.id] = x; });

  var OFFICER = { base: 4, step: 2.5, max: 9, penalty: 2000 };
  var TITHE = 0.3, REVIVE = 0.5;

  window.FtInit = {
    LIST: LIST,
    OFFICER: OFFICER,
    TITHE: TITHE,
    REVIVE: REVIVE,
    get: function (id) { return BY[id] || null; },
    /** max HP against the normal building */
    hp: function (t) {
      if (t.init === 'patriot') return 1.3;
      if (t.init === 'tyrant') return 2;
      if (t.init === 'vanguard') return t.ascended ? 1.2 : 0.8;
      return 1;
    },
    /** question gold multiplier: an initiative's own number REPLACES the normal one; late = from round 3 */
    gold: function (t, late, normal) {
      if (t.init === 'officer') return Math.min(OFFICER.max, OFFICER.base + OFFICER.step * (t.streak || 0));
      if (t.init === 'inquisitor') return late ? 8 : 5;
      if (t.init === 'tyrant') return late ? 12 : 5;
      return normal;
    },
    /** the Tyrant takes no other gold bonus */
    riskGold: function (t, normal) { return t.init === 'tyrant' ? 1 : normal; },
    damage: function (t) {
      if (t.init === 'brigadier') return 1.35;
      if (t.init === 'inquisitor') return 0.8;
      if (t.init === 'vanguard' && t.ascended) return 1.5;
      return 1;
    },
    price: function (t) { return t.init === 'brigadier' ? 1.35 : 1; },
    heal: function (t) { return t.init === 'vanguard' && !t.ascended ? 1.5 : 1; },
    /** the share of an ally's damage the Vanguard takes, from the bombs it holds */
    redirect: function (bombs) { return Math.min(0.2, 0.04 * bombs); },
    /** the Patriot gets a second copy of a won [LQ] or [Q] weapon */
    copies: function (t, cls) { return t.init === 'patriot' && cls !== 'HQ' ? 2 : 1; },
    canRevive: function (t) { return t.init === 'vanguard' && !t.revived && !t.ascended; },
  };
})();
