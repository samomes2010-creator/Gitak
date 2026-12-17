const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e6 });

app.use(express.static('public'));
app.get('/health', (req, res) => res.send('ok'));

const games = new Map();
const MAX_GAMES = 500, MAX_PLAYERS = 200, MAX_Q = 50;

const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const fn = f => (typeof f === 'function' ? f : () => {});

function newPin() {
  let pin;
  do { pin = String(Math.floor(100000 + Math.random() * 900000)); } while (games.has(pin));
  return pin;
}

function cleanQuiz(raw) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_Q) return null;
  const quiz = [];
  for (const x of raw) {
    if (!x || !Array.isArray(x.o) || x.o.length !== 4) return null;
    const q = str(x.q, 200);
    const o = x.o.map(t => str(t, 100));
    const c = Number(x.c);
    if (!q || o.some(t => !t) || !Number.isInteger(c) || c < 0 || c > 3) return null;
    quiz.push({ q, o, c });
  }
  return quiz;
}

const active = g => [...g.players.values()].filter(p => p.on);
const names = g => [...g.players.values()].map(p => p.name);
const board = g =>
  [...g.players.entries()]
    .map(([id, p]) => ({ id, name: p.name, score: p.score }))
    .sort((a, b) => b.score - a.score);

function sendQuestion(g) {
  const q = g.quiz[g.qi];
  g.state = 'question';
  g.answers = new Map();
  g.start = Date.now();
  io.to(g.pin).emit('question', { i: g.qi, n: g.quiz.length, text: q.q, o: q.o, limit: g.limit });
  clearTimeout(g.timer);
  g.timer = setTimeout(() => endQuestion(g), g.limit * 1000 + 700);
}

function endQuestion(g) {
  if (g.state !== 'question') return;
  clearTimeout(g.timer);
  g.state = 'result';
  const q = g.quiz[g.qi];
  const counts = [0, 0, 0, 0];

  g.players.forEach((p, id) => {
    const ans = g.answers.get(id);
    let ok = false, pts = 0;
    if (ans) {
      counts[ans.a]++;
      if (ans.a === q.c) {
        ok = true;
        const frac = Math.min(1, Math.max(0, (ans.t - g.start) / (g.limit * 1000)));
        pts = Math.round(1000 * (1 - frac / 2));
      }
    }
    p.score += pts;
    p.last = { ok, pts, answered: !!ans };
  });

  const sorted = board(g);
  const rank = {};
  sorted.forEach((r, i) => { rank[r.id] = i + 1; });

  io.to(g.host).emit('result', {
    correct: q.c,
    counts,
    top: sorted.slice(0, 5).map(r => ({ name: r.name, score: r.score })),
    last: g.qi === g.quiz.length - 1
  });

  g.players.forEach((p, id) => {
    io.to(id).emit('result', {
      ok: p.last.ok,
      answered: p.last.answered,
      pts: p.last.pts,
      score: p.score,
      rank: rank[id],
      correct: q.c
    });
  });
}

function finish(g) {
  g.state = 'end';
  const sorted = board(g);
  io.to(g.host).emit('end', { list: sorted.map(r => ({ name: r.name, score: r.score })) });
  sorted.forEach((r, i) => {
    io.to(r.id).emit('end', { place: i + 1, score: r.score, total: sorted.length });
  });
}

io.on('connection', socket => {
  let game = null;
  let isHost = false;

  socket.on('host:create', (data, ack) => {
    ack = fn(ack);
    const quiz = cleanQuiz(data && data.quiz);
    if (!quiz) return ack({ error: 'bad_quiz' });
    if (games.size >= MAX_GAMES) return ack({ error: 'busy' });
    const limit = Math.min(120, Math.max(5, Number(data.limit) || 20));
    const pin = newPin();
    game = {
      pin, host: socket.id, quiz, limit,
      state: 'lobby', qi: 0, start: 0, timer: null,
      players: new Map(), answers: new Map(), created: Date.now()
    };
    games.set(pin, game);
    isHost = true;
    socket.join(pin);
    ack({ pin });
  });

  socket.on('player:join', (data, ack) => {
    ack = fn(ack);
    const g = games.get(str(data && data.pin, 6));
    const name = str(data && data.name, 16);
    if (!g) return ack({ error: 'notfound' });
    if (g.state !== 'lobby') return ack({ error: 'started' });
    if (!name) return ack({ error: 'noname' });
    if (g.players.size >= MAX_PLAYERS) return ack({ error: 'full' });
    if (names(g).some(n => n.toLowerCase() === name.toLowerCase())) return ack({ error: 'taken' });
    game = g;
    g.players.set(socket.id, { name, score: 0, on: true, last: null });
    socket.join(g.pin);
    ack({ ok: true, name });
    io.to(g.host).emit('lobby', names(g));
  });

  socket.on('host:start', () => {
    const g = game;
    if (!isHost || !g || g.state !== 'lobby' || g.players.size === 0) return;
    g.qi = 0;
    sendQuestion(g);
  });

  socket.on('player:answer', data => {
    const g = game;
    if (!g || isHost || g.state !== 'question') return;
    const a = Number(data && data.a);
    if (!Number.isInteger(a) || a < 0 || a > 3 || g.answers.has(socket.id)) return;
    g.answers.set(socket.id, { a, t: Date.now() });
    const total = active(g).length;
    io.to(g.host).emit('answered', { count: g.answers.size, total });
    if (g.answers.size >= total) endQuestion(g);
  });

  socket.on('host:skip', () => {
    if (isHost && game) endQuestion(game);
  });

  socket.on('host:next', () => {
    const g = game;
    if (!isHost || !g || g.state !== 'result') return;
    g.qi++;
    if (g.qi >= g.quiz.length) return finish(g);
    sendQuestion(g);
  });

  socket.on('disconnect', () => {
    const g = game;
    if (!g) return;
    if (isHost) {
      clearTimeout(g.timer);
      socket.to(g.pin).emit('hostleft');
      games.delete(g.pin);
      return;
    }
    if (g.state === 'lobby') {
      g.players.delete(socket.id);
      io.to(g.host).emit('lobby', names(g));
    } else {
      const p = g.players.get(socket.id);
      if (p) p.on = false;
      if (g.state === 'question') {
        const total = active(g).length;
        io.to(g.host).emit('answered', { count: g.answers.size, total });
        if (total > 0 && g.answers.size >= total) endQuestion(g);
      }
    }
  });
});

// Удаляем игры старше 6 часов
setInterval(() => {
  const limit = Date.now() - 6 * 3600 * 1000;
  for (const [pin, g] of games) {
    if (g.created < limit) { clearTimeout(g.timer); games.delete(pin); }
  }
}, 10 * 60 * 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Gitak running on port ' + PORT));