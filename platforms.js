/* =====================================================
   PARTY ARENA — platforms.js
   Мини-игра 6: FALLING PLATFORMS (id 'platforms').
   Поле из плит. Плита, на которой стоишь, трескается и
   падает; случайные плиты падают сами, всё чаще.
   Кнопка = ПРЫЖОК через дыры. Раунд — последний выживший,
   матч до 2 побед.
   ===================================================== */
(function () {
  'use strict';
  if (!window.PartyGame) return;

  window.PartyGame.register('platforms', function (E) {
    var ctx = E.ctx, W = E.W, H = E.H, TAU = E.TAU, INK = E.INK;

    /* ---------- Параметры ---------- */
    var COLS = 8, ROWS = 4, TS = 190, GAP = 24, PITCH = TS + GAP, TH = 30, TOL = 12;
    var GX = (W - (COLS * PITCH - GAP)) / 2, GY = 185;
    var CX = W / 2, CY = GY + (ROWS * PITCH - GAP) / 2;
    var PR = 44, WINS = 2;
    var ACC = 1200, DRAG = 3.4, AIR_DRAG = 0.9, AIR_ACC = 0.35;
    var JUMP_V = 520, AIR_T = 0.62, JUMP_H = 150, JUMP_CD = 1.0;
    var STAND_T = 0.9, SHAKE_T = 0.8;
    var CONF = ['#ff4d6d', '#ffb703', '#3ddc84', '#3a86ff', '#b05cff', '#fff'];
    var TOPS = ['#ffe08a', '#ffcf6e'];
    var SIDES = ['#d99a3d', '#c4852c'];
    var SPAWN = [[1, 0], [6, 3], [6, 0], [1, 3], [3, 1], [4, 2], [3, 2], [4, 1]];

    var ps = [], tiles = [], grid = [];
    var phase = 'intro', pt = 0, round = 0, roundT = 0, crackT = 0;
    var winner = null, matchOver = false, finished = false;

    /* ---------- Готовый фон ---------- */
    var bgc = document.createElement('canvas');
    bgc.width = W; bgc.height = H;
    (function buildBG() {
      var c = bgc.getContext('2d');
      var g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#5db8ff');
      g.addColorStop(0.55, '#b49cff');
      g.addColorStop(1, '#ffc7a0');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,.55)';
      for (var i = 0; i < 16; i++) {
        var x = Math.random() * W, y = 120 + Math.random() * 900, r = 40 + Math.random() * 70;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.arc(x + r * 0.9, y + r * 0.2, r * 0.75, 0, TAU);
        c.arc(x - r * 0.9, y + r * 0.25, r * 0.7, 0, TAU);
        c.fill();
      }
    })();

    var clouds = [];
    for (var cI = 0; cI < 6; cI++) {
      clouds.push({ x: Math.random() * W, y: 200 + Math.random() * 800, r: 50 + Math.random() * 50, sp: 14 + Math.random() * 24 });
    }

    /* ---------- Утилиты ---------- */
    function hex(c) {
      return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)];
    }
    function mix(a, b, k) {
      var x = hex(a), y = hex(b);
      return 'rgb(' + Math.round(x[0] + (y[0] - x[0]) * k) + ',' + Math.round(x[1] + (y[1] - x[1]) * k) + ',' + Math.round(x[2] + (y[2] - x[2]) * k) + ')';
    }

    function buildTiles() {
      tiles = []; grid = [];
      for (var r = 0; r < ROWS; r++) {
        grid[r] = [];
        for (var c = 0; c < COLS; c++) {
          var t = {
            c: c, r: r,
            x: GX + c * PITCH + TS / 2, y: GY + r * PITCH + TS / 2,
            state: 'ok', t: 0, stand: 0, occ: false,
            dir: Math.random() < 0.5 ? -1 : 1, puff: false
          };
          tiles.push(t);
          grid[r][c] = t;
        }
      }
    }

    /* Плита, на которой можно стоять в точке (иначе null) */
    function tileUnder(px, py) {
      var c = Math.round((px - GX - TS / 2) / PITCH);
      var r = Math.round((py - GY - TS / 2) / PITCH);
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
      var t = grid[r][c];
      if (t.state === 'fall' || t.state === 'gone') return null;
      if (Math.abs(px - t.x) > TS / 2 + TOL || Math.abs(py - t.y) > TS / 2 + TOL) return null;
      return t;
    }

    function startShake(t) {
      if (t.state !== 'ok') return;
      t.state = 'shake'; t.t = 0;
      E.sfx('tick');
    }

    /* ---------- Инициализация ---------- */
    function init(players) {
      ps = players.map(function (p) {
        return {
          p: p, i: p.i,
          x: 0, y: 0, vx: 0, vy: 0,
          fell: false, fallT: 0, gone: false, fellAt: 0, splashed: false,
          air: 0, cd: 0, face: 0, wins: 0, sq: 0, hop: Math.random() * 6, cheer: 0,
          ai: { t: Math.random() * 0.3, ix: 0, iy: 0, tgt: null, jump: false, skill: 0.55 + Math.random() * 0.35 }
        };
      });
      round = 0; matchOver = false; finished = false; winner = null;
      startRound();
    }

    function startRound() {
      round++;
      roundT = 0; phase = 'intro'; pt = 0; winner = null; crackT = 2.5;
      buildTiles();
      ps.forEach(function (q, k) {
        var s = SPAWN[(k + round - 1) % SPAWN.length];
        var t = grid[s[1]][s[0]];
        q.x = t.x; q.y = t.y; q.vx = 0; q.vy = 0;
        q.fell = false; q.gone = false; q.fallT = 0; q.splashed = false;
        q.air = 0; q.cd = 0; q.sq = 0; q.cheer = 0;
        q.face = Math.atan2(CY - q.y, CX - q.x);
        q.ai.t = Math.random() * 0.3; q.ai.ix = 0; q.ai.iy = 0; q.ai.tgt = null; q.ai.jump = false;
      });
      E.sfx('tick');
    }

    /* ---------- Бот ---------- */
    function neighbours(t) {
      var n = 0;
      for (var dr = -1; dr <= 1; dr++) {
        for (var dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          var r = t.r + dr, c = t.c + dc;
          if (r >= 0 && r < ROWS && c >= 0 && c < COLS && grid[r][c].state === 'ok') n++;
        }
      }
      return n;
    }

    function think(q) {
      var a = q.ai;
      a.jump = false;
      if (q.air > 0) return;
      var cur = tileUnder(q.x, q.y);
      var need = !cur || cur.state !== 'ok' || cur.stand > 0.35;
      var tg = a.tgt;
      if (tg && (tg.state !== 'ok' || tg === cur || Math.hypot(tg.x - q.x, tg.y - q.y) < 40)) { tg = null; }
      if (need && !tg) {
        var best = null, bs = 1e9;
        tiles.forEach(function (t) {
          if (t.state !== 'ok' || t === cur) return;
          var d = Math.hypot(t.x - q.x, t.y - q.y);
          var s = Math.abs(d - 240) * 0.6 + (t.stand > 0.3 ? 400 : 0) - neighbours(t) * 25 + Math.random() * (1 - a.skill) * 260;
          if (d > 620) s += 400;
          if (s < bs) { bs = s; best = t; }
        });
        tg = best;
      }
      a.tgt = tg;
      if (!tg || !need) { a.ix = 0; a.iy = 0; return; }

      var dx = tg.x - q.x, dy = tg.y - q.y, dl = Math.hypot(dx, dy) || 1;
      var ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * (1 - a.skill) * 0.9;
      var ix = Math.cos(ang), iy = Math.sin(ang);
      var ahead = tileUnder(q.x + ix * 110, q.y + iy * 110);
      if (!ahead && dl > 120) {
        if (q.cd <= 0 && dl < 480) a.jump = true;
        else { ix = 0; iy = 0; }
      }
      a.ix = ix; a.iy = iy;
    }

    function bot(q, dt) {
      var a = q.ai;
      a.t -= dt;
      if (a.t <= 0) {
        a.t = 0.1 + Math.random() * 0.2 * (1.4 - a.skill);
        think(q);
      }
      var press = a.jump;
      a.jump = false;
      return { x: a.ix, y: a.iy, press: press };
    }

    /* ---------- Физика ---------- */
    function dust(x, y, n) {
      E.burst(x, y, n, { colors: ['#ffffff', '#ffe9b0'], speed: 220, size: 12, life: 0.4, drag: 3 });
    }

    function collide(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      var min = PR * 2;
      if (d >= min || d < 0.001) return;
      var nx = dx / d, ny = dy / d, ov = min - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2;
      b.x += nx * ov / 2; b.y += ny * ov / 2;
      var vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (vn <= 0) return;
      var j = vn * 1.05;
      a.vx -= j * nx; a.vy -= j * ny;
      b.vx += j * nx; b.vy += j * ny;
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      E.burst(mx, my, 5, { colors: ['#ffffff', '#ffe14d'], speed: 260, shape: 'star', size: 13, life: 0.35 });
      E.shake(3 + Math.min(1, vn / 700) * 5);
      E.sfx('hit');
      a.sq = 1; b.sq = 1;
    }

    function physics(dt, control) {
      var moving = phase !== 'intro';
      var k;

      ps.forEach(function (q) {
        q.sq = Math.max(0, q.sq - dt * 4);
        q.cd = Math.max(0, q.cd - dt);

        if (q.fell) {
          q.fallT += dt;
          q.x += q.vx * dt; q.y += q.vy * dt;
          k = Math.exp(-1.2 * dt);
          q.vx *= k; q.vy *= k;
          if (!q.splashed && q.fallT > 0.6) {
            q.splashed = true;
            E.burst(q.x, q.y + q.fallT * q.fallT * 520, 12, { colors: ['#ffffff', '#e8dcff'], speed: 300, size: 14, life: 0.6, drag: 2, up: true, g: 500 });
            E.sfx('splash');
          }
          if (q.fallT > 0.75) q.gone = true;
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

        var air = q.air > 0;
        var acc = ACC * (air ? AIR_ACC : 1);
        q.vx += ix * acc * dt;
        q.vy += iy * acc * dt;
        if (m > 0.15) q.face = Math.atan2(iy, ix);

        if (press && control && !air && q.cd <= 0) {
          var jx = m > 0.15 ? ix / m : Math.cos(q.face);
          var jy = m > 0.15 ? iy / m : Math.sin(q.face);
          q.vx += jx * JUMP_V; q.vy += jy * JUMP_V;
          q.air = AIR_T; q.cd = JUMP_CD; q.sq = 1;
          q.face = Math.atan2(jy, jx);
          E.sfx('dash');
          dust(q.x, q.y, 6);
          air = true;
        }

        k = Math.exp(-(air ? AIR_DRAG : DRAG) * dt);
        q.vx *= k; q.vy *= k;
        q.x += q.vx * dt; q.y += q.vy * dt;
        q.hop += Math.min(Math.hypot(q.vx, q.vy), 500) * dt * 0.022;

        if (air) {
          q.air -= dt;
          if (q.air <= 0) {
            q.air = 0; q.sq = 1;
            dust(q.x, q.y, 6);
            E.sfx('tick');
          }
        }
        if (q.air <= 0 && !tileUnder(q.x, q.y)) {
          q.fell = true; q.fallT = 0; q.fellAt = E.time; q.splashed = false;
          E.sfx('fall');
        }
      });

      if (moving) {
        for (var i = 0; i < ps.length; i++) {
          for (var j = i + 1; j < ps.length; j++) {
            var a = ps[i], b = ps[j];
            if (!a.fell && !b.fell && a.air <= 0 && b.air <= 0) collide(a, b);
          }
        }
      }
    }

    /* ---------- Плиты ---------- */
    function updateTiles(dt) {
      var playing = phase === 'play';
      tiles.forEach(function (t) { t.occ = false; });
      ps.forEach(function (q) {
        if (q.fell || q.air > 0) return;
        var t = tileUnder(q.x, q.y);
        if (t) t.occ = true;
      });

      tiles.forEach(function (t) {
        if (t.state === 'ok') {
          if (t.occ && playing) t.stand += dt;
          else t.stand = Math.max(0, t.stand - dt * 1.5);
          if (t.stand >= STAND_T) startShake(t);
        } else if (t.state === 'shake') {
          t.t += dt;
          if (t.t >= SHAKE_T) {
            t.state = 'fall'; t.t = 0;
            dust(t.x, t.y + TS / 2, 8);
            E.shake(3);
          }
        } else if (t.state === 'fall') {
          t.t += dt;
          if (t.t > 1.2) t.state = 'gone';
        }
      });

      if (playing) {
        crackT -= dt;
        if (crackT <= 0) {
          crackT = Math.max(0.6, 2.6 - roundT * 0.04);
          var pick = null, alive = ps.filter(function (q) { return !q.fell && q.air <= 0; });
          if (alive.length && Math.random() < 0.2) {
            var q = alive[Math.floor(Math.random() * alive.length)];
            var u = tileUnder(q.x, q.y);
            if (u && u.state === 'ok') pick = u;
          }
          if (!pick) {
            var okT = tiles.filter(function (t) { return t.state === 'ok'; });
            if (okT.length) pick = okT[Math.floor(Math.random() * okT.length)];
          }
          if (pick) startShake(pick);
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

    function checkEnd() {
      var alive = ps.filter(function (q) { return !q.fell; });
      if (alive.length > 1) return;
      var w = alive[0];
      if (!w) w = ps.slice().sort(function (a, b) { return b.fellAt - a.fellAt; })[0];
      winner = w;
      w.wins++;
      w.cheer = 1;
      phase = 'end'; pt = 0;
      if (w.wins >= WINS) matchOver = true;
      E.sfx('win');
    }

    /* ---------- Обновление ---------- */
    function update(dt) {
      pt += dt;

      if (phase === 'intro') {
        if (pt > 1.8) { phase = 'play'; pt = 0; E.sfx('go'); }
      } else if (phase === 'play') {
        roundT += dt;
      }

      physics(dt, phase === 'play');
      updateTiles(dt);

      if (phase === 'play') {
        checkEnd();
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
      ctx.drawImage(bgc, 0, 0);
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      clouds.forEach(function (cl) {
        cl.x += cl.sp * 0.016;
        if (cl.x > W + 150) cl.x = -150;
        ctx.beginPath();
        ctx.arc(cl.x, cl.y, cl.r, 0, TAU);
        ctx.arc(cl.x + cl.r * 0.9, cl.y + cl.r * 0.2, cl.r * 0.75, 0, TAU);
        ctx.arc(cl.x - cl.r * 0.9, cl.y + cl.r * 0.25, cl.r * 0.7, 0, TAU);
        ctx.fill();
      });
    }

    function drawTile(t) {
      if (t.state === 'gone') return;
      var ox = 0, oy = 0, dy = 0, rot = 0, al = 1, warm = 0;
      if (t.state === 'shake') {
        warm = t.t / SHAKE_T;
        ox = Math.sin(E.time * 70 + t.c) * (2 + warm * 5);
        oy = Math.cos(E.time * 83 + t.r) * (1 + warm * 2);
      } else if (t.state === 'fall') {
        dy = t.t * t.t * 1500;
        rot = t.t * 0.7 * t.dir;
        al = Math.max(0, 1 - t.t * 1.1);
        warm = 1;
      } else if (t.stand > 0.1) {
        warm = Math.min(0.35, t.stand / STAND_T * 0.35);
      }
      var tone = (t.c + t.r) % 2;
      var top = TOPS[tone], side = SIDES[tone];
      if (warm > 0) {
        top = warm < 0.5 ? mix(top, '#ff9f43', warm * 2) : mix('#ff9f43', '#ff4d4d', (warm - 0.5) * 2);
        side = mix(side, '#a83a2a', Math.min(1, warm));
      }

      ctx.save();
      ctx.globalAlpha = al;
      ctx.translate(t.x + ox, t.y + oy + dy);
      ctx.rotate(rot);
      var h = TS / 2;
      ctx.fillStyle = INK;
      E.rr(-h - 5, -h - 5, TS + 10, TS + 10 + TH, 28); ctx.fill();
      ctx.fillStyle = side;
      E.rr(-h, -h + TH, TS, TS, 22); ctx.fill();
      ctx.fillStyle = top;
      E.rr(-h, -h, TS, TS, 22); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      E.rr(-h + 14, -h + 12, TS - 28, 20, 10); ctx.fill();

      if (warm > 0.3 && t.state !== 'fall') {
        ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-30, -h + 10); ctx.lineTo(-10, -30); ctx.lineTo(-40, 10); ctx.lineTo(-20, h - 10);
        ctx.moveTo(-10, -30); ctx.lineTo(30, -10); ctx.lineTo(50, h - 20);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawRing(q) {
      ctx.save();
      ctx.lineWidth = 7;
      ctx.strokeStyle = q.p.color;
      if (q.cd > 0) {
        ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(q.x, q.y, PR + 4, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(q.x, q.y, PR + 4, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - q.cd / JUMP_CD));
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(q.x, q.y, PR + 4, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }

    function drawPlayer(q) {
      var z = 0;
      if (q.air > 0) z = Math.sin((1 - q.air / AIR_T) * Math.PI) * JUMP_H;
      else if (Math.hypot(q.vx, q.vy) > 50) z = Math.abs(Math.sin(q.hop)) * 14;
      var celebrate = winner === q && (phase === 'end' || phase === 'over');
      if (celebrate) z += Math.abs(Math.sin(E.time * 9)) * 50;
      var sx = 1 + q.sq * 0.22;
      var sy = 1 - q.sq * 0.18 + Math.sin(E.time * 3 + q.i) * 0.02;
      var mood = 'idle';
      if (celebrate || q.air > 0) mood = 'happy';
      var tilt = Math.max(-0.22, Math.min(0.22, q.vx * 0.0004));
      E.drawBlob(q.x, q.y, PR, q.p, { z: z, sx: sx, sy: sy, look: q.face, mood: mood, tilt: tilt });
    }

    function drawFalling(q) {
      var t = q.fallT;
      var dy = t * t * 520;
      var s = Math.max(0.45, 1 - t * 0.8);
      var al = t < 0.5 ? 1 : Math.max(0, (0.7 - t) / 0.2);
      E.drawBlob(q.x, q.y + dy, PR * s, q.p, {
        noShadow: true, alpha: al, mood: 'ooh',
        tilt: t * 2.2 * (q.vx >= 0 ? 1 : -1), look: q.face
      });
    }

    function drawHUD() {
      var n = ps.length, cw = 250, gap = 18, h = 88, y = 22;
      cw = Math.min(cw, Math.floor((W - 40 - (n - 1) * gap) / n));
      var x0 = (W - (n * cw + (n - 1) * gap)) / 2;
      ps.forEach(function (q, k) {
        var x = x0 + k * (cw + gap);
        ctx.save();
        ctx.globalAlpha = (q.fell && phase === 'play') ? 0.5 : 1;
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

    function drawTags() {
      ps.forEach(function (q) {
        if (q.fell) return;
        var bob = Math.sin(E.time * 6) * 6;
        E.text(q.p.name, q.x, q.y - 160, 28, '#fff', { outline: 7 });
        if (E.ctl(q.i)) {
          var ax = q.x, ay = q.y - 198 + bob;
          ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(ax - 18, ay - 14); ctx.lineTo(ax + 18, ay - 14); ctx.lineTo(ax, ay + 16);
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
        E.text('ՍԱԼԵՐԸ ԿՈՐԾԱՆՎՈՒՄ ԵՆ — ՄԻ ՄՆԱ ՏԵՂՈՒՄ!', CX, CY + 110, 50, '#fff', { outline: 10 });
        ctx.restore();
        if (round === 1) {
          E.text('ՋՈՅՍՏԻՔ — ՇԱՐԺՎԵԼ   ·   ԿՈՃԱԿ — ԹՌԻՉՔ', CX, 1052, 30, '#fff', { outline: 7 });
          E.text('ՍՏԵՂՆԱՇԱՐ՝ P1 — WASD + ՏԱՐԱԾՔ   ·   P2 — ՍԼԱՔՆԵՐ + ENTER', CX, 1078 - 4, 22, '#fff', { outline: 6 });
        }
      } else if (phase === 'play' && pt < 0.9) {
        ctx.save();
        ctx.globalAlpha = pt < 0.6 ? 1 : Math.max(0, (0.9 - pt) / 0.3);
        E.banner('GO!', CX, CY - 20, 260, '#8dff6e', pt);
        ctx.restore();
      } else if ((phase === 'end' || phase === 'over') && winner) {
        var msg = winner.p.name + (matchOver ? ' — ՉԵՄՊԻՈՆ Է!' : ' ՀԱՂԹԵՑ ՓՈՒԼԸ!');
        E.banner(msg, CX, 150, matchOver ? 110 : 96, winner.p.color, pt);
      }
    }

    function render() {
      drawBG();

      var rows = tiles.slice().sort(function (a, b) {
        var fa = a.state === 'fall' ? 0 : 1, fb = b.state === 'fall' ? 0 : 1;
        return fa - fb || a.r - b.r;
      });
      rows.forEach(drawTile);

      var stand = ps.filter(function (q) { return !q.fell; });
      stand.sort(function (a, b) { return a.y - b.y; });
      stand.forEach(drawRing);
      stand.forEach(drawPlayer);
      ps.forEach(function (q) { if (q.fell && !q.gone) drawFalling(q); });

      if (phase === 'intro' || (phase === 'play' && pt < 1.2)) drawTags();

      E.drawParticles();
      drawHUD();
      drawBanners();
    }

    return { actionLabel: 'ԹՌԻՉՔ', init: init, update: update, render: render };
  });
})();
