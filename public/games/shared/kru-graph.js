/* Graph questions (Battle of Readers, Battle of Wits): window.KruGraph(chart) -> an SVG string. Types: line, bar, hbar, pie, people.
   Drawn on black-on-white so the class reads them like the question card. The data is in graphs.json. */
(function () {
  'use strict';
  var INK = '#14202b', BLUE = '#1f6fb2', RED = '#c0392b', GREY = '#8a93a0';
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function text(x, y, t, size, anchor, fill, weight) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + (size || 16) + '" text-anchor="' + (anchor || 'middle') + '" fill="' + (fill || INK) + '" font-weight="' + (weight || 700) + '">' + esc(t) + '</text>';
  }
  function box(x, y, w, h, fill) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="' + fill + '"/>'; }
  function num(v, unit) { return v.toLocaleString('en-US') + (unit || ''); }

  var DRAW = {
    bar: function (c) {
      var n = c.bars.length, step = 360 / n, w = Math.min(step * 0.62, 80), h = '';
      c.bars.forEach(function (b, i) {
        var x = 20 + step * i + step / 2, tall = 150 * b[1] / c.max;
        h += box(x - w / 2, 180 - tall, w, tall, BLUE) + text(x, 172 - tall, num(b[1], c.unit), 18) + text(x, 200, b[0], 16);
      });
      return h + '<path d="M16 180H384" stroke="' + INK + '" stroke-width="2"/>' + (c.axis ? text(200, 219, c.axis, 13, 'middle', INK, 500) : '');
    },
    hbar: function (c) {
      var h = '';
      c.bars.forEach(function (b, i) {
        var y = 6 + i * 54, long = 340 * b[1] / c.max;
        h += text(8, y + 14, b[0], 16, 'start') + box(8, y + 20, long, 24, BLUE) + text(16 + long, y + 38, num(b[1], c.unit), 18, 'start');
      });
      return h;
    },
    line: function (c) {
      var first = c.x[0], last = c.x[c.x.length - 1], at = function (year) { return 44 + 318 * (year - first) / (last - first); }, up = function (v) { return 176 - 150 * v / c.max; }, h = '';
      [0, 50, 100].forEach(function (v) { h += '<path d="M38 ' + up(v) + 'H372" stroke="#d5dae1"/>' + text(32, up(v) + 5, v + c.unit, 13, 'end', INK, 500); });
      c.x.forEach(function (year) { h += text(at(year), 196, year, 14); });
      c.series.forEach(function (s, k) {
        var color = k ? RED : BLUE;
        h += '<polyline fill="none" stroke="' + color + '" stroke-width="4" ' + (k ? 'stroke-dasharray="9 5" ' : '') + 'points="' + s.values.map(function (v, i) { return at(c.x[i]) + ',' + up(v); }).join(' ') + '"/>';
        s.values.forEach(function (v, i) { h += '<circle cx="' + at(c.x[i]) + '" cy="' + up(v) + '" r="4" fill="' + color + '"/>' + text(at(c.x[i]), up(v) + (k ? 20 : -9), num(v, c.unit), 15, 'middle', color, 800); });
        h += box(110 + k * 110, 207, 18, 8, color) + text(134 + k * 110, 216, s.name, 15, 'start', color, 800);
      });
      return h;
    },
    pie: function (c) {
      var turn = c.slices[0][1] / 100 * Math.PI * 2, x = 100 + 92 * Math.sin(turn), y = 112 - 92 * Math.cos(turn), h = '';
      h += '<circle cx="100" cy="112" r="92" fill="#cfd5dd"/><path d="M100 112V20A92 92 0 ' + (turn > Math.PI ? 1 : 0) + ' 1 ' + x.toFixed(1) + ' ' + y.toFixed(1) + 'Z" fill="' + BLUE + '"/>';
      c.slices.forEach(function (s, i) {
        var top = 70 + i * 66;
        h += box(212, top, 18, 18, i ? '#cfd5dd' : BLUE) + text(238, top + 19, s[1] + '%', 24, 'start', INK, 800) + text(212, top + 40, s[0], 14, 'start');
      });
      return h;
    },
    people: function (c) {
      var h = '', person = function (x, y, color) { return '<circle cx="' + x + '" cy="' + y + '" r="11" fill="' + color + '"/><path d="M' + (x - 16) + ' ' + (y + 50) + 'v-18q0-18 16-18t16 18v18z" fill="' + color + '"/>'; };
      for (var i = 0; i < c.groups[0][1]; i++) h += person(32 + i * 48, 36, GREY);
      h += text(8, 108, c.groups[0][0], 18, 'start') + person(32, 136, RED) + text(62, 172, c.groups[1][0], 15, 'start', RED, 800);
      return h;
    },
  };

  window.KruGraph = function (c) {
    var alt = c.title + '. ' + (c.bars || c.slices || c.groups || []).map(function (b) { return b.join(' '); }).join(', ') +
      (c.series || []).map(function (s) { return s.name + ': ' + s.values.map(function (v, i) { return c.x[i] + ' ' + v; }).join(', '); }).join('. ');
    return '<div class="kg-title">' + esc(c.title) + '</div><svg viewBox="0 0 400 222" role="img" aria-label="' + esc(alt) + '">' + DRAW[c.type](c) + '</svg><div class="kg-source">' + esc(c.source) + '</div>';
  };
})();
