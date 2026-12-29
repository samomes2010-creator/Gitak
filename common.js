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

  /* Старые версии Opera TV не поддерживают URLSearchParams. */
  function queryParam(name) {
    if (w.URLSearchParams) return new w.URLSearchParams(w.location.search).get(name);
    var pairs = w.location.search.slice(1).split('&');
    for (var i = 0; i < pairs.length; i++) {
      var parts = pairs[i].split('=');
      if (parts.shift() !== name) continue;
      try { return decodeURIComponent(parts.join('=').replace(/\+/g, ' ')); }
      catch (e) { return null; }
    }
    return null;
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


  /* ---------- Звуки (синтез, без файлов) ---------- */
  var AC = null;
  function effectsOutput() {
    if (w.PartyMusic) return w.PartyMusic.effectsOutput();
    /* На странице игрока нет музыкального движка. */
    if (!AC) {
      var C = w.AudioContext || w.webkitAudioContext;
      if (!C) return null;
      try { AC = new C(); } catch (e) { return null; }
    }
    try { if (AC.state === 'suspended') AC.resume(); } catch (e) { /* ignore */ }
    return AC.destination;
  }
  function tone(freq, t0, dur, type, gain) {
    var out = effectsOutput();
    if (!out) return null;
    var ac = out.context;
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'triangle'; o.frequency.value = freq;
    var a = ac.currentTime + t0, peak = gain || 0.2;
    g.gain.setValueAtTime(0.0001, a);
    g.gain.exponentialRampToValueAtTime(peak, a + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, a + Math.max(0.05, dur));
    o.connect(g); g.connect(out);
    o.start(a); o.stop(a + dur + 0.05);
    return o;
  }
  var N = { C: 261.63, D: 293.66, E: 329.63, F: 349.23, G: 392, A: 440, B: 493.88, C2: 523.25, E2: 659.25, G2: 783.99, C3: 1046.5 };
  var sfx = {
    tick: function () { tone(880, 0, 0.07, 'square', 0.07); },
    go: function () { tone(N.C, 0, 0.12, 'triangle', 0.18); tone(N.G, 0.1, 0.16, 'triangle', 0.18); },
    reveal: function () { tone(N.G, 0, 0.12, 'triangle', 0.2); tone(N.C2, 0.12, 0.25, 'triangle', 0.2); },
    ok: function () { tone(N.C2, 0, 0.12); tone(N.E2, 0.1, 0.12); tone(N.G2, 0.2, 0.3); },
    bad: function () { tone(220, 0, 0.25, 'sawtooth', 0.12); tone(165, 0.2, 0.35, 'sawtooth', 0.12); },
    win: function () {
      [N.C2, N.E2, N.G2, N.C3].forEach(function (f, i) { tone(f, i * 0.14, 0.3, 'triangle', 0.22); });
      tone(N.C3, 0.6, 0.8, 'square', 0.1); tone(N.G2, 0.6, 0.8, 'triangle', 0.15);
    }
  };

  function miniTone(f, d, type, vol, slide, delay) {
    var out = w.PartyMusic && w.PartyMusic.effectsOutput();
    if (!out) return;
    var AC = out.context;
    if (AC.state && AC.state !== 'running') return;
    var t = AC.currentTime + (delay || 0);
    var o = AC.createOscillator();
    var g = AC.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + d + 0.03);
  }

  var miniSfx = {
    tick:   function () { miniTone(520, 0.08, 'square', 0.05); },
    go:     function () { miniTone(660, 0.1, 'square', 0.07); miniTone(990, 0.25, 'square', 0.07, 1, 0.1); },
    dash:   function () { miniTone(260, 0.2, 'sawtooth', 0.06, 2.4); },
    hit:    function () { miniTone(190, 0.16, 'square', 0.1, 0.35); miniTone(90, 0.2, 'sine', 0.18, 0.5); },
    fall:   function () { miniTone(700, 0.6, 'sine', 0.09, 0.18); },
    splash: function () { miniTone(300, 0.25, 'triangle', 0.1, 0.4); },
    win:    function () { [523, 659, 784, 1047].forEach(function (f, i) { miniTone(f, 0.22, 'triangle', 0.1, 1, i * 0.11); }); }
  };
  function miniEffect(name) { if (miniSfx[name]) miniSfx[name](); }

  /* ---------- Мелодии: «темп|нота:длительность ...», аккорд через +, пауза R ---------- */
  var SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function noteFreq(tok) {
    var m = /^([A-G])([#b]?)(\d)$/.exec(tok);
    if (!m) return 0;
    var midi = (parseInt(m[3], 10) + 1) * 12 + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  function parseMelody(spec) {
    var parts = String(spec).split('|');
    var bpm = parseInt(parts[0], 10) || 100;
    var ev = [];
    String(parts[1] || '').trim().split(/\s+/).forEach(function (tk) {
      if (!tk) return;
      var x = tk.split(':'), beats = parseFloat(x[1]) || 1;
      var fr = x[0].toUpperCase() === 'R' ? [] : x[0].split('+').map(noteFreq).filter(Boolean);
      ev.push({ f: fr, b: beats });
    });
    return { bpm: bpm, ev: ev };
  }
  function playMelody(spec) {
    var mel = parseMelody(spec), spb = 60 / mel.bpm, t = 0, osc = [];
    mel.ev.forEach(function (e) {
      var d = e.b * spb;
      e.f.forEach(function (f) { var o = tone(f, 0.05 + t, d * 0.92, 'triangle', e.f.length > 1 ? 0.11 : 0.22); if (o) osc.push(o); });
      t += d;
    });
    return { dur: t, stop: function () { osc.forEach(function (o) { try { o.stop(); } catch (e) { /* ignore */ } }); } };
  }

  /* ---------- Флаги (простая геометрия, SVG 30×20) ---------- */
  function R(x, y, ww, h, c) { return '<rect x="' + x + '" y="' + y + '" width="' + ww + '" height="' + h + '" fill="' + c + '"/>'; }
  function cross(cx, cy, c) { return R(cx - 1.2, cy - 0.35, 2.4, 0.7, c) + R(cx - 0.35, cy - 1.2, 0.7, 2.4, c); }
  var FLAGS = {
    AM: R(0, 0, 30, 6.67, '#D90012') + R(0, 6.67, 30, 6.66, '#0033A0') + R(0, 13.33, 30, 6.67, '#F2A800'),
    FR: R(0, 0, 10, 20, '#0055A4') + R(10, 0, 10, 20, '#fff') + R(20, 0, 10, 20, '#EF4135'),
    IT: R(0, 0, 10, 20, '#009246') + R(10, 0, 10, 20, '#fff') + R(20, 0, 10, 20, '#CE2B37'),
    DE: R(0, 0, 30, 6.67, '#000') + R(0, 6.67, 30, 6.66, '#DD0000') + R(0, 13.33, 30, 6.67, '#FFCE00'),
    IE: R(0, 0, 10, 20, '#169B62') + R(10, 0, 10, 20, '#fff') + R(20, 0, 10, 20, '#FF883E'),
    JP: R(0, 0, 30, 20, '#fff') + '<circle cx="15" cy="10" r="6" fill="#BC002D"/>',
    SE: R(0, 0, 30, 20, '#006AA7') + R(9, 0, 4, 20, '#FECC00') + R(0, 8, 30, 4, '#FECC00'),
    CH: R(0, 0, 30, 20, '#e9e9f4') + R(5, 0, 20, 20, '#DA291C') + R(8.75, 8.125, 12.5, 3.75, '#fff') + R(13.125, 3.75, 3.75, 12.5, '#fff'),
    PL: R(0, 0, 30, 10, '#fff') + R(0, 10, 30, 10, '#DC143C'),
    UA: R(0, 0, 30, 10, '#0057B7') + R(0, 10, 30, 10, '#FFD700'),
    GE: R(0, 0, 30, 20, '#fff') + R(12.5, 0, 5, 20, '#F00') + R(0, 7.5, 30, 5, '#F00') + cross(6.25, 3.75, '#F00') + cross(23.75, 3.75, '#F00') + cross(6.25, 16.25, '#F00') + cross(23.75, 16.25, '#F00'),
    NL: R(0, 0, 30, 6.67, '#AE1C28') + R(0, 6.67, 30, 6.66, '#fff') + R(0, 13.33, 30, 6.67, '#21468B'),
    DK: R(0, 0, 30, 20, '#C8102E') + R(9.5, 0, 3, 20, '#fff') + R(0, 8.5, 30, 3, '#fff'),
    BE: R(0, 0, 10, 20, '#000') + R(10, 0, 10, 20, '#FAE042') + R(20, 0, 10, 20, '#ED2939'),
    AT: R(0, 0, 30, 6.67, '#ED2939') + R(0, 6.67, 30, 6.66, '#fff') + R(0, 13.33, 30, 6.67, '#ED2939')
  };
  function flagSVG(code) {
    if (!FLAGS[code]) return '';
    return '<svg viewBox="0 0 30 20" xmlns="http://www.w3.org/2000/svg">' + FLAGS[code] +
      '<rect x="0.15" y="0.15" width="29.7" height="19.7" fill="none" stroke="#8a8aa8" stroke-width="0.3"/></svg>';
  }

  /* ---------- Картинка/звук к вопросу ---------- */
  function media(m) {
    if (!m) return '';
    if (m.k === 'emoji') return '<div class="mm emo">' + esc(m.v) + '</div>';
    if (m.k === 'flag') return '<div class="mm flag">' + flagSVG(m.v) + '</div>';
    if (m.k === 'melody') return '<div class="mm mel">🎵</div>';
    return '';
  }

  w.GK = { COLORS: COLORS, ACCS: ACCS, darken: darken, esc: esc, queryParam: queryParam, blobHTML: blobHTML,
    sfx: sfx, miniEffect: miniEffect, melody: { play: playMelody, parse: parseMelody }, flag: flagSVG, media: media };
})(window);
