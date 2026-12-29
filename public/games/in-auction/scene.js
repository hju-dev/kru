/* InAuction scenery (Henry's three-pass art plan, Dec 30). Pictures only: it builds the auction hall behind the stage,
 * the pedestal, the auctioneer and the wheel's rim. It reads no game state and changes none.
 * Palette: burgundy (walls), wine (panels), brass gold, cream, coral red. Team colors stay on top of it. */
(function () {
  'use strict';
  var INK = '#1c0d10';
  function times(n, fn) { var out = ''; for (var i = 0; i < n; i++) out += fn(i); return out; }
  function layer(name, box, inner, fit) {
    return '<svg class="aus aus-' + name + '" viewBox="' + box + '" preserveAspectRatio="' + (fit || 'xMidYMax slice') + '" aria-hidden="true">' + inner + '</svg>';
  }

  // ---------- far: the hall wall, arched windows, curtains ----------
  function hall() {
    var windows = times(5, function (i) {
      var x = 34 + i * 116;
      return '<path d="M' + x + ' 210V88a32 32 0 0164 0v122z" fill="#2a1019" stroke="#5a2c38" stroke-width="5"/>' +
        '<path d="M' + (x + 32) + ' 60v150M' + x + ' 120h64M' + x + ' 165h64" stroke="#4a2230" stroke-width="3"/>' +
        '<circle cx="' + (x + 16 + (i * 13) % 30) + '" cy="' + (80 + (i * 29) % 40) + '" r="1.6" fill="#f6f3ec" opacity=".5"/>';
    });
    var swag = times(6, function (i) { var x = i * 100; return '<path d="M' + x + ' 0q50 62 100 0z" fill="#6b2536"/><path d="M' + (x + 14) + ' 0q36 44 72 0z" fill="#7d2d40"/><path d="M' + x + ' 0q50 62 100 0" fill="none" stroke="#8a6a24" stroke-width="3"/>'; });
    return '<rect width="600" height="300" fill="#35141f"/>' + windows + '<rect y="210" width="600" height="90" fill="#2c111a"/>' +
      times(8, function (i) { return '<rect x="' + (10 + i * 76) + '" y="224" width="60" height="60" rx="4" fill="none" stroke="#45202b" stroke-width="3"/>'; }) + swag;
  }
  // ---------- middle: the bidders, their paddles up ----------
  function crowd() {
    return times(9, function (i) {
      var x = 18 + i * 70 + (i % 2) * 10, y = 250 + (i % 3) * 9, paddle = i % 3 === 1;
      return '<g class="aus-bidder" style="--d:' + (i % 5) * -0.9 + 's">' +
        (paddle ? '<path d="M' + (x + 18) + ' ' + (y + 6) + 'l8 -28" stroke="#1d0a11" stroke-width="6"/><circle cx="' + (x + 27) + '" cy="' + (y - 28) + '" r="11" fill="#57303b"/><circle cx="' + (x + 27) + '" cy="' + (y - 28) + '" r="5" fill="#6d3f4a"/>' : '') +
        (i % 4 === 2 ? '<path d="M' + (x - 13) + ' ' + (y - 14) + 'h26v-14h-26zM' + (x - 19) + ' ' + (y - 12) + 'h38" stroke="#1d0a11" stroke-width="5" fill="#1d0a11"/>' : '') +
        '<circle cx="' + x + '" cy="' + y + '" r="15" fill="#1d0a11"/><path d="M' + (x - 30) + ' 300q2-36 30-36t30 36z" fill="#1d0a11"/>' +
        '<path d="M' + (x - 11) + ' ' + (y - 8) + 'q11-11 22 0" fill="none" stroke="#5a2c38" stroke-width="2"/></g>';
    });
  }
  // ---------- near: the boards of the stage, footlights ----------
  function floor() {
    return '<path d="M0 262h600v38H0z" fill="#3d1a14"/><path d="M0 262h600v5H0z" fill="#b08a2e"/>' +
      times(13, function (i) { return '<path d="M' + (i * 50) + ' 267L' + (i * 56 - 36) + ' 300" stroke="#24100c" stroke-width="2"/>'; }) +
      '<path d="M0 282h600" stroke="#24100c" stroke-width="2" opacity=".7"/>' +
      times(10, function (i) { var x = 30 + i * 60; return '<path d="M' + (x - 9) + ' 300a9 9 0 0118 0z" fill="#5a3a16"/><circle class="aus-lamp" style="--d:' + (i % 3) * -0.5 + 's" cx="' + x + '" cy="293" r="4" fill="#ffe9a0"/>'; });
  }

  // ---------- the pedestal under the item ----------
  function pedestal() {
    return '<svg viewBox="0 0 200 72" preserveAspectRatio="none" aria-hidden="true" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round">' +
      '<ellipse cx="100" cy="64" rx="96" ry="8" fill="#000" opacity=".4" stroke="none"/>' +
      '<path d="M46 24h108l10 36q-64 14-128 0z" fill="#8a2f43"/><path d="M118 26h34l10 32q-20 6-40 7z" fill="#000" opacity=".25" stroke="none"/><path d="M50 27h16l-8 32-16-3z" fill="#fff" opacity=".16" stroke="none"/>' +
      '<path d="M62 34h76M58 50h84" stroke="#ffd23f" stroke-width="2.5"/><circle cx="100" cy="42" r="6" fill="#ffd23f" stroke-width="2"/>' +
      '<path d="M8 14v8c0 7 41 13 92 13s92-6 92-13v-8z" fill="#c99b2a"/><ellipse cx="100" cy="14" rx="92" ry="12" fill="#f6f3ec"/>' +
      '<ellipse cx="100" cy="14" rx="70" ry="8" fill="#e6ddcf" stroke="none"/><path d="M22 12q30-9 66-9" fill="none" stroke="#fff" stroke-width="3"/></svg>';
  }

  // ---------- the auctioneer and the gavel ----------
  function auctioneer() {
    return '<svg viewBox="0 0 100 150" aria-hidden="true" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' +
      '<ellipse cx="50" cy="143" rx="34" ry="6" fill="#000" opacity=".4" stroke="none"/>' +
      '<g class="aus-body"><path d="M38 120v20H28M62 120v20h10" fill="none" stroke-width="9"/>' +
      '<path d="M26 82q24-14 48 0l4 44q-28 10-56 0z" fill="#2f3350"/><path d="M62 78q12 3 12 8l3 39-12 3z" fill="#000" opacity=".3" stroke="none"/><path d="M29 86q6-6 14-7l-7 46-10-2z" fill="#fff" opacity=".12" stroke="none"/>' +
      '<path d="M40 76h20l-10 38z" fill="#f6f3ec"/><path d="M50 82l-12-6v12zM50 82l12-6v12z" fill="#e0405e"/><circle cx="50" cy="82" r="3" fill="#e0405e"/>' +
      '<circle cx="50" cy="96" r="2.5" fill="#ffd23f" stroke="none"/><circle cx="50" cy="106" r="2.5" fill="#ffd23f" stroke="none"/>' +
      '<path d="M28 88q-16 10-10 28" fill="none" stroke-width="12"/><path d="M28 88q-16 10-10 28" fill="none" stroke="#2f3350" stroke-width="7"/><circle cx="19" cy="119" r="7" fill="#f2bf94"/>' +
      '<g class="aus-head"><circle cx="50" cy="50" r="27" fill="#f2bf94"/><path d="M68 32a27 27 0 01-4 40q10-20 4-40z" fill="#000" opacity=".16" stroke="none"/><path d="M30 38q6-10 16-12" fill="none" stroke="#fff" stroke-width="4" opacity=".55"/>' +
      '<path d="M23 50q-8-4-4-14 4 6 9 5zM77 50q8-4 4-14-4 6-9 5z" fill="#cfc9d6"/>' +
      '<path d="M30 28h40l-4-24H34z" fill="#2b2f3a"/><path d="M31 21h38l1 7H30z" fill="#e0405e"/><path d="M20 29h60" stroke-width="7"/><path d="M38 8h7l1 12h-7z" fill="#fff" opacity=".2" stroke="none"/>' +
      '<g class="aus-eyes"><circle cx="41" cy="47" r="4" fill="' + INK + '" stroke="none"/><circle cx="60" cy="47" r="4" fill="' + INK + '" stroke="none"/><circle cx="39.6" cy="45.6" r="1.4" fill="#fff" stroke="none"/><circle cx="58.6" cy="45.6" r="1.4" fill="#fff" stroke="none"/></g>' +
      '<circle cx="60" cy="47" r="9" fill="none" stroke="#ffd23f" stroke-width="2.5"/><path d="M68 51q6 16-2 30" fill="none" stroke="#ffd23f" stroke-width="1.5"/>' +
      '<ellipse cx="33" cy="57" rx="5" ry="3" fill="#ff7f93" opacity=".6" stroke="none"/><ellipse cx="67" cy="58" rx="5" ry="3" fill="#ff7f93" opacity=".6" stroke="none"/>' +
      '<path d="M50 56q-8-7-18 2 8 9 18 2 10 7 18-2-10-9-18-2z" fill="#cfc9d6"/><path class="aus-mouth" d="M45 66q5 7 10 0z" fill="#7a2430"/></g></g>' +
      '<g class="aus-gavel"><path d="M72 88q16 4 14-16" fill="none" stroke-width="12"/><path d="M72 88q16 4 14-16" fill="none" stroke="#2f3350" stroke-width="7"/>' +
      '<path d="M86 72l-2-24" stroke="#1c0d10" stroke-width="9"/><path d="M86 72l-2-24" stroke="#a86d40" stroke-width="4"/>' +
      '<rect x="68" y="34" width="30" height="17" rx="4" fill="#8a5a36"/><path d="M74 34v17M92 34v17" stroke="#ffd23f" stroke-width="3"/><path d="M76 38h13" stroke="#fff" opacity=".4"/>' +
      '<circle cx="86" cy="71" r="7.5" fill="#f2bf94"/></g></svg>';
  }

  // ---------- the wheel's frame and hub ----------
  function rim() {
    return '<circle r="99" fill="#2a1408"/><circle r="97" fill="#c99b2a"/><circle r="95.5" fill="#ffd23f"/><circle r="92" fill="#3b1f10"/>' +
      times(36, function (i) { var a = i * Math.PI / 18; return '<circle class="aus-bulb' + (i % 2 ? ' odd' : '') + '" cx="' + (Math.cos(a) * 93.8).toFixed(2) + '" cy="' + (Math.sin(a) * 93.8).toFixed(2) + '" r="1.9" fill="#fff6c8"/>'; });
  }
  function hub() {
    return '<circle r="57.5" fill="#ffd23f" stroke="#2a1408" stroke-width="1.5"/><circle r="54" fill="#5a2a14"/><circle r="46" fill="#4a1f12" stroke="#8a5a24" stroke-width="1.5"/>' +
      times(12, function (i) { return '<path d="M0 0L-5 -46h10z" transform="rotate(' + i * 30 + ')" fill="#ffd23f" opacity=".1"/>'; }) +
      times(12, function (i) { return '<circle cx="0" cy="-50" r="1.7" transform="rotate(' + (i * 30 + 15) + ')" fill="#ffd23f"/>'; });
  }
  window.AuctionSet = { rim: rim, hub: hub, auctioneer: auctioneer };

  // ---------- put it up (the page's own elements stay where they are) ----------
  var stage = document.getElementById('stage');
  if (!stage) return;
  var back = document.createElement('div');
  back.className = 'aus-back';
  back.setAttribute('aria-hidden', 'true');
  back.innerHTML = layer('far', '0 0 600 300', hall()) + '<i class="aus-haze"></i>' + layer('mid', '0 0 600 300', crowd()) + layer('near', '0 0 600 300', floor()) +
    '<i class="aus-beam left"></i><i class="aus-beam right"></i><i class="aus-glow"></i>';
  stage.insertBefore(back, stage.firstChild);
  var man = document.createElement('div');
  man.className = 'aus-man';
  man.setAttribute('aria-hidden', 'true');
  man.innerHTML = auctioneer();
  stage.appendChild(man);
  var stand = stage.querySelector('.au-podium');
  if (stand) stand.innerHTML = pedestal();
  var edge = document.createElement('i');
  edge.className = 'aus-vignette';
  stage.appendChild(edge);
})();
