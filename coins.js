/* ============================================================
   PARTY ARENA — игра 5: COIN COLLECTOR
   60 секунд: собирай монеты, не наступай на бомбы,
   рывком выбивай монеты у соперников.
   ============================================================ */
(function () {
  'use strict';
  if (!window.PartyGame) return;

  window.PartyGame.register('coins', function (E) {
    var ctx = E.ctx, W = E.W, H = E.H, TAU = E.TAU, INK = E.INK;

    /* ---------- Параметры ---------- */
    var FX = 100, FY = 150, FW = 1720, FH = 880, FT = 22;
    var CX = FX + FW / 2, CY = FY + FH / 2;
    var PR = 44, TIME = 60;
    var ACC = 1500, DRAG = 3.4;
    var DASH_V = 760, DASH_T = 0.22, DASH_CD = 1.6;
    var MAXC = 12, MAXB = 3;
    var CONF = ['#ff4d6d', '#ffb703', '#3ddc84', '#3a86ff', '#b05cff', '#fff'];

    var ps = [], coins = [], floats = [];
    var phase = 'intro', pt = 0, timeLeft = TIME, finished = false;
    var winners = [], spawnT = 0, bombT = 0, lastSec = TIME;

    /* ---------- Готовый фон (рисуется один раз) ---------- */
    function rrect(c, x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    }

    var bgc = document.createElement('canvas');
    bgc.width = W; bgc.height = H;
    (function buildBG() {
      var c = bgc.getContext('2d');
      var g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#ffd86e');
      g.addColorStop(1, '#ff8e53');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);

      c.fillStyle = 'rgba(255,255,255,.12)';
      for (var s = -H; s < W; s += 160) {
        c.beginPath();
        c.moveTo(s, 0); c.lineTo(s + 80, 0); c.lineTo(s + 80 + H, H); c.lineTo(s + H, H);
        c.closePath(); c.fill();
      }

      c.fillStyle = 'rgba(0,0,0,.18)';
      rrect(c, FX + 6, FY + FT + 18, FW, FH, 46); c.fill();

      c.fillStyle = '#2f9e57';
      rrect(c, FX, FY + FT, FW, FH, 46); c.fill();
      c.lineWidth = 8; c.strokeStyle = INK; c.lineJoin = 'round';
      c.stroke();

      c.save();
      rrect(c, FX, FY, FW, FH, 46); c.clip();
      var tile = 80;
      for (var ty = 0; ty * tile < FH + tile; ty++) {
        for (var tx = 0; tx * tile < FW + tile; tx++) {
          c.fillStyle = (tx + ty) % 2 ? '#7ddc5a' : '#70d053';
          c.fillRect(FX + tx * tile, FY + ty * tile, tile, tile);
        }
      }
      c.strokeStyle = 'rgba(255,255,255,.45)';
      c.lineWidth = 8;
      c.beginPath(); c.arc(CX, CY, 150, 0, TAU); c.stroke();
      c.beginPath(); c.moveTo(CX, FY); c.lineTo(CX, FY + FH); c.stroke();
      c.restore();

      c.lineWidth = 8; c.strokeStyle = INK;
      rrect(c, FX, FY, FW, FH, 46); c.stroke();
      c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,.55)';
      rrect(c, FX + 14, FY + 14, FW - 28, FH - 28, 36); c.stroke();
    })();

    /* ---------- Инициализация ---------- */
    function init(players) {
      ps = players.map(function (p) {
        return {
          p: p, i: p.i,
          x: 0, y: 0, vx: 0, vy: 0,
          score: 0, bump: 0,
          dash: 0, cd: 0, stun: 0, face: 0, sq: 0, hop: Math.random() * 6,
          trail: 0, cheer: 0,
          ai: { t: Math.random() * 0.3, ix: 0, iy: 0, skill: 0.55 + Math.random() * 0.35, aggr: 0.3 + Math.random() * 0.4, dashNow: false }
        };
      });
      reset();
    }

    function reset() {
      coins = []; floats = [];
      phase = 'intro'; pt = 0; timeLeft = TIME; finished = false; winners = [];
      spawnT = 0.4; bombT = 6; lastSec = TIME;
      var n = ps.length;
      ps.forEach(function (q, k) {
        var a = -Math.PI / 2 + k / n * TAU;
        q.x = CX + Math.cos(a) * 300;
        q.y = CY + Math.sin(a) * 260;
        q.vx = 0; q.vy = 0; q.score = 0; q.bump = 0;
        q.dash = 0; q.cd = 0; q.stun = 0; q.sq = 0; q.cheer = 0;
        q.face = a + Math.PI;
        q.ai.t = Math.random() * 0.3; q.ai.ix = 0; q.ai.iy = 0; q.ai.dashNow = false;
      });
      E.sfx('tick');
    }

    /* ---------- Монеты и бомбы ---------- */
    function freeSpot(minPlayer) {
      var x = CX, y = CY;
      for (var t = 0; t < 16; t++) {
        x = FX + 80 + Math.random() * (FW - 160);
        y = FY + 80 + Math.random() * (FH - 160);
        var ok = true, k;
        for (k = 0; k < coins.length; k++) {
          if (Math.hypot(coins[k].x - x, coins[k].y - y) < 90) { ok = false; break; }
        }
        if (ok) {
          for (k = 0; k < ps.length; k++) {
            if (Math.hypot(ps[k].x - x, ps[k].y - y) < minPlayer) { ok = false; break; }
          }
        }
        if (ok) break;
      }
      return { x: x, y: y };
    }

    function addItem(type) {
      var s = freeSpot(type === 'b' ? 220 : 100);
      var life = type === 'g' ? 8 : (type === 'b' ? 12 : 18);
      coins.push({ type: type, x: s.x, y: s.y, vx: 0, vy: 0, age: 0, life: life, ph: Math.random() * 6, lock: 0 });
      if (type === 'g') E.sfx('go');
    }

    function countType(isBomb) {
      var n = 0;
      coins.forEach(function (c) { if ((c.type === 'b') === isBomb) n++; });
      return n;
    }

    function spill(q, n) {
      for (var k = 0; k < n; k++) {
        var a = Math.random() * TAU, sp = 320 + Math.random() * 220;
        coins.push({
          type: 'c', x: q.x, y: q.y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          age: 0, life: 18, ph: Math.random() * 6, lock: 0.5
        });
      }
    }

    function addFloat(x, y, str, color) {
      floats.push({ x: x, y: y, s: str, c: color, t: 0 });
    }

    function updateCoins(dt) {
      var minX = FX + 30, maxX = FX + FW - 30, minY = FY + 30, maxY = FY + FH - 30;
      for (var k = coins.length - 1; k >= 0; k--) {
        var c = coins[k];
        c.age += dt;
        c.lock = Math.max(0, c.lock - dt);
        if (c.age > c.life) { coins.splice(k, 1); continue; }
        if (c.vx !== 0 || c.vy !== 0) {
          c.x += c.vx * dt; c.y += c.vy * dt;
          var f = Math.exp(-3.2 * dt);
          c.vx *= f; c.vy *= f;
          if (c.x < minX) { c.x = minX; c.vx = Math.abs(c.vx); }
          if (c.x > maxX) { c.x = maxX; c.vx = -Math.abs(c.vx); }
          if (c.y < minY) { c.y = minY; c.vy = Math.abs(c.vy); }
          if (c.y > maxY) { c.y = maxY; c.vy = -Math.abs(c.vy); }
          if (Math.abs(c.vx) + Math.abs(c.vy) < 8) { c.vx = 0; c.vy = 0; }
        }
      }
    }

    function collect(q, c, idx) {
      var val = c.type === 'g' ? 5 : 1;
      coins.splice(idx, 1);
      q.score += val; q.bump = 1;
      addFloat(q.x, q.y - PR * 2.2, '+' + val, c.type === 'g' ? '#ffe14d' : '#ffffff');
      if (c.type === 'g') {
        E.burst(c.x, c.y, 12, { colors: ['#ffe14d', '#ffffff', '#ffb703'], speed: 360, shape: 'star', size: 18, life: 0.55 });
        E.sfx('go');
      } else {
        E.burst(c.x, c.y, 5, { colors: ['#ffe14d', '#ffffff'], speed: 220, size: 11, life: 0.4 });
        E.sfx('tick');
      }
    }

    function explode(q, c, idx) {
      coins.splice(idx, 1);
      var lose = Math.min(3, q.score);
      q.score -= lose;
      if (lose > 0) { spill(q, lose); addFloat(q.x, q.y - PR * 2.2, '-' + lose, '#ff4d4d'); }
      else addFloat(q.x, q.y - PR * 2.2, 'ԲՈՒՄ!', '#ff4d4d');
      q.stun = 0.6; q.sq = 1;
      var dx = q.x - c.x, dy = q.y - c.y, d = Math.hypot(dx, dy) || 1;
      q.vx += dx / d * 560; q.vy += dy / d * 560;
      E.burst(c.x, c.y, 16, { colors: ['#ff4d4d', '#ffb703', '#ffe14d', '#555'], speed: 520, size: 20, life: 0.6, drag: 2 });
      E.spawn({ x: c.x, y: c.y, shape: 'ring', size: 20, grow: 700, life: 0.4, color: '#ffd60a' });
      E.shake(16);
      E.sfx('hit');
    }

    function pickups() {
      ps.forEach(function (q) {
        if (q.stun > 0) return;
        for (var k = coins.length - 1; k >= 0; k--) {
          var c = coins[k];
          if (c.lock > 0) continue;
          if (c.age < 0.2) continue;
          var rad = PR + (c.type === 'g' ? 36 : (c.type === 'b' ? 30 : 26));
          if (Math.hypot(q.x - c.x, q.y - c.y) < rad) {
            if (c.type === 'b') explode(q, c, k);
            else collect(q, c, k);
            if (q.stun > 0) return;
          }
        }
      });
    }

    /* ---------- Бот ---------- */
    function think(q) {
      var a = q.ai, k, c;
      var bombs = coins.filter(function (b) { return b.type === 'b'; });
      var best = null, bs = -1, bd = 0;

      for (k = 0; k < coins.length; k++) {
        c = coins[k];
        if (c.type === 'b') continue;
        var risky = false;
        for (var m = 0; m < bombs.length; m++) {
          if (Math.hypot(bombs[m].x - c.x, bombs[m].y - c.y) < 110) { risky = true; break; }
        }
        if (risky) continue;
        var d = Math.hypot(c.x - q.x, c.y - q.y);
        var s = (c.type === 'g' ? 5 : 1) / (d + 90);
        if (s > bs) { bs = s; best = c; bd = d; }
      }

      var ix = 0, iy = 0;
      if (best) { ix = best.x - q.x; iy = best.y - q.y; }
      else { ix = CX - q.x; iy = CY - q.y; }
      var l = Math.hypot(ix, iy) || 1;
      ix /= l; iy /= l;

      for (k = 0; k < bombs.length; k++) {
        var bx = q.x - bombs[k].x, by = q.y - bombs[k].y, bl = Math.hypot(bx, by) || 1;
        if (bl < 170) {
          var w = (170 - bl) / 170 * 2.6;
          ix += bx / bl * w; iy += by / bl * w;
        }
      }
      l = Math.hypot(ix, iy) || 1;
      ix /= l; iy /= l;

      var ang = Math.atan2(iy, ix) + (Math.random() - 0.5) * (1 - a.skill) * 1.2;
      ix = Math.cos(ang); iy = Math.sin(ang);

      a.dashNow = false;
      if (q.cd <= 0 && q.stun <= 0) {
        var foe = null, fd = 1e9;
        ps.forEach(function (o) {
          if (o === q || o.stun > 0 || o.score < 3) return;
          var dd = Math.hypot(o.x - q.x, o.y - q.y);
          if (dd < fd) { fd = dd; foe = o; }
        });
        if (foe && fd < 280 && fd > 90 && Math.random() < a.aggr * 0.5) {
          var tx = foe.x - q.x, ty = foe.y - q.y, tl = Math.hypot(tx, ty) || 1;
          ix = tx / tl; iy = ty / tl; a.dashNow = true;
        } else if (best && bd > 200 && bd < 420 && Math.random() < a.aggr * 0.35) {
          a.dashNow = true;
        }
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
    function collide(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      var min = PR * 2;
      if (d >= min || d < 0.001) return;
      var nx = dx / d, ny = dy / d;
      var ov = min - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2;
      b.x += nx * ov / 2; b.y += ny * ov / 2;

      var ma = a.dash > 0 ? 1.8 : 1;
      var mb = b.dash > 0 ? 1.8 : 1;
      var vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (vn <= 0) return;

      var j = (1.6 * vn) / (1 / ma + 1 / mb);
      a.vx -= j / ma * nx; a.vy -= j / ma * ny;
      b.vx += j / mb * nx; b.vy += j / mb * ny;

      if (a.dash > 0) hitSteal(a, b, nx, ny);
      if (b.dash > 0) hitSteal(b, a, -nx, -ny);

      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      E.burst(mx, my, 6, { colors: ['#ffffff', '#ffe14d'], speed: 320, shape: 'star', size: 14, life: 0.4 });
      E.shake(4 + Math.min(1, vn / 900) * 6);
      E.sfx('hit');
      a.sq = 1; b.sq = 1;
    }

    function hitSteal(att, vic, nx, ny) {
      vic.vx += nx * 300; vic.vy += ny * 300;
      vic.stun = Math.max(vic.stun, 0.4);
      att.dash = 0.05;
      var n = Math.min(2, vic.score);
      if (n > 0) {
        vic.score -= n;
        spill(vic, n);
        addFloat(vic.x, vic.y - PR * 2.2, '-' + n, '#ff4d4d');
      }
    }

    function physics(dt, control) {
      var minX = FX + PR + 6, maxX = FX + FW - PR - 6;
      var minY = FY + PR + 6, maxY = FY + FH - PR - 6;
      var moving = phase !== 'intro';
      var k;

      ps.forEach(function (q) {
        q.sq = Math.max(0, q.sq - dt * 4);
        q.cd = Math.max(0, q.cd - dt);
        q.dash = Math.max(0, q.dash - dt);
        q.stun = Math.max(0, q.stun - dt);
        q.bump = Math.max(0, q.bump - dt * 3);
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
          E.burst(q.x, q.y, 5, { colors: ['#ffffff'], speed: 150, size: 14, life: 0.35, drag: 3 });
        }

        k = Math.exp(-DRAG * dt);
        q.vx *= k; q.vy *= k;
        q.x += q.vx * dt; q.y += q.vy * dt;

        if (q.x < minX) { q.x = minX; if (q.vx < 0) q.vx *= -0.4; }
        if (q.x > maxX) { q.x = maxX; if (q.vx > 0) q.vx *= -0.4; }
        if (q.y < minY) { q.y = minY; if (q.vy < 0) q.vy *= -0.4; }
        if (q.y > maxY) { q.y = maxY; if (q.vy > 0) q.vy *= -0.4; }

        var sp = Math.hypot(q.vx, q.vy);
        q.hop += Math.min(sp, 500) * dt * 0.022;

        if (q.dash > 0) {
          q.trail -= dt;
          if (q.trail <= 0) {
            q.trail = 0.03;
            E.spawn({ x: q.x, y: q.y, size: 18, grow: 60, life: 0.3, color: '#fff', alpha: 0.6 });
          }
        }
      });

      if (moving) {
        for (var i = 0; i < ps.length; i++) {
          for (var j = i + 1; j < ps.length; j++) collide(ps[i], ps[j]);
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

    function endGame() {
      var max = -1;
      ps.forEach(function (q) { if (q.score > max) max = q.score; });
      winners = ps.filter(function (q) { return q.score === max; });
      winners.forEach(function (q) { q.cheer = 1; });
      phase = 'end'; pt = 0;
      E.sfx('win');
    }

    /* ---------- Обновление ---------- */
    function update(dt) {
      pt += dt;

      if (phase === 'intro') {
        if (pt > 1.8) {
          phase = 'play'; pt = 0; E.sfx('go');
          for (var s = 0; s < 6; s++) addItem('c');
        }
      } else if (phase === 'play') {
        timeLeft -= dt;
        var sec = Math.ceil(timeLeft);
        if (sec !== lastSec) {
          lastSec = sec;
          if (sec <= 5 && sec > 0) E.sfx('tick');
        }

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = 0.55 + Math.random() * 0.35;
          if (countType(false) < MAXC) addItem(Math.random() < 0.09 ? 'g' : 'c');
        }
        bombT -= dt;
        if (bombT <= 0) {
          bombT = 6 + Math.random() * 4;
          if (countType(true) < MAXB && timeLeft > 6) addItem('b');
        }
      }

      physics(dt, phase === 'play');

      if (phase === 'play') {
        updateCoins(dt);
        pickups();
        if (timeLeft <= 0) { timeLeft = 0; endGame(); }
      } else if (phase === 'end') {
        updateCoins(dt);
        confetti();
        if (!finished && pt > 3.6) {
          finished = true;
          var sorted = ps.slice().sort(function (a, b) { return b.score - a.score; });
          var line = sorted.map(function (q) { return q.p.name + ' ' + q.score; }).join('   ·   ');
          var title = winners.length === 1 ? winners[0].p.name + ' — ՀԱՂԹՈՂ Է!' : 'ՈՉ-ՈՔԻ!';
          var rk = E.rankBy(ps.map(function (q) { return { i: q.i, v: q.score }; }));
          E.finish({ icon: '🏆', title: title, text: line, ranking: rk.ranking, places: rk.places });
        }
      }

      for (var f = floats.length - 1; f >= 0; f--) {
        floats[f].t += dt;
        if (floats[f].t > 0.9) floats.splice(f, 1);
      }
    }

    /* ---------- Рисование ---------- */
    function drawCoin(c) {
      var t = c.age;
      var pop = Math.min(1, t / 0.25);
      var sc = pop < 1 ? 1 + Math.sin(pop * Math.PI) * 0.35 : 1;
      sc *= pop;
      var left = c.life - c.age;
      if (left < 2.5 && Math.sin(E.time * 18) > 0.2) return;

      var bob = Math.sin(E.time * 4 + c.ph) * 6;
      var gold = c.type === 'g';
      var r = gold ? 34 : 24;

      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 10, r * 0.9 * sc, r * 0.35 * sc, 0, 0, TAU); ctx.fill();

      if (gold) {
        ctx.save();
        ctx.globalAlpha = 0.35 + Math.sin(E.time * 6) * 0.15;
        ctx.fillStyle = '#fff6a0';
        ctx.beginPath(); ctx.arc(c.x, c.y - 24 + bob, r * 1.7 * sc, 0, TAU); ctx.fill();
        ctx.restore();
      }

      var wob = Math.abs(Math.cos(E.time * 3 + c.ph));
      var w = Math.max(0.18, wob) * r * sc;
      var h = r * sc;
      var cy = c.y - 24 + bob;

      ctx.lineWidth = 5; ctx.strokeStyle = INK;
      ctx.fillStyle = gold ? '#ffe14d' : '#ffc300';
      ctx.beginPath(); ctx.ellipse(c.x, cy, w, h, 0, 0, TAU); ctx.fill(); ctx.stroke();

      ctx.fillStyle = gold ? '#ffb703' : '#ff9e00';
      ctx.beginPath(); ctx.ellipse(c.x, cy, w * 0.62, h * 0.62, 0, 0, TAU); ctx.fill();

      if (gold && wob > 0.5) {
        ctx.fillStyle = '#fff';
        E.star(c.x, cy, h * 0.42, 0); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.beginPath(); ctx.ellipse(c.x - w * 0.3, cy - h * 0.35, w * 0.2, h * 0.14, -0.5, 0, TAU); ctx.fill();
      }
    }

    function drawBomb(c) {
      var pop = Math.min(1, c.age / 0.25);
      var sc = pop < 1 ? 1 + Math.sin(pop * Math.PI) * 0.35 : 1;
      sc *= pop;
      var left = c.life - c.age;
      var hot = left < 3 && Math.sin(E.time * 16) > 0;
      var bob = Math.sin(E.time * 5 + c.ph) * 4;
      var cy = c.y - 22 + bob;

      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 10, 30 * sc, 11 * sc, 0, 0, TAU); ctx.fill();

      ctx.save();
      ctx.globalAlpha = 0.25 + Math.sin(E.time * 8) * 0.12;
      ctx.strokeStyle = '#ff4d4d'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(c.x, c.y, (PR + 30) * pop, 0, TAU); ctx.stroke();
      ctx.restore();

      ctx.lineWidth = 5; ctx.strokeStyle = INK;
      ctx.fillStyle = hot ? '#d93a3a' : '#3b3b52';
      ctx.beginPath(); ctx.arc(c.x, cy, 28 * sc, 0, TAU); ctx.fill(); ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.ellipse(c.x - 9, cy - 11, 8, 5, -0.6, 0, TAU); ctx.fill();

      ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(c.x + 6, cy - 26 * sc); ctx.quadraticCurveTo(c.x + 16, cy - 40 * sc, c.x + 26, cy - 38 * sc); ctx.stroke();

      var fl = 0.7 + Math.sin(E.time * 22 + c.ph) * 0.3;
      ctx.fillStyle = '#ffd60a';
      E.star(c.x + 26, cy - 38 * sc, 11 * fl * sc, E.time * 6); ctx.fill();
      ctx.fillStyle = '#ff4d4d';
      E.star(c.x + 26, cy - 38 * sc, 5 * fl * sc, -E.time * 6); ctx.fill();

      E.text('!', c.x, cy + 2, 26 * sc, '#fff', { outline: 4 });
    }

    function drawRing(q) {
      ctx.save();
      ctx.lineWidth = 6;
      ctx.strokeStyle = q.p.color;
      if (q.cd > 0) {
        ctx.globalAlpha = 0.3;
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
      var z = sp > 50 ? Math.abs(Math.sin(q.hop)) * 12 : 0;
      var celebrate = winners.indexOf(q) >= 0 && phase === 'end';
      if (celebrate) z += Math.abs(Math.sin(E.time * 9)) * 50;
      var sx = 1 + q.sq * 0.22;
      var sy = 1 - q.sq * 0.18 + Math.sin(E.time * 3 + q.i) * 0.02;
      var mood = 'idle';
      if (q.stun > 0) mood = 'ooh';
      else if (celebrate || q.dash > 0 || q.bump > 0.5) mood = 'happy';
      var tilt = Math.max(-0.22, Math.min(0.22, q.vx * 0.0004));
      E.drawBlob(q.x, q.y, PR, q.p, { z: z, sx: sx, sy: sy, look: q.face, mood: mood, tilt: tilt });

      if (q.stun > 0) {
        ctx.fillStyle = '#ffd60a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        for (var s = 0; s < 3; s++) {
          var a = E.time * 8 + s * 2.09;
          E.star(q.x + Math.cos(a) * 34, q.y - PR * 2.3 + Math.sin(a) * 10, 10, a);
          ctx.fill(); ctx.stroke();
        }
      }
    }

    function drawTags() {
      ps.forEach(function (q) {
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

    function drawFloats() {
      floats.forEach(function (f) {
        var k = f.t / 0.9;
        ctx.save();
        ctx.globalAlpha = k < 0.7 ? 1 : Math.max(0, (1 - k) / 0.3);
        E.text(f.s, f.x, f.y - k * 70, 44, f.c, { outline: 8 });
        ctx.restore();
      });
    }

    function drawHUD() {
      var n = ps.length, cw = 240, gap = 18, h = 84, y = 20;
      cw = Math.min(cw, Math.floor((W - 40 - (n - 1) * gap) / n));
      var x0 = (W - (n * cw + (n - 1) * gap)) / 2;
      var max = 0;
      ps.forEach(function (q) { if (q.score > max) max = q.score; });
      var leaders = ps.filter(function (q) { return q.score === max; }).length;

      ps.forEach(function (q, k) {
        var x = x0 + k * (cw + gap);
        var lead = max > 0 && q.score === max && leaders === 1;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        E.rr(x, y + 8, cw, h, 26); ctx.fill();
        var g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, q.p.color);
        g.addColorStop(1, q.p.dark);
        ctx.fillStyle = g;
        E.rr(x, y, cw, h, 26); ctx.fill();
        ctx.lineWidth = lead ? 9 : 6;
        ctx.strokeStyle = lead ? '#ffd60a' : INK;
        ctx.stroke();

        E.text(q.p.name, x + cw / 2, y + 26, (n > 5 ? 23 : 30), '#fff', { outline: 6 });

        var cx = x + cw / 2 - 34, cy = y + 59;
        ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.fillStyle = '#ffc300';
        ctx.beginPath(); ctx.arc(cx, cy, 15, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff9e00';
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, TAU); ctx.fill();

        E.text(String(q.score), x + cw / 2 + 20, cy, 38 + q.bump * 16, '#fff', { outline: 8 });
        ctx.restore();
      });

      var urgent = phase === 'play' && timeLeft <= 10;
      var pulse = urgent ? 1 + Math.sin(E.time * 10) * 0.06 : 1;
      var secs = Math.max(0, Math.ceil(timeLeft));
      var mm = Math.floor(secs / 60), ss = secs % 60;
      var str = mm + ':' + (ss < 10 ? '0' : '') + ss;

      ctx.save();
      ctx.translate(CX, 135);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = urgent ? '#ff4d4d' : '#ffffff';
      E.rr(-92, -28, 184, 56, 28); ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      E.text(str, 0, 2, 40, urgent ? '#fff' : INK, { outline: urgent ? 7 : 0 });
      ctx.restore();
    }

    function drawBanners() {
      var a;
      if (phase === 'intro') {
        a = pt < 1.5 ? 1 : Math.max(0, (1.8 - pt) / 0.3);
        ctx.save();
        ctx.globalAlpha = a;
        E.banner('ՄԵՏԱՂԱԴՐԱՄՆԵՐ!', CX, CY - 40, 190, '#ffd60a', pt);
        E.text('' + TIME + ' ՎԱՅՐԿՅԱՆՈՒՄ ՈՎ ԱՎԵԼԻ ՇԱՏ ՀԱՎԱՔԻ, ՆԱ ԿՀԱՂԹԻ', CX, CY + 90, 48, '#fff', { outline: 10 });
        ctx.restore();
        E.text('ՋՈՅՍՏԻՔ — ՇԱՐԺՎԵԼ   ·   ԿՈՃԱԿ — ԹԱՓ (ԱՅԼԵՐԻՑ ՄԵՏԱՂԱԴՐԱՄՆԵՐ ԱՌՆԵԼՈՒ ՀԱՄԱՐ)', CX, 940, 30, '#fff', { outline: 7 });
        E.text('ՌՈՒՄԲԵՐԸ ՄԵՏԱՂԱԴՐԱՄՆԵՐ ԵՆ ՎԵՐՑՆՈՒՄ   ·   ՈՍԿԵ ՄԵՏԱՂԱԴՐԱՄ = 5', CX, 976, 26, '#fff', { outline: 6 });
        E.text('ՍՏԵՂՆԱՇԱՐ՝ P1 — WASD + ՏԱՐԱԾՔ   ·   P2 — ՍԼԱՔՆԵՐ + ENTER', CX, 1010, 24, '#fff', { outline: 6 });
      } else if (phase === 'play' && pt < 0.9) {
        ctx.save();
        ctx.globalAlpha = pt < 0.6 ? 1 : Math.max(0, (0.9 - pt) / 0.3);
        E.banner('GO!', CX, CY - 20, 260, '#8dff6e', pt);
        ctx.restore();
      } else if (phase === 'end') {
        if (pt < 1.3) {
          E.banner('ԺԱՄԱՆԱԿ!', CX, CY - 20, 230, '#ff6b6b', pt);
        } else {
          var one = winners.length === 1;
          var msg = one ? winners[0].p.name + ' ՀԱՂԹԵՑ!' : 'ՈՉ-ՈՔԻ!';
          E.banner(msg, CX, 250, 110, one ? winners[0].p.color : '#ffd60a', pt - 1.3);
        }
      }
    }

    function render() {
      ctx.drawImage(bgc, 0, 0);

      var items = coins.slice().sort(function (a, b) { return a.y - b.y; });
      items.forEach(function (c) {
        if (c.type === 'b') drawBomb(c); else drawCoin(c);
      });

      var list = ps.slice().sort(function (a, b) { return a.y - b.y; });
      list.forEach(drawRing);
      list.forEach(drawPlayer);

      if (phase === 'intro' || (phase === 'play' && pt < 1.2)) drawTags();

      E.drawParticles();
      drawFloats();
      drawHUD();
      drawBanners();
    }

    return { actionLabel: 'ԹԱՓ', init: init, update: update, render: render };
  });
})();
