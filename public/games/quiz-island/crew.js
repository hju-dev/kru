/* Quiz Island crew (Henry, Dec 21): five drawn, animated pirate mascots in the same thick-outline, big-eyed style as
   the North Pole Grand Prix rides. Each is a layered SVG (viewBox 0 0 120 120) so crew.css can move the parts:
   .cw-bob (breathing), .cw-head, .cw-armL / .cw-armR, .eye (blinks), .mo-a / .mo-o / .mo-f (mouth: smile, open, frown)
   and a few props of their own. The state class on the <svg> (.is-cheer, .is-groan, .is-gasp, .is-dance) picks the reaction.
   window.QIArt.crew(i, color, 'icon') is the same character cropped to head and shoulders for the small icons. */
(function () {
  'use strict';
  var A = window.QIArt = window.QIArt || {};
  var INK = '#1b2a3a', WHITE = '#fff', GOLD = '#f5b82e';
  var COLORS = ['#FFB703', '#FF6B6B', '#A7D129', '#4CC9F0', '#9B7BFF'];
  var NAMES = ['Captain Redbeard', 'Skeleton Sam', 'Polly Plumes', 'Admiral Ironclad', 'Lady Cutlass'];
  var TAGS = ['Loud, proud and never wrong.', 'Rattles when he laughs.', 'Sassy, shiny and always right.', 'Stern, but secretly soft.', 'Fast blade, faster wit.'];

  function swc(col, w) { return ' stroke="' + col + '" stroke-width="' + (w || 2.6) + '" stroke-linejoin="round" stroke-linecap="round"'; }
  function sw(w) { return ' stroke="' + INK + '" stroke-width="' + (w || 2.6) + '" stroke-linejoin="round" stroke-linecap="round"'; }
  /** A thick outlined line, like an arm or a sleeve. */
  function limb(x1, y1, x2, y2, w, color) {
    var d = 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2;
    return '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + (w + 5) + '" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round"/>';
  }
  /** A glossy cartoon eye: white, a dark pupil that can look aside, and a shine. */
  function eye(cx, cy, r, dx, dy) {
    dx = dx || 0; dy = dy || 0;
    return '<g class="eye"><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + r + '" ry="' + (r * 1.15) + '" fill="#fff"' + sw(2) + '/>' +
      '<circle cx="' + (cx + dx) + '" cy="' + (cy + dy + 0.6) + '" r="' + (r * 0.58) + '" fill="' + INK + '"/>' +
      '<circle cx="' + (cx + dx + r * 0.28) + '" cy="' + (cy + dy - r * 0.3) + '" r="' + (r * 0.2) + '" fill="#fff"/></g>';
  }
  function cheek(cx, cy, rx) { return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (rx || 4.4) + '" ry="2.8" fill="#ff8fa0" opacity="0.6"/>'; }
  function shine(d) { return '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.7"/>'; }
  function wrap(cls, inner) {
    return '<svg class="cw ' + cls + '" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g class="cw-bob">' + inner + '</g></svg>';
  }

  // ---------- 0 Captain Redbeard: loud, proud, a coin in his raised fist ----------
  function redbeard(c) {
    var coat = '#a62b3d', skin = '#f0c08f', beard = '#cc4a2c', hair = '#e0653f';
    return wrap('cw-redbeard',
      // coat, lapels in the team colour, shirt frill, belt
      '<path d="M12 122C14 96 34 84 60 84C86 84 106 96 108 122Z" fill="' + coat + '"' + sw() + '/>' +
      '<path d="M42 86L54 122M78 86L66 122" stroke="' + c + '" stroke-width="5.5" fill="none" stroke-linecap="round"/>' +
      '<path d="M46 85L60 106L74 85Z" fill="#fff6e6"' + sw(2.2) + '/><path d="M48 88l4 5 4-5 4 5 4-5 4 5 4-5" fill="none" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M26 113H94" stroke="' + INK + '" stroke-width="9.4" stroke-linecap="round"/><path d="M26 113H94" stroke="#6a3a1c" stroke-width="5" stroke-linecap="round"/>' +
      '<rect x="53" y="107" width="14" height="12" rx="3" fill="' + c + '"' + sw(2.2) + '/><rect x="57.5" y="111" width="5" height="4" rx="1" fill="#6a3a1c"/>' +
      '<g class="fine"><circle cx="48" cy="96" r="2.2" fill="' + c + '"' + sw(1.2) + '/><circle cx="72" cy="96" r="2.2" fill="' + c + '"' + sw(1.2) + '/><circle cx="46" cy="104" r="2.2" fill="' + c + '"' + sw(1.2) + '/><circle cx="74" cy="104" r="2.2" fill="' + c + '"' + sw(1.2) + '/></g>' +
      // left arm: fist on the hip
      '<g class="cw-armL" style="transform-origin:30px 92px">' + limb(30, 92, 17, 103, 13, coat) + limb(17, 103, 28, 113, 12, coat) +
      '<circle cx="28" cy="113" r="6.2" fill="' + skin + '"' + sw(2.2) + '/><path d="M15 100l11 9" stroke="' + c + '" stroke-width="3.4" stroke-linecap="round"/></g>' +
      // right arm: raised, holding a gold coin
      '<g class="cw-armR" style="transform-origin:90px 92px">' + limb(90, 92, 104, 82, 13, coat) + limb(104, 82, 99, 66, 12, coat) +
      '<path d="M101 77l-5-3" stroke="' + c + '" stroke-width="3.4" stroke-linecap="round"/>' +
      '<circle cx="99" cy="63" r="6.4" fill="' + skin + '"' + sw(2.2) + '/>' +
      '<g class="cw-coin"><circle cx="99" cy="44" r="11.5" fill="' + GOLD + '"' + sw(2.6) + '/><circle cx="99" cy="44" r="7.4" fill="none" stroke="#b06f00" stroke-width="2"/><path d="M99 39v10M95.6 41.6q3.4-3 6.8 0M95.6 46.4q3.4 3 6.8 0" stroke="#b06f00" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M92 40l4-3" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></g></g>' +
      // head
      '<g class="cw-head" style="transform-origin:60px 82px">' +
      '<circle cx="35" cy="52" r="6" fill="' + skin + '"' + sw(2.2) + '/><circle cx="85" cy="52" r="6" fill="' + skin + '"' + sw(2.2) + '/>' +
      '<circle cx="34" cy="60" r="4.4" fill="none" stroke="' + GOLD + '" stroke-width="2.4"/>' +
      '<ellipse cx="60" cy="50" rx="26" ry="27" fill="' + skin + '"' + sw() + '/>' +
      cheek(43, 60, 5) + cheek(77, 60, 5) +
      // eyes: an eyepatch on one side, a wide open eye on the other
      eye(71, 47, 6.6, -0.6, 0.4) +
      '<g class="eye"><ellipse cx="49" cy="47" rx="8" ry="7.4" fill="' + INK + '"/><path d="M44 43c3-2 7-2 10 0" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" opacity="0.55"/></g>' +
      '<path d="M30 42L43 44M55 47L82 41" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M60 38Q70 31 81 38" fill="none" stroke="' + hair + '" stroke-width="5.4" stroke-linecap="round"/>' +
      '<path d="M38 40Q47 32 58 38" fill="none" stroke="' + hair + '" stroke-width="5.4" stroke-linecap="round"/>' +
      '<g class="fine"><path d="M78 51q5 5 3 12" fill="none" stroke="#b5584a" stroke-width="2.2" stroke-linecap="round"/><path d="M77 56l5-1M77.5 60l5 0" stroke="#b5584a" stroke-width="1.6" stroke-linecap="round"/></g>' +
      '<ellipse cx="60" cy="57" rx="6.4" ry="5.6" fill="#e4a075"' + sw(2.2) + '/><ellipse cx="58" cy="55" rx="2" ry="1.4" fill="#fff" opacity="0.6"/>' +
      // beard, moustache, grin
      '<g class="cw-beard" style="transform-origin:60px 64px">' +
      '<path d="M32 54C27 80 42 100 60 105C78 100 93 80 88 54C82 64 74 68 60 68C46 68 38 64 32 54Z" fill="' + beard + '"' + swc('#7a2414', 2.6) + '/>' +
      '<path d="M40 74C42 86 48 94 54 98M80 74C78 86 72 94 66 98M60 80V100" stroke="' + hair + '" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="0.9"/>' +
      '<g class="fine"><circle cx="48" cy="100" r="3.4" fill="' + c + '"' + sw(1.6) + '/><circle cx="72" cy="100" r="3.4" fill="' + c + '"' + sw(1.6) + '/></g>' +
      '<g class="mo-a"><path d="M50 72Q60 82 70 72Z" fill="#5a1620"' + sw(2.2) + '/><path d="M52 73.4h16" stroke="#fff" stroke-width="3" stroke-linecap="round"/><rect x="57" y="73" width="4.4" height="4" rx="1" fill="' + GOLD + '"/></g>' +
      '<g class="mo-o"><ellipse cx="60" cy="77" rx="9" ry="8.4" fill="#5a1620"' + sw(2.2) + '/><path d="M53 72h14" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="60" cy="82" rx="5" ry="2.8" fill="#e86a7a"/></g>' +
      '<g class="mo-f"><path d="M50 78Q60 70 70 78" fill="none"' + sw(2.6) + '/></g>' +
      '<path d="M60 67C53 59 41 61 38 69C45 67 51 70 60 69C69 70 75 67 82 69C79 61 67 59 60 67Z" fill="' + beard + '"' + swc('#7a2414', 2.2) + '/>' +
      '<path d="M40 69C36 66 36 62 40 61M80 69C84 66 84 62 80 61" fill="none"' + swc('#7a2414', 2) + '/></g>' +
      // tricorn hat with a skull, gold trim and a plume
      '<g class="cw-hat"><path d="M18 38C32 26 88 26 102 38C94 48 26 48 18 38Z" fill="#2f2c44"' + sw() + '/>' +
      '<path d="M30 36C32 10 88 10 90 36C78 28 42 28 30 36Z" fill="#3b3756"' + sw() + '/>' +
      '<path d="M20 39C34 31 86 31 100 39" fill="none" stroke="' + c + '" stroke-width="3.4" stroke-linecap="round"/>' +
      '<g class="fine"><circle cx="60" cy="22" r="5.4" fill="#fff6e6"' + sw(1.8) + '/><circle cx="58" cy="21.5" r="1.3" fill="' + INK + '"/><circle cx="62" cy="21.5" r="1.3" fill="' + INK + '"/><path d="M52 28l16 5M68 28l-16 5" stroke="#fff6e6" stroke-width="2.2" stroke-linecap="round"/></g>' +
      '<g class="cw-plume" style="transform-origin:90px 26px"><path d="M88 28C98 18 108 14 112 4C102 6 94 12 88 28Z" fill="#fff"' + sw(2.2) + '/><path d="M96 20C104 20 110 14 112 4" fill="none" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/></g></g>' +
      '</g>');
  }

  // ---------- 1 Skeleton Sam: cheeky, gold-toothed, an eyeball that pops ----------
  /** A row of teeth for Skeleton Sam, with one gold tooth in the same row (not sticking out). */
  function TEETH(y, h) {
    var o2 = '<rect x="47" y="' + y + '" width="26" height="' + h + '" rx="3" fill="#fff"' + sw(1.8) + '/><rect x="57.6" y="' + (y + 1) + '" width="5.2" height="' + (h - 2) + '" rx="1.4" fill="' + GOLD + '"/>';
    return o2 + '<path d="M52.2 ' + y + 'v' + h + 'M67.8 ' + y + 'v' + h + '" stroke="' + INK + '" stroke-width="1.3"/>';
  }
  function sam(c) {
    var bone = '#f7f1df', boneD = '#d8cfb4', vest = '#2c2a3c';
    return wrap('cw-sam',
      // ribs and a ragged striped vest
      '<path d="M26 122C26 98 40 86 60 86C80 86 94 98 94 122Z" fill="' + vest + '"' + sw() + '/>' +
      '<path d="M44 88L60 122M76 88L60 122" stroke="' + boneD + '" stroke-width="2" fill="none"/>' +
      '<g class="fine"><path d="M46 96h28M44 103h32M44 110h32" stroke="' + bone + '" stroke-width="4.4" stroke-linecap="round"/><path d="M46 96h28M44 103h32M44 110h32" stroke="' + INK + '" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/><path d="M60 90v30" stroke="' + bone + '" stroke-width="4" stroke-linecap="round"/></g>' +
      '<path d="M28 96L22 122M92 96L98 122" stroke="' + c + '" stroke-width="3" stroke-dasharray="4 3" fill="none"/>' +
      // left arm: bony hand resting on the hip (drawn over the vest so you can see it)
      '<g class="cw-armL" style="transform-origin:30px 92px">' + limb(30, 94, 14, 104, 9, bone) + limb(14, 104, 27, 113, 8.4, bone) +
      '<circle cx="14" cy="104" r="5.4" fill="' + bone + '"' + sw(2) + '/>' +
      '<circle cx="28" cy="114" r="6" fill="' + bone + '"' + sw(2) + '/><path d="M32 111l6 1M33 115l6 3M31 118l4 4" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/><path d="M32 111l6 1M33 115l6 3M31 118l4 4" stroke="' + bone + '" stroke-width="2.6" stroke-linecap="round"/></g>' +
      // right arm: a big friendly wave with a bony hand
      '<g class="cw-armR" style="transform-origin:90px 92px">' + limb(90, 94, 106, 82, 9, bone) + limb(106, 82, 102, 66, 8.4, bone) + '<circle cx="106" cy="82" r="5.4" fill="' + bone + '"' + sw(2) + '/>' +
      '<g class="cw-bone" style="transform-origin:102px 64px"><path d="M96 56L93 44M101 54L101 40M106 55L109 43M110 60L117 52" stroke="' + INK + '" stroke-width="6.4" stroke-linecap="round"/><path d="M96 56L93 44M101 54L101 40M106 55L109 43M110 60L117 52" stroke="' + bone + '" stroke-width="3.2" stroke-linecap="round"/>' +
      '<circle cx="102" cy="62" r="8" fill="' + bone + '"' + sw(2.2) + '/><path d="M98 61q4 4 8 0" stroke="' + boneD + '" stroke-width="1.8" fill="none" stroke-linecap="round"/></g></g>' +
      '<g class="cw-head" style="transform-origin:60px 84px">' +
      // skull and cracks
      '<path d="M32 50C32 28 46 20 60 20C74 20 88 28 88 50C88 62 84 68 78 72Q60 80 42 72C36 68 32 62 32 50Z" fill="' + bone + '"' + sw() + '/>' +
      shine('M40 36C42 30 48 25 54 24') +
      '<g class="fine"><path d="M70 24L66 33L72 38L68 46" fill="none" stroke="' + boneD + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>' +
      // eye sockets: one with a glowing pupil, one with a big bulging eyeball
      '<g class="eye"><ellipse cx="48" cy="48" rx="9" ry="10" fill="' + INK + '"/><circle cx="49" cy="49" r="3.6" fill="#fff"/><circle cx="50" cy="47.6" r="1.2" fill="' + INK + '"/></g>' +
      '<ellipse cx="72" cy="48" rx="9" ry="10" fill="' + INK + '"/><g class="cw-eyepop" style="transform-origin:72px 48px"><circle cx="72" cy="48" r="8" fill="#fff"' + sw(2) + '/><circle cx="73" cy="49" r="4.2" fill="' + INK + '"/><circle cx="74.4" cy="47" r="1.5" fill="#fff"/><path d="M65 46l3 1M66 53l3-1" stroke="#e86a6a" stroke-width="1.2"/></g>' +
      '<path d="M58 58L60 64L62 58Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M42 38L53 42M78 38L67 41" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>' +
      // bandana in the team colour, with a knot and tails
      '<path d="M30 40C34 14 86 14 90 40C76 32 44 32 30 40Z" fill="' + c + '"' + sw() + '/>' +
      '<path d="M30 40C44 33 76 33 90 40" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round" opacity="0.8"/>' +
      '<g class="fine"><circle cx="48" cy="24" r="1.8" fill="#fff" opacity="0.8"/><circle cx="62" cy="21" r="1.8" fill="#fff" opacity="0.8"/><circle cx="74" cy="26" r="1.8" fill="#fff" opacity="0.8"/></g>' +
      '<g class="cw-tail" style="transform-origin:90px 36px"><circle cx="90" cy="36" r="4.6" fill="' + c + '"' + sw(2) + '/><path d="M91 38C100 40 106 46 108 56L100 52L98 60C96 52 94 44 91 38Z" fill="' + c + '"' + sw(2) + '/></g>' +
      // jaw: it rattles
      '<g class="cw-jaw" style="transform-origin:60px 72px">' +
      '<g class="mo-a"><path d="M43 71C45 87 75 87 77 71Z" fill="' + bone + '"' + sw(2.4) + '/>' + TEETH(70, 11) + '</g>' +
      '<g class="mo-o"><path d="M44 72C45 98 75 98 76 72Z" fill="' + bone + '"' + sw(2.4) + '/><path d="M47 73C49 92 71 92 73 73Z" fill="#5a1620"/>' + TEETH(70, 7) + '<ellipse cx="60" cy="86" rx="5" ry="2.6" fill="#e86a7a"/></g>' +
      '<g class="mo-f"><path d="M43 74C45 88 75 88 77 74Z" fill="' + bone + '"' + sw(2.4) + '/>' + TEETH(71, 8) + '<path d="M50 80Q60 74 70 80" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/></g></g>' +
      '</g>');
  }

  // ---------- 2 Polly Plumes: a sassy parrot with lashes, a hat and a mirror ----------
  function polly(c) {
    var belly = '#d9f27a', dark = '#6c9a10', beak = '#ff9d2e';
    return wrap('cw-polly',
      // tail feathers behind
      '<g class="cw-tails" style="transform-origin:60px 100px"><path d="M60 104C34 98 20 80 18 58C34 66 48 80 60 104Z" fill="#e2403c"' + sw() + '/><path d="M60 104C86 98 100 80 102 58C86 66 72 80 60 104Z" fill="#2b86e0"' + sw() + '/><path d="M60 104C48 84 46 66 52 46C64 64 66 84 60 104Z" fill="#ffd23c"' + sw() + '/></g>' +
      // body
      '<path d="M22 122C22 98 38 82 60 82C82 82 98 98 98 122Z" fill="' + c + '"' + sw() + '/>' +
      '<path d="M40 122C40 104 48 94 60 94C72 94 80 104 80 122Z" fill="' + belly + '"' + sw(2.2) + '/>' +
      '<g class="fine"><path d="M52 104q4 4 8 0M60 108q4 4 8 0M52 114q4 4 8 0M60 118q4 4 8 0" fill="none" stroke="' + dark + '" stroke-width="1.8" stroke-linecap="round"/><path d="M30 96q6-3 12 2M78 98q6-5 12-2" fill="none" stroke="' + dark + '" stroke-width="1.8" stroke-linecap="round"/></g>' +
      // pearl necklace and a ribbon bow
      '<g class="fine"><path d="M42 84Q60 98 78 84" fill="none" stroke="' + INK + '" stroke-width="6.6" stroke-linecap="round"/><path d="M42 84Q60 98 78 84" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="0.1 5.2"/></g>' +
      // left wing on her hip
      '<g class="cw-armL" style="transform-origin:28px 94px"><path d="M30 92C14 96 10 110 20 116C26 118 32 112 34 104C36 98 34 94 30 92Z" fill="' + c + '"' + sw() + '/><path d="M18 104q4 2 6 8M24 100q4 2 5 8" fill="none" stroke="#2b86e0" stroke-width="3" stroke-linecap="round"/></g>' +
      // right wing: holds a golden mirror
      '<g class="cw-armR" style="transform-origin:92px 94px"><path d="M90 92C104 90 112 78 106 68C100 66 94 72 90 80C88 86 88 90 90 92Z" fill="' + c + '"' + sw() + '/><path d="M104 74q3-2 5-8M99 78q3-2 5-7" fill="none" stroke="#2b86e0" stroke-width="3" stroke-linecap="round"/>' +
      '<g class="cw-mirror" style="transform-origin:106px 60px"><path d="M108 66L110 74" stroke="' + INK + '" stroke-width="5.4" stroke-linecap="round"/><path d="M108 66L110 74" stroke="' + GOLD + '" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="106" cy="56" rx="9" ry="10.4" fill="' + GOLD + '"' + sw(2.2) + '/><ellipse cx="106" cy="56" rx="6.2" ry="7.6" fill="#cfeeff"/><path d="M102 52l4-4" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></g></g>' +
      '<g class="cw-head" style="transform-origin:60px 84px">' +
      // crest feathers
      '<g class="cw-crest" style="transform-origin:60px 30px"><path d="M60 30C50 14 54 4 62 2C62 12 66 20 62 30Z" fill="#e2403c"' + sw(2.2) + '/><path d="M54 32C42 20 42 10 48 6C52 14 58 22 58 32Z" fill="#ffd23c"' + sw(2.2) + '/><path d="M66 32C78 22 80 12 76 6C70 14 64 22 64 32Z" fill="#2b86e0"' + sw(2.2) + '/></g>' +
      '<ellipse cx="60" cy="52" rx="27" ry="26" fill="' + c + '"' + sw() + '/>' +
      shine('M38 42C40 34 46 30 52 29') +
      // white face patch, big lashes and a sassy raised brow
      '<path d="M36 50C36 40 46 36 60 36C74 36 84 40 84 50C84 62 74 66 60 66C46 66 36 62 36 50Z" fill="#fffdf0"' + sw(2.2) + '/>' +
      eye(48, 50, 7.2, 1, 0.4) + eye(72, 50, 7.2, 1, 0.4) +
      '<path d="M41 46l-5-3M42 42l-4-5M79 46l5-3M78 42l4-5" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M40 38Q47 33 55 37M65 37Q74 31 81 35" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>' +
      cheek(40, 60, 4.4) + cheek(80, 60, 4.4) +
      // beak: a hooked parrot beak seen from the side. The upper beak is one smooth hook; the lower beak is a small wedge that swings open from the hinge.
      '<g class="mo-o"><path d="M54 66L75 70L65 84Z" fill="#7a1f2b"/><path d="M57 70L68 72L63 80Z" fill="#ff8aa0"/><g transform="rotate(34 54 66)"><path d="M54 66C62 67 70 69 72 73C66 75 58 73 54 66Z" fill="#e8801a"' + sw(2) + '/></g></g>' +
      '<g class="mo-a"><path d="M54 66C62 67 70 69 72 73C66 75 58 73 54 66Z" fill="#e8801a"' + sw(2) + '/><path d="M53 66q-5 4-10 0" fill="none"' + sw(2) + '/></g>' +
      '<g class="mo-f"><path d="M54 67C62 68 70 70 72 74C66 76 58 74 54 67Z" fill="#e8801a"' + sw(2) + '/><path d="M53 70q-5-4-10 0" fill="none"' + sw(2) + '/></g>' +
      '<path d="M52 58C63 53 77 58 80 68C81 74 78 77 75 75C72 70 64 66 52 66Z" fill="' + beak + '"' + sw() + '/>' +
      '<path d="M58 58C65 56 72 58 76 63" fill="none" stroke="#ffd28a" stroke-width="2.2" stroke-linecap="round"/><circle cx="66" cy="62" r="1.6" fill="' + INK + '"/>' +
      // a tiny tricorn with a flower
      '<g class="cw-hat" style="transform-origin:60px 30px"><path d="M34 28C42 20 78 20 86 28C80 34 40 34 34 28Z" fill="#6b3b86"' + sw() + '/><path d="M42 26C44 10 76 10 78 26C70 21 50 21 42 26Z" fill="#7d4a9c"' + sw() + '/><path d="M35 29C44 24 76 24 85 29" fill="none" stroke="' + GOLD + '" stroke-width="2.6" stroke-linecap="round"/>' +
      '<g class="fine"><circle cx="72" cy="18" r="3.6" fill="#ff8fc7"' + sw(1.6) + '/><circle cx="76" cy="21" r="3.6" fill="#ff8fc7"' + sw(1.6) + '/><circle cx="72" cy="24" r="3.6" fill="#ff8fc7"' + sw(1.6) + '/><circle cx="68" cy="21" r="3.6" fill="#ff8fc7"' + sw(1.6) + '/><circle cx="72" cy="21" r="2.6" fill="#ffe27a"' + sw(1.4) + '/></g></g>' +
      '</g>');
  }

  // ---------- 3 Admiral Ironclad: stern, huge whiskers, a monocle and a chest of medals ----------
  function ironclad(c) {
    var coat = '#1f3a6a', skin = '#e9b891', fur = '#f4f1ea';
    return wrap('cw-ironclad',
      '<path d="M12 122C14 98 32 84 60 84C88 84 106 98 108 122Z" fill="' + coat + '"' + sw() + '/>' +
      // sash in the team colour and a white shirt front
      '<path d="M26 92L98 122H78L22 100Z" fill="' + c + '"' + sw(2.2) + '/>' +
      '<path d="M48 85L60 100L72 85Z" fill="#fff"' + sw(2.2) + '/><path d="M60 90v6" stroke="#8a2030" stroke-width="3" stroke-linecap="round"/>' +
      '<g class="fine"><path d="M60 102v20" stroke="' + INK + '" stroke-width="1.6" stroke-dasharray="1 6" stroke-linecap="round"/><circle cx="60" cy="106" r="2.2" fill="' + GOLD + '"' + sw(1.2) + '/><circle cx="60" cy="114" r="2.2" fill="' + GOLD + '"' + sw(1.2) + '/></g>' +
      // medals
      '<g class="cw-medals" style="transform-origin:38px 94px"><path d="M34 90L32 98M42 90L44 98" stroke="#d2323c" stroke-width="3" fill="none"/><circle cx="32" cy="102" r="5" fill="' + GOLD + '"' + sw(1.8) + '/><circle cx="44" cy="102" r="5" fill="#cfd8e4"' + sw(1.8) + '/><path d="M32 99l1.4 2.6 2.8.4-2 2 .5 2.8-2.7-1.4-2.5 1.4.5-2.8-2-2 2.8-.4z" fill="#fff" opacity="0.8"/>' +
      '<path d="M82 90V100" stroke="#2fa05a" stroke-width="3"/><circle cx="82" cy="105" r="5.4" fill="' + GOLD + '"' + sw(1.8) + '/><path d="M80 104l2 2 3-3" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></g>' +
      // left arm: holds a brass spyglass upright at his side like a cane
      '<g class="cw-glass"><path d="M13 120V96" stroke="' + INK + '" stroke-width="11" stroke-linecap="round"/><path d="M13 120V96" stroke="#b8793a" stroke-width="6.6" stroke-linecap="round"/>' +
      '<path d="M13 98V84" stroke="' + INK + '" stroke-width="9" stroke-linecap="round"/><path d="M13 98V84" stroke="' + GOLD + '" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M13 86V77" stroke="' + INK + '" stroke-width="7.6" stroke-linecap="round"/><path d="M13 86V77" stroke="#e7b94a" stroke-width="3.8" stroke-linecap="round"/><ellipse cx="13" cy="76" rx="4.4" ry="2.6" fill="#cfeeff"' + sw(1.6) + '/></g>' +
      '<g class="cw-armL" style="transform-origin:30px 94px">' + limb(30, 94, 20, 105, 13, coat) + limb(20, 105, 14, 108, 12, coat) + '<path d="M26 98l-6 6" stroke="' + c + '" stroke-width="3.4" stroke-linecap="round"/>' +
      '<circle cx="13" cy="107" r="6" fill="' + skin + '"' + sw(2) + '/><path d="M8 105h10M8 109h10" stroke="' + INK + '" stroke-width="1.2" opacity="0.5"/></g>' +
      // right arm: a salute
      '<g class="cw-armR" style="transform-origin:90px 94px">' + limb(90, 94, 102, 82, 13, coat) + limb(102, 82, 88, 66, 12, coat) +
      '<path d="M100 85l-6-6" stroke="' + c + '" stroke-width="3.4" stroke-linecap="round"/><path d="M88 64h0" /><rect x="80" y="58" width="12" height="9" rx="4" fill="' + skin + '"' + sw(2) + '/></g>' +
      // epaulettes
      '<g class="fine"><path d="M18 96C22 88 34 86 38 90L34 98C28 96 22 98 18 96Z" fill="' + GOLD + '"' + sw(2) + '/><path d="M82 90C86 86 98 88 102 96C98 98 92 96 86 98Z" fill="' + GOLD + '"' + sw(2) + '/><path d="M20 98v6M24 99v6M28 98v6M32 97v6M84 98v6M88 98v6M92 98v6M96 97v6" stroke="' + GOLD + '" stroke-width="2" stroke-linecap="round"/></g>' +
      '<g class="cw-head" style="transform-origin:60px 84px">' +
      '<circle cx="35" cy="52" r="6" fill="' + skin + '"' + sw(2.2) + '/><circle cx="85" cy="52" r="6" fill="' + skin + '"' + sw(2.2) + '/>' +
      '<ellipse cx="60" cy="50" rx="26" ry="27" fill="' + skin + '"' + sw() + '/>' +
      cheek(43, 58, 5.4) + cheek(77, 58, 5.4) +
      // big bushy mutton-chop whiskers that join the moustache
      '<g class="cw-whisk" style="transform-origin:60px 60px"><path d="M30 44C20 56 22 78 38 82C42 76 40 66 36 58C34 54 32 48 30 44Z" fill="' + fur + '"' + sw() + '/><path d="M90 44C100 56 98 78 82 82C78 76 80 66 84 58C86 54 88 48 90 44Z" fill="' + fur + '"' + sw() + '/>' +
      '<path d="M60 64C50 58 38 62 36 72C42 70 50 72 60 70C70 72 78 70 84 72C82 62 70 58 60 64Z" fill="' + fur + '"' + sw() + '/><path d="M34 66C40 70 46 70 52 68M86 66C80 70 74 70 68 68" fill="none" stroke="#c9c3b6" stroke-width="1.8" stroke-linecap="round"/><path d="M26 56C26 64 28 70 32 74M94 56C94 64 92 70 88 74" fill="none" stroke="#c9c3b6" stroke-width="1.8" stroke-linecap="round"/></g>' +
      eye(48, 46, 6.4, 0, 0.3) + eye(72, 46, 6.4, 0, 0.3) +
      // monocle with a chain
      '<g class="cw-monocle"><circle cx="72" cy="46" r="9.4" fill="#fff" fill-opacity="0.25" stroke="' + GOLD + '" stroke-width="3"/><path d="M78 53C84 62 88 70 86 80" fill="none" stroke="' + GOLD + '" stroke-width="1.8" stroke-dasharray="2 2.4" stroke-linecap="round"/><path d="M66 41l3-2" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></g>' +
      '<g class="cw-brows"><path d="M38 36L56 40" stroke="' + fur + '" stroke-width="7" stroke-linecap="round"/><path d="M64 38L84 32" stroke="' + fur + '" stroke-width="7" stroke-linecap="round"/><path d="M38 36L56 40M64 38L84 32" stroke="' + INK + '" stroke-width="1.6" stroke-linecap="round" opacity="0.5"/></g>' +
      '<ellipse cx="60" cy="56" rx="6.6" ry="6" fill="#e0996a"' + sw(2.2) + '/><ellipse cx="58" cy="54" rx="2" ry="1.4" fill="#fff" opacity="0.6"/>' +
      '<g class="mo-a"><path d="M52 75Q60 78 68 75" fill="none"' + sw(2.4) + '/></g>' +
      '<g class="mo-o"><ellipse cx="60" cy="77" rx="7.4" ry="6.8" fill="#5a1620"' + sw(2.2) + '/><path d="M54 74h12" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></g>' +
      '<g class="mo-f"><path d="M51 78Q60 72 69 78" fill="none"' + sw(2.4) + '/></g>' +
      // the big bicorn hat with a gold anchor and a plume
      '<g class="cw-hat"><path d="M10 36C26 14 94 14 110 36C98 40 88 36 60 36C32 36 22 40 10 36Z" fill="#14264a"' + sw() + '/><path d="M26 32C30 8 90 8 94 32C80 24 40 24 26 32Z" fill="#1f3a6a"' + sw() + '/>' +
      '<path d="M12 36C22 40 32 36 60 36C88 36 98 40 108 36" fill="none" stroke="' + GOLD + '" stroke-width="3.4" stroke-linecap="round"/>' +
      '<g class="fine"><circle cx="60" cy="22" r="7.6" fill="' + c + '"' + sw(2) + '/><path d="M60 16v12M55 18h10M55 25q5 5 10 0" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></g>' +
      '<g class="cw-plume" style="transform-origin:60px 12px"><path d="M52 14C48 2 60 -2 68 4C66 10 60 12 52 14Z" fill="#fff"' + sw(2) + '/><path d="M55 11C58 6 62 4 66 4" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round"/></g></g>' +
      '</g>');
  }

  // ---------- 4 Lady Cutlass: fierce, elegant, a rapier raised and a braid that swings ----------
  function cutlass(c) {
    var coat = '#4a2a6e', skin = '#c68a5c', hairc = '#2a1b2e';
    return wrap('cw-cutlass',
      // braid behind the shoulder
      '<g class="cw-braid" style="transform-origin:86px 56px"><path d="M84 50C96 58 102 74 96 94C92 104 86 110 80 112" fill="none" stroke="' + INK + '" stroke-width="13" stroke-linecap="round"/><path d="M84 50C96 58 102 74 96 94C92 104 86 110 80 112" fill="none" stroke="' + hairc + '" stroke-width="8.4" stroke-linecap="round"/>' +
      '<path d="M92 62l6 4M96 74l6 3M96 86l5 5M90 100l5 5" stroke="#4a3a52" stroke-width="2.4" stroke-linecap="round"/><circle cx="80" cy="113" r="4.6" fill="' + c + '"' + sw(1.8) + '/></g>' +
      // coat, a white ruffled collar, a gold sash
      '<path d="M12 122C14 98 34 84 60 84C86 84 106 98 108 122Z" fill="' + coat + '"' + sw() + '/>' +
      '<path d="M40 86L58 122M80 86L62 122" stroke="' + c + '" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M44 85L60 104L76 85Z" fill="#fff6e6"' + sw(2.2) + '/><path d="M46 88l4 5 4-5 4 5 4-5 4 5 4-5 4 5" fill="none" stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M26 112H94" stroke="' + INK + '" stroke-width="8.6" stroke-linecap="round"/><path d="M26 112H94" stroke="' + c + '" stroke-width="4.2" stroke-linecap="round"/><circle cx="60" cy="112" r="5" fill="' + GOLD + '"' + sw(1.8) + '/>' +
      '<g class="fine"><circle cx="44" cy="98" r="2" fill="' + c + '"' + sw(1.2) + '/><circle cx="76" cy="98" r="2" fill="' + c + '"' + sw(1.2) + '/></g>' +
      // left hand on hip
      '<g class="cw-armL" style="transform-origin:28px 92px">' + limb(28, 92, 14, 102, 13, coat) + limb(14, 102, 28, 112, 12, coat) + '<circle cx="28" cy="112" r="5.8" fill="' + skin + '"' + sw(2) + '/><path d="M16 99l8 8" stroke="' + c + '" stroke-width="3.4" stroke-linecap="round"/></g>' +
      // right arm: rapier raised, held well out to the side (clear of her head)
      '<g class="cw-armR" style="transform-origin:92px 92px">' + limb(92, 92, 108, 88, 13, coat) + limb(108, 88, 108, 74, 12, coat) + '<path d="M104 91l6-1" stroke="' + c + '" stroke-width="3.4" stroke-linecap="round"/>' +
      '<g transform="rotate(16 108 72)"><g class="cw-blade" style="transform-origin:108px 70px"><path d="M108 68L108 14" stroke="' + INK + '" stroke-width="7.4" stroke-linecap="round"/><path d="M108 68L108 14" stroke="#e7eef6" stroke-width="3.6" stroke-linecap="round"/><path d="M107 60L107 20" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M98 66Q108 74 118 66" fill="none" stroke="' + INK + '" stroke-width="7" stroke-linecap="round"/><path d="M98 66Q108 74 118 66" fill="none" stroke="' + GOLD + '" stroke-width="3.2" stroke-linecap="round"/><path d="M107 11l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#fff" class="cw-glint"/></g></g>' +
      '<circle cx="108" cy="72" r="5.8" fill="' + skin + '"' + sw(2) + '/></g>' +
      '<g class="cw-head" style="transform-origin:60px 84px">' +
      // hair and bandana
      '<path d="M32 50C28 28 44 18 60 18C76 18 92 28 88 50C86 40 76 34 60 34C44 34 34 40 32 50Z" fill="' + hairc + '"' + sw() + '/>' +
      '<ellipse cx="60" cy="52" rx="25" ry="26" fill="' + skin + '"' + sw() + '/>' +
      '<path d="M34 46C34 32 44 28 60 28C76 28 86 32 86 46C78 38 70 36 60 36C50 36 42 38 34 46Z" fill="' + hairc + '"/>' +
      shine('M42 48C42 42 46 38 52 36') +
      cheek(42, 60, 4.6) + cheek(78, 60, 4.6) +
      // big gold hoop
      '<circle cx="34" cy="62" r="5.6" fill="none" stroke="' + INK + '" stroke-width="4.6"/><circle cx="34" cy="62" r="5.6" fill="none" stroke="' + GOLD + '" stroke-width="2.4"/>' +
      // eyes with liner and lashes, a raised brow with a scar
      eye(49, 52, 6.2, 1.4, 0.2) + eye(71, 52, 6.2, 1.4, 0.2) +
      '<path d="M42 48l-5-3M43 44l-4-5M78 48l5-3M77 44l4-5" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M40 43Q48 38 56 42" fill="none" stroke="' + INK + '" stroke-width="2.8" stroke-linecap="round"/><path d="M64 41Q72 33 82 38" fill="none" stroke="' + INK + '" stroke-width="2.8" stroke-linecap="round"/>' +
      '<g class="fine"><path d="M77 32l-5 12M74 36l-4-1M72 41l-4-1" fill="none" stroke="#a85a3a" stroke-width="1.8" stroke-linecap="round"/></g>' +
      '<path d="M59 58Q62 62 58 64" fill="none" stroke="#9a6038" stroke-width="2.2" stroke-linecap="round"/>' +
      '<g class="mo-a"><path d="M50 70Q60 77 71 69" fill="none"' + sw(2.6) + '/></g>' +
      '<g class="mo-o"><path d="M51 68Q60 66 69 68Q70 81 60 81Q50 81 51 68Z" fill="#5a1620"' + sw(2.2) + '/><path d="M52.4 68.6Q60 66.8 67.6 68.6L66.8 72.4Q60 70.8 53.2 72.4Z" fill="#fff"/><ellipse cx="60" cy="78" rx="4.6" ry="2.4" fill="#e86a7a"/></g>' +
      '<g class="mo-f"><path d="M50 74Q60 66 70 74" fill="none"' + sw(2.6) + '/></g>' +
      // bandana in the team colour, with a knot, tails and a feather
      '<path d="M30 40C32 14 88 14 90 40C76 30 44 30 30 40Z" fill="' + c + '"' + sw() + '/>' +
      '<path d="M32 38C46 30 74 30 88 38" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round" opacity="0.8"/>' +
      '<g class="cw-tail" style="transform-origin:34px 40px"><circle cx="33" cy="38" r="4.4" fill="' + c + '"' + sw(2) + '/><path d="M31 40C24 42 20 48 18 56L26 52L28 60C30 52 32 46 31 40Z" fill="' + c + '"' + sw(2) + '/></g>' +
      '<g class="cw-plume" style="transform-origin:74px 22px"><path d="M72 24C70 12 80 2 94 2C92 12 86 20 72 24Z" fill="#fff"' + sw(2.2) + '/><path d="M76 20C82 12 88 8 94 2" fill="none" stroke="' + INK + '" stroke-width="1.6" stroke-linecap="round" opacity="0.5"/></g>' +
      '</g>');
  }

  var DRAW = [redbeard, sam, polly, ironclad, cutlass];
  A.crew = function (i, c, mode, state) {
    var n = DRAW.length, s = DRAW[((i % n) + n) % n](c || COLORS[((i % n) + n) % n]);
    if (mode === 'icon') s = s.replace('viewBox="0 0 120 120"', 'viewBox="16 6 88 88"').replace('class="cw ', 'class="cw cw-icon ');
    if (state) s = s.replace('class="cw ', 'class="cw ' + state + ' ');
    return s;
  };
  A.crewPool = NAMES.map(function (nm, i) { return { name: nm, color: COLORS[i] }; });
  A.crewColor = function (i) { return COLORS[((i % COLORS.length) + COLORS.length) % COLORS.length]; };
  A.crewName = function (i) { return NAMES[((i % NAMES.length) + NAMES.length) % NAMES.length]; };
  A.crewTag = function (i) { return TAGS[((i % TAGS.length) + TAGS.length) % TAGS.length]; };
  A.CREW_COUNT = DRAW.length;
})();
