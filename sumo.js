/* =====================================================
   PARTY ARENA — sumo.js
   Мини-игра SUMO: столкни соперников с арены.
   Арена со временем сужается. Первый до 3 побед.
   ===================================================== */
(function () {
  'use strict';
  if (!window.PartyGame) return;

  window.PartyGame.register('sumo', function (E) {
    var ctx = E.ctx, W = E.W, H = E.H, TAU = E.TAU, INK = E.INK;

    var CX = W / 2, CY = 570;
    var R0 = 449, RMIN = 259, PR = 50, THICK = 40, WINS = 3;
    var ACC = 1100, DRAG = 3.3, DASH_V = 840, DASH_T = 0.28, DASH_CD = 1.5;
    var CONF = ['#ff4d6d', '#ffb703', '#3ddc84', '#3a86ff', '#b05cff', '#fff'];

    var ps = [];
    var R = R0, phase = 'intro', pt = 0, round = 0, roundT = 0;
    var winner = null, matchOver = false, finished = false;

    var bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#7fdcff');
    bgGrad.addColorStop(0.35, '#35b6f0');
    bgGrad.addColorStop(1, '#1560c8');

    var bubbles = [];
    for (var b = 0; b < 14; b++) {
      bubbles.push({ x: Math.random() * W, y: Math.random() * H, r: 6 + Math.random() * 14, sp: 12 + Math.random() * 25, ph: Math.random() * 6 });
    }

    /* ---------- Инициализация ---------- */
    function init(players) {
      ps = players.map(function (p) {
        return {
          p: p, i: p.i,
          x: 0, y: 0, vx: 0, vy: 0,
          fell: false, fallT: 0, gone: false, fellAt: 0, splashed: false,
          dash: 0, cd: 0, stun: 0, face: 0, wins: 0, sq: 0, hop: Math.random() * 6,
          cheer: 0, trail: 0,
          ai: { t: Math.random() * 0.3, ix: 0, iy: 0, skill: 0.55 + Math.random() * 0.35, aggr: 0.25 + Math.random() * 0.35, dashNow: false }
        };
      });
      round = 0; matchOver = false; finished = false; winner = null;
      startRound();
    }

    function startRound() {
      round++;
      R = R0; roundT = 0; phase = 'intro'; pt = 0; winner = null;
      var n = ps.length;
      var off = -Math.PI / 2 + (round % 2 ? 0 : Math.PI / n);
      ps.forEach(function (q, k) {
        var a = off + k / n * TAU;
        q.x = CX + Math.cos(a) * R0 * 0.55;
        q.y = CY + Math.sin(a) * R0 * 0.55;
        q.vx = 0; q.vy = 0;
        q.fell = false; q.gone = false; q.fallT = 0; q.splashed = false;
        q.dash = 0; q.cd = 0; q.stun = 0; q.sq = 0; q.cheer = 0;
        q.face = a + Math.PI;
        q.ai.t = Math.random() * 0.3; q.ai.ix = 0; q.ai.iy = 0; q.ai.dashNow = false;
      });
      E.sfx('tick');
    }

    /* ---------- Бот ---------- */
    function think(q) {
      var a = q.ai, best = null, bd = 1e9;
      var dc = Math.hypot(q.x - CX, q.y - CY);
      for (var k = 0; k < ps.length; k++) {
        var o = ps[k];
        if (o === q || o.fell) continue;
        var d = Math.hypot(o.x - q.x, o.y - q.y);
        if (d < bd) { bd = d; best = o; }
      }
      var ix = 0, iy = 0;
      if (dc > R - 100) {
        ix = CX - q.x; iy = CY - q.y;
      } else if (best) {
        if (bd < 160) {
          ix = best.x - q.x; iy = best.y - q.y;
        } else {
          var ex = best.x - CX, ey = best.y - CY, el = Math.hypot(ex, ey) || 1;
          ix = best.x - ex / el * 80 - q.x;
          iy = best.y - ey / el * 80 - q.y;
        }
      }
      var l = Math.hypot(ix, iy) || 1;
      ix /= l; iy /= l;
      var ang = Math.atan2(iy, ix) + (Math.random() - 0.5) * (1 - a.skill) * 1.4;
      ix = Math.cos(ang); iy = Math.sin(ang);

      a.dashNow = false;
      if (best && dc <= R - 100 && q.cd <= 0 && bd < 260 && bd > 100 && Math.random() < a.aggr) {
        var tx = best.x - q.x, ty = best.y - q.y, tl = Math.hypot(tx, ty) || 1;
        ix = tx / tl; iy = ty / tl;
        if (Math.hypot(q.x + ix * 280 - CX, q.y + iy * 280 - CY) < R + 20) a.dashNow = true;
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
      var press = a.dashNow;
      a.dashNow = false;
      return { x: a.ix, y: a.iy, press: press };
    }

    /* ---------- Физика ---------- */
    function splash(x, y) {
      E.burst(x, y, 14, { colors: ['#d8f6ff', '#8fdcff', '#ffffff'], speed: 320, g: 900, size: 11, life: 0.7, up: true, drag: 0.5 });
      E.spawn({ x: x, y: y, shape: 'ring', size: 10, grow: 260, life: 0.5, color: '#fff' });
      E.sfx('splash');
    }

    function collide(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      var min = PR * 2;
      if (d >= min || d < 0.001) return;
      var nx = dx / d, ny = dy / d;
      var ov = min - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2;
      b.x += nx * ov / 2; b.y += ny * ov / 2;

      var ma = a.dash > 0 ? 2.2 : 1;
      var mb = b.dash > 0 ? 2.2 : 1;
      var vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (vn <= 0) return;

      var j = (1.95 * vn) / (1 / ma + 1 / mb);
      a.vx -= j / ma * nx; a.vy -= j / ma * ny;
      b.vx += j / mb * nx; b.vy += j / mb * ny;

      if (a.dash > 0) { b.vx += nx * 420; b.vy += ny * 420; b.stun = 0.3; a.dash = 0.05; }
      if (b.dash > 0) { a.vx -= nx * 420; a.vy -= ny * 420; a.stun = 0.3; b.dash = 0.05; }

      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var power = Math.min(1, vn / 900);
      E.burst(mx, my, 8, { colors: ['#ffffff', '#ffe14d', '#ffb703'], speed: 380, shape: 'star', size: 16, life: 0.45 });
      E.spawn({ x: mx, y: my, shape: 'ring', size: 20, grow: 420, life: 0.35, color: '#fff' });
      E.shake(5 + power * 10);
      E.sfx('hit');
      a.sq = 1; b.sq = 1;
    }

    function physics(dt, control) {
      var moving = phase !== 'intro';
      var k;

      ps.forEach(function (q) {
        q.sq = Math.max(0, q.sq - dt * 4);
        q.cd = Math.max(0, q.cd - dt);
        q.dash = Math.max(0, q.dash - dt);
        q.stun = Math.max(0, q.stun - dt);

        if (q.fell) {
          q.fallT += dt;
          q.x += q.vx * dt; q.y += q.vy * dt;
          k = Math.exp(-1.2 * dt);
          q.vx *= k; q.vy *= k;
          if (!q.splashed && q.fallT > 0.6) {
            q.splashed = true;
            splash(q.x, q.y + q.fallT * q.fallT * 520);
          }
          if (q.fallT > 0.75) q.gone = true;
          return;
        }
        if (!moving) return;

        var ix = 0, iy = 0, press = false;
        if (control && q.stun <= 0) {
          var c = E.ctl(q.i);
          if (c) { ix = c.x; iy = c.y; press = c.press; }
          else { var bt = bot(q, dt); ix = bt.x; iy = bt.y; press = bt.press; }
        }
        var m = Math.sqrt(ix * ix + iy * iy);
        if (m > 1) { ix /= m; iy /= m; m = 1; }

        var acc = ACC * (q.dash > 0 ? 0.3 : 1);
        q.vx += ix * acc * dt;
        q.vy += iy * acc * dt;
        if (m > 0.15) q.face = Math.atan2(iy, ix);

        if (press && control && q.cd <= 0 && q.stun <= 0) {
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
        q.hop += Math.min(sp, 500) * dt * 0.022;

        if (q.dash > 0) {
          q.trail -= dt;
          if (q.trail <= 0) {
            q.trail = 0.03;
            E.spawn({ x: q.x, y: q.y, size: 20, grow: 70, life: 0.35, color: '#fff', alpha: 0.6 });
          }
        }

        if (Math.hypot(q.x - CX, q.y - CY) > R + 6) {
          q.fell = true; q.fallT = 0; q.fellAt = E.time; q.splashed = false;
          E.sfx('fall');
        }
      });

      if (moving) {
        for (var i = 0; i < ps.length; i++) {
          for (var j = i + 1; j < ps.length; j++) {
            if (!ps[i].fell && !ps[j].fell) collide(ps[i], ps[j]);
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

    function checkEnd() {
      var alive = ps.filter(function (q) { return !q.fell; });
      if (alive.length > 1) return;
      var w = alive[0];
      if (!w) {
        w = ps.slice().sort(function (a, b) { return b.fellAt - a.fellAt; })[0];
      }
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
        if (roundT > 10) R = Math.max(RMIN, R0 - (roundT - 10) * 14);
      }

      physics(dt, phase === 'play');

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
      ctx.fillStyle = bgGrad;
      ctx.fillRect(-40, -40, W + 80, H + 80);

      var t = E.time;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (var k = 0; k < 7; k++) {
        var y0 = 120 + k * 150;
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.1 + k * 0.025).toFixed(3) + ')';
        ctx.beginPath();
        for (var x = -20; x <= W + 20; x += 80) {
          var y = y0 + Math.sin(x * 0.012 + t * 1.4 + k) * 12;
          if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 4;
      bubbles.forEach(function (bb) {
        bb.y -= bb.sp * 0.016;
        if (bb.y < -30) { bb.y = H + 30; bb.x = Math.random() * W; }
        ctx.beginPath();
        ctx.arc(bb.x + Math.sin(t + bb.ph) * 14, bb.y, bb.r, 0, TAU);
        ctx.stroke();
      });
    }

    function drawArena() {
      var danger = phase === 'play' && roundT > 10;

      ctx.fillStyle = 'rgba(0,40,110,.28)';
      ctx.beginPath(); ctx.arc(CX, CY + THICK + 28, R + 14, 0, TAU); ctx.fill();

      /* обводка */
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(CX, CY, R + 9, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(CX, CY + THICK, R + 9, 0, TAU); ctx.fill();
      ctx.fillRect(CX - R - 9, CY, 2 * R + 18, THICK);

      /* боковина */
      ctx.fillStyle = '#c4722f';
      ctx.beginPath(); ctx.arc(CX, CY + THICK, R, 0, TAU); ctx.fill();
      ctx.fillRect(CX - R, CY, 2 * R, THICK);
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      ctx.beginPath(); ctx.arc(CX, CY + THICK, R, 0, Math.PI); ctx.fill();

      /* верх */
      var g = ctx.createRadialGradient(CX, CY - R * 0.2, R * 0.1, CX, CY, R);
      g.addColorStop(0, '#fff6d8');
      g.addColorStop(1, '#ffd88f');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(CX, CY, R, 0, TAU); ctx.fill();

      /* бортик */
      var rim = '#ff5d8f';
      if (danger) rim = Math.sin(E.time * 9) > 0 ? '#ff3b3b' : '#ff8a8a';
      ctx.lineWidth = 28;
      ctx.strokeStyle = rim;
      ctx.beginPath(); ctx.arc(CX, CY, R - 14, 0, TAU); ctx.stroke();
      ctx.setLineDash([46, 46]);
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(CX, CY, R - 14, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.arc(CX, CY, R - 28, 0, TAU); ctx.stroke();

      /* разметка */
      ctx.strokeStyle = 'rgba(176,110,40,.35)';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(CX, CY, R * 0.5, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(176,110,40,.45)';
      ctx.fillRect(CX - 95, CY - 6, 70, 12);
      ctx.fillRect(CX + 25, CY - 6, 70, 12);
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
        ctx.arc(q.x, q.y, PR + 4, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - q.cd / DASH_CD));
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(q.x, q.y, PR + 4, 0, TAU); ctx.stroke();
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
      if (q.stun > 0) mood = 'ooh';
      else if (celebrate || q.dash > 0) mood = 'happy';
      var tilt = Math.max(-0.22, Math.min(0.22, q.vx * 0.0004));
      E.drawBlob(q.x, q.y, PR, q.p, { z: z, sx: sx, sy: sy, look: q.face, mood: mood, tilt: tilt });

      if (q.stun > 0) {
        ctx.fillStyle = '#ffd60a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        for (var s = 0; s < 3; s++) {
          var a = E.time * 8 + s * 2.09;
          E.star(q.x + Math.cos(a) * 36, q.y - PR * 2.3 + Math.sin(a) * 10, 11, a);
          ctx.fill(); ctx.stroke();
        }
      }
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
        E.text('ԽԱՂԸ ՄԻՆՉԵՎ ' + WINS + ' ՀԱՂԹԱՆԱԿ', CX, CY + 110, 54, '#fff', { outline: 10 });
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

      if (phase === 'play' && roundT > 9.5 && roundT < 12.5) {
        ctx.save();
        ctx.globalAlpha = 0.6 + Math.sin(E.time * 10) * 0.4;
        E.text('ԱՐԵՆԱՆ ՆԵՂԱՆՈՒՄ Է!', CX, 150, 44, '#ff6b6b', { outline: 9 });
        ctx.restore();
      }
    }

    function render() {
      drawBG();

      ps.forEach(function (q) { if (q.fell && !q.gone) drawFalling(q); });

      drawArena();

      var stand = ps.filter(function (q) { return !q.fell; });
      stand.sort(function (a, b) { return a.y - b.y; });
      stand.forEach(drawRing);
      stand.forEach(drawPlayer);

      if (phase === 'intro' || (phase === 'play' && pt < 1.2)) drawTags();

      E.drawParticles();
      drawHUD();
      drawBanners();
    }

    return { actionLabel: 'ԹԱՓ', init: init, update: update, render: render };
  });
})();
