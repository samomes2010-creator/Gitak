'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { WebSocketServer } = require('ws');
const store = require('./store');
const STOCK = require('./stock').concat(require('./stock2'), require('./stock3'), require('./stock4'));
const stockById = new Map(STOCK.map(q => [q.id, q]));

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const MAX_PHONES = 64;
const ACCS = ['none', 'horns', 'antenna', 'sprout', 'ears', 'crown', 'glasses', 'bow', 'hat', 'cap'];

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '300kb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

/* ---------- Вспомогательное ---------- */
const db = () => store.db;
const newToken = () => crypto.randomBytes(24).toString('hex');
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');

const rate = new Map();
function limited(key, max, ms) {
  const now = Date.now();
  const arr = (rate.get(key) || []).filter(t => now - t < ms);
  arr.push(now);
  rate.set(key, arr);
  return arr.length > max;
}
setInterval(() => rate.clear(), 10 * 60 * 1000).unref();

function teacherSession(token) {
  const s = typeof token === 'string' && db().sessions[token];
  return s && Date.now() - s.t <= 30 * 864e5 && db().users[s.uid] ? s : null;
}

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  const s = teacherSession(tok);
  if (!s) return res.status(401).json({ error: 'auth' });
  req.uid = s.uid;
  req.user = db().users[s.uid];
  req.token = tok;
  next();
}

/* ---------- Аккаунты учителей ---------- */
app.get('/health', (req, res) => res.send('ok'));

app.post('/api/register', (req, res) => {
  if (limited('reg:' + req.ip, 10, 3600e3)) return res.status(429).json({ error: 'rate' });
  const b = req.body || {};
  const email = String(b.email || '').trim().toLowerCase().slice(0, 120);
  const pw = String(b.password || '');
  const name = String(b.name || '').replace(/[<>]/g, '').trim().slice(0, 40);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'email' });
  if (pw.length < 6 || pw.length > 100) return res.status(400).json({ error: 'password' });
  const d = db();
  if (Object.values(d.users).some(u => u.email === email)) return res.status(409).json({ error: 'exists' });
  const id = crypto.randomBytes(8).toString('hex');
  const salt = crypto.randomBytes(16).toString('hex');
  d.users[id] = { id, email, name, salt, hash: hashPw(pw, salt), created: Date.now() };
  const token = newToken();
  d.sessions[token] = { uid: id, t: Date.now() };
  store.save();
  res.json({ token, email, name });
});

app.post('/api/login', (req, res) => {
  const b = req.body || {};
  const email = String(b.email || '').trim().toLowerCase().slice(0, 120);
  const pw = String(b.password || '');
  if (limited('log:' + req.ip + email, 10, 10 * 60e3)) return res.status(429).json({ error: 'rate' });
  const u = Object.values(db().users).find(x => x.email === email);
  let ok = false;
  if (u && pw.length <= 100) {
    const a = Buffer.from(hashPw(pw, u.salt), 'hex');
    const c = Buffer.from(u.hash, 'hex');
    ok = a.length === c.length && crypto.timingSafeEqual(a, c);
  }
  if (!ok) return res.status(401).json({ error: 'login' });
  const token = newToken();
  db().sessions[token] = { uid: u.id, t: Date.now() };
  store.save();
  res.json({ token, email: u.email, name: u.name });
});

app.post('/api/logout', auth, (req, res) => {
  delete db().sessions[req.token];
  store.save();
  res.json({ ok: true });
});

app.get('/api/me', auth, (req, res) => res.json({ email: req.user.email, name: req.user.name }));

/* ---------- Викторины ---------- */
const FLAG_CODES = ['AM', 'FR', 'IT', 'DE', 'IE', 'JP', 'SE', 'CH', 'PL', 'UA', 'GE', 'NL', 'DK', 'BE', 'AT'];
function cleanMedia(m) {
  if (m == null) return undefined;
  if (typeof m !== 'object') return null;
  const k = m.k, v = String(m.v == null ? '' : m.v);
  if (k === 'emoji' && v.length >= 1 && v.length <= 40 && !/[<>&"']/.test(v)) return { k, v };
  if (k === 'flag' && FLAG_CODES.includes(v)) return { k, v };
  if (k === 'melody' && v.length <= 700 && /^\d{2,3}\|[0-9A-Ga-gRr#b:+. \-]+$/.test(v)) return { k, v };
  return null;
}

function cleanQuiz(b) {
  if (!b) return null;
  const title = String(b.title || '').replace(/[<>]/g, '').trim().slice(0, 80);
  if (!title) return null;
  if (!Array.isArray(b.questions) || b.questions.length < 1 || b.questions.length > 100) return null;
  const questions = [];
  for (const x of b.questions) {
    if (!x) return null;
    const q = String(x.q || '').replace(/[<>]/g, '').trim().slice(0, 200);
    if (!q) return null;
    const m = cleanMedia(x.m);
    if (m === null) return null;
    if (x.t === 'num') {
      const n = Number(x.n), r = Number(x.r);
      if (!Number.isFinite(n) || !Number.isFinite(r) || r <= 0 || Math.abs(n) > 1e12 || r > 1e12) return null;
      const item = { q, t: 'num', n, r };
      const u = String(x.u || '').replace(/[<>]/g, '').trim().slice(0, 12);
      if (u) item.u = u;
      if (m) item.m = m;
      questions.push(item);
      continue;
    }
    if (!Array.isArray(x.o) || x.o.length < 2 || x.o.length > 4) return null;
    const o = x.o.map(t => String(t == null ? '' : t).replace(/[<>]/g, '').trim().slice(0, 100));
    const c = Number(x.c);
    if (o.some(t => !t) || !Number.isInteger(c) || c < 0 || c >= o.length) return null;
    const item = { q, o, c };
    if (m) item.m = m;
    questions.push(item);
  }
  return { title, questions };
}

const mine = uid => Object.values(db().quizzes).filter(q => q.uid === uid);

app.get('/api/quizzes', auth, (req, res) => {
  res.json(mine(req.uid)
    .sort((a, b) => b.updated - a.updated)
    .map(q => ({ id: q.id, title: q.title, count: q.questions.length, updated: q.updated })));
});

app.get('/api/stock', auth, (req, res) => {
  res.json(STOCK.map(z => ({ id: z.id, icon: z.icon, title: z.title, count: z.questions.length })));
});

app.get('/api/quizzes/:id', auth, (req, res) => {
  const z = stockById.get(req.params.id);
  if (z) return res.json({ id: z.id, title: z.title, questions: z.questions });
  const q = db().quizzes[req.params.id];
  if (!q || q.uid !== req.uid) return res.status(404).json({ error: 'notfound' });
  res.json({ id: q.id, title: q.title, questions: q.questions });
});

app.post('/api/quizzes', auth, (req, res) => {
  const c = cleanQuiz(req.body);
  if (!c) return res.status(400).json({ error: 'bad_quiz' });
  if (mine(req.uid).length >= 50) return res.status(400).json({ error: 'limit' });
  const id = crypto.randomBytes(6).toString('hex');
  db().quizzes[id] = { id, uid: req.uid, title: c.title, questions: c.questions, updated: Date.now() };
  store.save();
  res.json({ id });
});

app.put('/api/quizzes/:id', auth, (req, res) => {
  const q = db().quizzes[req.params.id];
  if (!q || q.uid !== req.uid) return res.status(404).json({ error: 'notfound' });
  const c = cleanQuiz(req.body);
  if (!c) return res.status(400).json({ error: 'bad_quiz' });
  q.title = c.title; q.questions = c.questions; q.updated = Date.now();
  store.save();
  res.json({ id: q.id });
});

app.delete('/api/quizzes/:id', auth, (req, res) => {
  const q = db().quizzes[req.params.id];
  if (!q || q.uid !== req.uid) return res.status(404).json({ error: 'notfound' });
  delete db().quizzes[q.id];
  store.save();
  res.json({ ok: true });
});

/* ---------- Страницы и статика ---------- */
// Готовые ссылки работают на старых ТВ без fetch, почты и доступа к базе учителей.
const guestLinks = STOCK.map((q, i) => {
  const title = q.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return '<li><a class="pick" href="/host?guest=' + encodeURIComponent(q.id) + '">' +
    '<span class="num" aria-hidden="true">' + String(i + 1).padStart(2, '0') + '</span>' +
    '<span class="info">' + title + '<small>' + q.questions.length + ' հարց</small></span>' +
    '<span class="go" aria-hidden="true"></span></a></li>';
}).join('\n');
const guestPage = fs.readFileSync(path.join(ROOT, 'guest.html'), 'utf8')
  .replace('<!-- STOCK_LINKS -->', () => guestLinks);
app.get(['/guest', '/guest.html'], (req, res) => res.send(guestPage));

const PAGES = { '/': 'index.html', '/teacher': 'teacher.html', '/host': 'host.html', '/play': 'play.html', '/pad': 'play.html' };
app.get(Object.keys(PAGES), (req, res) => res.sendFile(path.join(ROOT, PAGES[req.path])));
const OK_EXT = /\.(html|js|css|png|jpg|jpeg|svg|ico|webp|mp3|ogg|woff2?|ttf)$/i;
const DENY = /^\/(server|store|stock\d?)\.js$/i;
app.use((req, res, next) => {
  if (DENY.test(req.path) || !OK_EXT.test(req.path)) return res.status(404).end();
  next();
});
app.use(express.static(ROOT, { dotfiles: 'deny', index: false, maxAge: 0 }));

/* ---------- WebSocket: комнаты ---------- */
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });
const rooms = new Map();
const LET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function newCode() {
  for (;;) {
    let s = '';
    for (let i = 0; i < 4; i++) s += LET[crypto.randomInt(LET.length)];
    if (!rooms.has(s)) return s;
  }
}
const send = (ws, o) => { if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(o)); } catch (e) { /* ignore */ } } };
const cleanName = n => String(n == null ? '' : n).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'Խաղացող';
const cleanColor = c => (/^#[0-9a-fA-F]{6}$/.test(String(c)) ? String(c) : '');
const cleanAcc = a => (ACCS.includes(a) ? a : 'none');
const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));

function closeRoom(room, reason) {
  if (rooms.get(room.code) !== room) return;
  clearTimeout(room.closeTimer);
  if (room.host) room.host.room = null;
  room.phones.forEach(p => { send(p.ws, { t: 'closed', reason }); });
  rooms.delete(room.code);
}

function handle(ws, m) {
  const room = ws.room;

  if (m.t === 'host' || m.t === 'guest_host') {
    if (ws.role) return;
    // Гостевая комната привязана к одной готовой викторине, без аккаунта и сессии учителя.
    let uid = null, stock = null;
    if (m.t === 'guest_host') {
      stock = stockById.get(m.stockId);
      if (!stock) return send(ws, { t: 'err', reason: 'notfound' });
    } else {
      const s = teacherSession(m.token);
      if (!s) return send(ws, { t: 'err', reason: 'auth' });
      uid = s.uid;
    }
    const stockId = stock && stock.id;
    let r;
    if (m.code && rooms.has(String(m.code))) {
      r = rooms.get(String(m.code));
      if (r.key !== m.key || r.uid !== uid || r.stockId !== stockId) return send(ws, { t: 'err', reason: 'no_room' });
      if (r.host && r.host !== ws) { r.host.room = null; try { r.host.close(); } catch (e) { /* ignore */ } }
      clearTimeout(r.closeTimer);
    } else {
      if (rooms.size >= 3000) return send(ws, { t: 'err', reason: 'busy' });
      if (stock && limited('guest:' + ws.ip, 30, 60000)) return send(ws, { t: 'err', reason: 'busy' });
      r = { code: newCode(), key: newToken(), uid, stockId, host: null, phones: new Map(), created: Date.now(), closeTimer: null };
      rooms.set(r.code, r);
    }
    r.host = ws; ws.role = 'host'; ws.room = r;
    send(ws, {
      t: 'hosted', code: r.code, key: r.key,
      quiz: stock ? { id: stock.id, title: stock.title, questions: stock.questions } : undefined,
      phones: [...r.phones].map(([id, p]) => ({ id, name: p.name, color: p.color, acc: p.acc, on: !!p.ws }))
    });
    r.phones.forEach(p => send(p.ws, { t: 'host_on' }));
    return;
  }

  if (m.t === 'join') {
    if (ws.role) return;
    if (limited('j:' + ws.ip, 150, 10000)) return send(ws, { t: 'err', reason: 'busy' });
    const r = rooms.get(String(m.code || '').toUpperCase());
    if (!r) return send(ws, { t: 'err', reason: 'no_room' });
    const id = String(m.id || '');
    if (!/^[A-Za-z0-9_-]{6,24}$/.test(id)) return send(ws, { t: 'err', reason: 'bad_id' });
    let p = r.phones.get(id);
    if (!p) {
      if (r.phones.size >= MAX_PHONES) return send(ws, { t: 'err', reason: 'full' });
      p = { ws: null };
      r.phones.set(id, p);
    } else if (p.ws && p.ws !== ws) {
      p.ws.room = null;
      try { p.ws.close(); } catch (e) { /* ignore */ }
    }
    p.name = cleanName(m.name);
    p.color = cleanColor(m.color) || '#7c6cff';
    p.acc = cleanAcc(m.acc);
    p.ws = ws;
    ws.role = 'phone'; ws.room = r; ws.pid = id;
    send(ws, { t: 'joined', hostOn: !!(r.host && r.host.readyState === 1) });
    send(r.host, { t: 'p', k: 'join', id, name: p.name, color: p.color, acc: p.acc });
    return;
  }

  if (!room) return;

  if (ws.role === 'phone') {
    const p = room.phones.get(ws.pid);
    if (!p || p.ws !== ws) return;
    if (m.t === 'info') {
      p.name = cleanName(m.name);
      p.color = cleanColor(m.color) || p.color;
      p.acc = cleanAcc(m.acc);
      send(room.host, { t: 'p', k: 'info', id: ws.pid, name: p.name, color: p.color, acc: p.acc });
    } else if (m.t === 'in') {
      const now = Date.now();
      if (now - ws.lastIn < 15) return;
      ws.lastIn = now;
      send(room.host, { t: 'p', k: 'in', id: ws.pid, x: num(m.x, -1, 1), y: num(m.y, -1, 1), a: m.a ? 1 : 0, n: num(m.n, 0, 1e9) | 0 });
    } else if (m.t === 'ans') {
      send(room.host, { t: 'p', k: 'ans', id: ws.pid, q: num(m.q, 0, 999) | 0, a: num(m.a, 0, 3) | 0 });
    } else if (m.t === 'num') {
      const v = Number(m.v);
      if (Number.isFinite(v) && Math.abs(v) <= 1e12) send(room.host, { t: 'p', k: 'num', id: ws.pid, q: num(m.q, 0, 999) | 0, v });
    } else if (m.t === 'stk') {
      send(room.host, { t: 'p', k: 'stk', id: ws.pid, v: num(m.v, 0, 2) | 0 });
    } else if (m.t === 'bye') {
      room.phones.delete(ws.pid);
      send(room.host, { t: 'p', k: 'leave', id: ws.pid });
      ws.room = null;
      try { ws.close(); } catch (e) { /* ignore */ }
    }
    return;
  }

  if (ws.role === 'host' && room.host === ws) {
    if (m.t === 'to') {
      const p = room.phones.get(String(m.id));
      if (p && m.d && JSON.stringify(m.d).length < 4000) send(p.ws, { t: 'm', d: m.d });
    } else if (m.t === 'all') {
      if (m.d && JSON.stringify(m.d).length < 4000) room.phones.forEach(p => send(p.ws, { t: 'm', d: m.d }));
    } else if (m.t === 'kick') {
      const p = room.phones.get(String(m.id));
      if (p) {
        send(p.ws, { t: 'closed', reason: 'kicked' });
        if (p.ws) { p.ws.room = null; try { p.ws.close(); } catch (e) { /* ignore */ } }
        room.phones.delete(String(m.id));
      }
    } else if (m.t === 'close') {
      closeRoom(room, 'ended');
    }
  }
}

function onClose(ws) {
  const room = ws.room;
  if (!room) return;
  if (ws.role === 'host' && room.host === ws) {
    room.host = null;
    room.phones.forEach(p => send(p.ws, { t: 'host_off' }));
    clearTimeout(room.closeTimer);
    room.closeTimer = setTimeout(() => closeRoom(room, 'host_gone'), 15 * 60 * 1000);
  } else if (ws.role === 'phone') {
    const p = room.phones.get(ws.pid);
    if (p && p.ws === ws) {
      p.ws = null;
      send(room.host, { t: 'p', k: 'off', id: ws.pid });
    }
  }
}

wss.on('connection', (ws, req) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  ws.role = null; ws.room = null; ws.pid = null; ws.lastIn = 0;
  let cnt = 0, since = Date.now();
  ws.on('message', raw => {
    const now = Date.now();
    if (now - since > 1000) { since = now; cnt = 0; }
    if (++cnt > 200) return;
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    try { handle(ws, m); } catch (e) { console.error('ws error', e.message); }
  });
  ws.on('close', () => onClose(ws));
  ws.on('error', () => {});
});

setInterval(() => {
  wss.clients.forEach(ws => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    try { ws.ping(); } catch (e) { /* ignore */ }
  });
  const old = Date.now() - 10 * 3600e3;
  rooms.forEach(r => { if (r.created < old) closeRoom(r, 'expired'); });
}, 30000).unref();

store.init().then(() => {
  server.listen(PORT, () => console.log('Gitak running on port ' + PORT));
}).catch(e => { console.error('Start error', e); process.exit(1); });

process.on('SIGTERM', async () => { await store.flush(); process.exit(0); });
