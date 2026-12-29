'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const WebSocket = require('ws');

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function port() {
  const server = net.createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const p = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return p;
}
class Peer {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.messages = [];
    this.ws.on('message', raw => this.messages.push(JSON.parse(raw)));
  }
  async ready() {
    await new Promise((resolve, reject) => {
      this.ws.once('open', resolve);
      this.ws.once('error', reject);
    });
    return this;
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  async next(match) {
    for (let i = 0; i < 300; i++) {
      const index = this.messages.findIndex(match);
      if (index >= 0) return this.messages.splice(index, 1)[0];
      await delay(10);
    }
    assert.fail('Expected WebSocket message; received ' + this.messages.map(m => m.t).join(','));
  }
  type(t) { return this.next(m => m.t === t); }
  close() { this.ws.terminate(); }
}

test('eight-phone room, guest quiz switching and authorized mini-game worker', { timeout: 20000 }, async () => {
  const p = await port();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitak-test-'));
  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(p), DATA_DIR: dir, DATABASE_URL: '' },
    stdio: 'ignore'
  });
  const peers = [];
  const connect = async () => {
    const peer = await new Peer('ws://127.0.0.1:' + p + '/ws').ready();
    peers.push(peer);
    return peer;
  };
  try {
    const base = 'http://127.0.0.1:' + p;
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(base + '/health')).ok) break; } catch (_) {}
      await delay(30);
    }
    assert.equal(await (await fetch(base + '/health')).text(), 'ok');
    assert.equal((await fetch(base + '/tests/protocol.test.js')).status, 404);

    let host = await connect();
    host.send({ t: 'guest_host', stockId: 'stock-wonders' });
    const room = await host.type('hosted');
    const ids = Array.from({ length: 8 }, (_, i) => 'phone00' + i);
    const phones = [];
    for (let i = 0; i < ids.length; i++) {
      const ph = await connect();
      phones.push(ph);
      ph.send({ t: 'join', code: room.code, id: ids[i], name: 'Player ' + i, color: '#3a86ff', worker: true });
      await ph.type('joined');
      const joined = await host.next(m => m.k === 'join' && m.id === ids[i]);
      assert.equal(joined.worker, true);
    }

    const ninth = await connect();
    ninth.send({ t: 'join', code: room.code, id: 'phone009', name: 'Player 9', color: '#3a86ff' });
    assert.equal((await ninth.type('err')).reason, 'full');
    host.send({ t: 'quiz_list' });
    const quizzes = (await host.type('quiz_list')).quizzes;
    assert.ok(quizzes.length > 1 && quizzes.every(q => q.stock));
    host.send({ t: 'quiz_select', id: 'definitely-not-a-quiz' });
    await host.type('quiz_error');
    const next = quizzes.find(q => q.id !== room.quiz.id);
    host.send({ t: 'quiz_select', id: next.id });
    assert.equal((await host.type('quiz_selected')).quiz.id, next.id);

    host.close();
    host = await connect();
    // The previous guest stock ID is allowed with the exact room key; the server returns the newly selected quiz.
    host.send({ t: 'guest_host', stockId: room.quiz.id, code: room.code, key: room.key });
    const restored = await host.type('hosted');
    assert.equal(restored.code, room.code);
    assert.equal(restored.phones.length, 8);
    assert.equal(restored.quiz.id, next.id);

    const players = ids.map((_, i) => ({ name: 'Player ' + i, slot: i, color: '#3a86ff', dark: '#123456', acc: 'none' }));
    const job = { t: 'mini_start', worker: ids[0], id: 420, game: 'coins', ids, players };
    host.send(job);
    assert.equal((await phones[0].type('mini_start')).players.length, 8);
    phones[0].send({ t: 'mini_ready', id: job.id, label: 'GO' });
    assert.equal((await host.type('mini_ready')).label, 'GO');

    // All eight independent controller inputs go to the worker, not the TV.
    for (let i = 0; i < 8; i++) phones[i].send({ t: 'in', x: 0.5, y: -0.5, a: 1, n: i + 1 });
    const received = [];
    for (let i = 0; i < 8; i++) received.push((await phones[0].type('mini_input')).id);
    assert.deepEqual(received.sort(), ids.slice().sort());
    assert.equal(host.messages.some(m => m.k === 'in'), false);

    const frame = 'data:image/jpeg;base64,' + 'A'.repeat(24000);
    phones[1].send({ t: 'mini_frame', id: job.id, frame }); // non-worker spoof
    await delay(100);
    assert.equal(host.messages.some(m => m.t === 'mini_frame'), false);
    phones[0].send({ t: 'mini_frame', id: job.id, frame });
    assert.equal((await host.type('mini_frame')).frame, frame);
    host.send({ t: 'mini_pause', id: job.id, paused: true });
    assert.equal((await phones[0].type('mini_pause')).paused, true);
    host.send({ t: 'mini_pause', id: job.id, paused: false });
    assert.equal((await phones[0].type('mini_pause')).paused, false);
    const ranking = [3, 0, 1, 2, 4, 5, 6, 7], places = [1, 2, 3, 4, 5, 6, 7, 8];
    phones[1].send({ t: 'mini_done', id: job.id, ranking, places });
    await delay(100);
    assert.equal(host.messages.some(m => m.t === 'mini_done'), false);
    phones[0].send({ t: 'mini_done', id: job.id, ranking, places });
    assert.deepEqual((await host.type('mini_done')).ranking, ranking);
    await phones[0].type('mini_stop');

    // The new TV stream is credit-based. A slow decoder never gets a queue.
    const flowJob={...job,id:423,flow:1,quality:'lite'};
    host.send(flowJob);
    assert.equal((await phones[0].type('mini_start')).quality,'lite');
    phones[0].send({t:'mini_frame',id:423,frame});
    const f1=await host.type('mini_frame');
    assert.equal(f1.seq,1);
    await delay(125);
    phones[0].send({t:'mini_frame',id:423,frame});
    await delay(125);
    assert.equal(host.messages.some(m=>m.t==='mini_frame'),false);
    // Wrong ACK cannot unlock; controllers cannot change stream quality.
    host.send({t:'mini_frame_ack',id:423,seq:99,quality:'low'});
    phones[1].send({t:'mini_frame_ack',id:423,seq:1,quality:'low'});
    phones[0].send({t:'mini_frame',id:423,frame});
    await delay(125);
    assert.equal(host.messages.some(m=>m.t==='mini_frame'),false);
    host.send({t:'mini_frame_ack',id:423,seq:1,quality:'low'});
    assert.equal((await phones[0].type('mini_quality')).quality,'low');
    phones[0].send({t:'mini_frame',id:423,frame});
    const f2=await host.type('mini_frame');
    assert.equal(f2.seq,2);
    host.send({t:'mini_frame_ack',id:423,seq:2,quality:'normal'});
    await delay(170);
    phones[0].send({t:'mini_frame',id:423,frame});
    assert.equal((await host.type('mini_frame')).seq,3);
    assert.equal(phones[0].messages.some(m=>m.t==='mini_quality'),false);
    host.send({t:'mini_stop',id:423});
    await phones[0].type('mini_stop');

    // Eight players are supported in both sports, and loss of the worker
    // returns control to the TV for a local fallback.
    for (const game of ['hockey', 'football']) {
      host.send({ ...job, id: game === 'hockey' ? 421 : 422, game });
      assert.equal((await phones[0].type('mini_start')).players.length, 8);
      if (game === 'hockey') {
        host.send({ t: 'mini_stop', id: 421 });
        await phones[0].type('mini_stop');
      }
    }
    phones[0].close();
    assert.equal((await host.type('mini_lost')).id, 422);
    await delay(25);
    phones[2].send({ t: 'in', x: 1, y: 0, a: 0, n: 9 });
    assert.equal((await host.next(m => m.k === 'in')).id, ids[2]);
  } finally {
    for (const peer of peers) peer.close();
    child.kill('SIGTERM');
    await new Promise(resolve => child.once('exit', resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('authoritative quiz continues without TV and resumes same room', {timeout:20000}, async () => {
  const p=await port(),dir=fs.mkdtempSync(path.join(os.tmpdir(),'gitak-v2-'));
  const child=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),
    env:{...process.env,PORT:String(p),DATA_DIR:dir,DATABASE_URL:''},stdio:'ignore'});
  const peers=[];
  async function connect(){const peer=await new Peer('ws://127.0.0.1:'+p+'/ws').ready();peers.push(peer);return peer;}
  try{
    const base='http://127.0.0.1:'+p;
    for(let i=0;i<100;i++){try{if((await fetch(base+'/health')).ok)break;}catch(_){}await delay(30);}
    for(const asset of ['/quiz-match.js','/quiz-match%2ejs'])assert.equal((await fetch(base+asset)).status,404);
    let host=await connect();
    host.send({t:'guest_host',stockId:'stock-wonders',engine:2});
    const room=await host.type('hosted');
    assert.equal(room.state.phase,'lobby');assert.equal(room.quiz.questions,undefined);
    const ids=Array.from({length:8},(_,i)=>'quizv2_'+i),phones=[];
    for(const id of ids){
      const phone=await connect();phones.push(phone);
      phone.send({t:'join',engine:2,code:room.code,id,name:id,color:'#123456',worker:true});
      await phone.type('joined');await host.next(m=>m.k==='join'&&m.id===id);
    }
    host.send({t:'quiz_begin',rev:room.state.rev,cfg:{secs:10,gameCount:0}});
    const state=await host.next(m=>m.t==='quiz_state'&&m.phase==='q');
    assert.equal(state.question.c,undefined);assert.equal(state.question.n,undefined);
    const qs=await Promise.all(phones.map(ph=>ph.next(m=>m.t==='m'&&m.d.s==='q')));
    assert(qs.every(m=>m.d.round===qs[0].d.round));
    host.send({t:'all',d:{s:'r',ok:true,pts:1000000}});
    await delay(50);
    assert(phones.every(ph=>!ph.messages.some(m=>m.d&&m.d.s==='r')));
    // Untrusted late/stale and duplicate messages are ignored.
    phones[0].send({t:'ans',q:0,a:0,round:'old'});
    await delay(50);
    let q=qs[0].d;
    function answer(q){return q.t==='num'?{t:'num',q:q.i,round:q.round,v:42}:{t:'ans',q:q.i,round:q.round,a:0};}
    phones[0].send(answer(q));
    await phones[0].next(m=>m.t==='m'&&m.d.s==='wait');
    await delay(50);
    assert.equal(host.messages.some(m=>m.k==='ans'||m.k==='num'),false);
    host.close();
    for(let i=1;i<8;i++)phones[i].send(answer(qs[i].d));
    const reveals=await Promise.all(phones.map(ph=>ph.next(m=>m.t==='m'&&m.d.s==='r')));
    assert(reveals.every(m=>m.d.answered&&m.d.total>=0&&m.d.total<=1000));
    host=await connect();
    host.send({t:'guest_host',stockId:'stock-wonders',engine:2,code:room.code,key:room.key});
    const resumed=await host.type('hosted');
    assert.equal(resumed.code,room.code);assert.equal(resumed.state.phase,'res');
    assert.equal(resumed.state.players.length,8);assert.equal(resumed.state.players[0].pts,reveals[0].d.total);
    host.send({t:'quiz_next',rev:state.rev}); // stale transition cannot advance
    assert.equal((await host.type('quiz_state')).phase,'res');
    host.send({t:'quiz_next',rev:resumed.state.rev});
    const next=await host.next(m=>m.t==='quiz_state'&&m.phase==='q');
    assert.equal(next.qi,1);
  }finally{
    for(const peer of peers)peer.close();
    child.kill('SIGTERM');await new Promise(resolve=>child.once('exit',resolve));
    fs.rmSync(dir,{recursive:true,force:true});
  }
});
