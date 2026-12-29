/* =====================================================
   PARTY ARENA — bomb.js
   Мини-игра BOMB ARENA: у кого-то бомба. Передай её касанием
   или взорвёшься. Последний выживший берёт раунд. До 2 побед.
   ===================================================== */
(function () {
  'use strict';
  if (!window.PartyGame) return;

  window.PartyGame.register('bomb', function (E) {
    var ctx = E.ctx, W = E.W, H = E.H, TAU = E.TAU, INK = E.INK;

    /* ---------- Константы ---------- */
    var CX = W / 2, CY = 600, AW = 1560, AH = 740, THICK = 40;
    var AL = CX - AW / 2, AR = CX + AW / 2, AT = CY - AH / 2, AB = CY + AH / 2;
    var PR = 48, WINS = 2;
    var ACC = 1750, DRAG = 3.2, HOLD_ACC = 1.12;
    var DASH_V = 800, DASH_T = 0.2, DASH_CD = 1.6;
    var FUSE0 = 10, FUSE_STEP = 1.5, FUSE_MIN = 5;
    var GAP = 1.4, LOCK = 1.0, BLAST_R = 340;
    var CONF = ['#ff4d6d', '#ffb703', '#3ddc84', '#3a86ff', '#b05cff', '#fff'];
    var PILLARS = [
      { x: CX - 420, y: CY - 170, r: 62 }, { x: CX + 420, y: CY - 170, r: 62 },
      { x: CX - 420, y: CY + 170, r: 62 }, { x: CX + 420, y: CY + 170, r: 62 }
    ];

    var ps = [];
    var bomb = null;
    var phase = 'intro', pt = 0, round = 0, roundT = 0, gapT = 0;
    var exploded = 0, flash = 0, newT = 0, sparkT = 0;
    var winner = null, matchOver = false, finished = false;

    /* ---------- Фон (рисуется один раз в offscreen canvas) ---------- */
    var bgc = document.createElement('canvas');
    bgc.width = W + 80; bgc.height = H + 80;

    function rrect(g, x, y, w, h, r) {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }

    (function buildBG() {
      var g = bgc.getContext('2d');
      if (!g) return;
      g.translate(40, 40);

      var gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#3b0f63');
      gr.addColorStop(1, '#b02a5c');
      g.fillStyle = gr;
      g.fillRect(-40, -40, W + 80, H + 80);

      g.fillStyle = 'rgba(255,255,255,.05)';
      for (var i = 0; i < 12; i++) {
        g.beginPath();
        g.arc((i * 337) % W, (i * 211) % H, 60 + (i % 4) * 40, 0, TAU);
        g.fill();
      }

      /* тень, обводка, боковина */
      g.fillStyle = 'rgba(0,0,0,.3)';
      rrect(g, AL - 6, AT + THICK + 24, AW + 12, AH + 6, 40); g.fill();
      g.fillStyle = INK;
      rrect(g, AL - 16, AT - 16, AW + 32, AH + THICK + 32, 46); g.fill();
      g.fillStyle = '#b8472b';
      rrect(g, AL, AT, AW, AH + THICK, 34); g.fill();
      g.fillStyle = 'rgba(0,0,0,.18)';
      rrect(g, AL, AB - 20, AW, THICK + 20, 34); g.fill();

      /* пол-шахматка */
      g.save();
      rrect(g, AL, AT, AW, AH, 34); g.clip();
      var ts = 130;
      for (var y = 0; y * ts < AH + ts; y++) {
        for (var x = 0; x * ts < AW + ts; x++) {
          g.fillStyle = (x + y) % 2 ? '#ffe3a3' : '#ffd07a';
          g.fillRect(AL + x * ts, AT + y * ts, ts, ts);
        }
      }
      g.restore();

      /* центр */
      g.strokeStyle = 'rgba(176,90,40,.3)';
      g.lineWidth = 10;
      g.beginPath(); g.arc(CX, CY, 150, 0, TAU); g.stroke();
      g.beginPath(); g.arc(CX, CY, 60, 0, TAU); g.stroke();

      /* полосатый бортик */
      var pc = document.createElement('canvas');
      pc.width = 48; pc.height = 48;
      var p = pc.getContext('2d');
      if (p) {
        p.fillStyle = '#ffd60a'; p.fillRect(0, 0, 48, 48);
        p.fillStyle = INK;
        p.beginPath(); p.moveTo(24, 0); p.lineTo(48, 0); p.lineTo(0, 48); p.lineTo(0, 24); p.closePath(); p.fill();
        p.beginPath(); p.moveTo(48, 24); p.lineTo(48, 48); p.lineTo(24, 48); p.closePath(); p.fill();
        var pat = g.createPattern(pc, 'repeat');
        if (pat) {
          g.lineWidth = 30;
          g.strokeStyle = pat;
          rrect(g, AL + 15, AT + 15, AW - 30, AH - 30, 22); g.stroke();
        }
      }
      g.lineWidth = 6; g.strokeStyle = INK;
      rrect(g, AL, AT, AW, AH, 34); g.stroke();
      rrect(g, AL + 30, AT + 30, AW - 60, AH - 60, 12); g.stroke();
    })();

    var embers = [];
    for (var e = 0; e < 16; e++) {
      embers.push({ x: Math.random() * W, y: Math.random() * H, r: 4 + Math.random() * 8, sp: 20 + Math.random() * 40, ph: Math.random() * 6 });
    }

    /* ---------- Инициализация ---------- */
    function init(players) {
      ps = players.map(function (p) {
        return {
          p: p, i: p.i,
          x: 0, y: 0, vx: 0, vy: 0,
          dead: false, deadT: 0, gone: false,
          dash: 0, cd: 0, lock: 0, got: 0, face: 0, wins: 0, sq: 0, hop: Math.random() * 6,
          trail: 0,
          ai: { t: Math.random() * 0.3, ix: 0, iy: 0, skill: 0.55 + Math.random() * 0.35, aggr: 0.3 + Math.random() * 0.4, dashNow: false }
        };
      });
      round = 0; matchOver = false; finished = false; winner = null;
      startRound();
    }

    function startRound() {
      round++;
      roundT = 0; phase = 'intro'; pt = 0; winner = null;
      exploded = 0; flash = 0; newT = 0; gapT = 0; bomb = null;
      var n = ps.length;
      var off = -Math.PI / 2 + (round % 2 ? 0 : Math.PI / n);
      ps.forEach(function (q, k) {
        var a = off + k / n * TAU;
        q.x = CX + Math.cos(a) * 260;
        q.y = CY + Math.sin(a) * 260;
        q.vx = 0; q.vy = 0;
        q.dead = false; q.gone = false; q.deadT = 0;
        q.dash = 0; q.cd = 0; q.lock = 0; q.got = 0; q.sq = 0;
        q.face = a + Math.PI;
        q.ai.t = Math.random() * 0.3; q.ai.ix = 0; q.ai.iy = 0; q.ai.dashNow = false;
      });
      giveBomb(true);
      E.sfx('tick');
    }

    function aliveList() {
      return ps.filter(function (q) { return !q.dead; });
    }

    function giveBomb(first) {
      var alive = aliveList();
      if (!alive.length) return;
      var h = alive[Math.floor(Math.random() * alive.length)];
      var f = Math.max(FUSE_MIN, FUSE0 - exploded * FUSE_STEP);
      bomb = { h: h, fuse: f, total: f, beep: 0 };
      alive.forEach(function (q) { q.lock = 0; });
      h.got = 1;
      if (!first) { newT = 1.3; E.sfx('go'); }
    }

    /* ---------- Бот ---------- */
    function pen(x, y) {
      var s = 0, m = PR + 30, k;
      if (x < AL + m) s += (AL + m - x) * 3;
      if (x > AR - m) s += (x - (AR - m)) * 3;
      if (y < AT + m) s += (AT + m - y) * 3;
      if (y > AB - m) s += (y - (AB - m)) * 3;
      for (k = 0; k < PILLARS.length; k++) {
        var pl = PILLARS[k];
        var d = Math.hypot(x - pl.x, y - pl.y) - pl.r - PR;
        if (d < 70) s += d < 0 ? 600 : (70 - d) * 5;
      }
      return s;
    }

    function think(q) {
      var a = q.ai, h = bomb ? bomb.h : null, tgt = null, k, o, d;

      if (h === q) {
        var bd = 1e9, bd2 = 1e9, any = null;
        for (k = 0; k < ps.length; k++) {
          o = ps[k];
          if (o === q || o.dead) continue;
          d = Math.hypot(o.x - q.x, o.y - q.y);
          if (d < bd2) { bd2 = d; any = o; }
          if (o.lock <= 0 && d < bd) { bd = d; tgt = o; }
        }
        if (!tgt) tgt = any;
      }

      var best = -1e9, bi = 0, bx = 1, by = 0, N = 14;
      for (k = 0; k < N; k++) {
        var ang = k / N * TAU, c = Math.cos(ang), s = Math.sin(ang);
        var px = q.x + c * 190, py = q.y + s * 190, sc;
        if (tgt) {
          sc = -Math.hypot(px - (tgt.x + tgt.vx * 0.3), py - (tgt.y + tgt.vy * 0.3));
        } else if (h && h !== q) {
          sc = Math.hypot(px - h.x, py - h.y) - 0.12 * Math.hypot(px - CX, py - CY);
        } else {
          sc = -0.5 * Math.hypot(px - CX, py - CY);
        }
        sc -= pen(px, py);
        sc += (Math.random() - 0.5) * (1 - a.skill) * 220;
        if (sc > best) { best = sc; bi = k; bx = c; by = s; }
      }
      a.ix = bx; a.iy = by;

      a.dashNow = false;
      if (q.cd <= 0 && phase === 'play') {
        if (tgt) {
          d = Math.hypot(tgt.x - q.x, tgt.y - q.y);
          if (d > 140 && d < 320 && Math.random() < a.aggr * 0.8 && pen(q.x + bx * 250, q.y + by * 250) < 50) a.dashNow = true;
        } else if (h && h !== q) {
          d = Math.hypot(h.x - q.x, h.y - q.y);
          if (d < 210 && Math.random() < a.aggr + 0.3 && pen(q.x + bx * 220, q.y + by * 220) < 50) a.dashNow = true;
        }
      }
    }

    function bot(q, dt) {
      var a = q.ai;
      a.t -= dt;
      if (a.t <= 0) {
        a.t = 0.1 + Math.random() * 0.2 * (1.4 - a.skill);
        think(q);
      }
      var press = a.dashNow;
      a.dashNow = false;
      return { x: a.ix, y: a.iy, press: press };
    }

    /* ---------- Передача и взрыв ---------- */
    function pass(from, to, nx, ny) {
      bomb.h = to;
      from.lock = LOCK;
      to.lock = 0;
      to.got = 1;
      to.vx += nx * 280; to.vy += ny * 280;
      from.vx -= nx * 160; from.vy -= ny * 160;
      from.sq = 1; to.sq = 1;
      bomb.beep = 0;
      var mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
      E.burst(mx, my, 10, { colors: ['#ffffff', '#ffe14d', '#ff9f1c'], speed: 380, shape: 'star', size: 16, life: 0.45 });
      E.spawn({ x: mx, y: my, shape: 'ring', size: 20, grow: 420, life: 0.35, color: '#fff' });
      E.shake(7);
      E.sfx('hit');
    }

    function explode() {
      var h = bomb.h;
      bomb = null;
      exploded++;
      h.dead = true; h.deadT = 0; h.dash = 0;
      var a = Math.atan2(h.y - CY, h.x - CX) + (Math.random() - 0.5) * 1.2;
      h.vx = h.vx * 0.5 + Math.cos(a) * 760;
      h.vy = h.vy * 0.5 + Math.sin(a) * 760 - 120;

      E.burst(h.x, h.y, 26, { colors: ['#ffdd33', '#ff9f1c', '#ff4d2e', '#ffffff'], speed: 700, size: 24, life: 0.8, drag: 2.2 });
      E.burst(h.x, h.y, 10, { colors: ['#2b1b6b', '#555'], speed: 420, size: 28, life: 1.0, drag: 1.6 });
      E.spawn({ x: h.x, y: h.y, shape: 'ring', size: 20, grow: 900, life: 0.5, color: '#ffd60a' });
      E.spawn({ x: h.x, y: h.y, shape: 'ring', size: 10, grow: 600, life: 0.4, color: '#fff' });
      flash = 1;
      E.shake(26);
      E.sfx('hit'); E.sfx('fall');

      ps.forEach(function (o) {
        if (o === h || o.dead) return;
        var dx = o.x - h.x, dy = o.y - h.y, d = Math.hypot(dx, dy) || 1;
        if (d < BLAST_R) {
          var f = (1 - d / BLAST_R) * 650;
          o.vx += dx / d * f; o.vy += dy / d * f;
          o.sq = 1;
        }
      });

      var alive = aliveList();
      if (alive.length <= 1) {
        winner = alive[0] || h;
        winner.wins++;
        winner.cheer = 1;
        phase = 'end'; pt = 0;
        if (winner.wins >= WINS) matchOver = true;
        E.sfx('win');
      } else {
        gapT = GAP;
      }
    }

    /* ---------- Физика ---------- */
    function collide(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.001) { dx = 1; dy = 0; d = 1; }
      var nx = dx / d, ny = dy / d;
      var min = PR * 2;

      if (bomb && phase === 'play' && d < min + 6) {
        if (a === bomb.h && b.lock <= 0) pass(a, b, nx, ny);
        else if (b === bomb.h && a.lock <= 0) pass(b, a, -nx, -ny);
      }

      if (d >= min) return;
      var ov = min - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2;
      b.x += nx * ov / 2; b.y += ny * ov / 2;
      var vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (vn > 0) {
        var j = vn * 0.75;
        a.vx -= j * nx; a.vy -= j * ny;
        b.vx += j * nx; b.vy += j * ny;
      }
    }

    function physics(dt, control) {
      var moving = phase !== 'intro';
      var k;

      ps.forEach(function (q) {
        q.sq = Math.max(0, q.sq - dt * 4);
        q.cd = Math.max(0, q.cd - dt);
        q.dash = Math.max(0, q.dash - dt);
        q.lock = Math.max(0, q.lock - dt);
        q.got = Math.max(0, q.got - dt * 3);

        if (q.dead) {
          q.deadT += dt;
          q.x += q.vx * dt; q.y += q.vy * dt;
          k = Math.exp(-1.5 * dt);
          q.vx *= k; q.vy *= k;
          if (q.deadT > 1.1) q.gone = true;
          return;
        }
        if (!moving) return;

        var ix = 0, iy = 0, press = false;
        if (control) {
          var c = E.ctl(q.i);
          if (c) { ix = c.x; iy = c.y; press = c.press; }
          else { var bt = bot(q, dt); ix = bt.x; iy = bt.y; press = bt.press; }
        }
        var m = Math.sqrt(ix * ix + iy * iy);
        if (m > 1) { ix /= m; iy /= m; m = 1; }

        var holder = bomb && bomb.h === q;
        var acc = ACC * (holder ? HOLD_ACC : 1) * (q.dash > 0 ? 0.4 : 1);
        q.vx += ix * acc * dt;
        q.vy += iy * acc * dt;
        if (m > 0.15) q.face = Math.atan2(iy, ix);

        if (press && control && q.cd <= 0) {
          var dx = m > 0.15 ? ix / m : Math.cos(q.face);
          var dy = m > 0.15 ? iy / m : Math.sin(q.face);
          q.vx += dx * DASH_V; q.vy += dy * DASH_V;
          q.dash = DASH_T; q.cd = DASH_CD; q.sq = 1;
          q.face = Math.atan2(dy, dx);
          E.sfx('dash');
          E.burst(q.x, q.y, 6, { colors: ['#ffffff'], speed: 160, size: 16, life: 0.4, drag: 3 });
        }

        k = Math.exp(-DRAG * dt);
        q.vx *= k; q.vy *= k;
        q.x += q.vx * dt; q.y += q.vy * dt;

        var sp = Math.hypot(q.vx, q.vy);
        q.hop += Math.min(sp, 600) * dt * 0.022;

        if (q.dash > 0) {
          q.trail -= dt;
          if (q.trail <= 0) {
            q.trail = 0.03;
            E.spawn({ x: q.x, y: q.y, size: 20, grow: 70, life: 0.35, color: '#fff', alpha: 0.6 });
          }
        }

        /* стены */
        if (q.x < AL + PR) { q.x = AL + PR; if (q.vx < 0) q.vx *= -0.4; }
        if (q.x > AR - PR) { q.x = AR - PR; if (q.vx > 0) q.vx *= -0.4; }
        if (q.y < AT + PR) { q.y = AT + PR; if (q.vy < 0) q.vy *= -0.4; }
        if (q.y > AB - PR) { q.y = AB - PR; if (q.vy > 0) q.vy *= -0.4; }

        /* колонны */
        for (var pi = 0; pi < PILLARS.length; pi++) {
          var pl = PILLARS[pi];
          var ex = q.x - pl.x, ey = q.y - pl.y, ed = Math.hypot(ex, ey), mm = pl.r + PR;
          if (ed < mm) {
            if (ed < 0.001) { ex = 1; ey = 0; ed = 1; }
            var nx = ex / ed, ny = ey / ed;
            q.x = pl.x + nx * mm; q.y = pl.y + ny * mm;
            var vn = q.vx * nx + q.vy * ny;
            if (vn < 0) { q.vx -= 1.4 * vn * nx; q.vy -= 1.4 * vn * ny; }
          }
        }
      });

      if (moving) {
        for (var i = 0; i < ps.length; i++) {
          for (var j = i + 1; j < ps.length; j++) {
            if (!ps[i].dead && !ps[j].dead) collide(ps[i], ps[j]);
          }
        }
      }
    }

    function confetti() {
      if (Math.random() < 0.7) {
        E.spawn({
          x: Math.random() * W, y: -20,
          vx: (Math.random() - 0.5) * 120, vy: 160 + Math.random() * 160, g: 60,
          life: 3.6, size: 16, shape: 'rect',
          color: CONF[Math.floor(Math.random() * CONF.length)],
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12
        });
      }
    }

    /* ---------- Обновление ---------- */
    function update(dt) {
      pt += dt;
      flash = Math.max(0, flash - dt * 3);
      newT = Math.max(0, newT - dt);

      if (phase === 'intro') {
        if (pt > 1.8) { phase = 'play'; pt = 0; E.sfx('go'); }
      } else if (phase === 'play') {
        roundT += dt;
      }

      physics(dt, phase === 'play');

      if (phase === 'play') {
        if (bomb) {
          bomb.fuse -= dt;
          bomb.beep -= dt;
          if (bomb.beep <= 0) {
            E.sfx('tick');
            bomb.beep = Math.max(0.1, Math.min(0.7, bomb.fuse * 0.1));
          }
          sparkT -= dt;
          if (sparkT <= 0 && bomb) {
            sparkT = 0.05;
            E.spawn({
              x: bomb.h.x + 14, y: bomb.h.y - PR * 3 - 50,
              vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 100, g: 260,
              life: 0.35, size: 5 + Math.random() * 4, color: Math.random() < 0.5 ? '#ffd60a' : '#ff9f1c'
            });
          }
          if (bomb.fuse <= 0) explode();
        } else if (phase === 'play') {
          gapT -= dt;
          if (gapT <= 0) giveBomb(false);
        }
      } else if (phase === 'end') {
        confetti();
        if (pt > 2.8) {
          if (matchOver) { phase = 'over'; pt = 0; }
          else startRound();
        }
      } else if (phase === 'over') {
        confetti();
        if (!finished && pt > 0.2) {
          finished = true;
          var score = ps.map(function (q) { return q.p.name + ' ' + q.wins; }).join('   ·   ');
          var rk = E.rankBy(ps.map(function (q) { return { i: q.i, v: q.wins * 10 + (q === winner ? 1 : 0) }; }));
          E.finish({ icon: '🏆', title: winner.p.name + ' — ՉԵՄՊԻՈՆ Է!', text: score, ranking: rk.ranking, places: rk.places });
        }
      }
    }

    /* ---------- Рисование ---------- */
    function drawBG() {
      ctx.drawImage(bgc, -40, -40);
      var t = E.time;
      ctx.fillStyle = 'rgba(255,190,90,.35)';
      embers.forEach(function (b) {
        b.y -= b.sp * 0.016;
        if (b.y < -20) { b.y = H + 20; b.x = Math.random() * W; }
        ctx.beginPath();
        ctx.arc(b.x + Math.sin(t + b.ph) * 18, b.y, b.r, 0, TAU);
        ctx.fill();
      });
    }

    function drawPillar(pl) {
      var x = pl.x, y = pl.y, r = pl.r, h = 70, g;
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.arc(x + 8, y + 10, r + 6, 0, TAU); ctx.fill();

      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(x - r - 5, y - h);
      ctx.lineTo(x - r - 5, y);
      ctx.arc(x, y, r + 5, Math.PI, 0, true);
      ctx.lineTo(x + r + 5, y - h);
      ctx.closePath();
      ctx.fill();

      g = ctx.createLinearGradient(x - r, 0, x + r, 0);
      g.addColorStop(0, '#d6b3ff');
      g.addColorStop(1, '#7a49c9');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - r, y - h);
      ctx.lineTo(x - r, y);
      ctx.arc(x, y, r, Math.PI, 0, true);
      ctx.lineTo(x + r, y - h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(x, y - h, r + 5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#efe0ff';
      ctx.beginPath(); ctx.arc(x, y - h, r, 0, TAU); ctx.fill();
      ctx.lineWidth = 10; ctx.strokeStyle = '#ff5d8f';
      ctx.beginPath(); ctx.arc(x, y - h, r * 0.62, 0, TAU); ctx.stroke();
    }

    function drawRing(q) {
      var holder = bomb && bomb.h === q;
      ctx.save();
      ctx.lineWidth = 7;
      ctx.strokeStyle = q.p.color;
      if (q.cd > 0) {
        ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(q.x, q.y, PR + 4, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(q.x, q.y, PR + 4, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - q.cd / DASH_CD));
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(q.x, q.y, PR + 4, 0, TAU); ctx.stroke();
      }
      if (holder) {
        ctx.globalAlpha = 0.55 + Math.sin(E.time * (bomb.fuse < 3 ? 20 : 9)) * 0.35;
        ctx.strokeStyle = '#ff3b3b';
        ctx.lineWidth = 9;
        ctx.beginPath(); ctx.arc(q.x, q.y, PR + 16, 0, TAU); ctx.stroke();
      } else if (bomb && phase === 'play' && q.lock > 0) {
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.setLineDash([10, 10]);
        ctx.beginPath(); ctx.arc(q.x, q.y, PR + 14, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    function drawPlayer(q) {
      var sp = Math.hypot(q.vx, q.vy);
      var z = sp > 50 ? Math.abs(Math.sin(q.hop)) * 14 : 0;
      var celebrate = winner === q && (phase === 'end' || phase === 'over');
      if (celebrate) z += Math.abs(Math.sin(E.time * 9)) * 50;
      var sx = 1 + q.sq * 0.22;
      var sy = 1 - q.sq * 0.18 + Math.sin(E.time * 3 + q.i) * 0.02;
      var mood = 'idle';
      if (bomb && bomb.h === q && bomb.fuse < 3) mood = 'ooh';
      else if (celebrate || q.dash > 0) mood = 'happy';
      var tilt = Math.max(-0.22, Math.min(0.22, q.vx * 0.0004));
      E.drawBlob(q.x, q.y, PR, q.p, { z: z, sx: sx, sy: sy, look: q.face, mood: mood, tilt: tilt });
      if (bomb && bomb.h === q) drawBomb(q);
    }

    function drawBomb(q) {
      var rem = bomb.fuse, danger = rem < 3;
      var pulse = (1 + Math.sin(E.time * (danger ? 22 : 10)) * (danger ? 0.1 : 0.05)) * (1 + q.got * 0.5);
      var flashRed = danger && Math.sin(E.time * 20) > 0;
      var bx = q.x, by = q.y - PR * 3 + Math.sin(E.time * 7) * 5;

      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(pulse, pulse);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';

      var g = ctx.createRadialGradient(-9, -10, 3, 0, 0, 30);
      g.addColorStop(0, flashRed ? '#ff9a9a' : '#6f6f93');
      g.addColorStop(1, flashRed ? '#d00000' : '#1d1d2e');
      ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, TAU); ctx.fill(); ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.ellipse(-10, -11, 7, 4, -0.6, 0, TAU); ctx.fill();

      ctx.fillStyle = '#6b6b80';
      E.rr(-10, -38, 20, 13, 4); ctx.fill(); ctx.stroke();

      ctx.strokeStyle = INK; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(0, -38); ctx.quadraticCurveTo(4, -50, 14, -50); ctx.stroke();
      ctx.strokeStyle = '#f1e3b0'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -38); ctx.quadraticCurveTo(4, -50, 14, -50); ctx.stroke();

      ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      E.star(14, -52, 11 + Math.sin(E.time * 30) * 2, E.time * 6);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    function drawDead(q) {
      var t = q.deadT;
      var al = Math.max(0, 1 - t / 1.0);
      E.drawBlob(q.x, q.y, PR * (1 + t * 0.2), q.p, {
        noShadow: true, alpha: al, mood: 'ooh',
        tilt: t * 8 * (q.vx >= 0 ? 1 : -1), look: q.face
      });
    }

    function drawHUD() {
      var n = ps.length, cw = 250, gap = 18, h = 88, y = 22;
      cw = Math.min(cw, Math.floor((W - 40 - (n - 1) * gap) / n));
      var x0 = (W - (n * cw + (n - 1) * gap)) / 2;
      ps.forEach(function (q, k) {
        var x = x0 + k * (cw + gap);
        ctx.save();
        ctx.globalAlpha = (q.dead && phase === 'play') ? 0.5 : 1;
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        E.rr(x, y + 8, cw, h, 26); ctx.fill();
        var g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, q.p.color);
        g.addColorStop(1, q.p.dark);
        ctx.fillStyle = g;
        E.rr(x, y, cw, h, 26); ctx.fill();
        ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
        E.text(q.p.name, x + cw / 2, y + 30, (n > 5 ? 23 : 30), '#fff', { outline: 6 });
        for (var w = 0; w < WINS; w++) {
          var px = x + cw / 2 + (w - (WINS - 1) / 2) * 42, py = y + 62;
          ctx.beginPath(); ctx.arc(px, py, 12, 0, TAU);
          ctx.fillStyle = w < q.wins ? '#ffd60a' : 'rgba(43,27,107,.45)';
          ctx.fill();
          ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
        }
        ctx.restore();
      });
    }

    function drawFuseBar() {
      if (!bomb || phase !== 'play') return;
      var bw = 560, bh = 28, x = CX - bw / 2 + 20, y = 1034;
      var k = Math.max(0, bomb.fuse / bomb.total);
      var col = k > 0.5 ? '#8dff6e' : (k > 0.25 ? '#ffd60a' : '#ff4d4d');
      var sh = bomb.fuse < 3 ? (Math.random() - 0.5) * 5 : 0;
      ctx.save();
      ctx.translate(sh, 0);
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      E.rr(x, y, bw, bh, 14); ctx.fill();
      ctx.fillStyle = col;
      E.rr(x + 3, y + 3, Math.max(0, (bw - 6) * k), bh - 6, 11); ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = INK;
      E.rr(x, y, bw, bh, 14); ctx.stroke();
      E.text('💣', x - 36, y + bh / 2, 36, '#fff', { outline: 0 });
      ctx.restore();
    }

    function drawTags() {
      ps.forEach(function (q) {
        if (q.dead) return;
        var bob = Math.sin(E.time * 6) * 6;
        E.text(q.p.name, q.x, q.y + 66, 28, '#fff', { outline: 7 });
        if (E.ctl(q.i)) {
          var ax = q.x, ay = q.y + 112 + bob;
          ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(ax - 18, ay + 14); ctx.lineTo(ax + 18, ay + 14); ctx.lineTo(ax, ay - 16);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      });
    }

    function drawBanners() {
      var a;
      if (phase === 'intro') {
        a = pt < 1.5 ? 1 : Math.max(0, (1.8 - pt) / 0.3);
        ctx.save();
        ctx.globalAlpha = a;
        E.banner('ՓՈՒԼ ' + round, CX, CY - 20, 190, '#ffd60a', pt);
        E.text('ՄԻ ՊԱՀԻՐ ՌՈՒՄԲԸ! ՓՈԽԱՆՑԻՐ ՀՊՎԵԼՈՎ', CX, CY + 110, 50, '#fff', { outline: 10 });
        ctx.restore();
        if (round === 1) {
          E.text('ՋՈՅՍՏԻՔ — ՇԱՐԺՎԵԼ   ·   ԿՈՃԱԿ — ԹԱՓ', CX, 1030, 30, '#fff', { outline: 7 });
          E.text('ՍՏԵՂՆԱՇԱՐ՝ P1 — WASD + ՏԱՐԱԾՔ   ·   P2 — ՍԼԱՔՆԵՐ + ENTER', CX, 1064, 24, '#fff', { outline: 6 });
        }
      } else if (phase === 'play' && pt < 0.9) {
        ctx.save();
        ctx.globalAlpha = pt < 0.6 ? 1 : Math.max(0, (0.9 - pt) / 0.3);
        E.banner('GO!', CX, CY - 20, 260, '#8dff6e', pt);
        ctx.restore();
      } else if ((phase === 'end' || phase === 'over') && winner) {
        var msg = winner.p.name + (matchOver ? ' — ՉԵՄՊԻՈՆ Է!' : ' ՀԱՂԹԵՑ ՓՈՒԼԸ!');
        E.banner(msg, CX, 235, matchOver ? 110 : 96, winner.p.color, pt);
      }

      if (phase === 'play' && newT > 0 && pt > 0.9) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, newT * 2);
        E.text('ՆՈՐ ՌՈՒՄԲ!', CX, 190, 54, '#ffd60a', { outline: 10 });
        ctx.restore();
      }
    }

    function render() {
      drawBG();

      var list = [];
      PILLARS.forEach(function (pl) { list.push({ y: pl.y, pl: pl }); });
      ps.forEach(function (q) { if (!q.dead) list.push({ y: q.y, q: q }); });
      list.sort(function (a, b) { return a.y - b.y; });

      ps.forEach(function (q) { if (!q.dead) drawRing(q); });
      list.forEach(function (it) {
        if (it.pl) drawPillar(it.pl); else drawPlayer(it.q);
      });
      ps.forEach(function (q) { if (q.dead && !q.gone) drawDead(q); });

      if (phase === 'intro' || (phase === 'play' && pt < 1.2)) drawTags();

      E.drawParticles();

      if (flash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,' + (flash * 0.6).toFixed(3) + ')';
        ctx.fillRect(-40, -40, W + 80, H + 80);
      }

      drawHUD();
      drawFuseBar();
      drawBanners();
    }

    return { actionLabel: 'ԹԱՓ', init: init, update: update, render: render };
  });
})();
