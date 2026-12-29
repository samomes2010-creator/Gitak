/* ============================================================
   PARTY ARENA — игра 8: LAST PLAYER STANDING
   Выживи на арене: метеориты, вращающийся луч, ударные волны.
   Кнопка — ПРЫЖОК (через луч и волну). Раунд выигрывает
   последний выживший. Матч — до 2 побед в раундах.
   ============================================================ */
(function () {
  'use strict';
  if (!window.PartyGame) return;

  window.PartyGame.register('last', function (E) {
    var ctx = E.ctx, W = E.W, H = E.H, TAU = E.TAU, INK = E.INK;

    /* ---------- Параметры ---------- */
    var CX = W / 2, CY = 575;
    var R0 = 390, RMIN = 250, PR = 44, WINS = 2;
    var ACC = 1500, DRAG = 3.4;
    var JUMP_T = 0.72, JUMP_H = 130, JUMP_CD = 1.0;
    var MR = 112;                 /* радиус взрыва метеорита */
    var BEAM_HW = 17;             /* половина толщины луча */
    var BEAM_GRACE = 0.35;        /* после предупреждения луч ещё безвреден */
    var WAVE_V = 540, WAVE_HW = 20;
    var SHRINK_AT = 55, SHRINK_LEN = 35;
    var CONF = ['#ff4d6d', '#ffb703', '#3ddc84', '#3a86ff', '#b05cff', '#fff'];

    var ps = [], meteors = [], craters = [];
    var R = R0, phase = 'intro', pt = 0, round = 0, roundT = 0;
    var winner = null, champ = null, finished = false;
    var beam = { on: false, warn: 0, live: 0, ang: 0, dir: 1, spd: 0 };
    var wave = { on: false, r: 0, charge: 0, cd: 24 };
    var nextMeteor = 1.5, hint = null, shrinkWarned = false;

    /* ---------- Готовый фон (рисуется один раз) ---------- */
    var bgc = document.createElement('canvas');
    bgc.width = W; bgc.height = H;
    (function buildBG() {
      var c = bgc.getContext('2d');
      var g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#2d1b69');
      g.addColorStop(1, '#7b3fe4');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);

      c.fillStyle = 'rgba(255,255,255,.55)';
      for (var s = 0; s < 70; s++) {
        c.beginPath();
        c.arc(Math.random() * W, Math.random() * H, 1.5 + Math.random() * 3, 0, TAU);
        c.fill();
      }

      /* боковая стенка арены */
      c.lineWidth = 10; c.strokeStyle = INK; c.lineJoin = 'round';
      c.fillStyle = '#4a2c9a';
      c.beginPath(); c.arc(CX, CY + 26, R0 + 6, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = 'rgba(0,0,0,.2)';
      c.beginPath(); c.arc(CX, CY + 26, R0 + 6, 0, TAU); c.fill();

      /* пол арены */
      c.save();
      c.beginPath(); c.arc(CX, CY, R0, 0, TAU); c.clip();
      var tile = 78;
      for (var ty = -6; ty < 6; ty++) {
        for (var tx = -6; tx < 6; tx++) {
          c.fillStyle = (tx + ty) % 2 ? '#e8dcff' : '#d9c8ff';
          c.fillRect(CX + tx * tile, CY + ty * tile, tile, tile);
        }
      }
      c.strokeStyle = 'rgba(131,56,236,.28)';
      c.lineWidth = 8;
      c.beginPath(); c.arc(CX, CY, 150, 0, TAU); c.stroke();
      c.beginPath(); c.arc(CX, CY, 290, 0, TAU); c.stroke();
      c.restore();

      c.lineWidth = 10; c.strokeStyle = INK;
      c.beginPath(); c.arc(CX, CY, R0, 0, TAU); c.stroke();
      c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,.7)';
      c.beginPath(); c.arc(CX, CY, R0 - 14, 0, TAU); c.stroke();
    })();

    /* ---------- Инициализация ---------- */
    function init(players) {
      ps = players.map(function (p) {
        return {
          p: p, i: p.i,
          x: 0, y: 0, vx: 0, vy: 0,
          dead: false, wins: 0, face: 0, sq: 0, hop: Math.random() * 6,
          jt: 0, jcd: 0, z: 0, safeT: 0, cheer: 0,
          ai: { t: Math.random() * 0.3, ix: 0, iy: 0, skill: 0.55 + Math.random() * 0.35, aggr: 0.2 + Math.random() * 0.6, blind: false, orbit: Math.random() < 0.5 ? 1 : -1 }
        };
      });
      round = 0; winner = null; champ = null; finished = false;
      startRound();
    }

    function startRound() {
      round++;
      R = R0; roundT = 0; phase = 'intro'; pt = 0; winner = null;
      meteors = []; craters = [];
      beam.on = false; beam.warn = 0; beam.live = 0; beam.ang = 0; beam.dir = round % 2 ? 1 : -1; beam.spd = 0;
      wave.on = false; wave.r = 0; wave.charge = 0; wave.cd = 24;
      nextMeteor = 1.5; hint = null; shrinkWarned = false;
      var n = ps.length;
      ps.forEach(function (q, k) {
        var a = -Math.PI / 2 + k / n * TAU;
        q.x = CX + Math.cos(a) * R0 * 0.5;
        q.y = CY + Math.sin(a) * R0 * 0.5;
        q.vx = 0; q.vy = 0;
        q.dead = false; q.sq = 0; q.jt = 0; q.jcd = 0; q.z = 0; q.safeT = 0; q.cheer = 0;
        q.face = a + Math.PI;
        q.ai.t = Math.random() * 0.3; q.ai.ix = 0; q.ai.iy = 0; q.ai.blind = false;
      });
      E.sfx('tick');
    }

    function alive() {
      return ps.filter(function (q) { return !q.dead; });
    }

    function setHint(str) { hint = { s: str, t: 1.9 }; }

    /* ---------- Опасности ---------- */
    function beamHits(q, ang) {
      var dx = q.x - CX, dy = q.y - CY;
      var c = Math.cos(ang), s = Math.sin(ang);
      var lx = dx * c + dy * s;
      var ly = -dx * s + dy * c;
      return Math.abs(lx) < R + 30 && Math.abs(ly) < BEAM_HW + PR * 0.5;
    }

    function waveHits(q) {
      var d = Math.hypot(q.x - CX, q.y - CY);
      return Math.abs(d - wave.r) < WAVE_HW + PR * 0.5;
    }

    function kill(q) {
      if (q.dead) return;
      q.dead = true;
      E.burst(q.x, q.y - 40, 18, { colors: [q.p.color, '#ffffff', '#ffd60a'], speed: 500, shape: 'star', size: 18, life: 0.75, drag: 2.5 });
      E.spawn({ x: q.x, y: q.y, shape: 'ring', size: 20, grow: 600, life: 0.4, color: '#ffffff' });
      E.shake(14);
      E.sfx('fall');
    }

    function spawnMeteor() {
      if (meteors.length >= 9) return;
      var al = alive(), x, y;
      if (al.length && Math.random() < 0.55) {
        var q = al[Math.floor(Math.random() * al.length)];
        x = q.x + q.vx * 0.45 + (Math.random() - 0.5) * 80;
        y = q.y + q.vy * 0.45 + (Math.random() - 0.5) * 80;
      } else {
        var a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * (R - 50);
        x = CX + Math.cos(a) * rr;
        y = CY + Math.sin(a) * rr;
      }
      var dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy);
      var lim = R - 30;
      if (d > lim) { x = CX + dx / d * lim; y = CY + dy / d * lim; }
      var T = Math.max(0.8, 1.2 - Math.min(0.4, roundT * 0.006));
      meteors.push({ x: x, y: y, t: 0, T: T });
    }

    function impact(m) {
      var hit = false;
      ps.forEach(function (q) {
        if (q.dead) return;
        if (Math.hypot(q.x - m.x, q.y - m.y) < MR + PR * 0.3) { kill(q); hit = true; }
      });
      craters.push({ x: m.x, y: m.y, t: 0 });
      if (craters.length > 14) craters.shift();
      E.burst(m.x, m.y, 12, { colors: ['#ff4d4d', '#ffb703', '#ffe14d', '#555'], speed: 480, size: 20, life: 0.55, drag: 2 });
      E.spawn({ x: m.x, y: m.y, shape: 'ring', size: 20, grow: 800, life: 0.4, color: '#ffd60a' });
      E.shake(hit ? 14 : 7);
      E.sfx(hit ? 'hit' : 'splash');
    }

    function updateHazards(dt) {
      var k;
      roundT += dt;

      /* арена сжимается в конце раунда */
      if (roundT > SHRINK_AT) {
        R = Math.max(RMIN, R0 - (roundT - SHRINK_AT) * (R0 - RMIN) / SHRINK_LEN);
        if (!shrinkWarned) { shrinkWarned = true; setHint('ԱՐԵՆԱՆ ՆԵՂԱՆՈՒՄ Է!'); }
      }

      /* метеориты */
      nextMeteor -= dt;
      if (nextMeteor <= 0) {
        var iv = Math.max(0.38, 1.7 - roundT * 0.022);
        nextMeteor = iv * (0.8 + Math.random() * 0.4);
        spawnMeteor();
        if (roundT > 20 && Math.random() < 0.35) spawnMeteor();
      }
      for (k = meteors.length - 1; k >= 0; k--) {
        var m = meteors[k];
        m.t += dt;
        if (m.t >= m.T) { impact(m); meteors.splice(k, 1); }
      }

      /* вращающийся луч */
      if (!beam.on && roundT > 14) {
        beam.on = true; beam.warn = 1.3; beam.live = 0;
        beam.ang = Math.random() * TAU;
        setHint('ՃԱՌԱԳԱՅԹ! ԹՌԻՐ!');
        E.sfx('go');
      }
      if (beam.on) {
        beam.warn = Math.max(0, beam.warn - dt);
        if (beam.warn <= 0) {
          beam.live += dt;
          beam.spd = Math.min(2.5, 1.1 + (roundT - 14) * 0.025);
          beam.ang += beam.dir * beam.spd * dt;
        }
      }

      /* ударная волна */
      if (!wave.on && wave.charge <= 0) {
        wave.cd -= dt;
        if (wave.cd <= 0) { wave.charge = 0.9; setHint('ԱԼԻՔ! ԹՌԻՐ!'); E.sfx('go'); }
      }
      if (wave.charge > 0) {
        wave.charge -= dt;
        if (wave.charge <= 0) { wave.on = true; wave.r = 30; E.shake(8); E.sfx('hit'); }
      }
      if (wave.on) {
        wave.r += WAVE_V * dt;
        if (wave.r > R0 + 80) {
          wave.on = false;
          wave.cd = Math.max(3.5, 8 - Math.max(0, roundT - 26) * 0.05);
        }
      }

      /* попадания луча и волны (в прыжке — безопасно) */
      ps.forEach(function (q) {
        if (q.dead || q.jt > 0 || q.safeT > 0) return;   /* в прыжке и сразу после — безопасно */
        if (beam.on && beam.live > BEAM_GRACE && beamHits(q, beam.ang)) kill(q);
        else if (wave.on && waveHits(q)) kill(q);
      });

      if (hint) { hint.t -= dt; if (hint.t <= 0) hint = null; }
    }

    /* ---------- Бот ---------- */
    function think(q) {
      var a = q.ai, k;
      var dx = q.x - CX, dy = q.y - CY, d = Math.hypot(dx, dy) || 1;
      var want = Math.min(R * 0.5, R - 130);
      var ix = -dx / d * (d - want) / 160 + (-dy / d) * 0.25 * a.orbit;
      var iy = -dy / d * (d - want) / 160 + (dx / d) * 0.25 * a.orbit;

      var near = null, nd = 1e9;
      for (k = 0; k < ps.length; k++) {
        var o = ps[k];
        if (o === q || o.dead) continue;
        var od = Math.hypot(o.x - q.x, o.y - q.y);
        if (od < nd) { nd = od; near = o; }
        if (od < 170 && od > 1) { ix += (q.x - o.x) / od * 0.9; iy += (q.y - o.y) / od * 0.9; }
      }
      if (near && a.aggr > 0.55 && nd > 170 && nd < 360) {
        ix += (near.x - q.x) / nd * 0.7; iy += (near.y - q.y) / nd * 0.7;
      }

      a.blind = Math.random() < (1 - a.skill) * 0.2;
      var flee = false;
      if (beam.on && beam.live < 1.2 && !(a.blind && Math.random() < 0.5)) {
        var bc = Math.cos(beam.ang), bs = Math.sin(beam.ang);
        var bly = -dx * bs + dy * bc;
        if (Math.abs(bly) < 110) {
          var sg = bly >= 0 ? 1 : -1;
          ix += -bs * sg * 3; iy += bc * sg * 3;
          flee = true;
        }
      }
      if (!(a.blind && Math.random() < 0.5)) {
        for (k = 0; k < meteors.length; k++) {
          var m = meteors[k];
          var md = Math.hypot(q.x - m.x, q.y - m.y) || 1;
          var safe = MR + PR + 40;
          if (md < safe) {
            var w = 3.5 * (safe - md) / safe + 1.2;
            ix += (q.x - m.x) / md * w; iy += (q.y - m.y) / md * w;
            flee = true;
          }
        }
      }

      var l = Math.hypot(ix, iy);
      if (l > 1) { ix /= l; iy /= l; l = 1; }
      if (!flee && l < 0.18) { ix = 0; iy = 0; }
      else {
        var ang = Math.atan2(iy, ix) + (Math.random() - 0.5) * (1 - a.skill) * 0.8;
        ix = Math.cos(ang) * l; iy = Math.sin(ang) * l;
      }
      a.ix = ix; a.iy = iy;
    }

    function bot(q, dt) {
      var a = q.ai;
      a.t -= dt;
      if (a.t <= 0) {
        a.t = 0.12 + Math.random() * 0.2 * (1.4 - a.skill);
        think(q);
      }
      var press = false;
      if (q.jt === 0 && q.jcd <= 0 && !a.blind) {
        var la = 0.03 + a.skill * 0.08;
        if (beam.on && beam.warn <= 0) {
          if (beamHits(q, beam.ang) || beamHits(q, beam.ang + beam.dir * beam.spd * la)) press = true;
        }
        if (wave.on) {
          var rel = Math.hypot(q.x - CX, q.y - CY) - wave.r;
          if (rel > -(WAVE_HW + PR * 0.5) && rel < WAVE_V * la + WAVE_HW + PR * 0.5) press = true;
        }
      }
      return { x: a.ix, y: a.iy, press: press };
    }

    /* ---------- Физика ---------- */
    function collide(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      var min = PR * 2;
      if (d >= min || d < 0.001) return;
      var nx = dx / d, ny = dy / d;
      var ov = min - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2;
      b.x += nx * ov / 2; b.y += ny * ov / 2;
      var vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (vn <= 0) return;
      var j = 1.5 * vn / 2;
      a.vx -= j * nx; a.vy -= j * ny;
      b.vx += j * nx; b.vy += j * ny;
      E.burst((a.x + b.x) / 2, (a.y + b.y) / 2, 5, { colors: ['#ffffff', '#ffe14d'], speed: 300, shape: 'star', size: 13, life: 0.35 });
      E.shake(3 + Math.min(1, vn / 900) * 5);
      E.sfx('hit');
      a.sq = 1; b.sq = 1;
    }

    function physics(dt, control) {
      var moving = phase !== 'intro';
      ps.forEach(function (q) {
        q.sq = Math.max(0, q.sq - dt * 4);
        q.jcd = Math.max(0, q.jcd - dt);
        q.safeT = Math.max(0, q.safeT - dt);
        if (q.dead) return;

        /* прыжок */
        if (q.jt > 0) {
          q.jt += dt;
          if (q.jt >= JUMP_T) {
            q.jt = 0; q.z = 0; q.sq = 0.7; q.safeT = 0.18;
            E.burst(q.x, q.y, 6, { colors: ['#ffffff', '#e0d0ff'], speed: 220, size: 12, life: 0.35, drag: 3 });
          } else {
            q.z = JUMP_H * Math.sin(Math.PI * q.jt / JUMP_T);
          }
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

        var acc = ACC * (q.jt > 0 ? 0.75 : 1);
        q.vx += ix * acc * dt;
        q.vy += iy * acc * dt;
        if (m > 0.15) q.face = Math.atan2(iy, ix);

        if (press && control && q.jt === 0 && q.jcd <= 0) {
          q.jt = 0.0001; q.jcd = JUMP_CD; q.sq = 0.6;
          E.sfx('dash');
          E.burst(q.x, q.y, 5, { colors: ['#ffffff'], speed: 160, size: 13, life: 0.3, drag: 3 });
        }

        var k = Math.exp(-DRAG * dt);
        q.vx *= k; q.vy *= k;
        q.x += q.vx * dt; q.y += q.vy * dt;

        /* круглая стенка арены */
        var ddx = q.x - CX, ddy = q.y - CY;
        var dd = Math.sqrt(ddx * ddx + ddy * ddy);
        var maxd = R - PR - 4;
        if (dd > maxd && dd > 0) {
          var nx = ddx / dd, ny = ddy / dd;
          q.x = CX + nx * maxd; q.y = CY + ny * maxd;
          var vn = q.vx * nx + q.vy * ny;
          if (vn > 0) { q.vx -= 1.4 * vn * nx; q.vy -= 1.4 * vn * ny; }
        }

        q.hop += Math.min(Math.hypot(q.vx, q.vy), 500) * dt * 0.022;
      });

      if (moving) {
        for (var i = 0; i < ps.length; i++) {
          if (ps[i].dead) continue;
          for (var j = i + 1; j < ps.length; j++) {
            if (!ps[j].dead) collide(ps[i], ps[j]);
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
    function endRound(w) {
      phase = 'roundend'; pt = 0;
      winner = w;
      beam.on = false; wave.on = false; wave.charge = 0;
      meteors = [];
      if (w) { w.wins++; w.cheer = 1; E.sfx('win'); }
    }

    function update(dt) {
      pt += dt;
      var f;

      if (phase === 'intro') {
        if (pt > 1.9) { phase = 'play'; pt = 0; E.sfx('go'); }
      }

      physics(dt, phase === 'play');

      if (phase === 'play') {
        updateHazards(dt);
        var al = alive();
        var need = ps.length > 1 ? 1 : 0;
        if (al.length <= need) endRound(al[0] || null);
        else if (roundT > 140) endRound(null);
      } else if (phase === 'roundend') {
        if (pt > 2.8) {
          if (winner && winner.wins >= WINS) {
            champ = winner; phase = 'end'; pt = 0;
          } else {
            startRound();
          }
        }
      } else if (phase === 'end') {
        confetti();
        if (!finished && pt > 3.4) {
          finished = true;
          var sorted = ps.slice().sort(function (a, b) { return b.wins - a.wins; });
          var line = sorted.map(function (q) { return q.p.name + ' ' + q.wins; }).join('   ·   ');
          var rk = E.rankBy(ps.map(function (q) { return { i: q.i, v: q.wins * 10 + (q === champ ? 1 : 0) }; }));
          E.finish({ icon: '👑', title: champ.p.name + ' — ՀԱՂԹՈՂ Է!', text: line, ranking: rk.ranking, places: rk.places });
        }
      }

      for (f = craters.length - 1; f >= 0; f--) {
        craters[f].t += dt;
        if (craters[f].t > 4) craters.splice(f, 1);
      }
    }

    /* ---------- Рисование ---------- */
    function drawVoid() {
      if (R >= R0 - 0.5) return;
      ctx.save();
      ctx.fillStyle = 'rgba(30,10,70,.88)';
      ctx.beginPath();
      ctx.arc(CX, CY, R0 - 3, 0, TAU);
      ctx.arc(CX, CY, R, 0, TAU, true);
      ctx.fill('evenodd');
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(255,77,109,' + (0.7 + Math.sin(E.time * 8) * 0.3).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(CX, CY, R, 0, TAU); ctx.stroke();
      ctx.restore();
    }

    function drawCraters() {
      craters.forEach(function (c) {
        ctx.fillStyle = 'rgba(40,15,70,' + (0.45 * (1 - c.t / 4)).toFixed(3) + ')';
        ctx.beginPath(); ctx.ellipse(c.x, c.y, 70, 50, 0, 0, TAU); ctx.fill();
      });
    }

    function drawMeteorMarks() {
      meteors.forEach(function (m) {
        var k = Math.min(1, m.t / m.T);
        ctx.save();
        ctx.globalAlpha = 0.28 + k * 0.3;
        ctx.fillStyle = '#ff3b3b';
        ctx.beginPath(); ctx.arc(m.x, m.y, MR * k, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.5 + 0.4 * Math.abs(Math.sin(E.time * 14));
        ctx.lineWidth = 7; ctx.strokeStyle = '#ff4d4d';
        ctx.beginPath(); ctx.arc(m.x, m.y, MR, 0, TAU); ctx.stroke();
        ctx.restore();
      });
    }

    function drawMeteorFall() {
      meteors.forEach(function (m) {
        var k = m.t / m.T;
        if (k < 0.65) return;
        var u = (k - 0.65) / 0.35;
        var fy = m.y - (1 - u) * 700;
        var fx = m.x - (1 - u) * 160;
        ctx.save();
        ctx.fillStyle = 'rgba(255,150,40,.55)';
        ctx.beginPath();
        ctx.moveTo(fx - 26, fy - 10); ctx.lineTo(fx - 140, fy - 150); ctx.lineTo(fx + 20, fy - 26);
        ctx.closePath(); ctx.fill();
        ctx.lineWidth = 6; ctx.strokeStyle = INK;
        ctx.fillStyle = '#6b4f4f';
        ctx.beginPath(); ctx.arc(fx, fy, 38, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff9e00';
        ctx.beginPath(); ctx.arc(fx - 8, fy + 6, 20, 0, TAU); ctx.fill();
        ctx.restore();
      });
    }

    function drawWave() {
      if (!wave.on && wave.charge <= 0) return;
      ctx.save();
      ctx.beginPath(); ctx.arc(CX, CY, R0 - 2, 0, TAU); ctx.clip();
      if (wave.charge > 0) {
        var p = 1 - wave.charge / 0.9;
        ctx.globalAlpha = 0.5 + 0.4 * Math.sin(E.time * 24);
        ctx.lineWidth = 12; ctx.strokeStyle = '#ffd60a';
        ctx.beginPath(); ctx.arc(CX, CY, 40 + p * 40, 0, TAU); ctx.stroke();
      } else {
        ctx.lineWidth = WAVE_HW * 2 + 12; ctx.strokeStyle = INK;
        ctx.beginPath(); ctx.arc(CX, CY, wave.r, 0, TAU); ctx.stroke();
        ctx.lineWidth = WAVE_HW * 2; ctx.strokeStyle = '#ffb703';
        ctx.beginPath(); ctx.arc(CX, CY, wave.r, 0, TAU); ctx.stroke();
        ctx.lineWidth = WAVE_HW; ctx.strokeStyle = '#fff6a0';
        ctx.beginPath(); ctx.arc(CX, CY, wave.r, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }

    function drawBeam() {
      if (!beam.on) return;
      var L = R + 24;
      ctx.save();
      ctx.translate(CX, CY);
      ctx.rotate(beam.ang);
      ctx.globalAlpha = beam.warn > 0 ? 0.25 + 0.25 * Math.sin(E.time * 20) : (beam.live < BEAM_GRACE ? 0.55 + 0.3 * Math.sin(E.time * 30) : 1);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6; ctx.strokeStyle = INK;
      ctx.fillStyle = '#ff5d6c';
      E.rr(-L, -BEAM_HW, L * 2, BEAM_HW * 2, 20); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      for (var x = -L + 30; x < L - 70; x += 90) {
        ctx.fillRect(x, -BEAM_HW + 6, 36, BEAM_HW * 2 - 12);
      }
      ctx.restore();

      ctx.save();
      ctx.lineWidth = 6; ctx.strokeStyle = INK;
      ctx.fillStyle = '#3b3b52';
      ctx.beginPath(); ctx.arc(CX, CY, 46, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd60a';
      ctx.beginPath(); ctx.arc(CX, CY, 20, 0, TAU); ctx.fill();
      ctx.restore();
    }

    function drawRing(q) {
      if (q.jcd <= 0) return;
      ctx.save();
      ctx.lineWidth = 6;
      ctx.strokeStyle = q.p.color;
      ctx.globalAlpha = 0.3;
      ctx.beginPath(); ctx.arc(q.x, q.y, PR + 4, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.arc(q.x, q.y, PR + 4, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - q.jcd / JUMP_CD));
      ctx.stroke();
      ctx.restore();
    }

    function isWinner(q) {
      return (phase === 'roundend' && winner === q) || (phase === 'end' && champ === q);
    }

    function drawPlayer(q) {
      if (q.dead) return;
      var sp = Math.hypot(q.vx, q.vy);
      var z = q.z + (q.jt === 0 && sp > 50 ? Math.abs(Math.sin(q.hop)) * 10 : 0);
      var cel = isWinner(q);
      if (cel) z += Math.abs(Math.sin(E.time * 9)) * 46;
      var sx = 1 + q.sq * 0.2;
      var sy = 1 - q.sq * 0.16 + Math.sin(E.time * 3 + q.i) * 0.02;
      var mood = (cel || q.jt > 0) ? 'happy' : 'idle';
      var tilt = Math.max(-0.22, Math.min(0.22, q.vx * 0.0004));
      E.drawBlob(q.x, q.y, PR, q.p, { z: z, sx: sx, sy: sy, look: q.face, mood: mood, tilt: tilt });
    }

    function drawTags() {
      ps.forEach(function (q) {
        if (q.dead) return;
        var bob = Math.sin(E.time * 6) * 6;
        E.text(q.p.name, q.x, q.y - 140, 28, '#fff', { outline: 7 });
        if (E.ctl(q.i)) {
          var ax = q.x, ay = q.y - 178 + bob;
          ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(ax - 18, ay - 14); ctx.lineTo(ax + 18, ay - 14); ctx.lineTo(ax, ay + 16);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      });
    }

    function drawHUD() {
      var n = ps.length, cw = 240, gap = 18, h = 84, y = 20;
      cw = Math.min(cw, Math.floor((W - 40 - (n - 1) * gap) / n));
      var x0 = (W - (n * cw + (n - 1) * gap)) / 2;

      ps.forEach(function (q, k) {
        var x = x0 + k * (cw + gap);
        var out = q.dead && phase !== 'intro';
        ctx.save();
        ctx.globalAlpha = out ? 0.5 : 1;
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        E.rr(x, y + 8, cw, h, 26); ctx.fill();
        var g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, q.p.color);
        g.addColorStop(1, q.p.dark);
        ctx.fillStyle = g;
        E.rr(x, y, cw, h, 26); ctx.fill();
        ctx.lineWidth = 6; ctx.strokeStyle = INK;
        ctx.stroke();

        E.text(q.p.name, x + cw / 2, y + 26, (n > 5 ? 23 : 30), '#fff', { outline: 6 });

        /* звёзды побед */
        var sw = 44, sx0 = x + cw / 2 - (WINS - 1) * sw / 2;
        for (var s = 0; s < WINS; s++) {
          E.star(sx0 + s * sw, y + 58, 17, 0);
          ctx.lineWidth = 4; ctx.strokeStyle = INK;
          ctx.fillStyle = s < q.wins ? '#ffd60a' : 'rgba(0,0,0,.35)';
          ctx.fill(); ctx.stroke();
        }

        if (out) {
          ctx.lineWidth = 9; ctx.strokeStyle = '#ff4d4d'; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x + cw - 50, y + 20); ctx.lineTo(x + cw - 22, y + 48);
          ctx.moveTo(x + cw - 22, y + 20); ctx.lineTo(x + cw - 50, y + 48);
          ctx.stroke();
        }
        ctx.restore();
      });

      ctx.save();
      ctx.translate(CX, 135);
      ctx.fillStyle = '#ffffff';
      E.rr(-110, -28, 220, 56, 28); ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      E.text('ՓՈՒԼ ' + round, 0, 2, 34, INK, { outline: 0 });
      ctx.restore();

      if (hint && phase === 'play') {
        var a = hint.t > 0.4 ? 1 : hint.t / 0.4;
        ctx.save();
        ctx.globalAlpha = a;
        var col = (Math.floor(E.time * 8) % 2) ? '#ffd60a' : '#ffffff';
        E.text(hint.s, CX, 235, 58, col, { outline: 12 });
        ctx.restore();
      }
    }

    function drawBanners() {
      var a;
      if (phase === 'intro') {
        a = pt < 1.6 ? 1 : Math.max(0, (1.9 - pt) / 0.3);
        ctx.save();
        ctx.globalAlpha = a;
        E.banner('ԱՊՐԻՐ!', CX, CY - 40, 190, '#ffd60a', pt);
        E.text('ՎԵՐՋԻՆ ՄՆԱՑԱԾԸ ՀԱՂԹՈՒՄ Է ՓՈՒԼԸ · ՄԻՆՉԵՎ ' + WINS + ' ՀԱՂԹԱՆԱԿ', CX, CY + 90, 40, '#fff', { outline: 9 });
        ctx.restore();
        E.text('ՋՈՅՍՏԻՔ — ՇԱՐԺՎԵԼ   ·   ԿՈՃԱԿ — ԹՌԻՉՔ (ՃԱՌԱԳԱՅԹԻ ԵՎ ԱԼԻՔՆԵՐԻ ՎԵՐՈՎ)', CX, 1010, 30, '#fff', { outline: 7 });
        E.text('ՍՏԵՂՆԱՇԱՐ՝ P1 — WASD + ՏԱՐԱԾՔ   ·   P2 — ՍԼԱՔՆԵՐ + ENTER', CX, 1048, 24, '#fff', { outline: 6 });
      } else if (phase === 'play' && pt < 0.9) {
        ctx.save();
        ctx.globalAlpha = pt < 0.6 ? 1 : Math.max(0, (0.9 - pt) / 0.3);
        E.banner('GO!', CX, CY - 20, 260, '#8dff6e', pt);
        ctx.restore();
      } else if (phase === 'roundend' && pt > 0.5) {
        var msg = winner ? winner.p.name + ' ԱՊՐԵՑ!' : 'ՈՉ ՈՔ ՉԱՊՐԵՑ!';
        E.banner(msg, CX, CY - 20, 110, winner ? winner.p.color : '#ffd60a', pt - 0.5);
      } else if (phase === 'end') {
        E.banner(champ.p.name + ' — ՉԵՄՊԻՈՆ Է!', CX, 250, 110, champ.p.color, pt);
      }
    }

    function render() {
      ctx.drawImage(bgc, 0, 0);
      drawVoid();
      drawCraters();
      drawMeteorMarks();
      drawWave();
      drawBeam();

      var list = ps.slice().sort(function (a, b) { return a.y - b.y; });
      list.forEach(drawRing);
      list.forEach(drawPlayer);
      drawMeteorFall();

      if (phase === 'intro' || (phase === 'play' && pt < 1.2)) drawTags();

      E.drawParticles();
      drawHUD();
      drawBanners();
    }

    return { actionLabel: 'ԹՌԻՉՔ', init: init, update: update, render: render };
  });
})();
