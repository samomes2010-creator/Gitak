/* Գիտակ — экран учителя: комната, вопросы, команды, мини-игры Party Arena, итоги */
(function () {
  'use strict';
  var GK = window.GK, esc = GK.esc, COLORS = GK.COLORS;
  var root = document.getElementById('quiz');
  var stage = document.getElementById('stage');
  var LET = ['Ա', 'Բ', 'Գ', 'Դ'];

  /* ---------- Масштаб сцены ---------- */
  function fit() {
    var scale=Math.min(innerWidth/1920,innerHeight/1080);
    stage.style.transform='scale('+scale+')';
    // Draw the video directly at the actual screen dimensions, not through the
    // 1920×1080 transformed UI layer (which can allocate a large intermediate surface).
    var img=document.getElementById('remote-frame'),w=Math.round(1920*scale),h=Math.round(1080*scale);
    img.style.width=w+'px';img.style.height=h+'px';
    img.style.left=Math.round((innerWidth-w)/2)+'px';img.style.top=Math.round((innerHeight-h)/2)+'px';
  }
  addEventListener('resize', fit);
  addEventListener('orientationchange', function () { setTimeout(fit, 200); });
  fit();
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------- Тексты (армянский) ---------- */
  var TXT = {
    conn: 'Կապը կորել է, վերամիացում...',
    loading: 'Բեռնվում է...',
    loadErr: 'Չհաջողվեց բեռնել վիկտորինան',
    busy: 'Սերվերը զբաղված է։ Փորձիր մի փոքր ուշ։',
    players: 'Խաղացողներ',
    teamSize: 'Թիմի չափը',
    secs: 'Վայրկյան մեկ հարցի համար',
    gameCount: 'Մինի-խաղերի քանակը',
    teamMode: 'Թիմերով',
    teamSports: 'Ֆուտբոլը և հոկեյը՝ ժամանակավոր թիմերով',
    soloLimit: 'Անհատական խաղում՝ առավելագույնը 8 խաղացող',
    selectQuiz: 'Ընտրիր վիկտորինան',
    back: 'Հետ',
    pickFailed: 'Չհաջողվեց բեռնել վիկտորինան։ Կրկին փորձիր։',
    remoteLoading: 'Խաղը բեռնվում է հեռախոսում...',
    remotePaused: 'Խաղը դադարեցված է',
    tvLite: 'TV՝ թեթև', tvNormal: 'TV՝ սովորական',
    localLoading: 'Խաղը բեռնվում է TV-ում...',
    resume: 'Շարունակել',
    offv: '—',
    miniGames: 'Մինի-խաղեր',
    teamsN: 'Թիմերի քանակը՝ {0}',
    solo: 'Յուրաքանչյուրն ինքնուրույն',
    needTeams: 'Մինի-խաղերի համար պետք է առնվազն 2 խաղացող կամ թիմ',
    start: 'Սկսել',
    exit: 'Ելք',
    q: 'Հարց {0}/{1}',
    answered: 'Պատասխանել են՝ {0}/{1}',
    skipQ: 'Ավարտել հարցը',
    next: 'Հաջորդը',
    results: 'Արդյունքներ',
    teamScore: 'Թիմերի հաշիվը',
    leaders: 'Առաջատարներ',
    mini: 'Մինի-խաղ',
    playing: 'Խաղում են',
    ready: 'Պատրաստվեք',
    skipG: 'Բաց թողնել',
    miniRes: 'Մինի-խաղի արդյունքները',
    modeT: 'Խաղի ռեժիմ',
    m_classic: 'Դասական', m_speed: 'Արագություն', m_risk: 'Ռիսկ', m_last: 'Վերջին մնացողը',
    d_classic: 'Միավորներ՝ ճիշտ և արագ պատասխանների համար',
    d_speed: 'Ընդամենը 8 վայրկյան. որքան արագ, այնքան շատ միավոր',
    d_risk: 'Ամեն հարցից առաջ ընտրիր ռիսկը. ճիշտ՝ ավելի շատ, սխալ՝ կորցնում ես',
    d_last: 'Ամեն հարցից հետո վերջինները դուրս են մնում. հաղթում է վերջին մնացողը',
    stakeT: 'Ընտրիր ռիսկը', stakeCnt: 'Ընտրել են՝ {0}/{1}',
    sSafe: 'Անվտանգ ×1', sRisk: 'Ռիսկ ×2', sAll: 'Ամեն ինչ ×3',
    sSafeD: 'սխալի դեպքում ոչինչ չես կորցնում', sRiskD: 'ճիշտ՝ կրկնակի, սխալ՝ −300', sAllD: 'ճիշտ՝ եռակի, սխալ՝ −600',
    outN: 'Դուրս մնացին՝ {0}', alive: 'Մնացել են՝ {0}', champ: 'Հաղթող',
    numHint: 'Մուտքագրիր թիվը քո հեռախոսում', numCorrect: 'Ճիշտ թիվը', closest: 'Ամենամոտ պատասխանները',
    noPts: 'Մինի-խաղը միավոր չի տալիս. միավորները միայն հարցերի համար են',
    topOk: 'Ամենաշատ ճիշտ պատասխաններ',
    topFast: 'Ամենաարագները',
    teamsTitle: 'Թիմերի հաշիվը',
    tabRes: 'Արդյունքներ',
    tabStats: 'Վիճակագրություն',
    cName: 'Անուն', cTeam: 'Թիմ', cOk: 'Ճիշտ', cPct: 'Ճիշտ %', cTime: 'Միջին ժամանակ', cPts: 'Միավոր',
    csv: 'Ներբեռնել CSV',
    again: 'Նոր խաղ',
    pts: 'միավոր',
    sec: 'վրկ'
  };
  function t(k) {
    var s = TXT[k] || k;
    for (var i = 1; i < arguments.length; i++) s = s.replace('{' + (i - 1) + '}', arguments[i]);
    return s;
  }

  var GAMES = [
    { id: 'sumo', icon: '🤼', name: 'Sumo', max: 8 },
    { id: 'coins', icon: '🪙', name: 'Coins', max: 8 },
    { id: 'last', icon: '🏆', name: 'Last', max: 8 },
    { id: 'platforms', icon: '🟦', name: 'Platforms', max: 8 },
    { id: 'bomb', icon: '💣', name: 'Bomb', max: 8 },
    { id: 'hockey', icon: '🏒', name: 'Hockey', max: 8 },
    { id: 'football', icon: '⚽', name: 'Football', max: 8 },
    { id: 'racing', icon: '🏎️', name: 'Racing', max: 8 }
  ];

  /* ---------- Состояние ---------- */
  var cfg = { teamSize: 1, secs: 20, gameCount: 3, mode: 'classic', games: {}, quality: 'lite' };
  try { if (localStorage.getItem('gitak_tv_quality') === 'normal') cfg.quality='normal'; } catch(e) {}
  if(cfg.quality==='lite')document.body.classList.add('tv-lite');else document.body.classList.remove('tv-lite');
  var streamQuality=cfg.quality, LEVELS=['normal','lite','low'], FRAME_MS={normal:80,lite:1000/8,low:1000/6};
  var MODES = [{ id: 'classic', icon: '🎯' }, { id: 'speed', icon: '⚡' }, { id: 'risk', icon: '🎲' }, { id: 'last', icon: '👑' }];
  GAMES.forEach(function (g) { cfg.games[g.id] = true; });
  var S = {phase:'load',rev:0,started:false,teams:[],qi:0,lim:20,pad:[],mini:null,
    endTab:'res',cd:0,panelSince:0,remote:null,remoteSeq:Date.now(),picker:null};
  var P = Object.create(null), order = [];
  var quiz = null, ws = null, sess = null, retry = 0, roomCode = '', started = false;
  var guestId = GK.queryParam('guest');
  var guest = guestId !== null;
  var backTo = guest ? '/guest' : '/teacher';
  var roomStore = guest ? 'gitak_guest_room' : 'gitak_room';
  var token = guest ? null : localStorage.getItem('gitak_token');
  var quizId = guest ? guestId : (GK.queryParam('quiz') || sessionStorage.getItem('gitak_quiz') || '');

  function $id(id) { return document.getElementById(id); }
  function allPlayers() { return order.map(function (id) { return P[id]; }); }
  function soloMode() { return cfg.mode === 'last' || cfg.teamSize <= 1; }
  function availableGames() {
    return GAMES.filter(function (g) {
      return cfg.games[g.id];
    });
  }
  function countLimit() { return Math.max(0, quiz.count - 1); }
  function gameById(id) { for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i]; return null; }

  /* ---------- Сеть ---------- */
  function saveRoom(room) {
    sess = room;
    try {
      if (room) sessionStorage.setItem(roomStore, JSON.stringify(room));
      else sessionStorage.removeItem(roomStore);
    } catch (e) { /* На ТВ без хранилища оставляем ключ в памяти до закрытия страницы. */ }
  }

  function sendRaw(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
  function sendTo(id, d) { sendRaw({ t: 'to', id: id, d: d }); }
  function sendAll(d) { sendRaw({ t: 'all', d: d }); }

  function showConn(on) {
    var el = $id('conn');
    if (on && !el) { var d = document.createElement('div'); d.id = 'conn'; d.className = 'conn'; d.textContent = t('conn'); root.appendChild(d); }
    if (!on && el && el.parentNode) el.parentNode.removeChild(el);
  }

  function connect() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = function () {
      var msg = guest ? { t: 'guest_host', stockId: quizId, engine: 2 } : { t: 'host', token: token, quizId: quizId, engine: 2 };
      if (sess) { msg.code = sess.code; msg.key = sess.key; }
      sendRaw(msg);
    };
    ws.onmessage = function (ev) { var m; try { m = JSON.parse(ev.data); } catch (e) { return; } onMsg(m); };
    ws.onclose = function () { showConn(true); setTimeout(connect, Math.min(5000, 600 * (++retry))); };
  }

  function onMsg(m) {
    if (m.t === 'hosted') {
      if (!m.state || !validQuiz(m.state.quiz)) return showError('loadErr');
      retry = 0; showConn(false);
      roomCode = m.code;
      saveRoom({ code: m.code, key: m.key, quiz: m.state.quiz.id });
      applyState(m.state, true);
    } else if (m.t === 'err') {
      if (m.reason === 'no_room') { saveRoom(null); ws.close(); }
      else if (m.reason === 'auth') location.href = backTo;
      else showError(m.reason === 'busy' ? 'busy' : 'loadErr');
    } else if (m.t === 'p') onPhone(m);
    else if (m.t === 'quiz_state') applyState(m, false);
    else if (m.t === 'quiz_clock' && m.rev === S.rev) renderClock(m);
    else if (m.t === 'quiz_list' && S.phase === 'pick') renderQuizPicker(m.quizzes || []);
    else if (m.t === 'quiz_selected' && S.phase === 'pick') {
      if (!validQuiz(m.quiz)) return pickerError();
      S.selecting = false; showLobby();
    } else if (m.t === 'quiz_error' && S.phase === 'pick') pickerError();
    else if (m.t.indexOf('mini_') === 0) onRemoteMini(m);
  }

  function upsert(m) {
    var p = P[m.id];
    if (!p) {
      p = P[m.id] = { id:m.id, c:{x:0,y:0,act:false,press:false}, inp:null, lastN:0, panelN:0, team:-1 };
      order.push(m.id);
    }
    ['name','color','acc','pts','ok','asked','pct','avg','team','out'].forEach(function(k) {
      if (m[k] !== undefined) p[k] = m[k];
    });
    p.dark = GK.darken(p.color); p.on = m.on !== false; p.worker = m.worker === true;
  }
  function onPhone(m) {
    var p = P[m.id];
    if (m.k === 'join' || m.k === 'info') {
      upsert(m);
      if (m.k === 'join' && S.phase === 'mini') syncPhone(m.id);
    } else if (!p) return;
    else if (m.k === 'off') p.on = false;
    else if (m.k === 'leave') {
      if (!S.started) { delete P[m.id]; order.splice(order.indexOf(m.id),1); }
      else p.on = false;
    } else if (m.k === 'in') p.inp = {x:m.x,y:m.y,a:m.a,n:m.n};
    if (S.phase === 'lobby' && m.k !== 'in') updateLobby();
  }
  function teamInfo(p) {
    return p.team >= 0 && S.teams[p.team] ? {n:S.teams[p.team].name,c:S.teams[p.team].color} : null;
  }
  function syncPhone(id) {
    var p=P[id], k=S.pad.indexOf(id);
    if(!p || S.phase!=='mini')return;
    if (p.out) sendTo(id,{s:'out',alive:aliveCount()});
    else if(k<0) sendTo(id,{s:'watch',team:teamInfo(p)});
    else if(S.localLoading || (S.remote && !S.remote.ready)) sendTo(id,{s:'ready',game:S.mini.game.name,color:S.mini.parts[k].color});
    else sendTo(id,{s:'pad',label:S.label||'GO',color:S.mini.parts[k].color});
  }
  function ranked() {return S.ranked||[];}
  function aliveCount() {return S.alive||0;}
  function command(t,extra) {
    var d={t:t,rev:S.rev};
    if(extra) Object.keys(extra).forEach(function(k){d[k]=extra[k];});
    sendRaw(d);
  }
  function applyState(m,reconnect) {
    if (!validQuiz(m.quiz) || (!reconnect && m.rev < S.rev)) return;
    if (!reconnect && m.rev === S.rev) return;
    var pick = S.phase==='pick' && m.phase==='lobby';
    stopMelody(); stopRemoteMini();
    if (window.PartyGame && PartyGame.active()) PartyGame.stop();
    S.rev=m.rev; S.phase=m.phase; S.started=m.phase!=='lobby'; S.qi=m.qi; S.lim=m.lim;
    S.teams=m.teams||[]; S.ranked=m.ranked||[]; S.alive=m.alive; S.outNow=m.outNow||[];
    S.last=m.last; S.question=m.question; S.counts=m.counts||[]; S.closest=m.closest||[];
    S.stats=m.stats||[]; S.topOk=m.topOk||[]; S.topFast=m.topFast||[];
    S.miniRows=m.miniRows||[]; S.pendingMini=false; S.localLoading=null; S.pad=[]; S.mini=null; S.triedWorkers=[];
    S.lastTick=99; S.label=''; S.clockSecond=null; S.clockCount=null;
    var seen={};
    (m.players||[]).forEach(function(p){seen[p.id]=true;upsert(p);});
    order=order.filter(function(id){if(seen[id])return true;delete P[id];return false;});
    quiz=m.quiz; quizId=quiz.id;
    if(!sess || sess.quiz!==quizId) saveRoom({code:roomCode,key:sess&&sess.key,quiz:quizId});
    storeQuizLocation();
    if(S.started) cfg.mode=m.mode;
    if(m.mini) {
      S.mini={game:gameById(m.mini.game),parts:m.mini.parts.map(function(pt){
        return {player:P[pt.player.id]||pt.player,unit:pt.unit,color:pt.color,dark:GK.darken(pt.color)};
      })};
      S.pad=S.mini.parts.map(function(pt){return pt.player.id;});
    }
    if(pick) {
      S.phase='pick';
      if(reconnect){S.selecting=false;sendRaw({t:'quiz_list'});}
    } else if(S.phase==='lobby') showLobby();
    else if(S.phase==='q') renderQuestion();
    else if(S.phase==='res'){GK.sfx.reveal();renderResult(S.question,ranked());}
    else if(S.phase==='stake') renderStake();
    else if(S.phase==='intro'){S.cd=Math.ceil(m.clock.left);GK.sfx.go();renderIntro();}
    else if(S.phase==='mini') launchMini();
    else if(S.phase==='miniRes') renderMiniResult();
    else if(S.phase==='end') showEnd();
    renderClock(m.clock);
  }

  function renderClock(m) {
    if (!m) return;
    var left=Math.max(0,m.left),sec=Math.ceil(left),a,b;
    var secChanged=sec!==S.clockSecond, count=m.done+':'+m.total, countChanged=count!==S.clockCount;
    S.clockSecond=sec; S.clockCount=count;
    if(S.phase==='q'){
      if(secChanged){
        a=$id('qt');b=$id('qbar');
        if(a)a.textContent=sec;
        if(b)b.style.width=(Math.min(sec,S.lim)/S.lim*100)+'%';
      }
      if(countChanged){a=$id('acnt');if(a)a.textContent=t('answered',m.done,m.total);}
    } else if(S.phase==='stake'){
      if(secChanged){a=$id('scd');if(a)a.textContent=sec;}
      if(countChanged){a=$id('scnt');if(a)a.textContent=t('stakeCnt',m.done,m.total);}
    } else if(S.phase==='intro'){
      if(secChanged){a=$id('cd');if(a)a.textContent=sec;}
    } else return;
    if(left>0&&sec<=5&&sec!==S.lastTick){S.lastTick=sec;GK.sfx.tick();}
  }

  function stepper(k, label, val) {
    return '<div class="step"><span class="l">' + label + '</span>' +
      '<button data-act="cfg" data-k="' + k + '" data-d="-1">−</button><b>' + val + '</b>' +
      '<button data-act="cfg" data-k="' + k + '" data-d="1">+</button></div>';
  }

  function showLobby() {
    S.phase = 'lobby';
    var link = location.origin + '/play?room=' + roomCode;
    var qrHTML = '';
    try { var q = window.qrcode(0, 'M'); q.addData(link); q.make(); qrHTML = q.createImgTag(10, 2, 'QR'); } catch (e) { /* ignore */ }
    root.innerHTML =
      '<div class="qs">' +
        '<div class="row"><h2 class="t">Գիտակ</h2><div class="grow room-title">' + esc(quiz.title) + '</div><button id="tvquality" class="kb blue sm tv-quality" data-act="tvquality" aria-pressed="' + (cfg.quality==='lite') + '">' + t(cfg.quality==='lite'?'tvLite':'tvNormal') + '</button><button class="kb gray sm" data-act="exit">' + t('exit') + '</button></div>' +
        '<div class="lob">' +
          '<div><div class="qrbox">' + qrHTML + '</div><div class="code">' + roomCode + '</div><div class="link">' + esc(link) + '</div></div>' +
          '<div style="display:flex;flex-direction:column;gap:20px;min-height:0">' +
            '<div class="card"><h3 class="t">' + t('players') + ' <span id="pcnt"></span></h3><div class="players" id="plist" style="max-height:190px"></div></div>' +
            '<div class="card"><div class="games" id="format"></div><div class="games" id="mtog"></div><div class="muted" id="mdesc" style="font-size:26px;margin:8px 0 12px"></div><div class="cfg" id="cfg"></div><div class="games" id="gtog" style="margin-top:16px"></div><div class="muted" id="gamehint"></div></div>' +
            '<div class="row"><div class="muted grow" id="tinfo" style="font-size:30px"></div><button class="kb" data-act="start" id="startbtn">' + t('start') + '</button></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    updateLobby();
  }

  function updateLobby() {
    if (S.phase !== 'lobby' || !$id('plist')) return;
    var ps = allPlayers();
    sendRaw({ t: 'room_limit', limit: soloMode() ? 8 : 64 });
    $id('pcnt').textContent = '(' + ps.length + ')';
    $id('plist').innerHTML = ps.map(function (p) {
      return '<div class="chip' + (p.on ? '' : ' off') + '"><button class="x" data-act="kick" data-id="' + p.id + '">×</button>' +
        '<div class="av">' + GK.blobHTML(p, 62) + '</div><div class="nm">' + esc(p.name) + '</div></div>';
    }).join('');
    $id('format').innerHTML = '<button class="gt' + (soloMode() ? '' : ' off') + '" data-act="format" data-id="solo">' + t('solo') + '</button>' +
      (cfg.mode === 'last' ? '' : '<button class="gt' + (soloMode() ? ' off' : '') + '" data-act="format" data-id="teams">' + t('teamMode') + '</button>');
    $id('mtog').innerHTML = MODES.map(function (m) {
      return '<button class="gt' + (cfg.mode === m.id ? '' : ' off') + '" data-act="mode" data-id="' + m.id + '">' + m.icon + ' ' + t('m_' + m.id) + '</button>';
    }).join('');
    $id('mdesc').textContent = t('d_' + cfg.mode);
    $id('cfg').innerHTML =
      (soloMode() ? '' : stepper('teamSize', t('teamSize'), cfg.teamSize)) +
      (cfg.mode === 'speed' ? '' : stepper('secs', t('secs'), cfg.secs)) +
      stepper('gameCount', t('gameCount'), Math.min(cfg.gameCount, countLimit()));
    $id('gtog').innerHTML = GAMES.map(function (g) {
      return '<button class="gt' + (cfg.games[g.id] ? '' : ' off') + '" data-act="gt" data-id="' + g.id + '">' + g.icon + ' ' + g.name + '</button>';
    }).join('');
    $id('gamehint').textContent = soloMode() ? t('teamSports') : '';
    var n = ps.filter(function (p) { return p.on; }).length, k = soloMode() || n < 2 ? 0 : Math.min(8, Math.max(2, Math.ceil(n / cfg.teamSize)));
    var info = k ? t('teamsN', k) : t('solo');
    if (cfg.gameCount > 0 && n < 2) info += ' · ' + t('needTeams');
    $id('tinfo').textContent = info;
    if (soloMode() && ps.length > 8) $id('tinfo').textContent = t('soloLimit');
    $id('startbtn').disabled = n < 1 || (soloMode() && ps.length > 8);
  }

  /* ---------- Вопрос ---------- */
  function startGame() {
    if(S.phase!=='lobby')return;
    command('quiz_begin',{cfg:{mode:cfg.mode,teamSize:soloMode()?1:cfg.teamSize,secs:cfg.secs,
      gameCount:Math.min(cfg.gameCount,countLimit()),games:availableGames().map(function(g){return g.id;})}});
  }

  function renderQuestion() {
    var q=S.question;
    var isNum = q.t === 'num';
    var mediaH = q.m ? '<div class="media">' + GK.media(q.m) + (q.m.k === 'melody' ? '<button class="kb blue sm" data-act="replay">🔁</button>' : '') + '</div>' : '';
    S.lastTick = 99;
    root.innerHTML =
      '<div class="qs' + (q.m ? ' hasmedia' : '') + '">' +
        '<div class="qtop"><div>' + t('q', S.qi + 1, quiz.count) + (cfg.mode !== 'classic' ? ' · ' + t('m_' + cfg.mode) : '') + '</div><div class="qtime" id="qt">' + S.lim + '</div></div>' +
        '<div class="bar"><i id="qbar"></i></div>' +
        mediaH +
        '<div class="qtext' + (q.q.length > 90 || q.m ? ' long' : '') + '">' + esc(q.q) + '</div>' +
        (isNum ? '<div class="numbox"><div class="bignum">🔢</div><div>' + t('numHint') + (q.u ? ' (' + esc(q.u) + ')' : '') + '</div></div>' :
        '<div class="opts">' + q.o.map(function (o, j) {
          return '<div class="opt o' + j + '"><div class="let">' + LET[j] + '</div><div class="tx">' + esc(o) + '</div></div>';
        }).join('') + '</div>') +
        '<div class="foot"><div id="acnt"></div><button class="kb gray sm" data-act="skip">' + t('skipQ') + '</button></div>' +
      '</div>';
    try { if (window.PartyMusic) PartyMusic.play('menu'); } catch (e) { /* ignore */ }
    stopMelody();
    GK.sfx.go();
    if (q.m && q.m.k === 'melody') { var rev=S.rev; setTimeout(function(){if(S.phase==='q'&&S.rev===rev)playQMelody();},400); }
  }

  function stopMelody() { if (S.mel) { try { S.mel.stop(); } catch (e) { /* ignore */ } S.mel = null; } }
  function playQMelody() {
    stopMelody();
    var q = S.question;
    if (q && q.m && q.m.k === 'melody') { try { S.mel = GK.melody.play(q.m.v); } catch (e) { /* ignore */ } }
  }
  function fmtNum(v) { return Number(v).toLocaleString('en-US').replace(/,/g, '\u00a0'); }

  function endQuestion() { if(S.phase==='q')command('quiz_skip'); }

  function lbRows(rk, n, off) {
    off = off || 0;
    return rk.slice(off, off + n).map(function (u, i) {
      return '<div class="lbrow"><div class="rk">' + (i + 1 + off) + '</div><div class="dot" style="background:' + u.color + '"></div>' +
        '<div class="nm">' + esc(u.name) + '</div><div class="sc">' + u.score + '</div></div>';
    }).join('');
  }

  function renderResult(q, rk) {
    var last = S.last, leftBlock;
    if (q.t === 'num') {
      var arr=S.closest;
      leftBlock = '<div class="card numres"><div class="muted" style="font-size:36px">' + t('numCorrect') + '</div>' +
        '<div class="bignum">' + fmtNum(q.n) + (q.u ? ' <small>' + esc(q.u) + '</small>' : '') + '</div>' +
        '<h3 class="t" style="font-size:34px;margin-top:14px">' + t('closest') + '</h3>' +
        arr.slice(0, 5).map(function (x, i) {
          return '<div class="lbrow"><div class="rk">' + (i + 1) + '</div><div class="nm">' + esc(x.name) + '</div><div class="sc">' + fmtNum(x.v) + '</div></div>';
        }).join('') + '</div>';
    } else {
      leftBlock = '<div class="opts">' + q.o.map(function (o, j) {
        return '<div class="opt o' + j + (j === q.c ? ' good' : ' dim') + '"><div class="let">' + LET[j] + '</div><div class="tx">' + esc(o) + '</div><div class="cnt">' + S.counts[j] + '</div></div>';
      }).join('') + '</div>';
    }
    root.innerHTML =
      '<div class="qs">' +
        '<div class="qtop"><div>' + t('q', S.qi + 1, quiz.count) + '</div></div>' +
        '<div class="qtext long" style="min-height:130px">' + esc(q.q) + '</div>' +
        '<div class="res">' +
          leftBlock +
          '<div class="card" style="overflow:hidden"><h3 class="t">' + (S.teams.length ? t('teamScore') : t('leaders')) + '</h3>' + lbRows(rk, 8) +
            (cfg.mode === 'last' ? '<div class="muted" style="font-size:30px;margin-top:8px">' + t('alive', aliveCount()) + (S.outNow.length ? '<br>💀 ' + t('outN', S.outNow.map(function (x) { return esc(x.name); }).join(', ')) : '') + '</div>' : '') + '</div>' +
        '</div>' +
        '<div class="row" style="justify-content:flex-end"><button class="kb" data-act="next">' + (last ? t('results') : t('next')) + '</button></div>' +
      '</div>';
  }

  function afterResult() {if(S.phase==='res')command('quiz_next');}
  function beginQuestion() {if(S.phase==='miniRes')command('quiz_next');}

  function renderStake() {
    S.sCd=6;
    root.innerHTML =
      '<div class="qs intro">' +
        '<div class="muted" style="font-size:44px">' + t('q', S.qi + 1, quiz.count) + '</div>' +
        '<div class="gn">🎲 ' + t('stakeT') + '</div>' +
        '<div class="cd" id="scd">' + S.sCd + '</div><div id="scnt" style="font-size:38px"></div>' +
        '<div class="vs">' + [['sSafe', 'sSafeD'], ['sRisk', 'sRiskD'], ['sAll', 'sAllD']].map(function (x) {
          return '<div class="card" style="min-width:420px"><div style="font-size:48px">' + t(x[0]) + '</div><div class="muted" style="font-size:28px">' + t(x[1]) + '</div></div>';
        }).join('') + '</div>' +
      '</div>';
  }

  /* ---------- Мини-игра ---------- */
  function renderIntro() {
    var g = S.mini.game;
    root.innerHTML =
      '<div class="qs intro">' +
        '<div class="muted" style="font-size:44px">' + t('mini') + '</div>' +
        '<div class="gi">' + g.icon + '</div><div class="gn">' + g.name + '</div>' +
        '<div style="font-size:40px">' + t('playing') + '</div>' +
        '<div class="vs">' + S.mini.parts.map(function (pt) {
          return '<div class="pl" style="border-color:' + pt.unit.color + '">' + GK.blobHTML({ color: pt.color, acc: pt.player.acc }, 80) +
            '<div>' + esc(pt.player.name) + '</div><div class="muted" style="font-size:24px">' + (S.teams.length ? esc(pt.unit.name) : '') + '</div></div>';
        }).join('') + '</div>' +
        '<div class="cd" id="cd">' + S.cd + '</div>' +
        '<button class="kb gray sm" data-act="skipg">' + t('skipG') + '</button>' +
      '</div>';
  }

  function launchMini() {
    if (S.phase !== 'mini' || !S.mini || S.pendingMini) return;
    var g = S.mini.game;
    var list = S.mini.parts.map(function (pt, i) {
      return { slot: i, name: pt.player.name.toUpperCase().slice(0, 10), color: pt.color, dark: pt.dark, acc: pt.player.acc };
    });
    // Rotate the worker across eligible phones. Other players remain controllers.
    var eligible = S.mini.parts.filter(function (pt) { return pt.player.on && pt.player.worker && S.triedWorkers.indexOf(pt.player.id)<0; });
    eligible.sort(function (a, b) { return (a.player.work || 0) - (b.player.work || 0); });
    if (eligible.length) { S.triedWorkers.push(eligible[0].player.id); if(startRemoteMini(list, eligible[0].player))return; }
    launchLocalMini(list);
  }

  var scriptWaiters=Object.create(null);
  function loadScript(url, done) {
    if(scriptWaiters[url]) {scriptWaiters[url].push(done);return;}
    var script=document.createElement('script');
    scriptWaiters[url]=[done];
    var timer;
    function complete(ok) {
      var waiting=scriptWaiters[url];if(!waiting)return;
      delete scriptWaiters[url];clearTimeout(timer);
      script.onload=script.onerror=null;
      if(!ok&&script.parentNode)script.parentNode.removeChild(script);
      waiting.forEach(function(cb){cb(ok);});
    }
    script.onload=function(){complete(true);};
    script.onerror=function(){complete(false);};
    timer=setTimeout(function(){complete(false);},12000);
    script.src=url;document.head.appendChild(script);
  }
  function loadLocalGame(id, done) {
    function game(ok) {
      if(!ok || !window.PartyGame)return done(false);
      if(PartyGame.has(id))return done(true);
      loadScript('/'+id+'.js?v=2',function(ok){done(ok&&PartyGame.has(id));});
    }
    if(window.PartyGame)game(true);
    else loadScript('/game.js?v=5',game);
  }
  function launchLocalMini(list) {
    var g=S.mini.game, job={rev:S.rev};
    S.localLoading=job;
    root.innerHTML='<div class="qs intro"><div class="gn">'+t('localLoading')+'</div><button class="kb gray sm" data-act="skipg">'+t('skipG')+'</button></div>';
    loadLocalGame(g.id,function(loaded){
      if(S.localLoading!==job||S.rev!==job.rev||S.phase!=='mini'||S.pendingMini)return;
      S.localLoading=null;
      if(!loaded)return finishMini(null);
      S.pad.forEach(function(id){
        var p=P[id];if(!p)return;
        p.inp=null;p.lastN=0;p.c={x:0,y:0,act:false,press:false};
      });
      var ok=false;
      try {
        ok=PartyGame.start({
          gameId:g.id,players:list,
          screen:cfg.quality==='lite'?{width:640,height:360,fps:15}:{width:1280,height:720,fps:30},
          onExit:function(){finishMini(null);},onFinish:function(res){finishMini(res);}
        });
      } catch(e){}
      if(!ok)return finishMini(null);
      setMiniPads(($id('pad-btn-label')||{}).textContent||'GO');
      S.panelSince=0;S.parts0=S.mini.parts.length;
    });
  }

  function setMiniPads(label) {
    S.label = label || 'GO';
    S.pad.forEach(function (id, i) { sendTo(id, { s: 'pad', label: S.label, color: S.mini.parts[i].color }); });
  }

  function startRemoteMini(list, p) {
    var layer = $id('game-layer'), img = $id('remote-frame');
    if (!layer || !img || !ws || ws.readyState !== 1) return false;
    var r = S.remote = { id: ++S.remoteSeq, list: list, worker: p.id, since: Date.now(), last: 0, ready: false, paused: false, decoding: false, quality:streamQuality, slow:0, lastShown:0 };
    p.work = (p.work || 0) + 1;
    img.removeAttribute('src');
    $id('remote-status').textContent = t('remoteLoading');
    $id('remote-status').style.display = 'block';
    $id('remote-menu').style.display = 'none';
    layer.classList.add('remote'); layer.classList.add('open');
    document.body.classList.add('playing');
    document.body.classList.add('remote-playing');
    try { if (window.PartyMusic) PartyMusic.play('game:' + S.mini.game.id); } catch (e) { /* ignore */ }
    sendRaw({ t: 'mini_start', id: r.id, worker: p.id, game: S.mini.game.id, ids: S.pad.slice(), players: list, flow:1, quality:r.quality });
    return true;
  }

  function stopRemoteMini() {
    var r = S.remote;
    if (!r) return;
    S.remote = null;
    sendRaw({ t: 'mini_stop', id: r.id });
    var layer = $id('game-layer'), img = $id('remote-frame');
    img.onload = img.onerror = null; img.removeAttribute('src');
    layer.classList.remove('remote'); layer.classList.remove('open');
    document.body.classList.remove('playing');
    document.body.classList.remove('remote-playing');
    $id('remote-menu').style.display = 'none';
    try { if (window.PartyMusic) PartyMusic.duck(false); } catch (e) { /* ignore */ }
  }

  function fallbackMini() {
    if (S.phase !== 'mini' || !S.remote) return;
    stopRemoteMini();
    S.pad.forEach(function(id,i){sendTo(id,{s:'ready',game:S.mini.game.name,color:S.mini.parts[i].color});});
    launchMini();
  }

  function onRemoteMini(m) {
    var r = S.remote;
    if (S.phase !== 'mini' || !r || m.id !== r.id) return;
    if (m.t === 'mini_lost') return fallbackMini();
    if (m.t === 'mini_ready' && !r.ready) {
      r.ready = true;
      setMiniPads(m.label);
    } else if (m.t === 'mini_frame') {
      r.last=Date.now();
      var img=$id('remote-frame'), received=r.last;
      if(r.decoding)return; // Legacy server safety; new server waits for each acknowledgement.
      function ack(failed) {
        if(S.remote!==r)return;
        r.decoding=false;
        var now=Date.now(), gap=r.lastShown?now-r.lastShown:0, ms=FRAME_MS[r.quality];
        if(!r.paused){
          var slow=failed || now-received > ms*0.8 || gap > ms*2.2;
          r.slow=slow?r.slow+1:Math.max(0,r.slow-1);
          if(r.slow>=3 && r.quality!=='low'){
            r.quality=LEVELS[LEVELS.indexOf(r.quality)+1];streamQuality=r.quality;r.slow=0;
          }
        }
        r.lastShown=now;
        if(m.seq!==undefined)sendRaw({t:'mini_frame_ack',id:r.id,seq:m.seq,quality:r.quality});
        if(!failed && !r.shown){
          r.shown=true;$id('remote-status').style.display='none';
        }
        if(failed && r.quality==='low' && r.slow>=3)fallbackMini();
      }
      // Identical paused/static frames need no additional decoding.
      if(img.getAttribute('src')===m.frame && r.shown){ack(false);return;}
      r.decoding=true;
      img.onload=function(){ack(false);};
      img.onerror=function(){ack(true);};
      img.src=m.frame;
    } else if (m.t === 'mini_done') {
      stopRemoteMini();
      finishMini({ ranking: m.ranking, places: m.places });
    } else if (m.t === 'mini_sound' && GK.miniEffect) GK.miniEffect(m.sound);
  }

  function pauseRemote(on) {
    var r = S.remote;
    if (!r) return;
    r.paused = on; r.lastShown=0; r.slow=0;
    sendRaw({ t: 'mini_pause', id: r.id, paused: on });
    $id('remote-menu').style.display = on ? 'flex' : 'none';
    try { if (window.PartyMusic) PartyMusic.duck(on); } catch (e) { /* ignore */ }
  }

  $id('game-pause').addEventListener('click', function () { if (S.remote) pauseRemote(!S.remote.paused); });
  $id('remote-resume').addEventListener('click', function () { pauseRemote(false); });
  $id('remote-skip').addEventListener('click', function () {
    if (S.remote) { stopRemoteMini(); finishMini(null); }
  });
  setInterval(function () {
    var r = S.remote;
    if (r && Date.now() - (r.last || r.since) > (r.last ? 5000 : 12000)) fallbackMini();
  }, 500);

  function finishMini(res) {
    if ((S.phase !== 'mini' && S.phase !== 'intro') || S.pendingMini) return;
    S.pendingMini=true;
    stopRemoteMini();
    command('quiz_mini_done',{res:res||null});
  }
  function renderMiniResult() {
    var rows=S.miniRows;
    S.pad=[];
    try { if (window.PartyMusic) PartyMusic.play('menu'); } catch (e) { /* ignore */ }
    var rk = ranked();
    root.innerHTML =
      '<div class="qs">' +
        '<h2 class="t">' + S.mini.game.icon + ' ' + t('miniRes') + '</h2>' +
        '<div class="res" style="grid-template-columns:1fr 1fr">' +
          '<div class="card">' + (rows.length ? rows.map(function (r) {
            return '<div class="lbrow"><div class="rk">' + r.place + '</div><div class="dot" style="background:' + r.color + '"></div><div class="nm">' + esc(r.name) + '</div></div>';
          }).join('') : '') + '<div class="muted" style="font-size:30px;margin-top:10px">' + t('noPts') + '</div></div>' +
          '<div class="card"><h3 class="t">' + (S.teams.length ? t('teamScore') : t('leaders')) + '</h3>' + lbRows(rk, 8) + '</div>' +
        '</div>' +
        '<div class="row" style="justify-content:flex-end"><button class="kb" data-act="afterMini">' + t('next') + '</button></div>' +
      '</div>';
  }

  /* ---------- Итоги ---------- */
  function pct(p) {return p.pct||0;}
  function avg(p) {return p.avg||0;}
  function showEnd() {
    S.endTab='res';
    renderEnd();
    GK.sfx.win();
  }

  function podium(rk) {
    var top = rk.slice(0, 3);
    if (!top.length) return '';
    var hs = [420, 320, 230];
    return '<div class="podium">' + [1, 0, 2].map(function (i) {
      var u = top[i];
      if (!u) return '<div class="pcol"></div>';
      var av = u.members.length === 1 ? GK.blobHTML(u.members[0], 140) : '<div class="tdot" style="background:' + u.color + '"></div>';
      return '<div class="pcol"><div class="pav">' + av + '</div><div class="pnm">' + esc(u.name) + '</div><div class="psc">' + u.score + '</div>' +
        '<div class="pblk" style="height:' + hs[i] + 'px;background:' + u.color + '"><b>' + (i + 1) + '</b></div></div>';
    }).join('') + '</div>';
  }

  function pRow(p, i, val) {
    var tm = teamInfo(p);
    return '<div class="lbrow"><div class="rk">' + (i + 1) + '</div><div class="dot" style="background:' + (tm ? S.teams[p.team].color : p.color) + '"></div>' +
      '<div class="nm">' + esc(p.name) + '</div><div class="sc">' + val + '</div></div>';
  }

  function renderEnd() {
    var tabs = '<div class="tabs"><button class="kb sm ' + (S.endTab === 'res' ? '' : 'gray') + '" data-act="tab" data-id="res">' + t('tabRes') + '</button>' +
      '<button class="kb sm ' + (S.endTab === 'stats' ? '' : 'gray') + '" data-act="tab" data-id="stats">' + t('tabStats') + '</button></div>';
    var body = '';
    if (S.endTab === 'res') {
      body = '<div class="end-podium">' + podium(ranked()) + '</div>';
    } else {
      var rows=S.stats,ok=S.topOk,fast=S.topFast;
      body = '<div class="stats-layout"><div class="card scroll"><table class="tbl"><tr><th>#</th><th>' + t('cName') + '</th>' + (S.teams.length ? '<th>' + t('cTeam') + '</th>' : '') +
        '<th>' + t('cOk') + '</th><th>' + t('cPct') + '</th><th>' + t('cTime') + '</th><th>' + t('cPts') + '</th></tr>' +
        rows.map(function (p, i) {
          var tm = S.teams[p.team];
          return '<tr><td>' + (i + 1) + '</td><td>' + esc(p.name) + '</td>' +
            (S.teams.length ? '<td style="color:' + (tm ? tm.color : '#fff') + '">' + (tm ? esc(tm.name) : '') + '</td>' : '') +
            '<td>' + p.ok + '/' + p.asked + '</td><td><span class="pct" style="width:' + (pct(p) * 1.4) + 'px"></span>' + pct(p) + '%</td>' +
            '<td>' + (p.ok ? avg(p).toFixed(1) + ' ' + t('sec') : '—') + '</td><td>' + p.pts + '</td></tr>';
        }).join('') + '</table></div><div class="stats-side">' +
        '<div class="card"><h3 class="t">' + t('topOk') + '</h3>' + ok.map(function (p, i) { return pRow(p, i, p.ok + '/' + p.asked); }).join('') + '</div>' +
        '<div class="card"><h3 class="t">' + t('topFast') + '</h3>' + fast.map(function (p, i) { return pRow(p, i, avg(p).toFixed(1) + ' ' + t('sec')); }).join('') + '</div></div></div>';
    }
    root.innerHTML =
      '<div class="qs"><div class="row"><h2 class="t">' + t('results') + '</h2><div class="grow"></div>' + tabs + '</div>' + body +
      '<div class="row" style="justify-content:flex-end">' + (S.endTab === 'stats' ? '<button class="kb blue sm" data-act="csv">' + t('csv') + '</button>' : '') +
      '<button class="kb sm" data-act="again">' + t('again') + '</button><button class="kb gray sm" data-act="exit">' + t('exit') + '</button></div></div>';
  }

  function downloadCSV() {
    var q = function (s) { return '"' + String(s).replace(/"/g, '""') + '"'; };
    var lines = [[t('cName'), t('cTeam'), t('cOk'), 'Asked', t('cPct'), t('cTime'), t('cPts')].map(q).join(',')];
    S.stats.forEach(function (p) {
      var tm = S.teams[p.team];
      lines.push([q(p.name), q(tm ? tm.name : ''), p.ok, p.asked, pct(p), p.ok ? avg(p).toFixed(2) : '', p.pts].join(','));
    });
    var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'gitak-results.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- New quiz, same room and phone connections ---------- */
  function validQuiz(q) { return q && typeof q.id === 'string' && typeof q.count === 'number' && q.count > 0; }

  function storeQuizLocation() {
    try {
      if (!guest) sessionStorage.setItem('gitak_quiz', quizId);
      history.replaceState(null, '', '/host?' + (guest ? 'guest' : 'quiz') + '=' + encodeURIComponent(quizId));
    } catch (e) { /* older TV */ }
  }

  function showQuizPicker() {
    command('quiz_reset');
    S.phase='pick'; S.picker=null; S.selecting=false;
    root.innerHTML='<div class="qs intro"><div class="gn">'+t('loading')+'</div></div>';
    sendRaw({t:'quiz_list'});
  }

  function renderQuizPicker(list) {
    S.picker = list; S.selecting = false;
    root.innerHTML = '<div class="qs"><div class="row"><h2 class="t grow">' + t('selectQuiz') + '</h2><span class="muted picker-room">' + esc(roomCode) +
      '</span><button class="kb gray sm" data-act="pickback">' + t('back') + '</button></div><div class="pick-grid">' +
      list.map(function (q) {
        return '<button class="quiz-pick" data-act="pickquiz" data-id="' + esc(q.id) + '"><b>' + esc(q.title) + '</b><small>' + q.count + ' հարց</small></button>';
      }).join('') + '</div><div id="pickerror" class="muted"></div></div>';
  }

  function pickerError() {
    S.selecting = false;
    if (S.picker) renderQuizPicker(S.picker);
    var el = $id('pickerror'); if (el) el.textContent = t('pickFailed');
  }

  /* ---------- Клики ---------- */
  root.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== root && (!el.getAttribute || !el.getAttribute('data-act'))) el = el.parentNode;
    if (!el || el === root) return;
    var act = el.getAttribute('data-act'), id = el.getAttribute('data-id');
    if (act === 'kick') { sendRaw({ t: 'kick', id: id }); delete P[id]; order.splice(order.indexOf(id), 1); updateLobby(); }
    else if (act === 'cfg') {
      var k = el.getAttribute('data-k'), d = +el.getAttribute('data-d');
      if (k === 'teamSize') cfg.teamSize = Math.min(10, Math.max(2, cfg.teamSize + d));
      if (k === 'secs') cfg.secs = Math.min(120, Math.max(5, cfg.secs + d * 5));
      if (k === 'gameCount') cfg.gameCount = Math.min(countLimit(), Math.max(0, Math.min(cfg.gameCount, countLimit()) + d));
      updateLobby();
    }
    else if(act==='tvquality' && S.phase==='lobby'){
      cfg.quality=cfg.quality==='lite'?'normal':'lite';streamQuality=cfg.quality;
      if(cfg.quality==='lite')document.body.classList.add('tv-lite');else document.body.classList.remove('tv-lite');
      el.textContent=t(cfg.quality==='lite'?'tvLite':'tvNormal');
      el.setAttribute('aria-pressed',cfg.quality==='lite'?'true':'false');
      try{localStorage.setItem('gitak_tv_quality',cfg.quality);}catch(e){}
    }
    else if (act === 'gt') { if (gameById(id)) { cfg.games[id] = !cfg.games[id]; updateLobby(); } }
    else if (act === 'format') { cfg.teamSize = id === 'teams' ? Math.max(2, cfg.teamSize) : 1; updateLobby(); }
    else if (act === 'mode') { cfg.mode = id; updateLobby(); }
    else if (act === 'replay') playQMelody();
    else if (act === 'start') startGame();
    else if (act === 'skip') endQuestion();
    else if (act === 'next') afterResult();
    else if (act === 'skipg') finishMini(null);
    else if (act === 'afterMini') beginQuestion();
    else if (act === 'tab') { S.endTab = id; renderEnd(); }
    else if (act === 'csv') downloadCSV();
    else if (act === 'again') showQuizPicker();
    else if (act === 'pickquiz' && S.phase === 'pick' && !S.selecting) {
      S.selecting = true;
      var err = $id('pickerror'); if (err) err.textContent = t('loading');
      sendRaw({ t: 'quiz_select', id: id });
    }
    else if (act === 'pickback' && S.phase === 'pick' && !S.selecting) showLobby();
    else if (act === 'exit') { sendRaw({ t: 'close' }); saveRoom(null); location.replace(backTo); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target && e.target.tagName === 'BUTTON') return;
    if (S.phase === 'res') afterResult();
    else if (S.phase === 'miniRes') beginQuestion();
  });

  /* ---------- Джойстики телефонов для движка ---------- */
  window.PartyNet = {
    poll: function () {
      for (var i = 0; i < S.pad.length; i++) {
        var p = P[S.pad[i]]; if (!p) continue;
        var inp = p.inp || { x: 0, y: 0, a: 0, n: 0 };
        var press = inp.n !== p.lastN;
        p.lastN = inp.n;
        p.c.x = inp.x; p.c.y = inp.y; p.c.press = press; p.c.act = !!inp.a || press;
      }
    },
    ctl: function (slot) {
      if (S.phase !== 'mini' || slot >= S.pad.length) return undefined;
      var p = P[S.pad[slot]];
      return p && p.on ? p.c : null;
    },
    vib: function () {}
  };

  /* Кнопка действия на телефоне листает панель итогов; панель итогов закрывается сама */
  setInterval(function () {
    if (S.phase !== 'mini' || S.remote || !window.PartyGame) return;
    if (!PartyGame.panelOpen()) { S.panelSince = 0; return; }
    var now = Date.now();
    if (!S.panelSince) { S.panelSince = now; S.pad.forEach(function (id) { if (P[id] && P[id].inp) P[id].panelN = P[id].inp.n; }); return; }
    var pressed = false;
    S.pad.forEach(function (id) { var p = P[id]; if (p && p.inp && p.inp.n !== p.panelN) { p.panelN = p.inp.n; pressed = true; } });
    var main = $id('gp-main');
    if (!main) return;
    var isNext = main.getAttribute('data-gp') === 'next';
    if ((pressed && now - S.panelSince > 1200) || (isNext && now - S.panelSince > 9000)) { S.panelSince = 0; main.click(); }
  }, 150);

  /* ---------- Запуск ---------- */
  function showError(message) {
    if (ws) { ws.onclose = null; ws.close(); }
    root.innerHTML = '<div class="qs intro"><div class="gn">' + t(message) + '</div><button class="kb" data-act="exit">' + t('exit') + '</button></div>';
  }

  function boot() {
    if ((!guest && !token) || !quizId) { location.href = backTo; return; }
    try {
      if (!guest) sessionStorage.setItem('gitak_quiz', quizId);
      var s = JSON.parse(sessionStorage.getItem(roomStore));
      if (s && s.quiz === quizId) sess = s;
    } catch (e) { /* ignore */ }
    root.innerHTML = '<div class="qs intro"><div class="gn">' + t('loading') + '</div></div>';
    connect();
  }
  boot();
})();
