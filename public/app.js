const socket = io();
const app = document.getElementById('app');
const $ = id => document.getElementById(id);
const show = h => { app.innerHTML = h; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const L = ['Ա', 'Բ', 'Գ', 'Դ'];

/* Все тексты интерфейса в одном месте */
const T = {
  tagline: 'Վիկտորինա դպրոցի համար',
  play: 'Ես խաղում եմ',
  host: 'Ես վարում եմ խաղը',
  back: 'Հետ',
  home: 'Գլխավոր էջ',
  createQuiz: 'Ստեղծիր վիկտորինա',
  secs: 'Վայրկյան մեկ հարցի համար',
  question: 'Հարց',
  qtext: 'Հարցի տեքստը',
  answer: 'Պատասխան',
  correct: 'Ճիշտ է',
  del: 'Ջնջել հարցը',
  add: 'Ավելացնել հարց',
  create: 'Ստեղծել խաղ',
  needQ: 'Ավելացրու գոնե մեկ հարց',
  fill: 'Լրացրու բոլոր դաշտերը (հարց {0})',
  bad_quiz: 'Վիկտորինայի տվյալները սխալ են',
  busy: 'Սերվերը ծանրաբեռնված է, փորձիր ավելի ուշ',
  err: 'Սխալ տեղի ունեցավ',
  joinTitle: 'Մտնել խաղ',
  pinPh: 'PIN կոդ',
  nickPh: 'Քո մականունը',
  enter: 'Մտնել',
  needPin: 'Մուտքագրիր PIN կոդը և մականունը',
  notfound: 'Այդպիսի խաղ չի գտնվել',
  started: 'Խաղն արդեն սկսվել է',
  noname: 'Մուտքագրիր մականուն',
  full: 'Խաղում այլևս տեղ չկա',
  taken: 'Այս մականունն արդեն զբաղված է',
  youIn: 'Դու խաղի մեջ ես',
  waitHost: 'Սպասիր, մինչև վարողը սկսի խաղը',
  openHint: 'Բացիր այս կայքը հեռախոսով և մուտքագրիր PIN կոդը',
  nobody: 'Դեռ ոչ ոք չկա',
  playersN: 'Խաղացողներ՝ {0}',
  start: 'Սկսել խաղը',
  cancel: 'Չեղարկել',
  qOf: 'Հարց {0}/{1}',
  answered: 'Պատասխանել են՝ {0}/{1}',
  accepted: 'Պատասխանդ ընդունված է',
  waitOthers: 'Սպասում ենք մյուսներին',
  skip: 'Ավարտել հարցը',
  right: 'Ճիշտ է',
  wrong: 'Սխալ է',
  late: 'Չհասցրիր',
  pts: 'միավոր',
  total: 'Ընդհանուր',
  place: 'Տեղ',
  leaders: 'Առաջատարներ',
  next: 'Հաջորդ հարցը',
  showEnd: 'Ցույց տալ արդյունքները',
  results: 'Արդյունքներ',
  yourPlace: 'Քո տեղը՝ {0}',
  gameOver: 'Խաղն ավարտվեց',
  lost: 'Կապը խզվեց',
  hostLeft: 'Վարողը դուրս եկավ խաղից'
};
const t = (k, ...a) => (T[k] || k).replace(/\{(\d)\}/g, (_, i) => a[+i]);

/* Состояние */
let role = '', gamePin = '', players = [], cur = null, answeredFlag = false;
let quiz = [], LIM = 20, endAt = 0, tick = null;

try {
  const s = JSON.parse(localStorage.getItem('gitak_quiz'));
  if (s && Array.isArray(s.quiz) && s.quiz.length) { quiz = s.quiz; LIM = s.limit || 20; }
} catch (e) {}
if (!quiz.length) {
  quiz = [
    { q: 'Ո՞րն է Հայաստանի մայրաքաղաքը։', o: ['Գյումրի', 'Երևան', 'Վանաձոր', 'Դիլիջան'], c: 1 },
    { q: 'Ո՞ր լճի ափին է գտնվում Սևանավանքը։', o: ['Սևան', 'Արփի', 'Ապարան', 'Ծովինար'], c: 0 },
    { q: 'Որքա՞ն է 5 + 7-ը։', o: ['10', '11', '12', '13'], c: 2 }
  ];
}
const saveQuiz = () => {
  try { localStorage.setItem('gitak_quiz', JSON.stringify({ quiz, limit: LIM })); } catch (e) {}
};

/* Главная */
function home() {
  role = '';
  show(`<div class="center"><h1>Գիտակ</h1><p class="mute">${t('tagline')}</p>
  <div class="panel">
    <button class="full" onclick="joinScreen()">${t('play')}</button>
    <button class="full alt" onclick="hostEditor()">${t('host')}</button>
  </div></div>`);
}

/* Игрок: вход */
function joinScreen() {
  role = 'join';
  show(`<div class="center"><h1>${t('joinTitle')}</h1><div class="panel">
    <input id="pin" inputmode="numeric" maxlength="6" placeholder="${t('pinPh')}">
    <input id="nm" maxlength="16" placeholder="${t('nickPh')}">
    <button class="full" onclick="join()">${t('enter')}</button>
    <div id="err"></div></div>
    <button class="alt" onclick="home()">${t('back')}</button></div>`);
}

function join() {
  const pin = $('pin').value.trim(), nm = $('nm').value.trim(), err = $('err');
  if (!pin || !nm) { err.textContent = t('needPin'); return; }
  socket.emit('player:join', { pin, name: nm }, r => {
    if (!r || r.error) { err.textContent = t((r && r.error) || 'err'); return; }
    role = 'player';
    show(`<div class="center"><div class="big">🎮</div><h1>${t('youIn')}</h1>
      <p class="mute">${t('waitHost')}</p><div class="chips"><span class="chip">${esc(r.name)}</span></div></div>`);
  });
}

/* Ведущий: редактор */
function hostEditor() {
  role = 'host-edit';
  show(`<h1>${t('createQuiz')}</h1>
  <div class="panel"><label>${t('secs')}</label>
    <input type="number" min="5" max="120" value="${LIM}" oninput="LIM=Math.min(120,Math.max(5,+this.value||20));saveQuiz()"></div>
  ${quiz.map((x, i) => `<div class="qcard"><b>${t('question')} ${i + 1}</b>
    <input value="${esc(x.q)}" placeholder="${t('qtext')}" maxlength="200" oninput="quiz[${i}].q=this.value;saveQuiz()">
    ${x.o.map((o, j) => `<div class="row"><span class="letter">${L[j]}</span>
      <input value="${esc(o)}" placeholder="${t('answer')} ${L[j]}" maxlength="100" oninput="quiz[${i}].o[${j}]=this.value;saveQuiz()">
      <label class="ok"><input type="radio" name="c${i}" ${x.c === j ? 'checked' : ''} onchange="quiz[${i}].c=${j};saveQuiz()">${t('correct')}</label></div>`).join('')}
    <p><button class="alt" onclick="quiz.splice(${i},1);saveQuiz();hostEditor()">${t('del')}</button></p></div>`).join('')}
  <div class="row"><button class="alt" onclick="quiz.push({q:'',o:['','','',''],c:0});saveQuiz();hostEditor()">${t('add')}</button>
  <button onclick="createGame()">${t('create')}</button></div>
  <p><button class="alt" onclick="home()">${t('back')}</button></p>`);
}

function createGame() {
  if (!quiz.length) return alert(t('needQ'));
  const bad = quiz.findIndex(x => !x.q.trim() || x.o.some(o => !o.trim()));
  if (bad >= 0) return alert(t('fill', bad + 1));
  socket.emit('host:create', { quiz, limit: LIM }, r => {
    if (!r || r.error) return alert(t((r && r.error) || 'err'));
    role = 'host'; gamePin = r.pin; players = [];
    renderLobby();
  });
}

function renderLobby() {
  show(`<div class="center"><p class="mute">${t('openHint')}</p>
  <div class="pin">${gamePin}</div>
  <div class="chips">${players.length ? players.map(n => `<span class="chip">${esc(n)}</span>`).join('') : `<span class="mute">${t('nobody')}</span>`}</div>
  <p>${t('playersN', players.length)}</p>
  <button ${players.length ? '' : 'disabled'} onclick="socket.emit('host:start')">${t('start')}</button>
  <p><button class="alt" onclick="location.reload()">${t('cancel')}</button></p></div>`);
}

/* Таймер */
function startTimer(limit) {
  endAt = Date.now() + limit * 1000;
  clearInterval(tick);
  tick = setInterval(() => {
    const left = Math.max(0, (endAt - Date.now()) / 1000);
    const a = $('tm'), b = $('bar');
    if (a) a.textContent = Math.ceil(left);
    if (b) b.style.width = (left / limit * 100) + '%';
    if (left <= 0) clearInterval(tick);
  }, 200);
}

/* Вопрос: ведущий */
function hostQuestion() {
  const c = cur;
  show(`<div class="center"><span class="mute">${t('qOf', c.i + 1, c.n)}</span>
  <div class="timer" id="tm">${c.limit}</div>
  <div class="bar"><i id="bar" style="width:100%"></i></div>
  <div class="q">${esc(c.text)}</div>
  <p class="mute" id="cnt">${t('answered', 0, players.length)}</p>
  <div class="grid">${c.o.map((o, j) => `<div class="opt o${j}"><b>${L[j]}</b>${esc(o)}</div>`).join('')}</div>
  <p><button class="alt" onclick="socket.emit('host:skip')">${t('skip')}</button></p></div>`);
}

/* Вопрос: игрок */
function playerQuestion() {
  answeredFlag = false;
  const c = cur;
  show(`<div class="center mute">${t('qOf', c.i + 1, c.n)}</div>
  <div class="bar"><i id="bar" style="width:100%"></i></div>
  <div class="q small">${esc(c.text)}</div>
  <div class="grid">${c.o.map((o, j) => `<button class="opt pbtn o${j}" onclick="answer(${j})"><b>${L[j]}</b>${esc(o)}</button>`).join('')}</div>`);
}

function answer(j) {
  if (answeredFlag) return;
  answeredFlag = true;
  socket.emit('player:answer', { a: j });
  show(`<div class="center"><div class="big">⏳</div><h2>${t('accepted')}</h2><p class="mute">${t('waitOthers')}</p></div>`);
}

/* События сервера */
socket.on('lobby', list => {
  if (role !== 'host') return;
  players = list;
  renderLobby();
});

socket.on('question', c => {
  cur = c;
  startTimer(c.limit);
  if (role === 'host') hostQuestion();
  else if (role === 'player') playerQuestion();
});

socket.on('answered', d => {
  const el = $('cnt');
  if (role === 'host' && el) el.textContent = t('answered', d.count, d.total);
});

socket.on('result', d => {
  clearInterval(tick);
  if (role === 'host') {
    show(`<div class="q">${esc(cur.text)}</div>
    <div class="grid">${cur.o.map((o, j) => `<div class="opt o${j} ${j === d.correct ? '' : 'dim'}"><b>${d.counts[j]}</b>${esc(o)}</div>`).join('')}</div>
    <h2>${t('leaders')}</h2>
    ${d.top.map((r, i) => `<div class="lb"><span>${i + 1}. ${esc(r.name)}</span><span>${r.score}</span></div>`).join('')}
    <p class="center"><button onclick="socket.emit('host:next')">${d.last ? t('showEnd') : t('next')}</button></p>`);
  } else if (role === 'player') {
    const icon = !d.answered ? '⌛' : d.ok ? '✅' : '❌';
    const title = !d.answered ? t('late') : d.ok ? t('right') : t('wrong');
    show(`<div class="center"><div class="big">${icon}</div><h1>${title}</h1>
    <p class="pts">+${d.pts} ${t('pts')}</p>
    <p class="mute">${t('total')}: <b>${d.score}</b> · ${t('place')}: <b>${d.rank}</b></p></div>`);
  }
});

socket.on('end', d => {
  clearInterval(tick);
  if (role === 'host') {
    show(`<div class="center"><h1>${t('results')}</h1>
    ${d.list.map((r, i) => `<div class="lb" style="font-size:${i < 3 ? 26 - i * 3 : 18}px"><span>${i + 1}. ${esc(r.name)}</span><span>${r.score}</span></div>`).join('')}
    <p><button onclick="location.reload()">${t('home')}</button></p></div>`);
  } else if (role === 'player') {
    show(`<div class="center"><div class="big">🏁</div><h1>${t('gameOver')}</h1>
    <p class="pts">${t('yourPlace', d.place)}</p><p class="mute">${d.score} ${t('pts')}</p>
    <p><button onclick="location.reload()">${t('home')}</button></p></div>`);
  }
  role = '';
});

socket.on('hostleft', () => {
  clearInterval(tick);
  role = '';
  show(`<div class="center"><div class="big">👋</div><h2>${t('hostLeft')}</h2>
  <button onclick="location.reload()">${t('home')}</button></div>`);
});

socket.on('disconnect', () => {
  if (role === 'host' || role === 'player') {
    clearInterval(tick);
    role = '';
    show(`<div class="center"><div class="big">📡</div><h2>${t('lost')}</h2>
    <button onclick="location.reload()">${t('home')}</button></div>`);
  }
});

home();