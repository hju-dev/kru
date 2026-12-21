/**
 * A real six-sided cube that turns on both axes while it flies, and comes to rest on `faces[0]`.
 * Used by the Grand Prix dice (race-board/app.js). It was part of kru-dice.js, which went with the Dice Mini Games on Dec 21;
 * the Grand Prix dice went blank without it, so it lives here on its own. Styles: .kcube in kru-mini.css.
 */
(function () {
  'use strict';
  /** Replaces the inside of `el` with the cube for `ms`; the caller then draws the flat face again. */
  function cube(el, faces, ms) {
    el.style.setProperty('--half', (el.offsetWidth / 2) + 'px');
    el.innerHTML = '<span class="kcube" style="animation-duration:' + ms + 'ms">' + faces.map(function (f, i) { return '<span class="kcf kcf' + (i + 1) + '">' + f + '</span>'; }).join('') + '</span>';
  }
  window.KruDice = { cube: cube };
})();
