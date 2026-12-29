'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {QuizMatch}=require('../quiz-match');
function fixture(questions, n=8) {
  let now=0;
  const host=[], phone=[];
  const match=new QuizMatch({id:'test',title:'Quiz',questions},{
    host:m=>host.push(m),phone:(id,d)=>phone.push({id,d})
  },{now:()=>now,automatic:false});
  const ids=Array.from({length:n},(_,i)=>'phone00'+i);
  ids.forEach((id,i)=>match.updatePlayer(id,{name:'P'+i,color:'#123456',acc:'none',on:true,worker:true}));
  return {match,ids,host,phone,advance:ms=>{now+=ms;match.tick();}};
}
const choice={q:'A?',o:['Yes','No'],c:0};
test('server quiz: all eight phones, hidden answers, validated tokens, exact points and mini schedule',()=>{
  const {match:m,ids,host,phone,advance}=fixture([choice,choice,choice,choice]);
  assert(m.start({secs:20,gameCount:1,games:['coins']}));
  assert.equal(m.phase,'q');assert.equal(m.snapshot().question.c,undefined);
  assert.equal(m.snapshot().quiz.count,4);assert.equal(m.snapshot().quiz.questions,undefined);
  assert(phone.filter(x=>x.d.s==='q').every(x=>x.d.correct===undefined&&x.d.round===m.round));
  assert(!m.answer(ids[0],{t:'ans',q:0,a:4,round:m.round}));
  assert(!m.answer(ids[0],{t:'ans',q:0,a:0,round:'stale'}));
  advance(4000);
  for(const id of ids){assert(m.answer(id,{t:'ans',q:0,a:0,round:m.round}));assert(!m.answer(id,{t:'ans',q:0,a:0,round:m.round}));}
  assert.equal(m.phase,'res');assert.equal(m.snapshot().question.c,0);assert.equal(m.snapshot().ranked[0].score,900);
  assert.deepEqual(m.snapshot().counts,[8,0]);
  assert(!m.canJoin('ninth00'));
  assert(m.next());assert.equal(m.phase,'q');advance(20000);assert.equal(m.phase,'res');
  assert(m.next());assert.equal(m.phase,'intro');assert.equal(m.mini.game,'coins');assert.equal(m.mini.parts.length,8);
  assert.equal(new Set(m.mini.parts.map(x=>x.color)).size,8);
  advance(5000);assert.equal(m.phase,'mini');
  assert(m.finishMini({ranking:[0,1,2,3,4,5,6,7],places:[1,2,3,4,5,6,7,8]}));assert.equal(m.snapshot().miniRows.length,8);
  assert(m.next());assert.equal(m.qi,2);
  m.reveal();m.next();m.reveal();m.next();assert.equal(m.phase,'end');assert.equal(m.snapshot().stats.length,8);
  assert.equal(m.snapshot().stats[0].pts,900);assert.equal(m.snapshot().stats[0].pct,25);
  const oldRound=m.round;m.setQuiz({id:'second',title:'Second',questions:[choice]});assert.equal(m.phase,'lobby');assert.equal(m.players.size,8);
  assert.equal(m.snapshot().ranked[0].score,0);assert(m.start({gameCount:0}));assert.notEqual(m.round,oldRound);
});
test('numeric, risk, reconnect, and late answers',()=>{
  const {match:m,ids,phone,advance}=fixture([{q:'Number',t:'num',n:100,r:20}],2);
  m.start({mode:'risk',secs:10,gameCount:0});
  assert.equal(m.phase,'stake');
  assert(m.stake(ids[0],{q:0,round:m.round,v:2}));
  assert(!m.stake(ids[0],{q:0,round:m.round,v:1}));
  advance(6000);assert.equal(m.phase,'q');assert.equal(m.snapshot().question.n,undefined);
  advance(2000);assert(m.answer(ids[0],{t:'num',q:0,round:m.round,v:102}));
  m.disconnect(ids[0]);
  m.updatePlayer(ids[0],{name:'P0',color:'#123456',acc:'none',on:true,worker:true},true);
  assert.equal(phone.at(-1).d.s,'wait');
  advance(8000);assert.equal(m.phase,'res');assert(!m.answer(ids[1],{t:'num',q:0,round:m.round,v:100}));
  assert.equal(m.snapshot().ranked[0].score,2430);assert.equal(m.snapshot().closest[0].v,102);
  assert.equal(m.snapshot().question.n,100);
});
test('elimination and team scoring retain original behavior',()=>{
  const a=fixture([choice,choice],8).match;
  a.start({mode:'last',gameCount:0});
  a.reveal();assert.equal(a.aliveCount(),4);assert.equal(a.snapshot().outNow.length,4);
  a.next();a.reveal();assert.equal(a.aliveCount(),1);assert(a.snapshot().last);a.next();assert.equal(a.phase,'end');
  const b=fixture([choice],8);b.match.start({teamSize:2,gameCount:0});
  assert.equal(b.match.teams.length,4);
  b.ids.forEach(id=>b.match.answer(id,{t:'ans',q:0,round:b.match.round,a:0}));
  assert(b.match.snapshot().ranked.every(u=>u.score===1000&&u.members.length===2));
});
test('clock publishes only when the displayed second or answer count changes',()=>{
  const {match:m,ids,host,advance}=fixture([choice],2);
  m.start({secs:20,gameCount:0});
  const before=host.filter(x=>x.t==='quiz_clock').length;
  advance(250);advance(250);advance(250);
  assert.equal(host.filter(x=>x.t==='quiz_clock').length,before+1);
  advance(250);
  assert.equal(host.filter(x=>x.t==='quiz_clock').length,before+2);
  m.answer(ids[0],{t:'ans',q:0,round:m.round,a:0});
  assert.equal(host.filter(x=>x.t==='quiz_clock').length,before+3);
  assert.equal(host.at(-1).done,1);
});
