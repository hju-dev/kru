/**
 * Tilt detection for Forehead (tests/tiltTest.test.ts, used by Forehead). z = accelerationIncludingGravity.z, the pull along the
 * screen's axis, so it reads the same whichever way the phone is rotated. iPhone convention: screen facing the
 * ceiling is about -9.8, facing the floor about +9.8, upright on a forehead about 0.
 * One tilt counts once: the phone has to come back upright before the next.
 */
(function (root) {
  'use strict';
  var TILT = 7, UPRIGHT = 4;
  function detector() {
    var armed = false; // starts unarmed, so picking the phone up off a table scores nothing
    return function (z) {
      if (Math.abs(z) < UPRIGHT) { armed = true; return null; }
      if (!armed || Math.abs(z) < TILT) return null;
      armed = false;
      return z > 0 ? 'down' : 'up';
    };
  }
  root.KruTilt = { detector: detector };
})(typeof window !== 'undefined' ? window : this);
