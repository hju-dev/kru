/** Drawn pictures for the word and picture pairs in Memory Tiles (no emojis). One name per picture, used in pairs.json. */
(function () {
  'use strict';
  function p(body) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>'; }
  window.KruMiniArt = {
    // M.1
    sun: p('<circle cx="12" cy="12" r="4.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
    moon: p('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.500 10.500z"/>'),
    star: p('<path d="M12 3l2.7 5.700 6.300.8-4.600 4.300 1.200 6.200-5.600-3.100-5.600 3.100 1.200-6.200L3 9.500l6.300-.8z"/>'),
    heart: p('<path d="M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 3-2 6.500-9 11.500z"/>'),
    house: p('<path d="M3 11l9-8 9 8M5.500 9.500V21h13V9.500M10 21v-6h4v6"/>'),
    tree: p('<path d="M12 2l5 7h-3l5 7H5l5-7H7zM12 16v6"/>'),
    fish: p('<path d="M3 12c3-5 7-6 10-6s6 3 7 6c-1 3-4 6-7 6s-7-1-10-6zM3 12 1.500 7.500M3 12l-1.500 4.500"/><path d="M16 10h.01"/>'),
    key: p('<circle cx="7.500" cy="12" r="4.500"/><path d="M12 12h10M18 12v4M21.500 12v3"/>'),
    umbrella: p('<path d="M2 12a10 9 0 0 1 20 0zM12 12v7a2.500 2.500 0 0 1-5 0M12 1.500V3"/>'),
    clock: p('<circle cx="12" cy="12" r="9.500"/><path d="M12 6.500V12l4 2.500"/>'),
    // M.2
    anchor: p('<circle cx="12" cy="5" r="2.500"/><path d="M12 7.500V21M8 11h8M3 14a9 7 0 0 0 18 0M3 14l-1 2.500M3 14l2.500 1.500M21 14l1 2.500M21 14l-2.500 1.500"/>'),
    ladder: p('<path d="M7 2v20M17 2v20M7 6h10M7 11h10M7 16h10"/>'),
    envelope: p('<rect x="2.500" y="5" width="19" height="14" rx="1.500"/><path d="m3 6.500 9 7 9-7"/>'),
    scissors: p('<circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8 16 19 3M16 16 5 3"/>'),
    bell: p('<path d="M5 17c2-2 1-6 2-9a5 5 0 0 1 10 0c1 3 0 7 2 9zM10 20.500a2.200 2.200 0 0 0 4 0M12 3V1.500"/>'),
    crown: p('<path d="M3 18 2 6l6 5 4-7 4 7 6-5-1 12zM3 21h18"/>'),
    leaf: p('<path d="M5 19C3 10 9 4 21 3c0 12-7 18-16 16zM3 22c3-7 7-10 12-12"/>'),
    cloud: p('<path d="M6.500 19a4.500 4.500 0 0 1-.5-9 6 6 0 0 1 11.600-1A5 5 0 0 1 17.500 19z"/>'),
    lightning: p('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
    flag: p('<path d="M5 22V3M5 4h13l-3 4.500 3 4.500H5"/>'),
    // M.3
    compass: p('<circle cx="12" cy="12" r="9.500"/><path d="m16 8-2.500 5.500L8 16l2.500-5.500z"/>'),
    magnet: p('<path d="M4 3h5v9a3 3 0 0 0 6 0V3h5v9a8 8 0 0 1-16 0zM4 7h5M15 7h5"/>'),
    hourglass: p('<path d="M6 2h12M6 22h12M7 2c0 5 3 7 5 10-2 3-5 5-5 10M17 2c0 5-3 7-5 10 2 3 5 5 5 10M10 19h4"/>'),
    trophy: p('<path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3c0 4 2 5 4 5M17 5h4c0 4-2 5-4 5M12 14v4M8 21h8M9 18h6"/>'),
    scales: p('<path d="M12 3v18M7 21h10M4 6h16M4 6l-3 7a3 3 0 0 0 6 0zM20 6l-3 7a3 3 0 0 0 6 0z"/>'),
    padlock: p('<rect x="4.500" y="10.500" width="15" height="11" rx="2"/><path d="M8 10.500V7a4 4 0 0 1 8 0v3.500M12 15v2.500"/>'),
    lightbulb: p('<path d="M9 17c0-3-4-4-4-8.500a7 7 0 0 1 14 0C19 13 15 14 15 17zM9.500 20h5M10.500 22.500h3"/>'),
    feather: p('<path d="M20 4c-7-3-13 3-13 10v3h3c7 0 13-6 10-13zM3 21 16 8M7 14h5"/>'),
    shield: p('<path d="M12 3l8 3v5c0 5-3.500 8-8 10-4.500-2-8-5-8-10V6z"/>'),
    telescope: p('<path d="m3 11 14-7 2.500 5-14 7zM10.500 13.500 7 22M11.500 13.500 15 22"/>'),
  };
})();
