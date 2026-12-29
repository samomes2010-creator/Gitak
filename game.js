/* =====================================================
   PARTY ARENA — game.js
   Движок мини-игр: цикл, ввод (джойстик + кнопка), звук,
   частицы, персонажи, пауза и экран итогов
   ===================================================== */
(function () {
  'use strict';

  var W = 1920, H = 1080;          /* мировые координаты */
  var CW = 1280, CH = 720;         /* реальный размер canvas (легче для слабых ТВ) */
  var SC = CW / W;
  var TAU = Math.PI * 2;
  var INK = '#2b1b6b';
  var FONT = '"Gitak Armenian","Arial Rounded MT Bold","Trebuchet MS","Segoe UI",Roboto,Arial,sans-serif';

  function $(id) { return document.getElementById(id); }

  var body = document.body;
  var layer = $('game-layer');
  var workerPage = !!$('worker-canvas');
  var canvas = workerPage ? $('worker-canvas') : $('game-canvas');
  CW = canvas.width; CH = canvas.height; SC = CW / W;
  function resizeCanvas(width, height) {
    if (!width || !height || (CW === width && CH === height)) return;
    CW = canvas.width = width; CH = canvas.height = height; SC = CW / W;
  }
  var ctx = canvas.getContext('2d');
  var panel = $('game-panel');
  var gpIcon = $('gp-icon');
  var gpTitle = $('gp-title');
  var gpText = $('gp-text');
  var gpMain = $('gp-main');
  var padLabel = $('pad-btn-label');

  var registry = {};
  var S = {
    running: false, paused: false, panel: false, ended: false,
    time: 0, last: 0, raf: 0, game: null, players: [],
    onExit: null, onFinish: null, result: null, shake: 0, s1: false
  };
  var parts = [];
  var keys = {};
  var Pad = { x: 0, y: 0, act: false, edge: false, reset: function () {} };
  var c0 = { x: 0, y: 0, act: false, press: false };
  var c1 = { x: 0, y: 0, act: false, press: false };

  var isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (isTouch) body.classList.add('touch');

  /* ---------- Звук (WebAudio, без файлов) ---------- */
  function tone(f, d, type, vol, slide, delay) {
    var out = window.PartyMusic && PartyMusic.effectsOutput();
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

  var SFX = {
    tick:   function () { tone(520, 0.08, 'square', 0.05); },
    go:     function () { tone(660, 0.1, 'square', 0.07); tone(990, 0.25, 'square', 0.07, 1, 0.1); },
    dash:   function () { tone(260, 0.2, 'sawtooth', 0.06, 2.4); },
    hit:    function () { tone(190, 0.16, 'square', 0.1, 0.35); tone(90, 0.2, 'sine', 0.18, 0.5); },
    fall:   function () { tone(700, 0.6, 'sine', 0.09, 0.18); },
    splash: function () { tone(300, 0.25, 'triangle', 0.1, 0.4); },
    win:    function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.1, 1, i * 0.11); }); }
  };
  function sfx(n) { if (S.worker && S.worker.sound) S.worker.sound(n); else if (SFX[n]) SFX[n](); }

  /* ---------- Экранный джойстик и кнопка ---------- */
  (function initPad() {
    if (workerPage) return;
    var stick = $('pad-stick');
    var base = stick.querySelector('.pad-base');
    var knob = stick.querySelector('.pad-knob');
    var btn = $('pad-btn');
    var sid = null, bid = null;

    function setStick(e) {
      var r = base.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var rad = r.width / 2;
      var dx = e.clientX - cx;
      var dy = e.clientY - cy;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var m = Math.min(len / rad, 1);
      var mag = m < 0.12 ? 0 : (m - 0.12) / 0.88;
      Pad.x = dx / len * mag;
      Pad.y = dy / len * mag;
      var kl = Math.min(len, rad * 0.62);
      knob.style.transform = 'translate(' + (dx / len * kl).toFixed(1) + 'px,' + (dy / len * kl).toFixed(1) + 'px)';
    }
    function endStick(e) {
      if (e.pointerId !== sid) return;
      sid = null;
      Pad.x = 0; Pad.y = 0;
      knob.style.transform = 'translate(0,0)';
    }
    stick.addEventListener('pointerdown', function (e) {
      if (sid !== null) return;
      sid = e.pointerId;
      try { stick.setPointerCapture(sid); } catch (err) {}
      setStick(e);
      e.preventDefault();
    });
    stick.addEventListener('pointermove', function (e) {
      if (e.pointerId === sid) { setStick(e); e.preventDefault(); }
    });
    stick.addEventListener('pointerup', endStick);
    stick.addEventListener('pointercancel', endStick);
    stick.addEventListener('lostpointercapture', endStick);

    function endBtn(e) {
      if (e.pointerId !== bid) return;
      bid = null;
      Pad.act = false;
      btn.classList.remove('down');
    }
    btn.addEventListener('pointerdown', function (e) {
      if (bid !== null) return;
      bid = e.pointerId;
      try { btn.setPointerCapture(bid); } catch (err) {}
      Pad.act = true;
      Pad.edge = true;
      btn.classList.add('down');
      e.preventDefault();
    });
    btn.addEventListener('pointerup', endBtn);
    btn.addEventListener('pointercancel', endBtn);
    btn.addEventListener('lostpointercapture', endBtn);

    Pad.reset = function () {
      sid = null; bid = null;
      Pad.x = 0; Pad.y = 0; Pad.act = false; Pad.edge = false;
      knob.style.transform = 'translate(0,0)';
      btn.classList.remove('down');
    };
  })();

  /* ---------- Клавиатура (для теста и пульта) ---------- */
  var GAME_KEYS = {
    Space: 1, KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, KeyF: 1,
    ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1,
    Enter: 1, NumpadEnter: 1, Slash: 1
  };
  document.addEventListener('keydown', function (e) {
    if (!S.running || S.panel) return;
    if (GAME_KEYS[e.code]) { keys[e.code] = true; e.preventDefault(); }
  });
  document.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { keys = {}; });

  function poll() {
    if (window.PartyNet) PartyNet.poll();
    /* Схема 0: сенсорный джойстик + WASD + Пробел  → первый игрок */
    var kx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    var ky = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
    var x = Pad.x, y = Pad.y;
    if (!x && !y && (kx || ky)) {
      var l = Math.sqrt(kx * kx + ky * ky);
      x = kx / l; y = ky / l;
    }
    var edge = Pad.edge;
    Pad.edge = false;
    var act = Pad.act || edge || !!keys.Space || !!keys.KeyF;
    c0.press = edge || (act && !c0.act);
    c0.act = act; c0.x = x; c0.y = y;

    /* Схема 1: стрелки + Enter → второй игрок (включается при нажатии) */
    kx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
    ky = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
    var l2 = Math.sqrt(kx * kx + ky * ky) || 1;
    var act1 = !!keys.Enter || !!keys.NumpadEnter || !!keys.Slash;
    c1.press = act1 && !c1.act;
    c1.act = act1; c1.x = kx / l2; c1.y = ky / l2;
    if (kx || ky || act1) S.s1 = true;
  }

  /* Управление игроком: объект или null (значит бот) */
  function ctl(i) {
    var pl = S.players && S.players[i];
    var pc = window.PartyNet && pl ? PartyNet.ctl(pl.slot) : undefined;
    if (pc !== undefined) return pc;
    if (i === 0) return c0;
    if (i === 1 && S.s1) return c1;
    return null;
  }

  function releaseInputs() {
    keys = {};
    Pad.reset();
    c0.act = c1.act = false;
  }

  /* ---------- Частицы ---------- */
  function spawn(o) {
    if (parts.length > 240) parts.shift();
    parts.push({
      x: o.x, y: o.y, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, drag: o.drag || 0,
      life: 0, max: o.life || 0.6, size: o.size || 10, grow: o.grow || 0,
      color: o.color || '#fff', shape: o.shape || 'circle',
      rot: o.rot || 0, vr: o.vr || 0, alpha: o.alpha == null ? 1 : o.alpha
    });
  }

  function burst(x, y, n, o) {
    o = o || {};
    var cols = o.colors || ['#fff'];
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU;
      var sp = (o.speed || 300) * (0.4 + Math.random() * 0.6);
      var vy = Math.sin(a) * sp;
      if (o.up) vy = -Math.abs(vy) - 60;
      spawn({
        x: x, y: y, vx: Math.cos(a) * sp, vy: vy,
        g: o.g || 0, drag: o.drag == null ? 2 : o.drag,
        life: (o.life || 0.5) * (0.7 + Math.random() * 0.6),
        size: (o.size || 12) * (0.6 + Math.random() * 0.8),
        shape: o.shape || 'circle', color: cols[i % cols.length],
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14
      });
    }
  }

  function updateParts(dt) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt;
      var k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy *= k;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.size += p.grow * dt;
    }
  }

  function starPath(x, y, r, rot) {
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var rr2 = i % 2 ? r * 0.4 : r;
      var a = rot + i * Math.PI / 4 - Math.PI / 2;
      var px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
  }

  function drawParts() {
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var k = p.life / p.max;
      ctx.globalAlpha = p.alpha * Math.min(1, (1 - k) * 2);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      if (p.shape === 'rect') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        ctx.restore();
      } else if (p.shape === 'star') {
        starPath(p.x, p.y, p.size, p.rot);
        ctx.fill();
      } else if (p.shape === 'ring') {
        ctx.lineWidth = 2 + 8 * (1 - k);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size), 0, TAU);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size), 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Рисование: текст, плашки ---------- */
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, fill, o) {
    o = o || {};
    ctx.save();
    ctx.font = '900 ' + size + 'px ' + FONT;
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    var lw = o.outline == null ? size * 0.16 : o.outline;
    if (o.drop) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = INK;
      ctx.strokeText(str, x, y + o.drop);
      ctx.fillStyle = INK;
      ctx.fillText(str, x, y + o.drop);
    }
    if (lw) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = o.stroke || INK;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function easeOutBack(t) {
    t = Math.max(0, Math.min(1, t));
    var c1_ = 1.70158, c3 = c1_ + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1_ * Math.pow(t - 1, 2);
  }

  function banner(str, x, y, size, fill, age) {
    var s = age < 0.4 ? easeOutBack(age / 0.4) : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.rotate(-0.03);
    text(str, 0, 0, size, fill, { drop: size * 0.07 });
    ctx.restore();
  }

  /* ---------- Персонаж (рисуется на canvas) ---------- */
  function accBack(acc, r, p, t, lw) {
    var s;
    ctx.lineWidth = lw;
    if (acc === 'horns') {
      ctx.fillStyle = '#fff1c9';
      for (s = -1; s <= 1; s += 2) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.3, -r * 1.9);
        ctx.lineTo(s * r * 0.86, -r * 2.45);
        ctx.lineTo(s * r * 0.66, -r * 1.72);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
    } else if (acc === 'antenna') {
      var w = Math.sin(t * 5) * r * 0.07;
      ctx.beginPath(); ctx.moveTo(0, -r * 2.0); ctx.lineTo(w, -r * 2.5); ctx.stroke();
      ctx.fillStyle = '#ffd60a';
      ctx.beginPath(); ctx.arc(w, -r * 2.58, r * 0.17, 0, TAU); ctx.fill(); ctx.stroke();
    } else if (acc === 'sprout') {
      ctx.strokeStyle = INK; ctx.lineWidth = lw * 2;
      ctx.beginPath(); ctx.moveTo(0, -r * 2.0); ctx.lineTo(0, -r * 2.35); ctx.stroke();
      ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(0, -r * 2.0); ctx.lineTo(0, -r * 2.35); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = lw;
      ctx.fillStyle = '#5ddb6e';
      for (s = -1; s <= 1; s += 2) {
        ctx.save();
        ctx.translate(s * r * 0.17, -r * 2.42);
        ctx.rotate(s * 0.5);
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.2, r * 0.1, 0, 0, TAU);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    } else if (acc === 'ears') {
      for (s = -1; s <= 1; s += 2) {
        ctx.save();
        ctx.translate(s * r * 0.55, -r * 2.0);
        ctx.rotate(s * 0.28);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.22, r * 0.44, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff9ab9';
        ctx.beginPath(); ctx.ellipse(0, r * 0.05, r * 0.11, r * 0.28, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
  }

  function accFront(acc, r, lw) {
    var s;
    ctx.lineWidth = lw;
    if (acc === 'crown') {
      ctx.fillStyle = '#ff5d8f';
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 1.88);
      ctx.lineTo(-r * 0.45, -r * 2.35);
      ctx.lineTo(-r * 0.22, -r * 2.12);
      ctx.lineTo(0, -r * 2.55);
      ctx.lineTo(r * 0.22, -r * 2.12);
      ctx.lineTo(r * 0.45, -r * 2.35);
      ctx.lineTo(r * 0.45, -r * 1.88);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, -r * 2.05, r * 0.07, 0, TAU); ctx.fill();
    } else if (acc === 'glasses') {
      ctx.fillStyle = 'rgba(190,235,255,.38)';
      for (s = -1; s <= 1; s += 2) {
        ctx.beginPath(); ctx.arc(s * r * 0.33, -r * 1.22, r * 0.3, 0, TAU);
        ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s * r * 0.62, -r * 1.3); ctx.lineTo(s * r * 0.94, -r * 1.36); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-r * 0.05, -r * 1.24); ctx.lineTo(r * 0.05, -r * 1.24); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = lw * 0.6;
      for (s = -1; s <= 1; s += 2) {
        ctx.beginPath(); ctx.arc(s * r * 0.33, -r * 1.22, r * 0.2, Math.PI * 1.15, Math.PI * 1.4); ctx.stroke();
      }
      ctx.strokeStyle = INK; ctx.lineWidth = lw;
    } else if (acc === 'bow') {
      ctx.save();
      ctx.translate(r * 0.52, -r * 1.92);
      ctx.rotate(0.4);
      ctx.fillStyle = '#ff5d8f';
      for (s = -1; s <= 1; s += 2) {
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(s * r * 0.44, -r * 0.25); ctx.lineTo(s * r * 0.44, r * 0.25);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#ff3d77';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (acc === 'hat') {
      ctx.fillStyle = '#35285f';
      ctx.beginPath(); ctx.ellipse(0, -r * 2.0, r * 0.66, r * 0.15, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 2.0);
      ctx.lineTo(-r * 0.34, -r * 2.68);
      ctx.quadraticCurveTo(0, -r * 2.78, r * 0.34, -r * 2.68);
      ctx.lineTo(r * 0.38, -r * 2.0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff5d8f';
      ctx.beginPath();
      ctx.moveTo(-r * 0.375, -r * 2.03); ctx.lineTo(-r * 0.365, -r * 2.24);
      ctx.lineTo(r * 0.365, -r * 2.24); ctx.lineTo(r * 0.375, -r * 2.03);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (acc === 'cap') {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(0, -r * 1.8, r * 0.7, r * 0.62, 0, Math.PI, TAU); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath(); ctx.arc(0, -r * 2.42, r * 0.07, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(r * 0.62, -r * 1.78, r * 0.55, r * 0.13, 0.08, 0, TAU);
      ctx.fill(); ctx.stroke();
    }
  }

  function drawBlob(x, y, r, p, o) {
    o = o || {};
    var z = o.z || 0, sx = o.sx || 1, sy = o.sy || 1;
    var look = o.look || 0, mood = o.mood || 'idle';
    var lw = r * 0.09, t = S.time, s, ex;

    ctx.save();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;

    if (!o.noShadow) {
      var ss = Math.max(0.4, 1 - z / 240);
      ctx.fillStyle = 'rgba(0,0,0,.26)';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.08, r * ss, r * 0.4 * ss, 0, 0, TAU);
      ctx.fill();
    }

    ctx.translate(x, y - z);
    if (o.tilt) ctx.rotate(o.tilt);
    ctx.scale(sx, sy);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;

    /* ноги */
    ctx.fillStyle = p.dark;
    for (s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      ctx.ellipse(s * r * 0.42, -r * 0.06, r * 0.3, r * 0.17, 0, 0, TAU);
      ctx.fill(); ctx.stroke();
    }

    accBack(p.acc, r, p, t, lw);

    /* тело */
    var gr = ctx.createRadialGradient(-r * 0.3, -r * 1.5, r * 0.1, 0, -r, r * 1.25);
    gr.addColorStop(0, p.color);
    gr.addColorStop(1, p.dark);
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.ellipse(0, -r, r * 0.99, r * 1.05, 0, 0, TAU);
    ctx.fill(); ctx.stroke();

    /* блик */
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, -r * 1.55, r * 0.17, r * 0.1, -0.6, 0, TAU);
    ctx.fill();

    /* глаза */
    var blink = ((t * 0.9 + (p.i || 0) * 1.7) % 4) < 0.1;
    var ey = -r * 1.22;
    for (s = -1; s <= 1; s += 2) {
      ex = s * r * 0.34;
      if (mood === 'happy') {
        ctx.beginPath();
        ctx.arc(ex, ey + r * 0.06, r * 0.17, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else if (blink) {
        ctx.beginPath();
        ctx.moveTo(ex - r * 0.17, ey); ctx.lineTo(ex + r * 0.17, ey);
        ctx.stroke();
      } else {
        var big = mood === 'ooh' ? 1.12 : 1;
        ctx.fillStyle = '#fff';
        ctx.lineWidth = lw * 0.6;
        ctx.beginPath(); ctx.ellipse(ex, ey, r * 0.25 * big, r * 0.31 * big, 0, 0, TAU); ctx.fill(); ctx.stroke();
        var px = ex + Math.cos(look) * r * 0.08, py = ey + Math.sin(look) * r * 0.1;
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.ellipse(px, py, r * 0.12, r * 0.15, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(px - r * 0.03, py - r * 0.05, r * 0.04, 0, TAU); ctx.fill();
        ctx.lineWidth = lw;
      }
    }

    /* щёки */
    ctx.fillStyle = 'rgba(255,90,125,.5)';
    for (s = -1; s <= 1; s += 2) {
      ctx.beginPath(); ctx.ellipse(s * r * 0.64, -r * 0.92, r * 0.12, r * 0.07, 0, 0, TAU); ctx.fill();
    }

    /* рот */
    if (mood === 'ooh') {
      ctx.fillStyle = '#7a1230';
      ctx.lineWidth = lw * 0.7;
      ctx.beginPath(); ctx.ellipse(0, -r * 0.76, r * 0.1, r * 0.14, 0, 0, TAU); ctx.fill(); ctx.stroke();
    } else if (mood === 'happy') {
      ctx.fillStyle = '#7a1230';
      ctx.lineWidth = lw * 0.7;
      ctx.beginPath(); ctx.arc(0, -r * 0.86, r * 0.2, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.lineWidth = lw * 0.65;
      ctx.beginPath(); ctx.arc(0, -r * 0.88, r * 0.15, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    }

    ctx.lineWidth = lw;
    accFront(p.acc, r, lw);
    ctx.restore();
  }

  /* ---------- Панель паузы / итогов ---------- */
  function openPanel(mode, o) {
    S.panel = true;
    panel.setAttribute('data-mode', mode);
    gpIcon.textContent = o.icon || '⏸️';
    gpTitle.textContent = o.title || '';
    gpText.textContent = o.text || '';
    if (mode === 'pause') {
      gpMain.textContent = 'ՇԱՐՈՒՆԱԿԵԼ';
      gpMain.setAttribute('data-gp', 'resume');
    } else if (S.onFinish) {
      gpMain.textContent = 'ԱՌԱՋ ▶';
      gpMain.setAttribute('data-gp', 'next');
    } else {
      gpMain.textContent = 'ԿՐԿԻՆ';
      gpMain.setAttribute('data-gp', 'rematch');
    }
    panel.classList.add('open');
    body.classList.add('panel');
    releaseInputs();
    setTimeout(function () { try { gpMain.focus({ preventScroll: true }); } catch (e) {} }, 80);
  }

  function closePanel() {
    S.panel = false;
    panel.classList.remove('open');
    body.classList.remove('panel');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function pause() {
    if (!S.running || S.panel || S.ended) return;
    S.paused = true;
    if (window.PartyMusic) PartyMusic.duck(true);
    openPanel('pause', { icon: '⏸️', title: 'ԴԱԴԱՐ', text: 'Խաղը դադարեցված է' });
  }

  function resume() {
    if (window.PartyMusic) PartyMusic.duck(false);
    closePanel();
    S.paused = false;
    S.last = performance.now();
  }

  function togglePause() {
    if (!S.running || S.ended) return;
    if (S.paused) resume(); else pause();
  }

  function rematch() {
    closePanel();
    S.ended = false;
    S.paused = false;
    if (window.PartyMusic) PartyMusic.play('game:' + S.gameId);
    parts.length = 0;
    S.s1 = S.s1;
    S.game.init(S.players);
    S.last = performance.now();
  }

  /* Результат для турнира: ranking — индексы игроков (p.i) от лучшего к худшему,
     places — место каждого (1 = победитель, при ничьей места равны) */
  function normalizeResult(o) {
    var ranking = (o && o.ranking) ? o.ranking.slice() : [];
    var places = (o && o.places && o.places.length === ranking.length) ? o.places.slice() : null;
    if (!places) places = ranking.map(function (v, k) { return k + 1; });
    return { ranking: ranking, places: places };
  }

  /* Сортировка по очкам v (больше = лучше), равные очки делят место */
  function rankBy(items) {
    var a = items.map(function (it, k) { return { i: it.i, v: it.v, k: k }; });
    a.sort(function (x, y) { return (y.v - x.v) || (x.k - y.k); });
    var ranking = [], places = [], pl = 1;
    a.forEach(function (it, k) {
      if (k > 0 && it.v !== a[k - 1].v) pl = k + 1;
      ranking.push(it.i); places.push(pl);
    });
    return { ranking: ranking, places: places };
  }

  /* Команды: все победители — 1-е место, проигравшие — последнее (очков не получают) */
  function rankTeams(win, lose) {
    var n = win.length + lose.length;
    return {
      ranking: win.concat(lose),
      places: win.map(function () { return 1; }).concat(lose.map(function () { return n; }))
    };
  }

  function finish(o) {
    if (S.ended) return;
    S.ended = true;
    S.result = normalizeResult(o);
    if (S.worker) return;
    if (window.PartyMusic) PartyMusic.jingle();
    openPanel('end', o);
  }

  function next() {
    var cb = S.onFinish, res = S.result;
    stop();
    if (cb) cb(res);
  }

  function stop() {
    if (window.PartyMusic) PartyMusic.duck(false);
    S.running = false;
    cancelAnimationFrame(S.raf);
    if (!workerPage) {
      layer.classList.remove('open');
      panel.classList.remove('open');
      body.classList.remove('playing');
      body.classList.remove('panel');
    }
    S.panel = false; S.paused = false; S.ended = false;
    parts.length = 0;
    releaseInputs();
    S.game = null; S.worker = null;
  }

  function exit(where) {
    var cb = S.onExit;
    stop();
    if (cb) cb(where);
  }

  if (panel) panel.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-gp]') : e.target;
    if (!b) return;
    var a = b.getAttribute('data-gp');
    if (a === 'resume') resume();
    else if (a === 'rematch') rematch();
    else if (a === 'next') next();
    else if (a === 'lobby') exit('lobby');
    else if (a === 'games') exit('games');
  });

  if (!workerPage) $('game-pause').addEventListener('click', togglePause);

  document.addEventListener('visibilitychange', function () {
    if (!workerPage && document.hidden) pause();
  });

  /* ---------- Главный цикл ---------- */
  function frame() {
    if (!S.running) return;
    S.raf = requestAnimationFrame(frame);
    var now = performance.now();
    var dt = Math.min(0.12, (now - S.last) / 1000);
    S.last = now;
    if (dt <= 0) dt = 0.016;

    if (!S.paused) {
      var steps = Math.max(1, Math.ceil(dt / 0.033)), step = dt / steps;
      for (var i = 0; i < steps && !S.ended; i++) {
        poll();
        S.time += step;
        E.time = S.time;
        S.game.update(step);
        updateParts(step);
        if (S.shake > 0) S.shake = Math.max(0, S.shake - step * 40);
      }
    }
    if (S.worker) {
      // Physics stays on the phone; render/encode at a capped frame rate.
      var interval = S.worker.interval ? S.worker.interval() : 80;
      if (S.ended || now - S.lastRender >= (S.paused ? 500 : interval - 2)) {
        S.lastRender = now;
        var size = S.worker.size && S.worker.size();
        if (size) resizeCanvas(size.width, size.height);
        render();
        S.worker.frame(canvas);
      }
      if (S.ended) {
        var worker = S.worker, result = S.result;
        stop();
        worker.done(result);
      }
    } else if (now - S.lastRender >= (S.renderInterval - 2)) {
      S.lastRender = now;
      render();
    }
  }

  function render() {
    ctx.setTransform(SC, 0, 0, SC, 0, 0);
    if (S.shake > 0.3) {
      var s = Math.min(S.shake, 16);
      ctx.translate((Math.random() * 2 - 1) * s, (Math.random() * 2 - 1) * s);
    }
    S.game.render();
  }

  /* ---------- API для мини-игр ---------- */
  var E = {
    W: W, H: H, TAU: TAU, INK: INK, ctx: ctx, time: 0,
    ctl: ctl, sfx: sfx, spawn: spawn, burst: burst,
    shake: function (a) { S.shake = Math.max(S.shake, a); },
    drawParticles: drawParts,
    drawBlob: drawBlob,
    text: text, banner: banner, rr: rr, star: starPath,
    finish: finish,
    rankBy: rankBy,
    rankTeams: rankTeams
  };

  function start(cfg) {
    var factory = registry[cfg.gameId];
    if (!factory) return false;
    if (S.running) stop();

    S.players = cfg.players.map(function (p, i) {
      return { i: i, slot: p.slot, name: p.name, color: p.color, dark: p.dark, acc: p.acc };
    });
    S.worker = cfg.worker || null;
    if (cfg.screen) resizeCanvas(cfg.screen.width, cfg.screen.height);
    S.renderInterval = cfg.screen && cfg.screen.fps ? 1000 / cfg.screen.fps : 1000 / 30;
    S.lastRender = -1000;
    S.onExit = cfg.onExit;
    S.gameId = cfg.gameId;
    if (window.PartyMusic) PartyMusic.play('game:' + cfg.gameId);
    S.onFinish = cfg.onFinish || null;
    S.result = null;
    S.s1 = false; S.time = 0; E.time = 0;
    S.paused = false; S.ended = false; S.panel = false; S.shake = 0;
    parts.length = 0;
    releaseInputs();

    S.game = factory(E);
    if (padLabel) padLabel.textContent = S.game.actionLabel || 'ՍԵՂՄԻՐ';
    S.game.init(S.players);

    S.running = true;
    if (!workerPage) {
      layer.classList.add('open');
      body.classList.add('playing');
      body.classList.remove('panel');
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    }

    S.last = performance.now();
    S.raf = requestAnimationFrame(frame);
    return true;
  }

  window.PartyGame = {
    register: function (id, factory) { registry[id] = factory; },
    has: function (id) { return !!registry[id]; },
    start: start,
    stop: stop,
    active: function () { return S.running; },
    panelOpen: function () { return S.panel; },
    togglePause: togglePause,
    actionLabel: function () { return S.game && S.game.actionLabel; },
    workerPause: function (on) { if (S.worker) { S.paused = !!on; S.last = performance.now(); } },
    playEffect: sfx
  };
})();
