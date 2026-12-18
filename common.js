/* Общие помощники: цвета, аксессуары, персонаж (blob) — используются на экране учителя и на телефоне */
(function (w) {
  'use strict';
  var COLORS = [
    '#ff4d6d', '#ff8c42', '#ffc300', '#a6e22e', '#3ddc84', '#19c7c7',
    '#3a86ff', '#7a6bff', '#b05cff', '#ff6fd8', '#a1704f', '#e9e9f4'
  ];
  var ACCS = [
    { id: 'horns', icon: '😈' }, { id: 'antenna', icon: '📡' }, { id: 'sprout', icon: '🌱' },
    { id: 'crown', icon: '👑' }, { id: 'ears', icon: '🐰' }, { id: 'glasses', icon: '👓' },
    { id: 'bow', icon: '🎀' }, { id: 'hat', icon: '🎩' }, { id: 'cap', icon: '🧢' },
    { id: 'none', icon: '✖️' }
  ];

  function darken(hex) {
    var r = parseInt(hex.substr(1, 2), 16) / 255;
    var g = parseInt(hex.substr(3, 2), 16) / 255;
    var b = parseInt(hex.substr(5, 2), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    var l = (mx + mn) / 2, h = 0, sat = 0, d = mx - mn;
    if (d > 0) {
      sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0));
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    l *= 0.58;
    sat = Math.min(1, sat * 1.08);
    function hue(p, q, t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat;
    var p = 2 * l - q;
    var rr = sat === 0 ? l : hue(p, q, h + 1 / 3);
    var gg = sat === 0 ? l : hue(p, q, h);
    var bb = sat === 0 ? l : hue(p, q, h - 1 / 3);
    function x(v) { var n = Math.round(v * 255).toString(16); return n.length < 2 ? '0' + n : n; }
    return '#' + x(rr) + x(gg) + x(bb);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function blobHTML(p, size) {
    var bl = (Math.random() * 3).toFixed(1) + 's';
    return '' +
      '<div class="blob" style="--c:' + p.color + ';--d:' + (p.dark || darken(p.color)) + ';--bs:' + size + 'px;--bl:' + bl + '">' +
        '<div class="blob-shadow"></div>' +
        '<div class="acc ' + (p.acc || 'none') + '"></div>' +
        '<div class="blob-body">' +
          '<div class="eye l"><i></i></div><div class="eye r"><i></i></div>' +
          '<div class="cheek l"></div><div class="cheek r"></div>' +
          '<div class="mouth"></div>' +
        '</div>' +
        '<div class="foot l"></div><div class="foot r"></div>' +
      '</div>';
  }

  w.GK = { COLORS: COLORS, ACCS: ACCS, darken: darken, esc: esc, blobHTML: blobHTML };
})(window);
