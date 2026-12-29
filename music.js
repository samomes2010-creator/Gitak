/* =====================================================
   PARTY ARENA — music.js
   Фоновая музыка на Web Audio (без файлов): секвенсор с басом,
   арпеджио, мелодией и ударными. Общий выход для музыки и эффектов.
   API: PartyMusic.play(name|null), jingle(), duck(bool), toggleMute(), effectsOutput()
   ===================================================== */
(function () {
  'use strict';

  var KEY = 'partyArena.music.v1';
  var LEVELS = [1, 0.5, 0];
  var ICONS = ['🔊', '🔉', '🔇'];
  var MASTER = 0.5;       /* общая громкость музыки */
  var DUCK = 0.28;        /* приглушение на паузе */

  var MAJOR = [0, 2, 4, 5, 7, 9, 11];
  var MINOR = [0, 2, 3, 5, 7, 8, 10];
  var TONES = [0, 2, 4, 7];   /* тоны аккорда для арпеджио */

  /* Какая мелодия играет в какой игре */
  var GAME_TRACK = {
    sumo: 'action', bomb: 'action', last: 'action',
    racing: 'race',
    hockey: 'sport', football: 'sport',
    coins: 'fun', platforms: 'fun'
  };

  /* Шаблоны: 16 шагов (шестнадцатых) на такт. '.' — пауза.
     bass: r — корень, f — квинта, o — октава вверх.
     arp: цифры — тон аккорда (0..3).
     lead: по такту на строку, числа — ступени лада (0 = тоника, 7 = октава вверх). */
  var TRACKS = {
    menu: {
      bpm: 112, root: 60, scale: MAJOR, prog: [0, 5, 3, 4],
      bass: 'r..r..f.o..r..f.', bassWave: 'triangle', bassVol: 0.2,
      arp: '0.1.2.3.2.1.2.1.', arpWave: 'triangle', arpVol: 0.05,
      leadWave: 'triangle', leadVol: 0.11, leadLen: 2,
      lead: [
        '4 . . 4 5 . 4 . 2 . . . 0 . 2 .',
        '2 . . 2 4 . 2 . 0 . . . -2 . 0 .',
        '3 . . 3 5 . 3 . 7 . . . 5 . 3 .',
        '4 . . 4 2 . 1 . 4 . . . 1 . 2 .'
      ],
      kick: 'x.......x.......', snare: '........x.......', hat: '..x...x...x...x.'
    },
    table: {
      bpm: 100, root: 62, scale: MAJOR, prog: [0, 3, 4, 0],
      bass: 'r.......f.......', bassWave: 'triangle', bassVol: 0.2,
      arp: '0.1.2.3.2.1.2.1.', arpWave: 'triangle', arpVol: 0.05,
      leadWave: 'triangle', leadVol: 0.1, leadLen: 3,
      lead: [
        '4 . . . 2 . . . 0 . . . 2 . 4 .',
        '5 . . . 3 . . . 5 . . . 7 . 5 .',
        '6 . . . 4 . . . 6 . . . 8 . 6 .',
        '7 . . . . . 4 . 2 . . . 0 . . .'
      ],
      kick: 'x.......x.......', snare: '........x.......', hat: '..x...x...x...x.'
    },
    action: {
      bpm: 142, root: 57, scale: MINOR, prog: [0, 5, 2, 6],
      bass: 'r.rrr.r.r.rrr.o.', bassWave: 'sawtooth', bassVol: 0.1,
      arp: null,
      leadWave: 'square', leadVol: 0.05, leadLen: 1.2,
      lead: [
        '7 . 7 . 9 . 7 . 4 . 4 . 6 . 4 .',
        '9 . 9 . 12 . 9 . 7 . 7 . 5 . 7 .',
        '9 . 9 . 11 . 9 . 6 . 6 . 4 . 6 .',
        '8 . 8 . 10 . 8 . 6 . 4 . 6 . 8 .'
      ],
      kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.'
    },
    race: {
      bpm: 166, root: 52, scale: MINOR, prog: [0, 0, 5, 6],
      bass: 'rorororororororo', bassWave: 'sawtooth', bassVol: 0.09,
      arp: '0.1.2.3.2.1.2.1.', arpWave: 'square', arpVol: 0.025,
      leadWave: 'square', leadVol: 0.05, leadLen: 1.2,
      lead: [
        '7 . 9 . 11 . 9 . 7 . 4 . 7 . 9 .',
        '11 . 9 . 7 . 9 . 11 . 14 . 11 . 9 .',
        '12 . 14 . 12 . 9 . 7 . 9 . 12 . 9 .',
        '13 . 13 . 15 . 13 . 10 . 8 . 10 . 13 .'
      ],
      kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx'
    },
    sport: {
      bpm: 124, root: 55, scale: MAJOR, prog: [0, 3, 4, 0],
      bass: 'r...r...f...r...', bassWave: 'triangle', bassVol: 0.22,
      arp: '0.1.2.1.0.1.2.1.', arpWave: 'triangle', arpVol: 0.045,
      leadWave: 'square', leadVol: 0.05, leadLen: 2,
      lead: [
        '4 . . 4 4 . 5 . 4 . . . 2 . . .',
        '5 . . 5 5 . 7 . 5 . . . 3 . . .',
        '6 . . 6 6 . 8 . 6 . . . 4 . . .',
        '7 . . 7 5 . 4 . 7 . . . . . . .'
      ],
      kick: 'x.x.....x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.'
    },
    fun: {
      bpm: 128, root: 53, scale: MAJOR, prog: [0, 4, 5, 3],
      bass: 'r...f...r...f...', bassWave: 'triangle', bassVol: 0.22,
      arp: '..1...2...1...3.', arpWave: 'triangle', arpVol: 0.06,
      leadWave: 'square', leadVol: 0.04, leadLen: 1,
      lead: [
        '7 . 4 . 2 . 4 . 7 . 4 . 2 . 4 .',
        '8 . 6 . 4 . 6 . 8 . 6 . 4 . 6 .',
        '9 . 7 . 5 . 7 . 9 . 7 . 5 . 7 .',
        '7 . 5 . 3 . 5 . 7 . 5 . 3 . 5 .'
      ],
      kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.'
    }
  };

  /* разбор строк мелодии один раз */
  Object.keys(TRACKS).forEach(function (k) {
    var t = TRACKS[k];
    t.leadSteps = [];
    t.lead.forEach(function (bar) {
      bar.split(' ').forEach(function (tok) { t.leadSteps.push(tok === '.' ? null : parseInt(tok, 10)); });
    });
  });

  /* ---------- Состояние ---------- */
  var lvl = 0, lastAudible = 0;
  try {
    var sv = parseInt(localStorage.getItem(KEY), 10);
    if (sv >= 0 && sv < LEVELS.length) lvl = sv;
    if (lvl === 1 || (lvl === 2 && localStorage.getItem(KEY + '.audible') === '1')) lastAudible = 1;
  } catch (e) { /* хранилище недоступно */ }

  var AC = null, master = null, output = null;
  var want = null;       /* какая мелодия должна играть */
  var cur = null;        /* играющий экземпляр */
  var timer = null;
  var ducked = false;

  function trackName(name) {
    if (!name) return null;
    if (name.indexOf('game:') === 0) return GAME_TRACK[name.slice(5)] || 'fun';
    return TRACKS[name] ? name : null;
  }

  function midi(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function degMidi(t, d) {
    var n = t.scale.length;
    var oct = Math.floor(d / n);
    var idx = ((d % n) + n) % n;
    return t.root + t.scale[idx] + 12 * oct;
  }

  function target() { return MASTER * (ducked ? DUCK : 1); }

  function buildChain(c, dest) {
    var m = c.createGain();
    if (!c.createDynamicsCompressor) { m.connect(dest); return m; }
    var comp = c.createDynamicsCompressor();
    m.connect(comp); comp.connect(dest);
    return m;
  }

  function getCtx() {
    if (!AC) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { AC = new C(); } catch (e) { AC = null; return null; }
      /* Единственный выход на динамики, включая уже запланированные звуки. */
      output = AC.createGain();
      output.gain.value = LEVELS[lvl];
      output.connect(AC.destination);
      master = buildChain(AC, output);
      master.gain.value = target();
    }
    return AC;
  }

  function effectsOutput() {
    return lvl !== 2 && getCtx() ? output : null;
  }

  /* ---------- Голоса ---------- */
  function tone(inst, f, t, d, type, v) {
    var c = inst.c;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(inst.out);
    o.start(t); o.stop(t + d + 0.05);
  }

  function noise(inst, t, d, ftype, freq, v) {
    var c = inst.c;
    var s = c.createBufferSource();
    s.buffer = inst.noise;
    var f = c.createBiquadFilter();
    f.type = ftype; f.frequency.value = freq; f.Q.value = 0.8;
    var g = c.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(inst.out);
    s.start(t, Math.random() * 0.5, d + 0.05);
  }

  function kick(inst, t) {
    var c = inst.c;
    var o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); g.connect(inst.out);
    o.start(t); o.stop(t + 0.25);
  }

  /* ---------- Секвенсор ---------- */
  function stepAt(inst, step, t) {
    var T = inst.t;
    var s16 = step % 16;
    var bar = Math.floor(step / 16);
    var root = T.prog[bar % T.prog.length];
    var spb = inst.spb;

    if (T.kick.charAt(s16) === 'x') kick(inst, t);
    if (T.snare.charAt(s16) === 'x') { noise(inst, t, 0.13, 'bandpass', 1800, 0.22); tone(inst, 190, t, 0.08, 'triangle', 0.12); }
    if (T.hat.charAt(s16) === 'x') noise(inst, t, 0.04, 'highpass', 7500, 0.07);

    var b = T.bass.charAt(s16);
    if (b !== '.') {
      var bd = b === 'r' ? root - 7 : b === 'f' ? root - 3 : root;
      tone(inst, midi(degMidi(T, bd)), t, spb * 1.8, T.bassWave, T.bassVol);
    }

    if (T.arp) {
      var a = T.arp.charAt(s16);
      if (a !== '.') tone(inst, midi(degMidi(T, root + TONES[+a])), t, spb * 1.6, T.arpWave, T.arpVol);
    }

    var ld = T.leadSteps[step % T.leadSteps.length];
    if (ld !== null && ld !== undefined) {
      tone(inst, midi(degMidi(T, ld)), t, spb * T.leadLen * 0.92, T.leadWave, T.leadVol);
    }
  }

  function fill(inst, until) {
    while (inst.next < until) {
      stepAt(inst, inst.step, inst.next);
      inst.next += inst.spb;
      inst.step++;
    }
  }

  function makeInst(c, name, dest, t0) {
    var T = TRACKS[name];
    var out = c.createGain();
    out.connect(dest);
    var nb = c.createBuffer(1, c.sampleRate, c.sampleRate);
    var d = nb.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return { c: c, name: name, t: T, out: out, noise: nb, spb: 60 / T.bpm / 4, next: t0, step: 0 };
  }

  function tick() {
    if (!cur || !AC) return;
    fill(cur, AC.currentTime + 0.3);
  }

  function fadeOut(inst, sec) {
    var t = AC.currentTime;
    inst.out.gain.cancelScheduledValues(t);
    inst.out.gain.setValueAtTime(inst.out.gain.value, t);
    inst.out.gain.linearRampToValueAtTime(0, t + sec);
    setTimeout(function () { try { inst.out.disconnect(); } catch (e) {} }, sec * 1000 + 400);
  }

  function begin(name) {
    var c = getCtx();
    if (!c || c.state !== 'running') return;
    if (cur && cur.name === name) return;
    if (cur) { fadeOut(cur, 0.5); cur = null; }
    if (!name) { if (timer) { clearInterval(timer); timer = null; } return; }
    var inst = makeInst(c, name, master, c.currentTime + 0.1);
    inst.out.gain.setValueAtTime(0, c.currentTime);
    inst.out.gain.linearRampToValueAtTime(1, c.currentTime + 0.6);
    cur = inst;
    if (!timer) timer = setInterval(tick, 40);
    tick();
  }

  function sync() { begin(lvl === 2 ? null : trackName(want)); }

  /* ---------- Публичное API ---------- */
  function play(name) {
    want = name || null;
    var c = AC;
    if (c && c.state === 'running') sync();
    else if (!name && cur) { /* ничего не играет */ }
  }

  function jingle() {
    var c = AC;
    if (!c || c.state !== 'running') return;
    want = null; sync();
    if (lvl === 2) return;
    var dest = master;
    var inst = makeInst(c, 'menu', dest, c.currentTime);
    var t = c.currentTime + 0.05, T = TRACKS.menu;
    inst.out.gain.value = 1;
    [0, 2, 4, 7].forEach(function (d, i) { tone(inst, midi(degMidi(T, d + 7)), t + i * 0.11, 0.3, 'square', 0.07); });
    [0, 2, 4, 7].forEach(function (d) { tone(inst, midi(degMidi(T, d + 7)), t + 0.6, 1.1, 'triangle', 0.12); });
    tone(inst, midi(degMidi(T, 0)), t + 0.6, 1.1, 'triangle', 0.18);
    setTimeout(function () { try { inst.out.disconnect(); } catch (e) {} }, 2500);
  }

  function duck(on) {
    ducked = !!on;
    if (master && AC) master.gain.setTargetAtTime(target(), AC.currentTime, 0.08);
  }

  function refreshUI() {
    var bs = document.querySelectorAll('[data-music]');
    for (var j = 0; j < bs.length; j++) {
      bs[j].setAttribute('aria-pressed', String(lvl === 2));
      bs[j].title = lvl === 2 ? 'Միացնել ձայնը' : 'Անջատել ձայնը';
    }
  }

  function setLevel(level) {
    lvl = level;
    if (lvl !== 2) lastAudible = lvl;
    if (output) output.gain.value = LEVELS[lvl];
    try {
      localStorage.setItem(KEY, String(lvl));
      if (lvl === 2) localStorage.setItem(KEY + '.audible', String(lastAudible));
    } catch (e) { /* Хранилище может быть отключено. */ }
    refreshUI();
    if (AC && AC.state === 'running') sync();
    return lvl;
  }

  function cycle() { return setLevel((lvl + 1) % LEVELS.length); }
  function toggleMute() { return setLevel(lvl === 2 ? lastAudible : 2); }

  function bindControls() {
    /* Иконки не зависят от поддержки эмодзи на телевизоре. */
    var icon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
      '<path fill="currentColor" stroke="none" d="M2 8h4l6-5v18l-6-5H2z"/>' +
      '<path class="sound-on" d="M15 8a6 6 0 0 1 0 8M18 4a11 11 0 0 1 0 16"/>' +
      '<path class="sound-off" d="M16 9l6 6m0-6-6 6"/></svg>';
    var buttons = document.querySelectorAll('[data-music]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].innerHTML = icon;
      buttons[i].addEventListener('click', toggleMute);
    }
    refreshUI();
  }

  /* Первый жест пользователя разрешает звук */
  function unlock() {
    if (lvl === 2) return;
    var c = getCtx();
    if (!c) return;
    if (c.state === 'suspended' && c.resume) {
      var p = c.resume();
      if (p && p.then) p.then(sync, function () { /* Повторим при следующем жесте. */ });
      else setTimeout(sync, 50);
    } else sync();
  }
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach(function (ev) {
    document.addEventListener(ev, unlock, { passive: true });
  });

  document.addEventListener('visibilitychange', function () {
    if (!AC) return;
    if (document.hidden) { if (AC.state === 'running' && AC.suspend) AC.suspend(); }
    else if (AC.state === 'suspended') unlock();
  });

  /* Для тестов: отрисовать мелодию офлайн и вернуть сэмплы */
  function renderOffline(name, seconds) {
    var OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var c = new OC(1, Math.floor(44100 * seconds), 44100);
    var m = buildChain(c, c.destination);
    m.gain.value = MASTER;
    var inst = makeInst(c, name, m, 0);
    fill(inst, seconds);
    return c.startRendering().then(function (b) { return b.getChannelData(0); });
  }

  window.PartyMusic = {
    play: play,
    jingle: jingle,
    duck: duck,
    toggleMute: toggleMute,
    effectsOutput: effectsOutput,
    cycle: cycle,
    level: function () { return lvl; },
    icon: function () { return ICONS[lvl]; },
    refreshUI: refreshUI,
    tracks: function () { return Object.keys(TRACKS); },
    _render: renderOffline
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindControls);
  else bindControls();
})();
