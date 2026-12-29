/* =====================================================
   PARTY ARENA — racing.js
   Мини-игра RACING: 4 круга по весёлой трассе.
   Джойстик — руль (куда тянешь, туда едешь, газ сам),
   кнопка — НИТРО (1 с, перезарядка 4 с).
   Жёлтые плиты на трассе тоже дают ускорение.
   2–5 гонщиков, пустые места занимают боты.
   ===================================================== */
(function () {
  'use strict';
  if (!window.PartyGame) return;

  window.PartyGame.register('racing', function (E) {
    var ctx = E.ctx, W = E.W, H = E.H, TAU = E.TAU, INK = E.INK;
    var SC = 1280 / 1920;

    /* ---------- Константы ---------- */
    var LAPS = 4;
    var N = 520;                 /* точек на осевой линии */
    var TW = 176, HALF = TW / 2; /* ширина трассы */
    var BAR = 105;               /* трава за обочиной до невидимого борта */
    var CAR_R = 30;
    var VMAX = 430, BOOST_V = 660, ACCEL = 520, BRAKE = 800;
    var TURN = 3.6, GRIP = 5.5;
    var BOOST_T = 1.0, BOOST_CD = 4.0, PAD_T = 0.9;
    var END_WAIT = 5;            /* сколько ждём остальных после первого финиша */
    var CONF = ['#ff4d6d', '#ffb703', '#3ddc84', '#3a86ff', '#b05cff', '#fff'];

    var CTRL = [
      [340, 330], [700, 230], [960, 400], [1240, 250], [1540, 250], [1790, 450],
      [1750, 740], [1450, 950], [1110, 790], [780, 950], [430, 920], [220, 740], [250, 520]
    ];

    /* ---------- Трасса: сплайн → равномерные точки ---------- */
    var P = [], TA = [], NX = [], NY = [];
    var PADS = [Math.floor(N * 0.16), Math.floor(N * 0.40), Math.floor(N * 0.63), Math.floor(N * 0.85)];

    (function buildTrack() {
      var D = [], n = CTRL.length, i, s, k;
      function cr(p0, p1, p2, p3, t) {
        var t2 = t * t, t3 = t2 * t;
        return [0, 1].map(function (c) {
          return 0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3);
        });
      }
      for (i = 0; i < n; i++) {
        for (s = 0; s < 60; s++) {
          D.push(cr(CTRL[(i + n - 1) % n], CTRL[i], CTRL[(i + 1) % n], CTRL[(i + 2) % n], s / 60));
        }
      }
      var cum = [0], m = D.length;
      for (i = 1; i <= m; i++) {
        var a = D[i - 1], b = D[i % m];
        cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
      }
      var L = cum[m], j = 0;
      for (i = 0; i < N; i++) {
        var d = i / N * L;
        while (cum[j + 1] < d) j++;
        var p = D[j], q = D[(j + 1) % m];
        var f = (d - cum[j]) / (cum[j + 1] - cum[j] || 1);
        P.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
      }
      for (i = 0; i < N; i++) {
        var p0 = P[(i + N - 2) % N], p1 = P[(i + 2) % N];
        var ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        TA.push(ang);
        NX.push(-Math.sin(ang));
        NY.push(Math.cos(ang));
      }
    })();

    function wrap(a) {
      while (a > Math.PI) a -= TAU;
      while (a < -Math.PI) a += TAU;
      return a;
    }
    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

    /* ---------- Фон (один раз, в offscreen canvas) ---------- */
    var bg = document.createElement('canvas');
    bg.width = 1280; bg.height = 720;
    buildBG();

    function trackPath(c) {
      c.beginPath();
      c.moveTo(P[0][0], P[0][1]);
      for (var i = 1; i < N; i++) c.lineTo(P[i][0], P[i][1]);
      c.closePath();
    }

    function buildBG() {
      var c = bg.getContext('2d');
      c.scale(SC, SC);
      var i, k;

      var g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#5fcf6a');
      g.addColorStop(1, '#3da855');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);

      /* травяные пятна */
      for (i = 0; i < 70; i++) {
        c.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,60,20,.07)';
        c.beginPath();
        c.ellipse(Math.random() * W, Math.random() * H, 60 + Math.random() * 120, 30 + Math.random() * 60, Math.random() * 3, 0, TAU);
        c.fill();
      }

      c.lineJoin = 'round';
      c.lineCap = 'butt';

      /* тень, обводка, бордюр */
      c.save();
      c.translate(0, 14);
      trackPath(c);
      c.strokeStyle = 'rgba(0,50,20,.3)';
      c.lineWidth = TW + 50;
      c.stroke();
      c.restore();

      trackPath(c);
      c.strokeStyle = INK;
      c.lineWidth = TW + 48;
      c.stroke();

      trackPath(c);
      c.strokeStyle = '#ffffff';
      c.lineWidth = TW + 34;
      c.stroke();

      trackPath(c);
      c.setLineDash([36, 36]);
      c.strokeStyle = '#ff4d6d';
      c.lineWidth = TW + 34;
      c.stroke();
      c.setLineDash([]);

      /* асфальт */
      trackPath(c);
      c.strokeStyle = '#4b4a63';
      c.lineWidth = TW;
      c.stroke();
      trackPath(c);
      c.strokeStyle = 'rgba(255,255,255,.05)';
      c.lineWidth = TW - 36;
      c.stroke();

      /* осевая */
      trackPath(c);
      c.setLineDash([40, 44]);
      c.strokeStyle = 'rgba(255,255,255,.45)';
      c.lineWidth = 7;
      c.stroke();
      c.setLineDash([]);

      /* стартовая линия */
      c.save();
      c.translate(P[0][0], P[0][1]);
      c.rotate(TA[0]);
      var rows = 8, sq = TW / rows;
      for (i = 0; i < rows; i++) {
        for (k = 0; k < 2; k++) {
          c.fillStyle = (i + k) % 2 ? '#ffffff' : INK;
          c.fillRect(-sq + k * sq, -HALF + i * sq, sq, sq);
        }
      }
      c.restore();

      /* деревья и кусты вдали от трассы */
      var placed = 0, tries = 0;
      while (placed < 70 && tries < 800) {
        tries++;
        var x = 40 + Math.random() * (W - 80), y = 150 + Math.random() * (H - 180);
        var md = 1e9;
        for (i = 0; i < N; i += 2) {
          var d = Math.hypot(x - P[i][0], y - P[i][1]);
          if (d < md) md = d;
        }
        if (md < HALF + BAR + 70) continue;
        placed++;
        var r = 22 + Math.random() * 20;
        c.fillStyle = 'rgba(0,50,20,.25)';
        c.beginPath(); c.ellipse(x + 8, y + r * 0.8, r, r * 0.45, 0, 0, TAU); c.fill();
        c.fillStyle = '#2e8f4a';
        c.strokeStyle = INK; c.lineWidth = 5;
        c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = '#4fcf6e';
        c.beginPath(); c.arc(x - r * 0.25, y - r * 0.25, r * 0.55, 0, TAU); c.fill();
      }
    }

    /* ---------- Состояние ---------- */
    var cars = [];
    var phase = 'intro', pt = 0, raceT = 0, endT = 0, firstDone = false;
    var finishedCount = 0, lastCd = 4, lastLapT = 0, lastLapShown = false;
    var winner = null, finished = false, order = [];

    function init(players) {
      cars = players.map(function (p) {
        return {
          p: p, i: p.i,
          x: 0, y: 0, vx: 0, vy: 0, ang: 0,
          idx: -1, prog: 0, dist: 0, side: 0,
          boost: 0, bcd: 0, padCd: 0, sq: 0, bump: 0,
          finished: false, ft: 0, place: 0, fx: 0, stuck: 0, dust: 0, turn: 0, cheer: 0,
          ai: { t: Math.random() * 0.2, ix: 0, iy: 0, off: (Math.random() - 0.5) * 80, skill: 0.8 + Math.random() * 0.2, spd: 0.93 + Math.random() * 0.07, boostNow: false }
        };
      });
      phase = 'intro'; pt = 0; raceT = 0; endT = 0; firstDone = false;
      finishedCount = 0; lastCd = 4; lastLapT = 0; lastLapShown = false;
      winner = null; finished = false;
      grid();
      rankAll();
    }

    function grid() {
      cars.forEach(function (q, k) {
        var back = 8 + Math.floor(k / 2) * 9 + (k % 2) * 4;
        var idx = (N - back) % N;
        var lat = (k % 2 ? 1 : -1) * 38;
        q.x = P[idx][0] + NX[idx] * lat;
        q.y = P[idx][1] + NY[idx] * lat;
        q.ang = TA[idx];
        q.vx = 0; q.vy = 0;
        q.idx = idx; q.prog = -back;
        q.boost = 0; q.bcd = 0; q.padCd = 0; q.sq = 0; q.bump = 0;
        q.finished = false; q.ft = 0; q.place = 0; q.fx = 0; q.stuck = 0; q.cheer = 0;
        q.ai.t = Math.random() * 0.2; q.ai.ix = 0; q.ai.iy = 0; q.ai.boostNow = false;
        locate(q, true, true);
      });
    }

    /* ближайшая точка осевой + накопленный прогресс */
    function locate(q, full, silent) {
      var best = 0, bd = 1e18, i, k, dx, dy, d;
      if (full || q.idx < 0) {
        for (i = 0; i < N; i++) {
          dx = q.x - P[i][0]; dy = q.y - P[i][1]; d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = i; }
        }
        full = true;
      } else {
        for (k = -8; k <= 28; k++) {
          i = (q.idx + k + N) % N;
          dx = q.x - P[i][0]; dy = q.y - P[i][1]; d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = i; }
        }
        if (bd > 260 * 260) return locate(q, true, silent);
      }
      if (!silent && q.idx >= 0) {
        var dd = best - q.idx;
        if (dd < -N / 2) dd += N; else if (dd > N / 2) dd -= N;
        q.prog += dd;
      }
      q.idx = best;
      q.dist = Math.sqrt(bd);
      q.side = (q.x - P[best][0]) * NX[best] + (q.y - P[best][1]) * NY[best];
    }

    function rankAll() {
      order = cars.slice().sort(function (a, b) {
        if (a.finished && b.finished) return a.ft - b.ft;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.prog - a.prog;
      });
      order.forEach(function (q, k) { q.place = k + 1; });
    }

    /* ---------- Бот ---------- */
    function think(q) {
      var a = q.ai, sp = Math.hypot(q.vx, q.vy);
      var la = 11 + Math.floor(sp / 55);
      var off = q.dist > HALF * 0.9 ? 0 : a.off;
      if (q.dist > HALF * 0.9) la = 9;
      var ti = (q.idx + la) % N;
      var tx = P[ti][0] + NX[ti] * off, ty = P[ti][1] + NY[ti] * off;
      var ix = tx - q.x, iy = ty - q.y;
      var ang = Math.atan2(iy, ix) + (Math.random() - 0.5) * (1 - a.skill) * 0.5;
      a.ix = Math.cos(ang); a.iy = Math.sin(ang);
      a.boostNow = q.bcd <= 0 && Math.abs(wrap(q.ang - TA[ti])) < 0.14 && q.dist < HALF * 0.8 && Math.random() < 0.45;
    }

    function bot(q, dt) {
      var a = q.ai;
      a.t -= dt;
      if (a.t <= 0) { a.t = 0.06 + Math.random() * 0.08; think(q); }
      var press = a.boostNow;
      a.boostNow = false;
      return { x: a.ix, y: a.iy, press: press };
    }

    /* ---------- Физика машин ---------- */
    function drive(q, dt, ix, iy, press, slow) {
      q.bcd = Math.max(0, q.bcd - dt);
      q.boost = Math.max(0, q.boost - dt);
      q.padCd = Math.max(0, q.padCd - dt);
      q.sq = Math.max(0, q.sq - dt * 4);
      q.bump = Math.max(0, q.bump - dt);
      q.fx = Math.max(0, q.fx - dt);

      var sp = Math.hypot(q.vx, q.vy);
      var m = Math.sqrt(ix * ix + iy * iy);
      var diff = 0, throttle = 0;
      if (m > 0.22) {
        var target = Math.atan2(iy, ix);
        diff = wrap(target - q.ang);
        var maxT = TURN * dt * (0.35 + 0.65 * Math.min(1, sp / 140));
        var st = clamp(diff, -maxT, maxT);
        q.ang = wrap(q.ang + st);
        q.turn = st / Math.max(dt, 0.001);
        throttle = Math.abs(diff) > 1.9 ? 0.3 : 1;
      } else {
        q.turn = 0;
      }

      if (press && q.bcd <= 0) {
        q.boost = BOOST_T; q.bcd = BOOST_CD; q.sq = 1;
        q.vx += Math.cos(q.ang) * 120; q.vy += Math.sin(q.ang) * 120;
        E.sfx('dash');
      }

      var onTrack = q.dist < HALF + 8;
      var vmax = (q.boost > 0 ? BOOST_V : VMAX) * (onTrack ? 1 : 0.5) * (slow || 1);
      var ds = vmax * throttle * (1 - 0.28 * Math.min(1, Math.abs(diff) / 1.3));

      var fx = Math.cos(q.ang), fy = Math.sin(q.ang);
      var vf = q.vx * fx + q.vy * fy;
      var vl = -q.vx * fy + q.vy * fx;
      var acc = ACCEL * (q.boost > 0 ? 2.5 : 1);
      if (vf < ds) vf = Math.min(ds, vf + acc * dt);
      else vf = Math.max(ds, vf - (throttle ? BRAKE : BRAKE * 0.45) * dt);
      vl *= Math.exp(-GRIP * dt);
      if (!onTrack) vf *= Math.exp(-0.9 * dt);
      q.vx = fx * vf - fy * vl;
      q.vy = fy * vf + fx * vl;

      q.x += q.vx * dt;
      q.y += q.vy * dt;

      locate(q, false, false);

      /* невидимый борт за травой */
      var lim = HALF + BAR;
      if (q.dist > lim) {
        var s = q.side >= 0 ? 1 : -1;
        q.x = P[q.idx][0] + NX[q.idx] * s * lim;
        q.y = P[q.idx][1] + NY[q.idx] * s * lim;
        var vn = q.vx * NX[q.idx] * s + q.vy * NY[q.idx] * s;
        if (vn > 0) { q.vx -= vn * NX[q.idx] * s * 1.2; q.vy -= vn * NY[q.idx] * s * 1.2; }
        q.bump = 0.3;
        locate(q, false, true);
      }

      /* плиты ускорения */
      if (q.padCd <= 0) {
        for (var p = 0; p < PADS.length; p++) {
          var pi = PADS[p];
          if (Math.hypot(q.x - P[pi][0], q.y - P[pi][1]) < 62) {
            q.boost = Math.max(q.boost, PAD_T);
            q.padCd = 0.6;
            q.sq = 1;
            E.sfx('dash');
            E.burst(q.x, q.y, 8, { colors: ['#ffd60a', '#ff9f1c', '#fff'], speed: 300, shape: 'star', size: 14, life: 0.4 });
          }
        }
      }

      /* эффекты */
      sp = Math.hypot(q.vx, q.vy);
      q.dust -= dt;
      if (q.dust <= 0 && sp > 80) {
        if (!onTrack) {
          q.dust = 0.05;
          E.spawn({ x: q.x - fx * 26, y: q.y - fy * 26, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, size: 12, grow: 30, life: 0.45, color: '#8a6a3a', alpha: 0.7 });
        } else if (q.boost > 0) {
          q.dust = 0.025;
          E.spawn({ x: q.x - fx * 40, y: q.y - fy * 40, vx: -fx * 120 + (Math.random() - 0.5) * 80, vy: -fy * 120 + (Math.random() - 0.5) * 80, size: 14, grow: -20, life: 0.3, color: Math.random() < 0.5 ? '#ffb703' : '#ff5d3a', alpha: 0.9 });
        } else if (Math.abs(vl) > 70) {
          q.dust = 0.04;
          E.spawn({ x: q.x - fx * 20, y: q.y - fy * 20, size: 9, grow: 20, life: 0.4, color: '#ffffff', alpha: 0.35 });
        }
      }
      return sp;
    }

    function collide(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy), min = CAR_R * 2;
      if (d >= min || d < 0.001) return;
      var nx = dx / d, ny = dy / d, ov = min - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2;
      b.x += nx * ov / 2; b.y += ny * ov / 2;
      var ma = a.boost > 0 ? 1.6 : 1, mb = b.boost > 0 ? 1.6 : 1;
      var vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (vn <= 0) return;
      var j = (1.6 * vn) / (1 / ma + 1 / mb);
      a.vx -= j / ma * nx; a.vy -= j / ma * ny;
      b.vx += j / mb * nx; b.vy += j / mb * ny;
      a.sq = 1; b.sq = 1;
      if (vn > 90) {
        E.burst((a.x + b.x) / 2, (a.y + b.y) / 2, 6, { colors: ['#ffffff', '#ffe14d'], speed: 300, shape: 'star', size: 13, life: 0.4 });
        E.sfx('hit');
        E.shake(Math.min(10, vn / 50));
      }
    }

    function stepCars(dt, control) {
      var i, j, leader = -1e9;
      cars.forEach(function (q) { if (q.prog > leader) leader = q.prog; });

      cars.forEach(function (q) {
        var ix = 0, iy = 0, press = false, slow = 1;
        if (control) {
          var c = q.finished ? null : E.ctl(q.i);
          if (c) { ix = c.x; iy = c.y; press = c.press; }
          else {
            var bt = bot(q, dt);
            ix = bt.x; iy = bt.y; press = bt.press;
            slow = q.ai.spd;
            if (q.finished) slow = 0.7;
            else slow *= 1 + clamp((leader - q.prog) / N * 0.14, -0.03, 0.06);
          }
        }
        var sp = drive(q, dt, ix, iy, press, slow);

        /* бот застрял — вернуть на трассу */
        if (control && !q.finished && !E.ctl(q.i)) {
          if (sp < 45) q.stuck += dt; else q.stuck = 0;
          if (q.stuck > 1.4) {
            q.x = P[q.idx][0]; q.y = P[q.idx][1]; q.ang = TA[q.idx];
            q.vx = 0; q.vy = 0; q.stuck = 0;
            locate(q, false, true);
          }
        }
      });

      for (i = 0; i < cars.length; i++) {
        for (j = i + 1; j < cars.length; j++) collide(cars[i], cars[j]);
      }
    }

    /* ---------- Ход гонки ---------- */
    function confetti(n) {
      if (Math.random() < n) {
        E.spawn({
          x: Math.random() * W, y: -20,
          vx: (Math.random() - 0.5) * 120, vy: 160 + Math.random() * 160, g: 60,
          life: 3.6, size: 16, shape: 'rect',
          color: CONF[Math.floor(Math.random() * CONF.length)],
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12
        });
      }
    }

    function fmt(t) {
      var m = Math.floor(t / 60), s = t - m * 60;
      return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
    }

    function endRace() {
      rankAll();
      winner = order[0];
      phase = 'over'; pt = 0;
      winner.cheer = 1;
      E.sfx('win');
    }

    function update(dt) {
      pt += dt;
      var i;

      if (phase === 'intro') {
        stepCars(dt, false);
        if (pt > 2.2) { phase = 'count'; pt = 0; lastCd = 4; }
      } else if (phase === 'count') {
        stepCars(dt, false);
        var n = 3 - Math.floor(pt);
        if (n !== lastCd && n >= 1) { lastCd = n; E.sfx('tick'); }
        if (pt >= 3) { phase = 'play'; pt = 0; raceT = 0; E.sfx('go'); }
      } else if (phase === 'play') {
        raceT += dt;
        stepCars(dt, true);

        cars.forEach(function (q) {
          if (!q.finished && q.prog >= LAPS * N) {
            q.finished = true;
            q.ft = raceT;
            q.fx = 2.4;
            finishedCount++;
            E.burst(q.x, q.y, 18, { colors: CONF, speed: 520, shape: 'star', size: 18, life: 0.9, drag: 1.4 });
            E.sfx('win');
            if (!firstDone) { firstDone = true; endT = END_WAIT; }
          }
          if (!lastLapShown && q.prog >= (LAPS - 1) * N && !q.finished) {
            lastLapShown = true; lastLapT = 0;
          }
        });
        if (lastLapShown) lastLapT += dt;
        rankAll();

        if (firstDone) endT -= dt;
        if (finishedCount >= cars.length || (firstDone && endT <= 0) || raceT > 200) endRace();
      } else if (phase === 'over') {
        stepCars(dt, false);
        confetti(0.8);
        if (!finished && pt > 2.2) {
          finished = true;
          var lines = order.map(function (q) {
            return q.place + '. ' + q.p.name + (q.finished ? ' ' + fmt(q.ft) : '');
          }).join('   ·   ');
          var rk = E.rankBy(order.map(function (q, k) { return { i: q.i, v: order.length - k }; }));
          E.finish({ icon: '🏁', title: winner.p.name + ' — ԱՌԱՋԻՆՆ Է!', text: lines, ranking: rk.ranking, places: rk.places });
        }
      }
    }

    /* ---------- Рисование ---------- */
    function drawPads() {
      PADS.forEach(function (pi) {
        ctx.save();
        ctx.translate(P[pi][0], P[pi][1]);
        ctx.rotate(TA[pi]);
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        E.rr(-44, -50, 92, 106, 16); ctx.fill();
        ctx.fillStyle = '#ffd60a';
        ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineJoin = 'round';
        E.rr(-46, -54, 92, 106, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff7a00';
        var off = (E.time * 60) % 28;
        for (var k = -1; k < 2; k++) {
          var x = k * 28 - 14 + off;
          if (x < -38 || x > 22) continue;
          ctx.beginPath();
          ctx.moveTo(x, -34); ctx.lineTo(x + 22, 0); ctx.lineTo(x, 34); ctx.lineTo(x + 8, 0);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      });
    }

    function drawCar(q) {
      var fx = Math.cos(q.ang), fy = Math.sin(q.ang);
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.beginPath(); ctx.ellipse(q.x + 6, q.y + 12, 46, 28, q.ang, 0, TAU); ctx.fill();

      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(q.ang);
      var sx = 1 + q.sq * 0.12, sy = 1 - q.sq * 0.08;
      ctx.scale(sx, sy);
      ctx.lineJoin = 'round';

      if (q.boost > 0) {
        ctx.fillStyle = Math.sin(E.time * 60) > 0 ? '#ffb703' : '#ff5d3a';
        ctx.strokeStyle = INK; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-40, -12); ctx.lineTo(-78 - Math.random() * 12, 0); ctx.lineTo(-40, 12);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }

      ctx.fillStyle = INK;
      [[-24, -30], [-24, 20], [20, -30], [20, 20]].forEach(function (w) {
        E.rr(w[0], w[1], 24, 12, 5); ctx.fill();
      });

      ctx.fillStyle = q.p.dark;
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      E.rr(-44, -24, 90, 48, 18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = q.p.color;
      E.rr(-36, -20, 78, 40, 15); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      E.rr(8, -14, 26, 7, 4); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(40, 0, 6, 0, TAU); ctx.fill();
      ctx.restore();

      /* пилот */
      var mood = 'idle';
      if (q.boost > 0 || (phase === 'over' && q === winner)) mood = 'happy';
      else if (q.bump > 0 || q.dist > HALF + 8) mood = 'ooh';
      var z = (phase === 'over' && q === winner) ? Math.abs(Math.sin(E.time * 9)) * 40 : 0;
      E.drawBlob(q.x - fx * 4, q.y + 12, 25, q.p, {
        noShadow: true, z: z, look: q.ang, mood: mood,
        tilt: clamp(q.turn * 0.04, -0.2, 0.2)
      });

      /* кольцо нитро */
      ctx.save();
      ctx.lineWidth = 6;
      ctx.strokeStyle = q.p.color;
      if (q.bcd > 0) {
        ctx.globalAlpha = 0.3;
        ctx.beginPath(); ctx.arc(q.x, q.y, 50, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(q.x, q.y, 50, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - q.bcd / BOOST_CD));
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawTags() {
      cars.forEach(function (q) {
        var bob = Math.sin(E.time * 6) * 6;
        E.text(q.p.name, q.x, q.y - 100, 28, '#fff', { outline: 7 });
        if (E.ctl(q.i)) {
          var ax = q.x, ay = q.y - 138 + bob;
          ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(ax - 18, ay - 14); ctx.lineTo(ax + 18, ay - 14); ctx.lineTo(ax, ay + 16);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      });
    }

    function drawHUD() {
      var n = order.length, cw = 250, gap = 16, h = 88, y = 18;
      cw = Math.min(cw, Math.floor((W - 40 - (n - 1) * gap) / n));
      var x0 = (W - (n * cw + (n - 1) * gap)) / 2;
      order.forEach(function (q, k) {
        var x = x0 + k * (cw + gap);
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        E.rr(x, y + 8, cw, h, 26); ctx.fill();
        var g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, q.p.color);
        g.addColorStop(1, q.p.dark);
        ctx.fillStyle = g;
        E.rr(x, y, cw, h, 26); ctx.fill();
        ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();

        ctx.fillStyle = k === 0 ? '#ffd60a' : '#ffffff';
        ctx.beginPath(); ctx.arc(x + 28, y + h / 2, 22, 0, TAU); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
        E.text(String(q.place), x + 28, y + h / 2 + 2, 29, INK, { outline: 0 });

        E.text(q.p.name, x + (cw + 52) / 2, y + 28, n > 5 ? 21 : 28, '#fff', { outline: 6 });
        var lap = clamp(Math.floor(q.prog / N) + 1, 1, LAPS);
        E.text(q.finished ? 'ՖԻՆԻՇ!' : 'ՇՐՋԱՆ ' + lap + '/' + LAPS, x + (cw + 52) / 2, y + 58, n > 5 ? 20 : 24, q.finished ? '#ffd60a' : '#fff', { outline: 6 });

        /* полоска нитро */
        var bx = x + 54, by = y + h - 14, bw = cw - 64;
        ctx.fillStyle = 'rgba(43,27,107,.55)';
        E.rr(bx, by, bw, 8, 4); ctx.fill();
        var fill = q.bcd > 0 ? 1 - q.bcd / BOOST_CD : 1;
        ctx.fillStyle = fill >= 1 ? '#ffd60a' : '#ffffff';
        E.rr(bx, by, Math.max(8, bw * fill), 8, 4); ctx.fill();
      });
    }

    function drawBanners() {
      var a;
      if (phase === 'intro') {
        a = pt < 1.9 ? 1 : Math.max(0, (2.2 - pt) / 0.3);
        ctx.save();
        ctx.globalAlpha = a;
        E.banner('RACING', 960, 590, 200, '#ffd60a', pt);
        E.text(LAPS + ' ՇՐՋԱՆ  ·  ԴԵՂԻՆ ՍԱԼԵՐԸ ԱՐԱԳԱՑՆՈՒՄ ԵՆ', 960, 710, 46, '#fff', { outline: 10 });
        ctx.restore();
        E.text('ՋՈՅՍՏԻՔ — ՂԵԿ (ՈՒՐ ՔԱՇԵՍ, ԱՅՆՏԵՂ ԿԳՆԱՍ)   ·   ԿՈՃԱԿ — ՆԻՏՐՈ', 960, 1040, 28, '#fff', { outline: 7 });
        E.text('ՍՏԵՂՆԱՇԱՐ՝ P1 — WASD + ՏԱՐԱԾՔ   ·   P2 — ՍԼԱՔՆԵՐ + ENTER', 960, 1070, 22, '#fff', { outline: 6 });
      } else if (phase === 'count') {
        var n = Math.max(1, 3 - Math.floor(pt));
        E.banner(String(n), 960, 600, 320, n === 1 ? '#8dff6e' : '#ffd60a', pt % 1);
      } else if (phase === 'play') {
        if (raceT < 0.9) {
          ctx.save();
          ctx.globalAlpha = raceT < 0.6 ? 1 : Math.max(0, (0.9 - raceT) / 0.3);
          E.banner('GO!', 960, 600, 280, '#8dff6e', raceT);
          ctx.restore();
        } else if (lastLapShown && lastLapT < 2.2) {
          ctx.save();
          ctx.globalAlpha = lastLapT < 1.8 ? 1 : Math.max(0, (2.2 - lastLapT) / 0.4);
          E.banner('ՎԵՐՋԻՆ ՇՐՋԱՆ!', 960, 600, 110, '#ffd60a', lastLapT);
          ctx.restore();
        }
        if (firstDone && endT > 0 && finishedCount < cars.length) {
          ctx.save();
          ctx.globalAlpha = 0.7 + Math.sin(E.time * 8) * 0.3;
          E.text('ՖԻՆԻՇ ' + Math.ceil(endT) + ' ՎՐԿ-ՈՒՄ!', 960, 150, 40, '#ff6b6b', { outline: 9 });
          ctx.restore();
        }
      } else if (phase === 'over' && winner) {
        E.banner(winner.p.name + ' ՀԱՂԹԵՑ!', 960, 600, 130, winner.p.color, pt);
      }

      /* таймер гонки */
      if (phase === 'play' || phase === 'over') {
        E.text(fmt(raceT), 150, 1050, 34, '#fff', { outline: 8 });
      }
    }

    function render() {
      ctx.drawImage(bg, 0, 0, W, H);
      drawPads();

      var list = cars.slice().sort(function (a, b) { return a.y - b.y; });
      list.forEach(drawCar);

      cars.forEach(function (q) {
        if (q.fx > 0) E.text('№' + q.place + '!', q.x, q.y - 110 - (2.4 - q.fx) * 10, 44, '#ffd60a', { outline: 9 });
      });
      if (phase === 'intro' || phase === 'count' || (phase === 'play' && raceT < 2)) drawTags();

      E.drawParticles();
      drawHUD();
      drawBanners();
    }

    return { actionLabel: 'ՆԻՏՐՈ', init: init, update: update, render: render };
  });
})();
