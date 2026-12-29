/* =====================================================
   PARTY ARENA — hockey.js
   Мини-игра HOCKEY: аэрохоккей. Загони шайбу в ворота соперника.
   2 игрока — 1×1, 3–4 игрока — 2×2 (при 3 добавляется бот-напарник).
   До 5 голов, лимит 2 минуты, при ничьей — золотой гол.
   ===================================================== */
(function () {
  'use strict';
  if (!window.PartyGame) return;

  window.PartyGame.register('hockey', function (E) {
    var ctx = E.ctx, W = E.W, H = E.H, TAU = E.TAU, INK = E.INK;

    /* ---------- Константы ---------- */
    var CX = W / 2, CY = 600, AW = 1560, AH = 740, THICK = 40;
    var AL = CX - AW / 2, AR = CX + AW / 2, AT = CY - AH / 2, AB = CY + AH / 2;
    var GH = 300, GD = 110, POST = 16;          /* ворота: проём, глубина, штанга */
    var PR = 48, PKR = 30;                      /* радиус игрока и шайбы */
    var ACC = 1700, DRAG = 3.4;
    var DASH_V = 760, DASH_T = 0.2, DASH_CD = 1.5;
    var PUCK_DRAG = 0.45, PUCK_REST = 0.92, PUCK_MAX = 1900, PUCK_MIN_HIT = 420;
    var GOALS = 5, TIME = 120;
    var TEAM_COLORS = ['#ff4d6d', '#3a86ff'];
    var CONF = ['#ff4d6d', '#ffb703', '#3ddc84', '#3a86ff', '#b05cff', '#fff'];

    var ps = [], teams = [];
    var pk = { x: CX, y: CY, vx: 0, vy: 0, spin: 0 };
    var phase = 'intro', pt = 0, kickNo = 0;
    var clock = 0, ot = false, goalSide = -1, scorer = null, flash = 0;
    var hitCd = 0, wallCd = 0, stuckT = 0, trailT = 0;
    var winnerTeam = null, matchOver = false, finished = false;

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

    function buildGoal(g, side) {
      /* side: -1 левые ворота, 1 правые */
      var x0 = side < 0 ? AL - GD : AR;
      var y0 = CY - GH / 2;
      g.fillStyle = INK;
      rrect(g, x0 - (side < 0 ? 6 : 0), y0 - 8, GD + 6, GH + 16, 14); g.fill();
      g.fillStyle = '#2a3a66';
      g.fillRect(x0, y0, GD, GH);
      g.strokeStyle = 'rgba(255,255,255,.35)';
      g.lineWidth = 3;
      for (var k = 1; k < 8; k++) {
        g.beginPath(); g.moveTo(x0, y0 + k * GH / 8); g.lineTo(x0 + GD, y0 + k * GH / 8); g.stroke();
      }
      for (var m = 1; m < 4; m++) {
        g.beginPath(); g.moveTo(x0 + m * GD / 4, y0); g.lineTo(x0 + m * GD / 4, y0 + GH); g.stroke();
      }
      /* закрыть борт в проёме */
      var ex = side < 0 ? AL - 4 : AR - 8;
      g.fillStyle = '#2a3a66';
      g.fillRect(ex, y0, 12, GH);
      /* штанги */
      [-1, 1].forEach(function (s) {
        var gx = side < 0 ? AL : AR, gy = CY + s * GH / 2;
        g.fillStyle = INK;
        g.beginPath(); g.arc(gx, gy, POST + 5, 0, TAU); g.fill();
        g.fillStyle = '#ff4d4d';
        g.beginPath(); g.arc(gx, gy, POST, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)';
        g.beginPath(); g.arc(gx - 4, gy - 5, 5, 0, TAU); g.fill();
      });
    }

    (function buildBG() {
      var g = bgc.getContext('2d');
      if (!g) return;
      g.translate(40, 40);

      var gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#16356b');
      gr.addColorStop(1, '#3a7bd5');
      g.fillStyle = gr;
      g.fillRect(-40, -40, W + 80, H + 80);

      /* трибуны: цветные точки */
      var cols = ['#ff7aa8', '#ffd166', '#7ee8c1', '#9ad0ff', '#ffffff'];
      for (var i = 0; i < 150; i++) {
        g.globalAlpha = 0.18 + (i % 4) * 0.04;
        g.fillStyle = cols[i % cols.length];
        g.beginPath();
        g.arc((i * 131) % W, 10 + ((i * 53) % 190), 10 + (i % 3) * 4, 0, TAU);
        g.fill();
        g.beginPath();
        g.arc((i * 97) % W, H - 10 - ((i * 41) % 40), 9 + (i % 3) * 3, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;

      /* тень, борт */
      g.fillStyle = 'rgba(0,0,0,.3)';
      rrect(g, AL - 8, AT + THICK + 24, AW + 16, AH + 6, 60); g.fill();
      g.fillStyle = INK;
      rrect(g, AL - 22, AT - 22, AW + 44, AH + THICK + 44, 74); g.fill();
      g.fillStyle = '#8fb3e8';
      rrect(g, AL - 6, AT - 6, AW + 12, AH + THICK + 12, 62); g.fill();
      g.fillStyle = 'rgba(0,0,0,.18)';
      rrect(g, AL - 6, AB - 20, AW + 12, THICK + 26, 62); g.fill();

      /* лёд */
      g.save();
      rrect(g, AL, AT, AW, AH, 56); g.clip();
      var ice = g.createLinearGradient(0, AT, 0, AB);
      ice.addColorStop(0, '#f2fbff');
      ice.addColorStop(1, '#cfeeff');
      g.fillStyle = ice;
      g.fillRect(AL, AT, AW, AH);

      /* царапины */
      g.strokeStyle = 'rgba(120,170,215,.18)';
      g.lineWidth = 3;
      for (var s = 0; s < 22; s++) {
        var sx = AL + ((s * 173) % AW), sy = AT + ((s * 97) % AH);
        g.beginPath();
        g.moveTo(sx, sy);
        g.quadraticCurveTo(sx + 90, sy - 30 + (s % 5) * 14, sx + 190, sy + (s % 7) * 12 - 30);
        g.stroke();
      }

      /* синие линии */
      g.fillStyle = 'rgba(58,134,255,.55)';
      g.fillRect(CX - 330, AT, 14, AH);
      g.fillRect(CX + 316, AT, 14, AH);
      /* красная центральная */
      g.fillStyle = 'rgba(255,77,109,.7)';
      g.fillRect(CX - 8, AT, 16, AH);
      g.setLineDash([26, 22]);
      g.strokeStyle = 'rgba(255,255,255,.9)';
      g.lineWidth = 6;
      g.beginPath(); g.moveTo(CX, AT); g.lineTo(CX, AB); g.stroke();
      g.setLineDash([]);

      /* центральный круг */
      g.strokeStyle = 'rgba(58,134,255,.6)';
      g.lineWidth = 10;
      g.beginPath(); g.arc(CX, CY, 130, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(58,134,255,.75)';
      g.beginPath(); g.arc(CX, CY, 20, 0, TAU); g.fill();

      /* точки вбрасывания */
      [[-560, -190], [-560, 190], [560, -190], [560, 190]].forEach(function (d) {
        g.strokeStyle = 'rgba(255,77,109,.5)';
        g.lineWidth = 6;
        g.beginPath(); g.arc(CX + d[0], CY + d[1], 52, 0, TAU); g.stroke();
        g.fillStyle = 'rgba(255,77,109,.7)';
        g.beginPath(); g.arc(CX + d[0], CY + d[1], 12, 0, TAU); g.fill();
      });

      /* вратарские зоны */
      g.fillStyle = 'rgba(90,170,255,.28)';
      g.strokeStyle = 'rgba(58,134,255,.7)';
      g.lineWidth = 6;
      g.beginPath(); g.arc(AL, CY, 190, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.arc(AR, CY, 190, Math.PI / 2, Math.PI * 1.5); g.closePath(); g.fill(); g.stroke();
      g.restore();

      /* борт поверх льда */
      g.lineWidth = 22;
      g.strokeStyle = '#ffffff';
      rrect(g, AL + 1, AT + 1, AW - 2, AH - 2, 56); g.stroke();
      g.lineWidth = 5;
      g.strokeStyle = INK;
      rrect(g, AL - 11, AT - 11, AW + 22, AH + 22, 66); g.stroke();
      rrect(g, AL + 12, AT + 12, AW - 24, AH - 24, 46); g.stroke();

      buildGoal(g, -1);
      buildGoal(g, 1);
    })();

    /* ---------- Инициализация ---------- */
    function mkPlayer(p, team) {
      return {
        p: p, i: p.i, team: team,
        x: 0, y: 0, vx: 0, vy: 0, dash: 0, cd: 0, kicked: false,
        face: 0, sq: 0, hop: Math.random() * 6, trail: 0,
        ai: { t: Math.random() * 0.3, ix: 0, iy: 0, skill: 0.6 + Math.random() * 0.3, aggr: 0.3 + Math.random() * 0.4, dashNow: false, side: 1 }
      };
    }

    function init(players) {
      var list = players.slice();
      if (list.length >= 3 && list.length % 2 === 1) {
        list.push({ i: list.length, slot: -1, name: 'ԲՈՏ', color: '#9aa5b1', dark: '#5b6572', acc: 'antenna' });
      }
      ps = list.map(function (p, k) { return mkPlayer(p, k % 2); });
      teams = [
        { members: ps.filter(function (q) { return q.team === 0; }), score: 0 },
        { members: ps.filter(function (q) { return q.team === 1; }), score: 0 }
      ];
      clock = 0; ot = false; matchOver = false; finished = false;
      winnerTeam = null; scorer = null; flash = 0; kickNo = 0;
      kickoff('intro');
    }

    function kickoff(ph) {
      kickNo++;
      phase = ph; pt = 0;
      pk.x = CX; pk.y = CY; pk.vx = 0; pk.vy = 0; pk.spin = 0;
      stuckT = 0;
      teams.forEach(function (t, ti) {
        var side = ti === 0 ? -1 : 1;
        var m = t.members.length;
        t.members.forEach(function (q, k) {
          q.x = CX + side * 500;
          q.y = CY + (k - (m - 1) / 2) * Math.min(260, 600 / Math.max(1, m - 1));
          q.vx = 0; q.vy = 0; q.dash = 0; q.cd = 0; q.sq = 0;
          q.face = side < 0 ? 0 : Math.PI;
          q.ai.t = Math.random() * 0.3; q.ai.ix = 0; q.ai.iy = 0; q.ai.dashNow = false;
        });
      });
      E.sfx('tick');
    }

    /* ---------- Бот ---------- */
    function goalX(team) { return team === 0 ? AL : AR; }   /* где команда защищается */

    function think(q) {
      var a = q.ai, own = goalX(q.team), foe = goalX(1 - q.team);
      var tm = teams[q.team].members;

      /* кто ближе всех к шайбе в своей команде — атакует */
      var closest = tm[0], cd0 = 1e9;
      tm.forEach(function (o) {
        var d = Math.hypot(o.x - pk.x, o.y - pk.y);
        if (d < cd0) { cd0 = d; closest = o; }
      });
      var dp = Math.hypot(q.x - pk.x, q.y - pk.y);
      var attack = (closest === q) || tm.length === 1 || dp < 230;

      var tx, ty, ix, iy;
      a.dashNow = false;

      if (!attack) {
        /* защита: встать между шайбой и своими воротами */
        var vx = pk.x - own, vy = pk.y - CY;
        var vl = Math.hypot(vx, vy) || 1;
        var dist = Math.min(260, vl * 0.5);
        tx = own + vx / vl * dist;
        ty = CY + vy / vl * Math.min(dist, 150);
        ty = Math.max(CY - 200, Math.min(CY + 200, ty));
        /* уйти с дороги: не стоять впритык, когда шайба рядом */
        ix = tx - q.x; iy = ty - q.y;
        if (Math.hypot(ix, iy) < 40) { ix = 0; iy = 0; }
      } else {
        var gx = foe - pk.x, gy = CY - pk.y;
        var gl = Math.hypot(gx, gy) || 1;
        gx /= gl; gy /= gl;
        var rx = q.x - pk.x, ry = q.y - pk.y;
        var along = rx * gx + ry * gy;
        var px = rx - gx * along, py = ry - gy * along;
        var perp = Math.hypot(px, py);

        if (along < -30 && perp < 95) {
          /* уже за шайбой на линии удара — бьём сквозь неё */
          tx = pk.x; ty = pk.y;
          if (q.cd <= 0 && dp > 120 && dp < 320 && Math.random() < a.aggr) a.dashNow = true;
        } else {
          /* обойти шайбу и встать позади неё */
          var sgn = (px * -gy + py * gx) >= 0 ? 1 : -1;
          if (perp < 1) sgn = a.side;
          a.side = sgn;
          var nx = -gy * sgn, ny = gx * sgn;
          var back = along > 0 ? 210 : 150;
          tx = pk.x - gx * back + nx * (along > 0 ? 190 : 80);
          ty = pk.y - gy * back + ny * (along > 0 ? 190 : 80);
        }
        ix = tx - q.x; iy = ty - q.y;
      }

      var l = Math.hypot(ix, iy);
      if (l > 1) {
        ix /= l; iy /= l;
        var ang = Math.atan2(iy, ix) + (Math.random() - 0.5) * (1 - a.skill) * 1.1;
        ix = Math.cos(ang); iy = Math.sin(ang);
      } else { ix = 0; iy = 0; }
      a.ix = ix; a.iy = iy;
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
    function sparks(x, y, n, speed) {
      E.burst(x, y, n, { colors: ['#ffffff', '#bfe9ff', '#7cc8ff'], speed: speed, shape: 'star', size: 14, life: 0.4 });
    }

    function playerPlayer(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y;
      var d = Math.sqrt(dx * dx + dy * dy), min = PR * 2;
      if (d >= min || d < 0.001) return;
      var nx = dx / d, ny = dy / d, ov = min - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2;
      b.x += nx * ov / 2; b.y += ny * ov / 2;
      var vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (vn <= 0) return;
      var j = vn * 0.95;
      a.vx -= j * nx; a.vy -= j * ny;
      b.vx += j * nx; b.vy += j * ny;
      if (a.dash > 0) { b.vx += nx * 220; b.vy += ny * 220; }
      if (b.dash > 0) { a.vx -= nx * 220; a.vy -= ny * 220; }
      a.sq = Math.max(a.sq, 0.6); b.sq = Math.max(b.sq, 0.6);
    }

    function hitPuck(q) {
      var dx = pk.x - q.x, dy = pk.y - q.y;
      var d = Math.sqrt(dx * dx + dy * dy), min = PR + PKR;
      if (d >= min) return;
      var nx, ny;
      if (d < 0.001) { nx = q.team === 0 ? 1 : -1; ny = 0; d = 0.001; }
      else { nx = dx / d; ny = dy / d; }
      pk.x += nx * (min - d);
      pk.y += ny * (min - d);

      var vn = (pk.vx - q.vx) * nx + (pk.vy - q.vy) * ny;
      if (vn < 0) {
        var mq = q.dash > 0 ? 9 : 5;
        var j = -(1 + 0.85) * vn / (1 + 1 / mq);
        pk.vx += j * nx; pk.vy += j * ny;
        q.vx -= j / mq * nx; q.vy -= j / mq * ny;
        if (q.dash > 0 && !q.kicked) {
          q.kicked = true;
          pk.vx += nx * 460; pk.vy += ny * 460;
        }
        var sp = Math.hypot(pk.vx, pk.vy);
        if (sp < PUCK_MIN_HIT) { pk.vx = pk.vx / (sp || 1) * PUCK_MIN_HIT; pk.vy = pk.vy / (sp || 1) * PUCK_MIN_HIT; sp = PUCK_MIN_HIT; }
        if (sp > PUCK_MAX) { pk.vx *= PUCK_MAX / sp; pk.vy *= PUCK_MAX / sp; sp = PUCK_MAX; }
        pk.spin = (Math.random() - 0.5) * 10;
        q.sq = 1;
        var cxp = q.x + nx * PR, cyp = q.y + ny * PR;
        sparks(cxp, cyp, 5 + Math.floor(sp / 400), 260 + sp * 0.15);
        E.spawn({ x: cxp, y: cyp, shape: 'ring', size: 14, grow: 300, life: 0.3, color: '#fff' });
        if (hitCd <= 0) { E.sfx('hit'); hitCd = 0.1; }
        E.shake(2 + Math.min(10, sp / 200));
      }
    }

    function postBounce(px, py) {
      var dx = pk.x - px, dy = pk.y - py;
      var d = Math.sqrt(dx * dx + dy * dy), min = PKR + POST;
      if (d >= min || d < 0.001) return;
      var nx = dx / d, ny = dy / d;
      pk.x = px + nx * min; pk.y = py + ny * min;
      var vn = pk.vx * nx + pk.vy * ny;
      if (vn < 0) {
        pk.vx -= (1 + PUCK_REST) * vn * nx;
        pk.vy -= (1 + PUCK_REST) * vn * ny;
        if (wallCd <= 0) { E.sfx('tick'); wallCd = 0.08; }
        sparks(px, py, 4, 220);
      }
    }

    function wallThud(sp, x, y) {
      if (sp > 350 && wallCd <= 0) {
        E.sfx('tick'); wallCd = 0.08;
        E.burst(x, y, 3, { colors: ['#ffffff'], speed: 180, size: 9, life: 0.3 });
      }
    }

    function puckWalls(live) {
      var open = Math.abs(pk.y - CY) < GH / 2;
      var rest = live ? PUCK_REST : 0.3;
      var sp = Math.hypot(pk.vx, pk.vy);

      /* верх / низ */
      if (pk.y - PKR < AT) { pk.y = AT + PKR; if (pk.vy < 0) { pk.vy = -pk.vy * rest; wallThud(sp, pk.x, AT); } }
      if (pk.y + PKR > AB) { pk.y = AB - PKR; if (pk.vy > 0) { pk.vy = -pk.vy * rest; wallThud(sp, pk.x, AB); } }

      /* левая / правая стороны и ворота */
      var side;
      for (side = -1; side <= 1; side += 2) {
        var wx = side < 0 ? AL : AR;
        var inside = side < 0 ? pk.x - PKR < wx : pk.x + PKR > wx;
        if (!inside) continue;
        if (!open) {
          pk.x = wx - side * PKR;       /* side<0: AL+PKR ; side>0: AR-PKR */
          if (side < 0 ? pk.vx < 0 : pk.vx > 0) { pk.vx = -pk.vx * rest; wallThud(sp, wx, pk.y); }
        } else if (open) {
          var deep = side < 0 ? pk.x < wx : pk.x > wx;
          if (deep) {
            var lim = GH / 2 - PKR;
            if (pk.y < CY - lim) { pk.y = CY - lim; if (pk.vy < 0) pk.vy = -pk.vy * 0.3; }
            if (pk.y > CY + lim) { pk.y = CY + lim; if (pk.vy > 0) pk.vy = -pk.vy * 0.3; }
            var bx = side < 0 ? AL - GD + PKR : AR + GD - PKR;
            if (side < 0 ? pk.x < bx : pk.x > bx) {
              pk.x = bx;
              if (side < 0 ? pk.vx < 0 : pk.vx > 0) pk.vx = -pk.vx * 0.2;
            }
          }
        }
      }

      postBounce(AL, CY - GH / 2); postBounce(AL, CY + GH / 2);
      postBounce(AR, CY - GH / 2); postBounce(AR, CY + GH / 2);
    }

    function physics(dt, control) {
      var moving = phase === 'play' || phase === 'goal';
      var k;

      ps.forEach(function (q) {
        q.sq = Math.max(0, q.sq - dt * 4);
        q.cd = Math.max(0, q.cd - dt);
        q.dash = Math.max(0, q.dash - dt);
        if (q.dash <= 0) q.kicked = false;
        if (!moving) return;

        var ix = 0, iy = 0, press = false;
        if (control) {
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

        if (press && control && q.cd <= 0) {
          var dx = m > 0.15 ? ix / m : Math.cos(q.face);
          var dy = m > 0.15 ? iy / m : Math.sin(q.face);
          q.vx += dx * DASH_V; q.vy += dy * DASH_V;
          q.dash = DASH_T; q.cd = DASH_CD; q.sq = 1; q.kicked = false;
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
      });

      for (var i = 0; i < ps.length; i++) {
        for (var j = i + 1; j < ps.length; j++) playerPlayer(ps[i], ps[j]);
      }

      /* шайба */
      var live = phase === 'play' || phase === 'goal';
      if (live) {
        k = Math.exp(-(phase === 'goal' ? 2.2 : PUCK_DRAG) * dt);
        pk.vx *= k; pk.vy *= k;
        pk.x += pk.vx * dt; pk.y += pk.vy * dt;
        pk.spin *= Math.exp(-1.5 * dt);
      }
      ps.forEach(hitPuck);
      puckWalls(phase === 'play');

      /* игрок не должен оставаться внутри шайбы, прижатой к борту */
      ps.forEach(function (q) {
        var dx = pk.x - q.x, dy = pk.y - q.y;
        var d = Math.sqrt(dx * dx + dy * dy), min = PR + PKR;
        if (d < min && d > 0.001) {
          q.x -= dx / d * (min - d); q.y -= dy / d * (min - d);
        }
      });

      /* игроки в пределах льда */
      ps.forEach(function (q) {
        if (q.x < AL + PR) { q.x = AL + PR; if (q.vx < 0) q.vx = 0; }
        if (q.x > AR - PR) { q.x = AR - PR; if (q.vx > 0) q.vx = 0; }
        if (q.y < AT + PR) { q.y = AT + PR; if (q.vy < 0) q.vy = 0; }
        if (q.y > AB - PR) { q.y = AB - PR; if (q.vy > 0) q.vy = 0; }
      });
    }

    /* ---------- Правила ---------- */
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

    function checkGoal() {
      var side = 0;
      if (pk.x < AL - PKR * 0.5) side = -1;
      else if (pk.x > AR + PKR * 0.5) side = 1;
      if (!side) return;

      var t = side < 0 ? 1 : 0;           /* забивает команда, что нападает на эти ворота */
      teams[t].score++;
      goalSide = side;
      /* автор гола: ближайший из забившей команды */
      var best = null, bd = 1e9;
      teams[t].members.forEach(function (q) {
        var d = Math.hypot(q.x - pk.x, q.y - pk.y);
        if (d < bd) { bd = d; best = q; }
      });
      scorer = best;
      phase = 'goal'; pt = 0; flash = 1;
      E.sfx('win');
      E.shake(18);
      var gx = side < 0 ? AL - 30 : AR + 30;
      E.burst(gx, CY, 26, { colors: CONF, speed: 620, shape: 'star', size: 20, life: 0.9, drag: 1.6 });
      E.spawn({ x: gx, y: CY, shape: 'ring', size: 20, grow: 700, life: 0.6, color: '#fff' });

      if (teams[t].score >= GOALS || ot) {
        matchOver = true; winnerTeam = t;
      }
    }

    function nudgeStuck(dt) {
      if (phase !== 'play') { stuckT = 0; return; }
      if (Math.hypot(pk.vx, pk.vy) < 25) stuckT += dt; else stuckT = 0;
      if (stuckT > 2.2) {
        stuckT = 0;
        var a = Math.atan2(CY - pk.y, CX - pk.x);
        pk.vx = Math.cos(a) * 380; pk.vy = Math.sin(a) * 380;
      }
    }

    /* ---------- Обновление ---------- */
    function update(dt) {
      pt += dt;
      hitCd = Math.max(0, hitCd - dt);
      wallCd = Math.max(0, wallCd - dt);
      flash = Math.max(0, flash - dt * 2);

      var steps = 2, sd = dt / steps;
      for (var s = 0; s < steps; s++) physics(sd, phase === 'play' || phase === 'goal');

      if (phase === 'intro') {
        if (pt > 2.0) { phase = 'play'; pt = 0; E.sfx('go'); }
      } else if (phase === 'kick') {
        if (pt > 1.1) { phase = 'play'; pt = 0; E.sfx('go'); }
      } else if (phase === 'play') {
        clock += dt;
        checkGoal();
        if (phase === 'play') {
          nudgeStuck(dt);
          if (!ot && clock >= TIME) {
            if (teams[0].score === teams[1].score) {
              ot = true; pt = 0;
              E.sfx('go');
            } else {
              matchOver = true;
              winnerTeam = teams[0].score > teams[1].score ? 0 : 1;
              phase = 'goal'; pt = 0; scorer = null; goalSide = 0;
              E.sfx('win');
            }
          }
        }
      } else if (phase === 'goal') {
        if (matchOver) confetti();
        if (pt > 2.2) {
          if (matchOver) { phase = 'over'; pt = 0; }
          else kickoff('kick');
        }
      } else if (phase === 'over') {
        confetti();
        if (!finished && pt > 0.2) {
          finished = true;
          var wt = teams[winnerTeam];
          var names = wt.members.map(function (q) { return q.p.name; }).join(' + ');
          function realIds(t) {
            return teams[t].members.filter(function (q) { return q.p.slot !== -1; }).map(function (q) { return q.i; });
          }
          var rk = E.rankTeams(realIds(winnerTeam), realIds(1 - winnerTeam));
          E.finish({
            icon: '🏆',
            title: names + (wt.members.length > 1 ? ' — ՉԵՄՊԻՈՆՆԵՐ ԵՆ!' : ' — ՉԵՄՊԻՈՆ Է!'),
            text: 'ՀԱՇԻՎ  ' + teams[0].score + ' : ' + teams[1].score,
            ranking: rk.ranking, places: rk.places
          });
        }
      }
    }

    /* ---------- Рисование ---------- */
    function drawGoalGlow() {
      if (phase === 'goal' && goalSide && flash > 0) {
        var gx = goalSide < 0 ? AL : AR;
        var gr = ctx.createRadialGradient(gx, CY, 20, gx, CY, 420);
        gr.addColorStop(0, 'rgba(255,230,120,' + (0.75 * flash).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(255,230,120,0)');
        ctx.fillStyle = gr;
        ctx.fillRect(gx - 440, CY - 440, 880, 880);
      }
    }

    function drawRing(q) {
      ctx.save();
      ctx.lineWidth = 7;
      ctx.strokeStyle = TEAM_COLORS[q.team];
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
      var z = sp > 50 ? Math.abs(Math.sin(q.hop)) * 12 : 0;
      var celebrate = (phase === 'goal' || phase === 'over') &&
        ((winnerTeam != null && matchOver && q.team === winnerTeam) || (!matchOver && scorer && q.team === scorer.team));
      if (celebrate) z += Math.abs(Math.sin(E.time * 9 + q.i)) * 46;
      var sx = 1 + q.sq * 0.22;
      var sy = 1 - q.sq * 0.18 + Math.sin(E.time * 3 + q.i) * 0.02;
      var mood = 'idle';
      if (celebrate || q.dash > 0) mood = 'happy';
      else if ((phase === 'goal' || phase === 'over') && !celebrate) mood = 'ooh';
      var tilt = Math.max(-0.22, Math.min(0.22, q.vx * 0.0004));
      E.drawBlob(q.x, q.y, PR, q.p, { z: z, sx: sx, sy: sy, look: Math.atan2(pk.y - q.y, pk.x - q.x), mood: mood, tilt: tilt });
    }

    function drawPuck() {
      var sp = Math.hypot(pk.vx, pk.vy);
      /* тень */
      ctx.fillStyle = 'rgba(0,40,100,.28)';
      ctx.beginPath(); ctx.ellipse(pk.x, pk.y + 14, PKR + 2, PKR * 0.62, 0, 0, TAU); ctx.fill();
      /* боковина */
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.ellipse(pk.x, pk.y + 7, PKR + 4, PKR * 0.78 + 4, 0, 0, TAU); ctx.fill();
      ctx.fillRect(pk.x - PKR - 4, pk.y - 1, 2 * PKR + 8, 9);
      ctx.beginPath(); ctx.ellipse(pk.x, pk.y - 1, PKR + 4, PKR * 0.78 + 4, 0, 0, TAU); ctx.fill();
      /* верх */
      var g = ctx.createRadialGradient(pk.x - 8, pk.y - 8, 4, pk.x, pk.y, PKR);
      g.addColorStop(0, '#6b7a99');
      g.addColorStop(1, '#232b45');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(pk.x, pk.y - 1, PKR, PKR * 0.78, 0, 0, TAU); ctx.fill();
      /* вращающаяся метка */
      ctx.strokeStyle = sp > 500 ? '#ffe14d' : '#ffffff';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      var a = E.time * 3 + pk.spin * E.time * 0.3;
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y - 1, PKR * 0.6, PKR * 0.47, 0, a, a + 1.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y - 1, PKR * 0.6, PKR * 0.47, 0, a + Math.PI, a + Math.PI + 1.6);
      ctx.stroke();
    }

    function drawHUD() {
      var pw = 520, ph = 96, y = 22;
      [0, 1].forEach(function (ti) {
        var t = teams[ti];
        var x = ti === 0 ? 170 : W - 170 - pw;   /* справа место под кнопку паузы */
        var c = { color: TEAM_COLORS[ti], dark: ti === 0 ? '#b5173a' : '#1b4fb8' };
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        E.rr(x, y + 8, pw, ph, 28); ctx.fill();
        var g = ctx.createLinearGradient(0, y, 0, y + ph);
        g.addColorStop(0, c.color);
        g.addColorStop(1, c.dark);
        ctx.fillStyle = g;
        E.rr(x, y, pw, ph, 28); ctx.fill();
        ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();

        var names = t.members.map(function (q) { return q.p.name; }).join(' + ');
        var tx = ti === 0 ? x + 30 : x + pw - 30;
        var sx = ti === 0 ? x + pw - 70 : x + 70;
        E.text(names.length > 28 ? names.slice(0, 27) + '…' : names, tx, y + ph / 2, names.length > 14 ? 22 : 32, '#fff', { outline: 6, align: ti === 0 ? 'left' : 'right' });
        E.text(String(t.score), sx, y + ph / 2 + 2, 70, '#fff', { outline: 10 });
        ctx.restore();
      });

      /* часы */
      var left = Math.max(0, Math.ceil(TIME - clock));
      var mm = Math.floor(left / 60), ss = left % 60;
      var str = ot ? 'ՈՍԿԵ ԳՈԼ' : mm + ':' + (ss < 10 ? '0' : '') + ss;
      var warn = !ot && left <= 10 && phase === 'play';
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      E.rr(CX - 140, y + 8, 280, 72, 24); ctx.fill();
      ctx.fillStyle = '#fff8dc';
      E.rr(CX - 140, y, 280, 72, 24); ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      E.text(str, CX, y + 38, ot ? 34 : 50, warn && Math.sin(E.time * 10) > 0 ? '#ff3b3b' : '#2b1b6b', { outline: 0 });
      ctx.restore();
      E.text('ՄԻՆՉԵՎ ' + GOALS, CX, y + 104, 24, '#fff', { outline: 6 });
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
        a = pt < 1.7 ? 1 : Math.max(0, (2.0 - pt) / 0.3);
        ctx.save();
        ctx.globalAlpha = a;
        E.banner('ՀՈԿԵՅ!', CX, CY - 40, 190, '#ffd60a', pt);
        E.text('ԽԱՂԸ ՄԻՆՉԵՎ ' + GOALS + ' ԳՈԼ', CX, CY + 80, 54, '#fff', { outline: 10 });
        if (ps.some(function (q) { return q.p.slot === -1; })) {
          E.text('ԹԻՄԵՐԸ ՀԱՎԱՍԱՐԵՑՎԵԼ ԵՆ ԲՈՏՈՎ', CX, CY + 140, 32, '#fff', { outline: 8 });
        }
        ctx.restore();
        if (kickNo === 1) {
          E.text('ՋՈՅՍՏԻՔ — ՇԱՐԺՎԵԼ   ·   ԿՈՃԱԿ — ԹԱՓ (ՈՒԺԵՂ ՀԱՐՎԱԾ)', CX, 1034, 30, '#fff', { outline: 7 });
          E.text('ՍՏԵՂՆԱՇԱՐ՝ P1 — WASD + ՏԱՐԱԾՔ   ·   P2 — ՍԼԱՔՆԵՐ + ENTER', CX, 1066, 24, '#fff', { outline: 6 });
        }
      } else if (phase === 'kick') {
        a = pt < 0.8 ? 1 : Math.max(0, (1.1 - pt) / 0.3);
        ctx.save();
        ctx.globalAlpha = a;
        E.banner('ՊԱՏՐԱՍՏՎԻՐ', CX, CY - 40, 120, '#fff', pt);
        ctx.restore();
      } else if (phase === 'play' && pt < 0.9) {
        ctx.save();
        ctx.globalAlpha = pt < 0.6 ? 1 : Math.max(0, (0.9 - pt) / 0.3);
        E.banner(ot ? 'ՈՍԿԵ ԳՈԼ!' : 'GO!', CX, CY - 40, ot ? 150 : 240, '#8dff6e', pt);
        ctx.restore();
      } else if (phase === 'goal' || phase === 'over') {
        if (matchOver) {
          var wt = teams[winnerTeam];
          var nm = wt.members.map(function (q) { return q.p.name; }).join(' + ');
          E.banner(nm + (wt.members.length > 1 ? ' — ՉԵՄՊԻՈՆՆԵՐ ԵՆ!' : ' — ՉԵՄՊԻՈՆ Է!'), CX, 330, wt.members.length > 2 ? 43 : (wt.members.length > 1 ? 70 : 100), wt.members[0].p.color, pt);
        } else if (scorer) {
          E.banner('ԳՈԼ!', CX, 330, 200, '#ffe14d', pt);
          E.text(scorer.p.name + ' ԳՈԼ Է ԽՓՈՒՄ!', CX, 450, 54, '#fff', { outline: 10 });
        }
      }
    }

    function render() {
      ctx.drawImage(bgc, -40, -40);
      drawGoalGlow();

      var stand = ps.slice();
      stand.sort(function (a, b) { return a.y - b.y; });
      stand.forEach(drawRing);

      /* шайба вставляется в порядок по y */
      var drawnPuck = false;
      stand.forEach(function (q) {
        if (!drawnPuck && pk.y < q.y) { drawPuck(); drawnPuck = true; }
        drawPlayer(q);
      });
      if (!drawnPuck) drawPuck();

      /* след шайбы */
      var sp = Math.hypot(pk.vx, pk.vy);
      if (sp > 700 && phase === 'play') {
        trailT -= 0.016;
        if (trailT <= 0) {
          trailT = 0.03;
          E.spawn({ x: pk.x, y: pk.y, size: PKR * 0.8, grow: -30, life: 0.25, color: '#bfe9ff', alpha: 0.5 });
        }
      }

      if (phase === 'intro' || phase === 'kick' || (phase === 'play' && pt < 1.2)) drawTags();

      E.drawParticles();
      drawHUD();
      drawBanners();
    }

    return { actionLabel: 'ԹԱՓ', init: init, update: update, render: render };
  });
})();

