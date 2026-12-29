'use strict';
/*
 * Server-authoritative quiz state. Phones show questions and submit input;
 * the TV receives display snapshots and clock updates, never scores answers.
 * This module never publishes the correct answer before the reveal.
 */
const { randomBytes } = require('crypto');
const { performance } = require('perf_hooks');

const MODES = new Set(['classic', 'speed', 'risk', 'last']);
const GAMES = ['sumo', 'coins', 'last', 'platforms', 'bomb', 'hockey', 'football', 'racing'];
const COLORS = ['#ff4d6d', '#ff8c42', '#ffc300', '#a6e22e', '#3ddc84', '#19c7c7',
  '#3a86ff', '#7a6bff', '#b05cff', '#ff6fd8', '#a1704f', '#e9e9f4'];
const TEAMS = [
  ['Կարմիր', '#ff4d6d'], ['Կապույտ', '#3a86ff'], ['Կանաչ', '#3ddc84'], ['Դեղին', '#ffc300'],
  ['Մանուշակագույն', '#b05cff'], ['Նարնջագույն', '#ff8c42'], ['Վարդագույն', '#ff6fd8'], ['Երկնագույն', '#19c7c7']
];
const RISK = [{ m: 1, pen: 0 }, { m: 2, pen: 300 }, { m: 3, pen: 600 }];
const integer = (v, fallback, min, max) => Number.isInteger(v) ? Math.max(min, Math.min(max, v)) : fallback;
const pct = p => p.asked ? Math.round(100 * p.ok / p.asked) : 0;
const avg = p => p.ok ? p.tsum / p.ok : 0;

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function prepare(questions) {
  // Copy: the source can be shared between several rooms.
  const qs = questions.map(q => ({ ...q, ...(q.o ? { o: q.o.slice() } : {}) }));
  const bags = new Map();
  for (const q of qs) {
    const k = q.o ? q.o.length : 0;
    if (k < 3) continue;
    if (!bags.has(k) || !bags.get(k).length) bags.set(k, shuffle(Array.from({length:k}, (_, i) => i)));
    const target = bags.get(k).pop(), correct = q.o[q.c];
    const rest = shuffle(q.o.filter((_, i) => i !== q.c));
    rest.splice(target, 0, correct);
    q.o = rest; q.c = target;
  }
  return qs;
}
function profile(p) {
  return { id: p.id, name: p.name, color: p.color, acc: p.acc, on: p.on, worker: p.worker,
    pts: p.pts, ok: p.ok, asked: p.asked, pct: pct(p), avg: avg(p), team: p.team, out: p.out };
}

class QuizMatch {
  constructor(quiz, io, options = {}) {
    this.io = io; // {host(message), phone(id,payload)}
    this.now = options.now || (() => performance.now());
    this.automatic = options.automatic !== false;
    this.players = new Map();
    this.rev = 0; this.timer = null;
    this.setQuiz(quiz, false);
  }

  get meta() { return { id: this.quiz.id, title: this.quiz.title, count: this.quiz.questions.length }; }
  get started() { return this.phase !== 'lobby'; }
  get solo() { return this.cfg.mode === 'last' || this.cfg.teamSize <= 1; }
  get all() { return [...this.players.values()]; }
  get round() { return this.matchId + ':' + this.qi; }

  canJoin(id) {
    return this.players.has(id) || !this.started || this.players.size < (this.solo ? 8 : 64);
  }
  clearTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
  destroy() { this.clearTimer(); }
  setQuiz(quiz, publish = true) {
    this.clearTimer();
    this.quiz = quiz;
    this.questions = null; this.phase = 'lobby';
    this.cfg = { mode: 'classic', teamSize: 1, secs: 20, gameCount: 3, games: GAMES.slice() };
    this.matchId = randomBytes(12).toString('hex'); this.qi = 0;
    this.teams = []; this.answers = new Map(); this.stakes = new Set();
    this.bag = []; this.miniAt = new Set(); this.mini = null; this.miniRows = [];
    this.deadline = 0; this.n0 = 0; this.lim = 20; this.outNow = []; this.counts = []; this.closest = [];
    for (const p of this.all) this.resetPlayer(p);
    this.rev++;
    if (publish) {
      for (const p of this.all) this.io.phone(p.id, { s: 'lobby', team: null, reset: true });
      this.publish();
    }
  }
  resetPlayer(p) {
    Object.assign(p, { pts: 0, ok: 0, asked: 0, askedQ: -1, tsum: 0, plays: 0, team: -1, out: false, outRound: 0, stake: 0, last: null });
  }
  updatePlayer(id, data, sync = false) {
    let p = this.players.get(id);
    if (!p) {
      p = { id };
      this.resetPlayer(p);
      if (this.started && this.cfg.mode === 'last') p.out = true;
      if (this.started && this.teams.length) {
        const sizes = this.teams.map((_, i) => this.all.filter(x => x.team === i).length);
        p.team = sizes.indexOf(Math.min(...sizes));
      }
      this.players.set(id, p);
    }
    Object.assign(p, { name: data.name, color: data.color, acc: data.acc, on: !!data.on, worker: !!data.worker });
    if (sync) this.syncPhone(p);
    if (this.phase === 'q' || this.phase === 'stake') this.publishClock();
  }
  disconnect(id, leave = false) {
    const p = this.players.get(id); if (!p) return;
    if (leave && !this.started) this.players.delete(id);
    else p.on = false;
    if (this.phase === 'q' || this.phase === 'stake') this.checkAll();
  }

  teamInfo(p) {
    const tm = this.teams[p.team];
    return tm ? { n: tm.name, c: tm.color } : null;
  }
  assignTeams() {
    if (this.solo) return;
    const online = this.all.filter(p => p.on);
    if (online.length < 2) return;
    const k = Math.min(8, Math.max(2, Math.ceil(online.length / this.cfg.teamSize)));
    this.teams = TEAMS.slice(0, k).map(([name, color]) => ({ name, color, plays: 0 }));
    shuffle(online).forEach((p, i) => { p.team = i % k; });
    this.all.filter(p => !p.on).forEach((p, i) => { p.team = i % k; });
  }
  units() {
    if (this.teams.length) return this.teams.map((tm, i) => {
      const members = this.all.filter(p => p.team === i);
      const score = Math.round(members.length ? members.reduce((a, p) => a + p.pts, 0) / members.length : 0);
      return { key: 't' + i, name: tm.name, color: tm.color, members, score, sort: score, ref: tm };
    });
    return this.all.map(p => ({ key: p.id, name: p.name, color: p.color, members: [p], score: p.pts, ref: p,
      sort: this.cfg.mode === 'last' ? (p.out ? p.outRound * 100000 + p.pts : 1e9 + p.pts) : p.pts }));
  }
  ranked() {
    return this.units().sort((a, b) => b.sort - a.sort).map(u => ({
      key: u.key, name: u.name, color: u.color, members: u.members.map(profile), score: u.score
    }));
  }
  unitInfo(p, ranked) {
    const key = this.teams.length ? 't' + p.team : p.id;
    const rank = ranked.findIndex(u => u.key === key);
    const u = ranked[rank];
    return u ? { n: u.name, c: u.color, rank: rank + 1, score: u.score, team: !!this.teams.length } : null;
  }
  aliveCount() { return this.all.filter(p => !p.out).length; }
  active() {
    return this.all.filter(p => p.on && (this.phase === 'q' ? p.askedQ === this.qi : !p.out));
  }
  clock() {
    const active = this.active();
    return { t: 'quiz_clock', rev: this.rev, phase: this.phase, left: Math.max(0, (this.deadline - this.now()) / 1000),
      done: active.filter(p => this.phase === 'q' ? this.answers.has(p.id) : this.stakes.has(p.id)).length,
      total: active.length };
  }
  publishClock() {
    if (!['q','stake','intro'].includes(this.phase)) return;
    const clock=this.clock();
    const key=[clock.rev,Math.ceil(clock.left),clock.done,clock.total].join(':');
    if (key===this.clockKey) return;
    this.clockKey=key;
    this.io.host(clock);
  }
  visibleQuestion(reveal = false) {
    const q = this.questions[this.qi];
    const safe = { q: q.q, o: q.o || [], ...(q.m ? { m: q.m } : {}), ...(q.t === 'num' ? { t: 'num', u: q.u || '' } : {}) };
    if (reveal) {
      if (q.t === 'num') safe.n = q.n;
      else safe.c = q.c;
    }
    return safe;
  }
  snapshot() {
    const s = { t: 'quiz_state', rev: this.rev, phase: this.phase, quiz: this.meta, qi: this.qi,
      mode: this.cfg.mode, lim: this.lim, clock: this.clock(), teams: this.teams.map(({name,color}) => ({name,color})),
      players: this.all.map(profile), ranked: this.ranked(), alive: this.aliveCount(),
      outNow: this.outNow.map(profile), last: this.qi + 1 >= this.meta.count ||
        (this.cfg.mode === 'last' && this.n0 > 1 && this.aliveCount() <= 1) };
    if (this.phase === 'q' || this.phase === 'res') s.question = this.visibleQuestion(this.phase === 'res');
    if (this.phase === 'res') { s.counts = this.counts; s.closest = this.closest; }
    if (['intro','mini','miniRes'].includes(this.phase)) { s.mini = this.mini; s.miniRows = this.miniRows; }
    if (this.phase === 'end') {
      s.stats = this.all.slice().sort((a,b) => b.pts - a.pts).map(profile);
      s.topOk = this.all.filter(p=>p.asked).sort((a,b)=>b.ok-a.ok || (avg(a)||99)-(avg(b)||99)).slice(0,3).map(profile);
      s.topFast = this.all.filter(p=>p.ok).sort((a,b)=>avg(a)-avg(b) || b.ok-a.ok).slice(0,3).map(profile);
    }
    return s;
  }
  publish() { this.io.host(this.snapshot()); }
  phaseTo(phase, seconds = 0) {
    this.clearTimer();
    this.phase = phase; this.rev++; this.clockKey=null; this.deadline = seconds ? this.now() + seconds * 1000 : 0;
    if (seconds && this.automatic) {
      this.timer = setInterval(() => this.tick(), 250);
      this.timer.unref();
    }
  }
  tick() {
    if (!['q','stake','intro'].includes(this.phase)) return;
    if (this.now() < this.deadline) { this.publishClock(); return; }
    if (this.phase === 'q') this.reveal();
    else if (this.phase === 'stake') this.ask();
    else if (this.phase === 'intro') this.launchMini();
  }

  start(raw = {}) {
    if (this.phase !== 'lobby' || !this.all.some(p => p.on)) return false;
    const mode = MODES.has(raw.mode) ? raw.mode : 'classic';
    const teamSize = mode === 'last' ? 1 : integer(raw.teamSize, 1, 1, 10);
    if (teamSize <= 1 && this.players.size > 8) return false;
    const count = this.meta.count;
    this.cfg = { mode, teamSize, secs: integer(raw.secs, 20, 5, 120),
      gameCount: integer(raw.gameCount, Math.min(3, count-1), 0, count-1),
      games: Array.isArray(raw.games) ? GAMES.filter(g => raw.games.includes(g)) : GAMES.slice() };
    this.questions = prepare(this.quiz.questions);
    this.matchId = randomBytes(12).toString('hex'); this.qi = 0;
    this.n0 = this.players.size; this.teams = []; this.bag = [];
    this.lim = mode === 'speed' ? 8 : this.cfg.secs;
    this.miniAt = new Set();
    if (this.cfg.games.length) for (let i=1; i<=this.cfg.gameCount; i++)
      this.miniAt.add(Math.floor(i*count/(this.cfg.gameCount+1)));
    this.all.forEach(p => this.resetPlayer(p));
    this.assignTeams();
    this.all.forEach(p => this.io.phone(p.id, {s:'team',team:this.teamInfo(p)}));
    this.begin();
    return true;
  }
  begin() {
    this.outNow = [];
    if (this.cfg.mode === 'risk') {
      this.stakes = new Set();
      this.all.forEach(p => {p.stake=0;});
      this.phaseTo('stake', 6);
      this.all.forEach(p => this.syncPhone(p));
      this.publish();
    } else this.ask();
  }
  ask() {
    this.answers = new Map();
    this.qStart = this.now();
    this.phaseTo('q', this.lim);
    this.all.forEach(p => {
      if (!p.out) { p.askedQ = this.qi; p.asked++; p.last = null; }
      this.syncPhone(p);
    });
    this.publish();
  }
  answer(id, message) {
    const p = this.players.get(id);
    if (!p || !p.on || this.phase !== 'q' || p.askedQ !== this.qi ||
        message.q !== this.qi || (message.round !== undefined && message.round !== this.round) || this.answers.has(id)) return false;
    if (this.now() >= this.deadline) { this.reveal(); return false; }
    const q = this.questions[this.qi];
    const a = { t: Math.min(this.lim, Math.max(0, (this.now() - this.qStart) / 1000)) };
    if (q.t === 'num') {
      if (message.t !== 'num' || typeof message.v !== 'number' || !Number.isFinite(message.v) || Math.abs(message.v)>1e12) return false;
      a.v = message.v;
    } else {
      if (message.t !== 'ans' || !Number.isInteger(message.a) || message.a<0 || message.a>=q.o.length) return false;
      a.a = message.a;
    }
    this.answers.set(id, a);
    this.io.phone(id, { s:'wait' });
    this.checkAll();
    return true;
  }
  stake(id, message) {
    const p = this.players.get(id);
    if (!p || !p.on || this.phase !== 'stake' || p.out || this.stakes.has(id) ||
        (message.q !== undefined && message.q !== this.qi) || (message.round !== undefined && message.round !== this.round) ||
        !Number.isInteger(message.v) || message.v<0 || message.v>2) return false;
    if (this.now() >= this.deadline) { this.ask(); return false; }
    p.stake=message.v; this.stakes.add(id);
    this.io.phone(id, {s:'wait'});
    this.checkAll(); return true;
  }
  checkAll() {
    if (this.phase !== 'q' && this.phase !== 'stake') return;
    const active=this.active(), done=this.phase==='q'?this.answers:this.stakes;
    if (active.length && active.every(p=>done.has(p.id))) {
      if (this.phase==='q') this.reveal(); else this.ask();
    } else this.publishClock();
  }
  reveal() {
    if (this.phase !== 'q') return false;
    this.phaseTo('res');
    const q=this.questions[this.qi], isNum=q.t==='num';
    this.counts=(q.o||[]).map(()=>0);
    for (const p of this.all) {
      if (p.askedQ!==this.qi) continue;
      const a=this.answers.get(p.id), risk=this.cfg.mode==='risk'?RISK[p.stake]:RISK[0];
      let ok=false, pts=0;
      if(a) {
        const frac=Math.min(1,a.t/this.lim), spd=this.cfg.mode==='speed'?1-frac:1-frac/2;
        let close=1;
        if(isNum){a.err=Math.abs(a.v-q.n);close=Math.max(0,1-a.err/q.r);ok=a.err<=q.r*.1;}
        else {this.counts[a.a]++;ok=a.a===q.c;}
        if(ok){pts=Math.round(1000*spd*close);if(this.cfg.mode==='speed')pts=Math.max(100,pts);pts*=risk.m;}
      }
      if(ok){p.ok++;p.tsum+=a.t;}
      const before=p.pts;p.pts=Math.max(0,before+(ok?pts:-risk.pen));
      p.last={q:this.qi,ok,pts:p.pts-before,answered:!!a,stake:this.cfg.mode==='risk'?p.stake:0};
    }
    this.outNow=[];
    if(this.cfg.mode==='last') this.eliminate();
    this.closest=isNum?[...this.answers].sort((a,b)=>a[1].err-b[1].err).slice(0,5).map(([id,a])=>({name:this.players.get(id).name,v:a.v})):[];
    const rk=this.ranked();
    this.all.forEach(p=>this.syncPhone(p,rk));
    this.publish();
    return true;
  }
  eliminate() {
    const act=this.all.filter(p=>!p.out && p.askedQ===this.qi), Q=this.questions.length;
    const keep=Math.max(1,Math.ceil(this.n0*(Q-(this.qi+1))/Q));
    const elapsed=p=>this.answers.has(p.id)?this.answers.get(p.id).t:Infinity;
    act.sort((a,b)=>b.pts-a.pts || elapsed(a)-elapsed(b));
    act.slice(keep).forEach(p=>{p.out=true;p.outRound=this.qi+1;this.outNow.push(p);});
  }

  next() {
    if (this.phase === 'miniRes') { this.begin(); return true; }
    if (this.phase !== 'res') return false;
    if (this.qi+1>=this.questions.length || (this.cfg.mode==='last' && this.n0>1 && this.aliveCount()<=1)) {
      this.phaseTo('end'); const rk=this.ranked(); this.all.forEach(p=>this.syncPhone(p,rk)); this.publish(); return true;
    }
    this.qi++;
    if (this.miniAt.has(this.qi) && this.planMini()) return true;
    this.begin(); return true;
  }
  planMini() {
    if (!this.cfg.games.length) return false;
    const units=shuffle(this.units().filter(u=>u.members.some(p=>p.on&&!p.out)));
    if (units.length<2) return false;
    if (!this.bag.length) this.bag=shuffle(this.cfg.games.slice());
    const game=this.bag.pop();
    units.sort((a,b)=>a.ref.plays-b.ref.plays);
    const used=new Set();
    const parts=units.slice(0,8).map(u=>{
      const candidates=shuffle(u.members.filter(p=>p.on&&!p.out)).sort((a,b)=>a.plays-b.plays);
      const p=candidates[0];
      const color=used.has(p.color)?COLORS.find(c=>!used.has(c)):p.color;
      used.add(color); if(u.ref!==p)u.ref.plays++;p.plays++;
      return {player:profile(p),unit:{key:u.key,name:u.name,color:u.color},color};
    });
    this.mini={game,parts};this.miniRows=[];
    this.phaseTo('intro',5);
    this.all.forEach(p=>this.syncPhone(p));
    this.publish();return true;
  }
  launchMini() {
    if (this.phase!=='intro')return;
    this.phaseTo('mini');this.publish();
  }
  finishMini(res) {
    if(this.phase!=='mini'&&this.phase!=='intro')return false;
    const parts=this.mini.parts,n=parts.length;
    this.miniRows=[];
    if (res && Array.isArray(res.ranking) && Array.isArray(res.places) &&
        res.ranking.length===res.places.length && res.ranking.length<=n+1 &&
        new Set(res.ranking).size===res.ranking.length &&
        res.ranking.every(i=>Number.isInteger(i)&&i>=0&&i<=n) &&
        res.places.every(i=>Number.isInteger(i)&&i>=1&&i<=n+1)) {
      res.ranking.forEach((idx,k)=>{if(parts[idx])this.miniRows.push({place:res.places[k],name:parts[idx].unit.name,color:parts[idx].unit.color});});
    }
    this.phaseTo('miniRes');this.all.forEach(p=>this.syncPhone(p));this.publish();return true;
  }

  syncPhone(p, ranked = null) {
    const send=d=>this.io.phone(p.id,d);
    if(this.phase==='lobby')return send({s:'lobby',team:null});
    if(this.phase==='end'){
      const u=this.unitInfo(p,ranked||this.ranked()),place=u?u.rank:0;
      return send({s:'end',ok:p.ok,asked:p.asked,pct:pct(p),pts:p.pts,place,u,win:this.cfg.mode==='last'&&this.n0>1&&place===1});
    }
    if(this.phase==='res'&&p.askedQ===this.qi&&p.last){
      const q=this.questions[this.qi],a=this.answers.get(p.id),u=this.unitInfo(p,ranked||this.ranked());
      return send({s:'r',ok:p.last.ok,pts:p.last.pts,answered:p.last.answered,total:p.pts,correct:q.c,u,st:p.last.stake,
        out:p.out,alive:this.aliveCount(),nm:q.t==='num'?{n:q.n,v:a?a.v:null,u:q.u||''}:null});
    }
    if(p.out)return send({s:'out',alive:this.aliveCount()});
    if(this.phase==='q'&&p.askedQ===this.qi&&!this.answers.has(p.id)&&this.now()<this.deadline){
      const q=this.visibleQuestion();
      return send({s:'q',i:this.qi,n:this.questions.length,text:q.q,o:q.o,lim:Math.max(.01,(this.deadline-this.now())/1000),
        duration:this.lim,round:this.round,...(q.m?{m:q.m}:{}),...(q.t==='num'?{t:'num',u:q.u}:{}),team:this.teamInfo(p)});
    }
    if(this.phase==='stake'&&!this.stakes.has(p.id)&&this.now()<this.deadline){
      return send({s:'stake',i:this.qi,n:this.questions.length,lim:Math.max(.01,(this.deadline-this.now())/1000),duration:6,
        round:this.round,total:p.pts,team:this.teamInfo(p)});
    }
    if(this.phase==='intro'||this.phase==='mini'){
      const pt=this.mini.parts.find(x=>x.player.id===p.id);
      if(pt)return send({s:'ready',game:this.mini.game.charAt(0).toUpperCase()+this.mini.game.slice(1),color:pt.color});
      return send({s:'watch',team:this.teamInfo(p)});
    }
    return send({s:'wait',team:this.teamInfo(p)});
  }
}

module.exports = { QuizMatch, GAMES };
