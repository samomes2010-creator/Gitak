/* =====================================================
   PARTY ARENA — football.js
   Мини-игра FOOTBALL: забей мяч в ворота соперника.
   Команды: чётные номера против нечётных.
   2 игрока — 1×1, 3 игрока — 2×2 (бот-напарник),
   4 игрока — 2×2, 5 игроков — 3×3 (бот-напарник).
   До 5 голов, лимит 120 с, при ничьей — золотой гол.
   ===================================================== */
(function () {
  'use strict';
  if (!window.PartyGame) return;

  window.PartyGame.register('football', function (E) {
    var ctx = E.ctx, W = E.W, H = E.H, TAU = E.TAU, INK = E.INK;

    /* ---------- Константы ---------- */
    var CX = 960, CY = 600, FW = 1560, FH = 740;
    var XL = CX - FW / 2, XR = CX + FW / 2, YT = CY - FH / 2, YB = CY + FH / 2;
    var GH = 300, GD = 110, POST_R = 16;
    var PR = 48, BR = 32;
    var GOALS = 5, TIME = 120;
    var ACC = 1700, DRAG = 3.4;
    var DASH_V = 760, DASH_T = 0.2, DASH_CD = 1.5, DASH_KICK = 460;
    var BALL_DRAG = 0.7, BALL_REST = 0.84, BALL_MAX = 1800, KICK_MIN = 340, E_HIT = 0.85;
    var M_P = 5, M_PD = 9, M_B = 1;
    var TCOL = ['#ff4d6d', '#3a86ff'];
    var TDARK = ['#b5173a', '#1b4fb8'];
    var TNAME = ['ԿԱՐՄԻՐՆԵՐ', 'ԿԱՊՈՒՅՏՆԵՐ'];
    var CONF = ['#ff4d6d', '#ffb703', '#3ddc84', '#3a86ff', '#b05cff', '#fff'];
    var POSTS = [[XL, CY - GH / 2], [XL, CY + GH / 2], [XR, CY - GH / 2], [XR, CY + GH / 2]];
    var SC = 1280 / 1920;

    var ps = [], teams = [[], []];
    var ball = null;
    var score = [0, 0];
    var timeLeft = TIME, golden = false, goldenT = 0;
    var phase = 'intro', pt = 0, goalTeam = 0, goalBy = null, goalOwn = false;
    var matchWinner = -1, finished = false, stallT = 0, bounceT = 0;

    /* ---------- Фон (один раз, в offscreen canvas) ---------- */
    var bg = document.createElement('canvas');
    bg.width = 1280; bg.height = 720;
    buildBG();

    function buildBG() {
      var c = bg.getContext('2d');
      c.scale(SC, SC);
      var i, x, y;

      var g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1d6e3a');
      g.addColorStop(1, '#12502b');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);

      /* трибуны */
      var cols = ['#ff4d6d', '#ffb703', '#3ddc84', '#3a86ff', '#b05cff', '#ffffff', '#ff8fab'];
      c.fillStyle = 'rgba(0,0,0,.28)';
      c.fillRect(0, 126, W, 80);
      c.fillRect(0, YB + 34, W, 70);
      for (i = 0; i < 150; i++) {
        c.fillStyle = cols[i % cols.length];
        c.globalAlpha = 0.75;
        c.beginPath();
        c.arc(10 + Math.random() * (W - 20), 136 + Math.random() * 60, 7 + Math.random() * 5, 0, TAU);
        c.fill();
        c.beginPath();
        c.arc(10 + Math.random() * (W - 20), YB + 44 + Math.random() * 50, 7 + Math.random() * 5, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;

      /* рекламные борта */
      c.fillStyle = INK;
      c.fillRect(XL - GD - 30, YT - 30, FW + 2 * GD + 60, 30);
      c.fillRect(XL - GD - 30, YB, FW + 2 * GD + 60, 30);
      c.fillStyle = '#ffd60a';
      for (x = XL - GD - 10; x < XR + GD; x += 80) {
        c.fillRect(x, YT - 20, 40, 10);
        c.fillRect(x, YB + 10, 40, 10);
      }

      /* газон: полосы */
      var n = 12, sw = FW / n;
      for (i = 0; i < n; i++) {
        c.fillStyle = i % 2 ? '#43b95a' : '#4dc864';
        c.fillRect(XL + i * sw, YT, sw + 1, FH);
      }

      /* разметка */
      c.strokeStyle = 'rgba(255,255,255,.92)';
      c.lineWidth = 8;
      c.lineJoin = 'round';
      c.strokeRect(XL, YT, FW, FH);
      c.beginPath(); c.moveTo(CX, YT); c.lineTo(CX, YB); c.stroke();
      c.beginPath(); c.arc(CX, CY, 130, 0, TAU); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.92)';
      c.beginPath(); c.arc(CX, CY, 12, 0, TAU); c.fill();
      c.strokeRect(XL, CY - 230, 240, 460);
      c.strokeRect(XR - 240, CY - 230, 240, 460);
      c.strokeRect(XL, CY - GH / 2, 90, GH);
      c.strokeRect(XR - 90, CY - GH / 2, 90, GH);

      /* ворота (карманы с сеткой) */
      [0, 1].forEach(function (side) {
        var px = side === 0 ? XL - GD : XR;
        c.fillStyle = 'rgba(10,30,20,.55)';
        c.fillRect(px, CY - GH / 2, GD, GH);
        c.strokeStyle = 'rgba(255,255,255,.4)';
        c.lineWidth = 3;
        for (var gx = 0; gx <= GD; gx += 22) {
          c.beginPath(); c.moveTo(px + gx, CY - GH / 2); c.lineTo(px + gx, CY + GH / 2); c.stroke();
        }
        for (var gy = 0; gy <= GH; gy += 22) {
          c.beginPath(); c.moveTo(px, CY - GH / 2 + gy); c.lineTo(px + GD, CY - GH / 2 + gy); c.stroke();
        }
        c.strokeStyle = '#fff';
        c.lineWidth = 10;
        c.beginPath();
        c.moveTo(side === 0 ? XL : XR, CY - GH / 2);
        c.lineTo(side === 0 ? XL - GD : XR + GD, CY - GH / 2);
        c.lineTo(side === 0 ? XL - GD : XR + GD, CY + GH / 2);
        c.lineTo(side === 0 ? XL : XR, CY + GH / 2);
        c.stroke();
        /* цветная линия ворот */
        c.strokeStyle = TCOL[side];
        c.lineWidth = 12;
        c.beginPath();
        c.moveTo(side === 0 ? XL : XR, CY - GH / 2);
        c.lineTo(side === 0 ? XL : XR, CY + GH / 2);
        c.stroke();
      });

      /* штанги */
      POSTS.forEach(function (p) {
        c.fillStyle = '#fff';
        c.strokeStyle = INK;
        c.lineWidth = 6;
        c.beginPath(); c.arc(p[0], p[1], POST_R, 0, TAU); c.fill(); c.stroke();
      });
    }

    /* ---------- Инициализация ---------- */
    function init(players) {
      var list = players.slice();
      var n = list.length;
      if (n >= 3 && n % 2 === 1) {
        list.push({ i: n, slot: -1, name: 'ԲՈՏ', color: '#9aa3b5', dark: '#5b6478', acc: 'antenna' });
      }
      teams = [[], []];
      ps = list.map(function (p) {
        var q = {
          p: p, i: p.i, team: p.i % 2,
          x: 0, y: 0, vx: 0, vy: 0, face: 0,
          dash: 0, cd: 0, stun: 0, sq: 0, hop: Math.random() * 6, kicked: false, trail: 0, rank: 0,
          ai: { t: Math.random() * 0.3, ix: 0, iy: 0, skill: 0.6 + Math.random() * 0.35, aggr: 0.35 + Math.random() * 0.4, aim: (Math.random() - 0.5) * 120, dashNow: false }
        };
        teams[q.team].push(q);
        return q;
      });
      ball = { x: CX, y: CY, vx: 0, vy: 0, rot: 0, last: -1 };
      score = [0, 0];
      timeLeft = TIME; golden = false; goldenT = 0;
      matchWinner = -1; finished = false; stallT = 0; bounceT = 0;
      phase = 'intro'; pt = 0;
      placeAll();
    }

    function placeAll() {
      var ys = { 1: [0], 2: [-120, 120], 3: [0, -210, 210] };
      [0, 1].forEach(function (t) {
        var m = teams[t], s = t === 0 ? -1 : 1;
        var arr = ys[Math.min(3, m.length)] || [0];
        m.forEach(function (q, k) {
          q.x = CX + s * (m.length > 3 ? 280 + Math.floor(k / 2) * 260 : 250 + k * 170);
          q.y = CY + (m.length > 3 ? (k % 2 ? 175 : -175) : (arr[k] || 0));
          q.vx = 0; q.vy = 0; q.dash = 0; q.cd = 0; q.stun = 0; q.sq = 0; q.kicked = false;
          q.face = t === 0 ? 0 : Math.PI;
          q.ai.t = Math.random() * 0.3; q.ai.ix = 0; q.ai.iy = 0; q.ai.dashNow = false;
        });
      });
      ball.x = CX; ball.y = CY; ball.vx = 0; ball.vy = 0; ball.last = -1;
      stallT = 0;
    }

    /* ---------- Роли ботов ---------- */
    function computeRoles() {
      [0, 1].forEach(function (t) {
        var m = teams[t].slice();
        m.sort(function (a, b) {
          return Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y);
        });
        m.forEach(function (q, k) { q.rank = k; });
      });
    }

    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

    function think(q) {
      var a = q.ai;
      var dirX = q.team === 0 ? 1 : -1;
      var goalX = q.team === 0 ? XR : XL;
      var ownX = q.team === 0 ? XL : XR;
      var dBall = Math.hypot(ball.x - q.x, ball.y - q.y);
      var attack = q.rank === 0 || dBall < 170;
      var tx, ty, wantDash = false;

      if (attack) {
        var dx = goalX - ball.x, dy = CY + a.aim - ball.y;
        var dl = Math.hypot(dx, dy) || 1;
        var ux = dx / dl, uy = dy / dl;
        var rx = q.x - ball.x, ry = q.y - ball.y;
        var along = rx * ux + ry * uy;
        var lat = rx * (-uy) + ry * ux;
        if (along < -(BR + PR) * 0.35 && Math.abs(lat) < 90) {
          tx = ball.x + ux * 70; ty = ball.y + uy * 70;
          if (dBall < 190 && q.cd <= 0 && Math.random() < a.aggr) wantDash = true;
        } else if (along < 0) {
          tx = ball.x - ux * (BR + PR + 16); ty = ball.y - uy * (BR + PR + 16);
        } else {
          var side = lat >= 0 ? 1 : -1;
          tx = ball.x + (-uy) * side * (BR + PR + 80) - ux * 50;
          ty = ball.y + ux * side * (BR + PR + 80) - uy * 50;
        }
      } else {
        var k = q.rank - 1;
        var bxn = Math.abs(ball.x - ownX);
        tx = ownX + dirX * clamp(bxn * 0.4 + 140, 140, 520);
        ty = CY + (ball.y - CY) * 0.55 + (k % 2 ? 1 : -1) * (110 + 60 * Math.floor(k / 2));
      }
      tx = clamp(tx, XL + PR, XR - PR);
      ty = clamp(ty, YT + PR, YB - PR);

      var ix = tx - q.x, iy = ty - q.y;
      var l = Math.hypot(ix, iy);
      if (l < 24) { ix = 0; iy = 0; }
      else {
        ix /= l; iy /= l;
        var ang = Math.atan2(iy, ix) + (Math.random() - 0.5) * (1 - a.skill) * 0.9;
        ix = Math.cos(ang); iy = Math.sin(ang);
      }
      a.ix = ix; a.iy = iy; a.dashNow = wantDash;
    }

    function bot(q, dt) {
      var a = q.ai;
      a.t -= dt;
      if (a.t <= 0) {
        a.t = 0.08 + Math.random() * 0.16 * (1.4 - a.skill);
        think(q);
      }
      var press = a.dashNow;
      a.dashNow = false;
      return { x: a.ix, y: a.iy, press: press };
    }

    /* ---------- Физика ---------- */
    function pushPost(o, px, py, r, rest) {
      var dx = o.x - px, dy = o.y - py, d = Math.hypot(dx, dy);
      if (d >= r) return false;
      if (d < 0.001) { dx = 1; dy = 0; d = 1; }
      var nx = dx / d, ny = dy / d;
      o.x = px + nx * r; o.y = py + ny * r;
      var vn = o.vx * nx + o.vy * ny;
      if (vn < 0) { o.vx -= (1 + rest) * vn * nx; o.vy -= (1 + rest) * vn * ny; }
      return -vn;
    }

    function movePlayer(q, dt, control) {
      q.sq = Math.max(0, q.sq - dt * 4);
      q.cd = Math.max(0, q.cd - dt);
      q.dash = Math.max(0, q.dash - dt);
      q.stun = Math.max(0, q.stun - dt);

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
        q.dash = DASH_T; q.cd = DASH_CD; q.sq = 1; q.kicked = false;
        q.face = Math.atan2(dy, dx);
        E.sfx('dash');
        E.burst(q.x, q.y, 6, { colors: ['#ffffff'], speed: 160, size: 16, life: 0.4, drag: 3 });
      }

      var k = Math.exp(-DRAG * dt);
      q.vx *= k; q.vy *= k;
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.hop += Math.min(Math.hypot(q.vx, q.vy), 500) * dt * 0.022;

      if (q.dash > 0) {
        q.trail -= dt;
        if (q.trail <= 0) {
          q.trail = 0.03;
          E.spawn({ x: q.x, y: q.y, size: 20, grow: 70, life: 0.35, color: '#fff', alpha: 0.6 });
        }
      }

      /* борта и штанги */
      if (q.x < XL + PR) { q.x = XL + PR; if (q.vx < 0) q.vx *= -0.3; }
      if (q.x > XR - PR) { q.x = XR - PR; if (q.vx > 0) q.vx *= -0.3; }
      if (q.y < YT + PR) { q.y = YT + PR; if (q.vy < 0) q.vy *= -0.3; }
      if (q.y > YB - PR) { q.y = YB - PR; if (q.vy > 0) q.vy *= -0.3; }
      for (var p = 0; p < 4; p++) pushPost(q, POSTS[p][0], POSTS[p][1], PR + POST_R, 0.2);
    }

    function collidePlayers(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy), min = PR * 2;
      if (d >= min || d < 0.001) return;
      var nx = dx / d, ny = dy / d, ov = min - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2;
      b.x += nx * ov / 2; b.y += ny * ov / 2;
      var ma = a.dash > 0 ? M_PD : M_P, mb = b.dash > 0 ? M_PD : M_P;
      var vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (vn <= 0) return;
      var j = (1.8 * vn) / (1 / ma + 1 / mb);
      a.vx -= j / ma * nx; a.vy -= j / ma * ny;
      b.vx += j / mb * nx; b.vy += j / mb * ny;
      if (vn > 250) {
        var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        E.burst(mx, my, 6, { colors: ['#ffffff', '#ffe14d'], speed: 300, shape: 'star', size: 13, life: 0.4 });
        E.sfx('hit');
        a.sq = 1; b.sq = 1;
      }
    }

    function hitBall(q) {
      var b = ball;
      var dx = b.x - q.x, dy = b.y - q.y, d = Math.sqrt(dx * dx + dy * dy), min = PR + BR;
      if (d >= min || d < 0.001) return;
      var nx = dx / d, ny = dy / d, ov = min - d;
      b.x += nx * ov * 0.9; b.y += ny * ov * 0.9;
      q.x -= nx * ov * 0.1; q.y -= ny * ov * 0.1;

      var mq = q.dash > 0 ? M_PD : M_P;
      var vn = (q.vx - b.vx) * nx + (q.vy - b.vy) * ny;
      if (vn <= 0) return;

      var j = (1 + E_HIT) * vn / (1 / mq + 1 / M_B);
      b.vx += j / M_B * nx; b.vy += j / M_B * ny;
      q.vx -= j / mq * nx; q.vy -= j / mq * ny;

      var bn = b.vx * nx + b.vy * ny;
      if (bn < KICK_MIN) { b.vx += nx * (KICK_MIN - bn); b.vy += ny * (KICK_MIN - bn); }

      var big = false;
      if (q.dash > 0 && !q.kicked) {
        q.kicked = true; big = true;
        b.vx += nx * DASH_KICK; b.vy += ny * DASH_KICK;
        E.shake(8);
      }
      var sp = Math.hypot(b.vx, b.vy);
      if (sp > BALL_MAX) { b.vx *= BALL_MAX / sp; b.vy *= BALL_MAX / sp; }
      b.last = q.i;
      q.sq = Math.max(q.sq, 0.6);
      if (vn > 160 || big) {
        var px = b.x - nx * BR, py = b.y - ny * BR;
        E.burst(px, py, big ? 10 : 5, { colors: ['#ffffff', '#ffe14d'], speed: big ? 420 : 260, shape: 'star', size: big ? 18 : 12, life: 0.4 });
        E.spawn({ x: px, y: py, shape: 'ring', size: 14, grow: 380, life: 0.3, color: '#fff' });
        if (E.time - bounceT > 0.06) { E.sfx('hit'); bounceT = E.time; }
      }
    }

    function bounceFx(sp) {
      if (sp > 420 && E.time - bounceT > 0.08) {
        bounceT = E.time;
        E.sfx(sp > 900 ? 'hit' : 'tick');
        E.burst(ball.x, ball.y, 3, { colors: ['#ffffff'], speed: 140, size: 9, life: 0.3 });
      }
    }

    function wallBall(b) {
      var r;
      var pocket = b.x < XL || b.x > XR;
      if (!pocket) {
        if (b.y < YT + BR) { b.y = YT + BR; if (b.vy < 0) { bounceFx(-b.vy); b.vy *= -BALL_REST; } }
        if (b.y > YB - BR) { b.y = YB - BR; if (b.vy > 0) { bounceFx(b.vy); b.vy *= -BALL_REST; } }
        if (Math.abs(b.y - CY) > GH / 2) {
          if (b.x < XL + BR) { b.x = XL + BR; if (b.vx < 0) { bounceFx(-b.vx); b.vx *= -BALL_REST; } }
          if (b.x > XR - BR) { b.x = XR - BR; if (b.vx > 0) { bounceFx(b.vx); b.vx *= -BALL_REST; } }
        }
      } else {
        if (Math.abs(b.y - CY) > GH / 2) {
          /* зашёл за линию мимо проёма — вернуть в поле */
          if (b.x < XL) b.x = XL + BR; else b.x = XR - BR;
          return;
        }
        r = GH / 2 - BR;
        if (b.y < CY - r) { b.y = CY - r; if (b.vy < 0) b.vy *= -0.5; }
        if (b.y > CY + r) { b.y = CY + r; if (b.vy > 0) b.vy *= -0.5; }
        if (b.x < XL - GD + BR) { b.x = XL - GD + BR; if (b.vx < 0) b.vx *= -0.4; }
        if (b.x > XR + GD - BR) { b.x = XR + GD - BR; if (b.vx > 0) b.vx *= -0.4; }
      }
      for (var p = 0; p < 4; p++) {
        var imp = pushPost(b, POSTS[p][0], POSTS[p][1], BR + POST_R, BALL_REST);
        if (imp) bounceFx(imp);
      }
    }

    function moveBall(dt) {
      var b = ball;
      var pocket = b.x < XL || b.x > XR;
      var k = Math.exp(-(pocket ? BALL_DRAG * 3 : BALL_DRAG) * dt);
      b.vx *= k; b.vy *= k;
      var sp = Math.hypot(b.vx, b.vy);
      if (sp > BALL_MAX) { b.vx *= BALL_MAX / sp; b.vy *= BALL_MAX / sp; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.rot += (b.vx * 0.85 + b.vy * 0.25) * dt / BR;
    }

    function step(dt, control, live) {
      var i, j;
      for (i = 0; i < ps.length; i++) movePlayer(ps[i], dt, control);
      if (live) moveBall(dt);
      for (i = 0; i < ps.length; i++) {
        for (j = i + 1; j < ps.length; j++) collidePlayers(ps[i], ps[j]);
      }
      if (live) {
        for (i = 0; i < ps.length; i++) hitBall(ps[i]);
        wallBall(ball);
      }
    }

    function physics(dt, control, live) {
      step(dt / 2, control, live);
      step(dt / 2, control, live);
    }

    /* ---------- Ход матча ---------- */
    function confetti(n) {
      if (Math.random() < (n || 0.7)) {
        E.spawn({
          x: Math.random() * W, y: -20,
          vx: (Math.random() - 0.5) * 120, vy: 160 + Math.random() * 160, g: 60,
          life: 3.6, size: 16, shape: 'rect',
          color: CONF[Math.floor(Math.random() * CONF.length)],
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12
        });
      }
    }

    function scoreFor(t) {
      score[t]++;
      goalTeam = t;
      goalBy = ball.last >= 0 ? ps[ball.last] : null;
      goalOwn = !!goalBy && goalBy.team !== t;
      phase = 'goal'; pt = 0;
      var gx = t === 0 ? XR : XL;
      E.burst(gx, CY, 40, { colors: [TCOL[t], '#ffffff', '#ffd60a'], speed: 700, shape: 'star', size: 22, life: 0.9, drag: 1.4 });
      E.spawn({ x: gx, y: CY, shape: 'ring', size: 30, grow: 900, life: 0.6, color: '#fff' });
      E.shake(18);
      E.sfx('win');
    }

    function endMatch(t) {
      matchWinner = t;
      phase = 'over'; pt = 0;
      E.sfx('win');
    }

    function update(dt) {
      pt += dt;
      var live = phase === 'play' || phase === 'goal';

      if (phase === 'intro') {
        if (pt > 2.2) { phase = 'kick'; pt = 0; E.sfx('tick'); }
      } else if (phase === 'kick') {
        if (pt > 1.2) { phase = 'play'; pt = 0; E.sfx('go'); }
      }

      if (phase === 'play') computeRoles();
      physics(dt, phase === 'play', live);

      if (phase === 'play') {
        /* таймер */
        if (!golden) {
          timeLeft -= dt;
          if (timeLeft <= 0) {
            timeLeft = 0;
            if (score[0] !== score[1]) { endMatch(score[0] > score[1] ? 0 : 1); return; }
            golden = true; goldenT = 0;
            E.sfx('go');
          }
        } else {
          goldenT += dt;
        }

        /* «замерший» мяч подталкиваем к центру */
        var sp = Math.hypot(ball.vx, ball.vy);
        if (sp < 25) stallT += dt; else stallT = 0;
        if (stallT > 2.2) {
          var dx = CX - ball.x, dy = CY - ball.y, dl = Math.hypot(dx, dy) || 1;
          ball.vx += dx / dl * 300; ball.vy += dy / dl * 300;
          stallT = 0;
        }

        /* гол */
        if (Math.abs(ball.y - CY) < GH / 2) {
          if (ball.x < XL - BR * 0.5) scoreFor(1);
          else if (ball.x > XR + BR * 0.5) scoreFor(0);
        }
      } else if (phase === 'goal') {
        confetti(0.6);
        if (pt > 2.4) {
          if (golden || score[goalTeam] >= GOALS) endMatch(goalTeam);
          else if (timeLeft <= 0 && !golden) {
            if (score[0] !== score[1]) endMatch(score[0] > score[1] ? 0 : 1);
            else { golden = true; goldenT = 0; placeAll(); phase = 'kick'; pt = 0; }
          } else { placeAll(); phase = 'kick'; pt = 0; E.sfx('tick'); }
        }
      } else if (phase === 'over') {
        confetti(0.8);
        if (!finished && pt > 1.8) {
          finished = true;
          var names = teams[matchWinner].map(function (q) { return q.p.name; }).join(' + ');
          function realIds(t) {
            return teams[t].filter(function (q) { return q.p.slot !== -1; }).map(function (q) { return q.i; });
          }
          var rk = E.rankTeams(realIds(matchWinner), realIds(1 - matchWinner));
          E.finish({
            icon: '🏆',
            title: names + ' — ՀԱՂԹԱՆԱԿ!',
            text: TNAME[0] + ' ' + score[0] + ' : ' + score[1] + ' ' + TNAME[1],
            ranking: rk.ranking, places: rk.places
          });
        }
      }
    }

    /* ---------- Рисование ---------- */
    function teamNames(t) {
      return teams[t].map(function (q) { return q.p.name; }).join(' + ');
    }

    function drawBall() {
      var b = ball, sp = Math.hypot(b.vx, b.vy);
      if (sp > 900 && Math.random() < 0.7) {
        E.spawn({ x: b.x, y: b.y, size: BR * 0.8, grow: -40, life: 0.25, color: '#fff', alpha: 0.5 });
      }
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.beginPath(); ctx.ellipse(b.x + 4, b.y + BR * 0.6, BR * 0.95, BR * 0.42, 0, 0, TAU); ctx.fill();

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      var g = ctx.createRadialGradient(-BR * 0.3, -BR * 0.3, BR * 0.1, 0, 0, BR);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#d4d8e6');
      ctx.fillStyle = g;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.arc(0, 0, BR, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      var i, a;
      ctx.beginPath();
      for (i = 0; i < 5; i++) {
        a = i * TAU / 5 - Math.PI / 2;
        if (i) ctx.lineTo(Math.cos(a) * BR * 0.36, Math.sin(a) * BR * 0.36);
        else ctx.moveTo(Math.cos(a) * BR * 0.36, Math.sin(a) * BR * 0.36);
      }
      ctx.closePath(); ctx.fill();
      ctx.lineWidth = 3;
      for (i = 0; i < 5; i++) {
        a = i * TAU / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * BR * 0.36, Math.sin(a) * BR * 0.36);
        ctx.lineTo(Math.cos(a) * BR * 0.66, Math.sin(a) * BR * 0.66);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(Math.cos(a) * BR * 0.92, Math.sin(a) * BR * 0.92, BR * 0.2, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawRing(q) {
      ctx.save();
      ctx.lineWidth = 7;
      ctx.strokeStyle = TCOL[q.team];
      if (q.cd > 0) {
        ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(q.x, q.y, PR + 5, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(q.x, q.y, PR + 5, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - q.cd / DASH_CD));
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.95;
        ctx.beginPath(); ctx.arc(q.x, q.y, PR + 5, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }

    function drawPlayer(q) {
      drawRing(q);
      var sp = Math.hypot(q.vx, q.vy);
      var z = sp > 50 ? Math.abs(Math.sin(q.hop)) * 14 : 0;
      
      var win = (phase === 'goal' && goalTeam === q.team) || (phase === 'over' && matchWinner === q.team);
      if (win) z += Math.abs(Math.sin(E.time * 9 + q.i)) * 50;
      var sx = 1 + q.sq * 0.22;
      var sy = 1 - q.sq * 0.18 + Math.sin(E.time * 3 + q.i) * 0.02;
      var mood = 'idle';
      if (win) mood = 'happy';
      else if (phase === 'goal' || q.stun > 0) mood = 'ooh';
      else if (q.dash > 0) mood = 'happy';
      var look = q.face;
      if (phase === 'play' && sp < 60) look = Math.atan2(ball.y - q.y, ball.x - q.x);
      var tilt = Math.max(-0.22, Math.min(0.22, q.vx * 0.0004));
      E.drawBlob(q.x, q.y, PR, q.p, { z: z, sx: sx, sy: sy, look: look, mood: mood, tilt: tilt });
    }

    function drawHUD() {
      var pw = 330, mw = 190, gap = 14, h = 96, y = 16;
      var x0 = (W - (2 * pw + mw + 2 * gap)) / 2;
      [0, 1].forEach(function (t) {
        var x = t === 0 ? x0 : x0 + pw + gap + mw + gap;
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        E.rr(x, y + 8, pw, h, 26); ctx.fill();
        var g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, TCOL[t]);
        g.addColorStop(1, TDARK[t]);
        ctx.fillStyle = g;
        E.rr(x, y, pw, h, 26); ctx.fill();
        ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
        var names = teamNames(t);
        E.text(names.length > 24 ? names.slice(0, 23) + '…' : names, x + pw / 2, y + 24, names.length > 17 ? 19 : 24, '#fff', { outline: 6 });
        E.text(String(score[t]), x + pw / 2, y + 64, 60, '#fff', { outline: 10 });
      });
      var mx = x0 + pw + gap;
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      E.rr(mx, y + 8, mw, h, 26); ctx.fill();
      ctx.fillStyle = '#3a2a8a';
      E.rr(mx, y, mw, h, 26); ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      if (golden) {
        ctx.save();
        ctx.globalAlpha = 0.7 + Math.sin(E.time * 8) * 0.3;
        E.text('ՈՍԿԵ', mx + mw / 2, y + 34, 32, '#ffd60a', { outline: 7 });
        E.text('ԳՈԼ!', mx + mw / 2, y + 68, 36, '#ffd60a', { outline: 8 });
        ctx.restore();
      } else {
        var s = Math.max(0, Math.ceil(timeLeft));
        var mm = Math.floor(s / 60), ss = s % 60;
        var low = s <= 10 && phase === 'play';
        E.text(mm + ':' + (ss < 10 ? '0' : '') + ss, mx + mw / 2, y + 42, 56, low ? '#ff6b6b' : '#fff', { outline: 9 });
        E.text('ՄԻՆՉԵՎ ' + GOALS + ' ԳՈԼ', mx + mw / 2, y + 78, 22, '#c9c0ff', { outline: 5 });
      }
    }

    function drawTags() {
      ps.forEach(function (q) {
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
        a = pt < 1.9 ? 1 : Math.max(0, (2.2 - pt) / 0.3);
        ctx.save();
        ctx.globalAlpha = a;
        E.banner('ՖՈՒՏԲՈԼ', CX, CY - 90, 190, '#ffd60a', pt);
        E.text('ՄԻՆՉԵՎ ' + GOALS + ' ԳՈԼ  ·  ' + (TIME / 60) + ' ՐՈՊԵ', CX, CY + 20, 50, '#fff', { outline: 10 });
        E.text(teamNames(0), CX - 330, CY + 110, 34, TCOL[0], { outline: 8 });
        E.text('ԸՆԴԴԵՄ', CX, CY + 110, 34, '#fff', { outline: 8 });
        E.text(teamNames(1), CX + 330, CY + 110, 34, TCOL[1], { outline: 8 });
        ctx.restore();
        E.text('ՋՈՅՍՏԻՔ — ՇԱՐԺՎԵԼ   ·   ԿՈՃԱԿ — ԹԱՓ (ԹԱՓ ԴԵՊԻ ԳՆԴԱԿ = ՈՒԺԵՂ ՀԱՐՎԱԾ)', CX, 1040, 28, '#fff', { outline: 7 });
        E.text('ՍՏԵՂՆԱՇԱՐ՝ P1 — WASD + ՏԱՐԱԾՔ   ·   P2 — ՍԼԱՔՆԵՐ + ENTER', CX, 1070, 22, '#fff', { outline: 6 });
      } else if (phase === 'kick') {
        E.banner(pt < 0.8 ? 'ՊԱՏՐԱՍՏՎԻՐ!' : 'ՈՒՇԱԴՐՈՒԹՅՈՒՆ!', CX, CY - 150, 110, '#fff', pt % 0.8);
      } else if (phase === 'play' && pt < 0.9) {
        ctx.save();
        ctx.globalAlpha = pt < 0.6 ? 1 : Math.max(0, (0.9 - pt) / 0.3);
        E.banner('ՍԿՍԵՆՔ!', CX, CY - 150, 160, '#8dff6e', pt);
        ctx.restore();
      } else if (phase === 'play' && golden && goldenT < 2.2) {
        ctx.save();
        ctx.globalAlpha = goldenT < 1.8 ? 1 : Math.max(0, (2.2 - goldenT) / 0.4);
        E.banner('ՈՍԿԵ ԳՈԼ!', CX, CY - 150, 130, '#ffd60a', goldenT);
        ctx.restore();
      } else if (phase === 'goal') {
        E.banner('ԳՈՈՈՈԼ!', CX, CY - 120, 210, TCOL[goalTeam], pt);
        var who = goalBy ? (goalOwn ? 'ԻՆՔՆԱԳՈԼ — ' + goalBy.p.name : goalBy.p.name) : TNAME[goalTeam];
        E.text(who, CX, CY + 30, 64, '#fff', { outline: 12 });
      } else if (phase === 'over') {
        E.banner(teamNames(matchWinner) + ' — ՀԱՂԹԱՆԱԿ!', CX, CY - 80, 100, TCOL[matchWinner], pt);
      }
    }

    function render() {
      ctx.drawImage(bg, 0, 0, W, H);

      var items = ps.map(function (q) { return { y: q.y, q: q }; });
      items.push({ y: ball.y, q: null });
      items.sort(function (a, b) { return a.y - b.y; });
      items.forEach(function (it) {
        if (it.q) drawPlayer(it.q); else drawBall();
      });

      /* сетка поверх мяча в воротах */
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.fillRect(XL - GD, CY - GH / 2, GD, GH);
      ctx.fillRect(XR, CY - GH / 2, GD, GH);

      if (phase === 'intro' || phase === 'kick') drawTags();

      E.drawParticles();
      drawHUD();
      drawBanners();
    }

    return { actionLabel: 'ԹԱՓ', init: init, update: update, render: render };
  });
})();
