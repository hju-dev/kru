/* InAuction pictures: every item is drawn here (original art, no photos). window.AuctionArt.item(key). */
(function () {
  'use strict';
  var O = ' stroke="#1c0d10" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  var ART = {
    box: { label: 'Box', body: '<path fill="#d9a86c" d="M18 40l42-14 42 14v48l-42 14-42-14z"/><path fill="#f0c58c" d="M18 40l42-14 42 14-42 14z"/><path fill="#c38f55" d="M60 54v48l42-14V40z"/><path fill="#f7dfb8" d="M36 34l42 14v18l-10 4V51L26 37z"/>' },
    crown: { label: 'Crown', body: '<path fill="#ffd23f" d="M20 90L14 34l26 24 20-36 20 36 26-24-6 56z"/><path fill="#e8a910" d="M20 90h80v12H20z"/><circle cx="60" cy="72" r="8" fill="#e0405e"/><circle cx="36" cy="76" r="5" fill="#4cc9f0"/><circle cx="84" cy="76" r="5" fill="#4cc9f0"/><circle cx="14" cy="34" r="6" fill="#ffd23f"/><circle cx="60" cy="22" r="6" fill="#ffd23f"/><circle cx="106" cy="34" r="6" fill="#ffd23f"/>' },
    sock: { label: 'Sock', body: '<path fill="#e9e4da" d="M44 14h34v48L56 92c-12 16-40 8-34-12 3-9 22-18 22-30z"/><path fill="#e0405e" d="M44 14h34v14H44z"/><path fill="#4cc9f0" d="M44 34h34v7H44zM24 76c14-2 22 8 24 22-12 8-32 0-24-22z"/><path fill="none" d="M92 30q9 8 0 16t0 16M106 38q7 7 0 14" />' },
    shorts: { label: 'Underwear', body: '<path fill="#f6f3ec" d="M16 34h88l-6 46-28 14-10-28-10 28-28-14z"/><path fill="#e0405e" d="M16 34h88l-2 14H18z"/><path fill="#e0405e" d="M36 58c4-6 12-2 8 5l-8 9-8-9c-4-7 4-11 8-5zM84 58c4-6 12-2 8 5l-8 9-8-9c-4-7 4-11 8-5z"/>' },
    duck: { label: 'Duck', body: '<path fill="#ffd23f" d="M22 66c0-4 8 0 16-2-12-8-12-36 14-36 20 0 24 20 16 32 14 2 26-6 34-10 6 24-10 48-40 48-24 0-40-14-40-32z"/><path fill="#ff8c32" d="M38 40l-24 6 24 10z"/><circle cx="48" cy="42" r="5" fill="#1c0d10"/><path fill="#f2b705" d="M56 78c10 10 28 8 34-6-10 0-24-2-34 6z"/>' },
    sword: { label: 'Sword', body: '<path fill="#dfe8ef" d="M98 14l8 8-52 60-16-16z"/><path fill="#a9bccb" d="M106 22L54 82l-8-8z"/><path fill="#ffd23f" d="M24 58l38 38-10 8-36-36z"/><path fill="#8a5a36" d="M26 82l12 12-18 16-10-10z"/><circle cx="14" cy="106" r="8" fill="#ffd23f"/>' },
    painting: { label: 'Painting', body: '<path fill="#ffd23f" d="M14 22h92v78H14z"/><path fill="#9fd8f0" d="M26 34h68v54H26z"/><circle cx="76" cy="48" r="8" fill="#fff1a8"/><path fill="#5aa66a" d="M26 88l22-30 16 18 12-10 18 22z"/><path fill="none" d="M46 22l14-12 14 12"/>' },
    vase: { label: 'Vase', body: '<path fill="#3f8fc4" d="M44 16h32l-6 18c20 10 28 26 24 44-3 16-14 28-18 28H44c-4 0-15-12-18-28-4-18 4-34 24-44z"/><path fill="#f6f3ec" d="M28 66q16-12 32 0t32 0l-1 12q-15 12-31 0t-31 0z"/><path fill="#ffd23f" d="M42 14h36v8H42z"/>' },
    chest: { label: 'Chest', body: '<path fill="#8a5a36" d="M16 58h88v44H16z"/><path fill="#a86d40" d="M16 58c0-22 14-32 30-32h28c16 0 30 10 30 32z"/><path fill="#ffd23f" d="M16 54h88v10H16zM28 30h10v72H28zM82 30h10v72H82z"/><path fill="#ffd23f" d="M50 58h20v22H50z"/><circle cx="60" cy="68" r="4" fill="#1c0d10"/>' },
    shoe: { label: 'Shoe', body: '<path fill="#e0405e" d="M14 50h28l14 16 34 8c14 3 18 12 16 22H14z"/><path fill="#f6f3ec" d="M12 92h96v12H12z"/><path fill="none" d="M46 60l-8 8M58 70l-8 8"/><path fill="#f6f3ec" d="M20 58h16v8H20z"/>' },
    phone: { label: 'Phone', body: '<path fill="#2b2f3a" d="M34 10h52a8 8 0 018 8v84a8 8 0 01-8 8H34a8 8 0 01-8-8V18a8 8 0 018-8z"/><path fill="#9fd8f0" d="M34 22h52v72H34z"/><path fill="none" d="M52 22l10 24-14 12 22 36"/><circle cx="60" cy="102" r="4" fill="#f6f3ec"/>' },
    trophy: { label: 'Trophy', body: '<path fill="none" stroke="#e8a910" stroke-width="8" d="M34 30H18c0 20 10 28 22 28M86 30h16c0 20-10 28-22 28"/><path fill="#ffd23f" d="M32 16h56v30c0 20-14 32-28 32S32 66 32 46z"/><path fill="#e8a910" d="M52 78h16v16H52z"/><path fill="#8a5a36" d="M36 94h48v14H36z"/>' },
    pizza: { label: 'Pizza', body: '<path fill="#ffd166" d="M16 28q44-18 88 0L60 110z"/><path fill="#c9823c" d="M16 28q44-18 88 0l-6 12q-38-14-76 0z"/><circle cx="46" cy="52" r="9" fill="#e0405e"/><circle cx="74" cy="56" r="9" fill="#e0405e"/><circle cx="60" cy="80" r="8" fill="#e0405e"/>' },
    rock: { label: 'Rock', body: '<path fill="#9a98a6" d="M18 92l8-36 22-24 30-4 22 26 6 30-20 16H38z"/><path fill="#b9b7c4" d="M26 56l22-24 30-4-18 22z"/><circle cx="52" cy="66" r="5" fill="#1c0d10"/><circle cx="78" cy="66" r="5" fill="#1c0d10"/><path fill="none" d="M56 82q9 7 18 0"/>' },
    hat: { label: 'Hat', body: '<path fill="#2b2f3a" d="M34 22h52l-4 62H38z"/><path fill="#e0405e" d="M37 66h46l-1 14H38z"/><ellipse cx="60" cy="88" rx="48" ry="12" fill="#2b2f3a"/>' },
  };
  function item(key) {
    var a = ART[key] || ART.box;
    return '<svg viewBox="0 0 120 120" aria-hidden="true"' + O + '>' + a.body + '</svg>';
  }
  window.AuctionArt = { item: item, keys: Object.keys(ART), label: function (k) { return (ART[k] || ART.box).label; } };
})();
