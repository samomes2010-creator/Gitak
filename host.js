/* Գիտակ — экран учителя: комната, вопросы, команды, мини-игры Party Arena, итоги */
(function () {
  'use strict';
  var GK = window.GK, esc = GK.esc, COLORS = GK.COLORS;
  var root = document.getElementById('quiz');
  var stage = document.getElementById('stage');
  var LET = ['Ա', 'Բ', 'Գ', 'Դ'];

  /* ---------- Масштаб сцены ---------- */
  function fit() { stage.style.transform = 'scale(' + Math.min(innerWidth / 1920, innerHeight / 1080) + ')'; }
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

  var TEAMS = [
    { n: 'Կարմիր', c: '#ff4d6d' }, { n: 'Կապույտ', c: '#3a86ff' }, { n: 'Կանաչ', c: '#3ddc84' },
    { n: 'Դեղին', c: '#ffc300' }, { n: 'Մանուշակագույն', c: '#b05cff' }, { n: 'Նարնջագույն', c: '#ff8c42' },
    { n: 'Վարդագույն', c: '#ff6fd8' }, { n: 'Երկնագույն', c: '#19c7c7' }
  ];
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
  var cfg = { teamSize: 1, secs: 20, gameCount: 3, mode: 'classic', games: {} };
  var MODES = [{ id: 'classic', icon: '🎯' }, { id: 'speed', icon: '⚡' }, { id: 'risk', icon: '🎲' }, { id: 'last', icon: '👑' }];
  var RISK = [{ m: 1, pen: 0 }, { m: 2, pen: 300 }, { m: 3, pen: 600 }];
  GAMES.forEach(function (g) { cfg.games[g.id] = true; });
  var S = { phase: 'load', started: false, teams: [], qi: 0, answers: {}, qStart: 0, lim: 20, timer: 0,
    counts: [], bag: [], pad: [], mini: null, endTab: 'res', cd: 0, panelSince: 0, miniRes: null, miniAt: [], remote: null, remoteSeq: Date.now(), picker: null };
  var P = {}, order = [];
  var quiz = null, ws = null, sess = null, retry = 0, roomCode = '', started = false;
  var guestId = GK.queryParam('guest');
  var guest = guestId !== null;
  var backTo = guest ? '/guest' : '/teacher';
  var roomStore = guest ? 'gitak_guest_room' : 'gitak_room';
  var token = guest ? null : localStorage.getItem('gitak_token');
  var quizId = guest ? guestId : (GK.queryParam('quiz') || sessionStorage.getItem('gitak_quiz') || '');

  function $id(id) { return document.getElementById(id); }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }
  function allPlayers() { return order.map(function (id) { return P[id]; }); }
  function soloMode() { return cfg.mode === 'last' || cfg.teamSize <= 1; }
  function availableGames() {
    return GAMES.filter(function (g) {
      return cfg.games[g.id] && window.PartyGame && PartyGame.has(g.id);
    });
  }
  function countLimit() { return Math.max(0, quiz.questions.length - 1); }
  function miniSchedule() {
    var n = availableGames().length ? Math.min(cfg.gameCount, countLimit()) : 0, at = [];
    for (var i = 1; i <= n; i++) at.push(Math.floor(i * quiz.questions.length / (n + 1)));
    return at;
  }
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
      var msg = guest ? { t: 'guest_host', stockId: quizId } : { t: 'host', token: token };
      if (sess) { msg.code = sess.code; msg.key = sess.key; }
      sendRaw(msg);
    };
    ws.onmessage = function (ev) { var m; try { m = JSON.parse(ev.data); } catch (e) { return; } onMsg(m); };
    ws.onclose = function () { showConn(true); setTimeout(connect, Math.min(5000, 600 * (++retry))); };
  }

  function onMsg(m) {
    if (m.t === 'hosted') {
      if (guest && (!quiz || (m.quiz && m.quiz.id !== quizId))) {
        if (!validQuiz(m.quiz)) return showError('loadErr');
        quizId = m.quiz.id; prepareQuiz(m.quiz); storeQuizLocation();
      }
      retry = 0; showConn(false);
      saveRoom({ code: m.code, key: m.key, quiz: quizId });
      roomCode = m.code;
      var seen = {};
      (m.phones || []).forEach(function (ph) { seen[ph.id] = 1; upsert(ph); });
      order.slice().forEach(function (id) { if (!seen[id] && !S.started) { delete P[id]; order.splice(order.indexOf(id), 1); } });
      if (S.phase === 'load') showLobby();
      else if (S.phase === 'lobby') updateLobby();
      else if (S.phase === 'pick') { S.selecting = false; sendRaw({ t: 'quiz_list' }); }
      else if (S.phase === 'mini' && S.remote) fallbackMini();
      order.forEach(syncPhone);
    } else if (m.t === 'err') {
      if (m.reason === 'no_room') { saveRoom(null); ws.close(); }
      else if (m.reason === 'auth') location.href = backTo;
      else showError(m.reason === 'busy' ? 'busy' : 'loadErr');
    } else if (m.t === 'p') onPhone(m);
    else if (m.t === 'quiz_list' && S.phase === 'pick') renderQuizPicker(m.quizzes || []);
    else if (m.t === 'quiz_selected' && S.phase === 'pick') {
      if (!validQuiz(m.quiz)) return pickerError();
      quizId = m.quiz.id;
      prepareQuiz(m.quiz);
      storeQuizLocation();
      saveRoom({ code: roomCode, key: sess.key, quiz: quizId });
      showLobby();
    } else if (m.t === 'quiz_error' && S.phase === 'pick') pickerError();
    else if (m.t.indexOf('mini_') === 0) onRemoteMini(m);
  }

  function upsert(m) {
    var p = P[m.id];
    if (!p) {
      p = P[m.id] = { id: m.id, pts: 0, ok: 0, asked: 0, askedQ: -1, tsum: 0, plays: 0, team: -1,
        c: { x: 0, y: 0, act: false, press: false }, inp: null, lastN: 0, panelN: 0, last: null };
      order.push(m.id);
      if (S.started && cfg.mode === 'last') { p.out = true; p.outRound = 0; }
      if (S.started && S.teams.length) {
        var cnt = S.teams.map(function () { return 0; });
        allPlayers().forEach(function (q) { if (q.team >= 0 && q !== p) cnt[q.team]++; });
        p.team = cnt.indexOf(Math.min.apply(null, cnt));
      }
    }
    p.name = m.name; p.color = m.color; p.dark = GK.darken(m.color); p.acc = m.acc;
    p.on = m.on !== false; p.worker = m.worker === true;
  }

  function onPhone(m) {
    var p = P[m.id];
    if (m.k === 'join' || m.k === 'info') {
      upsert(m);
      if (m.k === 'join') syncPhone(m.id);
      if (S.phase === 'lobby') updateLobby();
    } else if (!p) {
      return;
    } else if (m.k === 'off') {
      p.on = false;
      if (S.phase === 'lobby') updateLobby(); else if (S.phase === 'q') checkAll();
    } else if (m.k === 'leave') {
      if (!S.started) { delete P[m.id]; order.splice(order.indexOf(m.id), 1); } else p.on = false;
      if (S.phase === 'lobby') updateLobby();
    } else if (m.k === 'in') {
      p.inp = { x: m.x, y: m.y, a: m.a, n: m.n };
    } else if (m.k === 'ans') {
      handleAnswer(m.id, m.q, m.a);
    } else if (m.k === 'stk') {
      handleStake(m.id, m.v);
    } else if (m.k === 'num') {
      handleNum(m.id, m.q, m.v);
    }
  }

  /* ---------- Что показывать телефону ---------- */
  function teamInfo(p) {
    return p.team >= 0 && S.teams[p.team] ? { n: S.teams[p.team].name, c: S.teams[p.team].color } : null;
  }

  function qPayload(q, lim) {
    var d = { s: 'q', i: S.qi, n: quiz.questions.length, text: q.q, o: q.o || [], lim: lim };
    if (q.m) d.m = q.m;
    if (q.t === 'num') { d.t = 'num'; if (q.u) d.u = q.u; }
    return d;
  }

  function syncPhone(id) {
    var p = P[id]; if (!p) return;
    if (S.phase === 'lobby' || S.phase === 'load' || S.phase === 'pick') { sendTo(id, { s: 'lobby', team: teamInfo(p) }); return; }
    if (p.out && S.phase !== 'end') { sendTo(id, { s: 'out', alive: aliveCount() }); return; }
    if (S.phase === 'stake') {
      if (S.stake[id]) sendTo(id, { s: 'wait' });
      else sendTo(id, { s: 'stake', i: S.qi, n: quiz.questions.length, lim: Math.max(1, S.sCd), total: p.pts });
      return;
    }
    if (S.phase === 'q' && p.askedQ === S.qi) {
      if (S.answers[id]) { sendTo(id, { s: 'wait' }); return; }
      var q = quiz.questions[S.qi];
      var left = Math.max(1, Math.round(S.lim - (performance.now() - S.qStart) / 1000));
      sendTo(id, qPayload(q, left));
    } else if (S.phase === 'mini') {
      var k = S.pad.indexOf(id);
      if (k >= 0) {
        if (S.remote && !S.remote.ready) sendTo(id, { s: 'ready', game: S.mini.game.name, color: S.mini.parts[k].color });
        else sendTo(id, { s: 'pad', label: S.label || 'GO', color: S.mini.parts[k].color });
      }
      else sendTo(id, { s: 'watch', team: teamInfo(p) });
    } else if (S.phase === 'end') {
      sendTo(id, endMsg(p));
    } else {
      sendTo(id, { s: 'wait', team: teamInfo(p) });
    }
  }

  /* ---------- Команды и счёт ---------- */
  function assignTeams() {
    var ids = order.filter(function (id) { return P[id].on; });
    var size = cfg.mode === 'last' ? 1 : cfg.teamSize;
    allPlayers().forEach(function (p) { p.team = -1; });
    S.teams = [];
    if (size <= 1 || ids.length < 2) return;
    var k = Math.min(8, Math.max(2, Math.ceil(ids.length / size)));
    for (var i = 0; i < k; i++) S.teams.push({ name: TEAMS[i].n, color: TEAMS[i].c, plays: 0 });
    shuffle(ids).forEach(function (id, i) { P[id].team = i % k; });
    order.filter(function (id) { return !P[id].on; }).forEach(function (id, i) { P[id].team = i % k; });
  }

  function units() {
    if (S.teams.length) {
      return S.teams.map(function (tm, i) {
        var ms = allPlayers().filter(function (p) { return p.team === i; });
        var sum = 0; ms.forEach(function (p) { sum += p.pts; });
        return { key: 't' + i, name: tm.name, color: tm.color, members: ms, ref: tm,
          score: Math.round(ms.length ? sum / ms.length : 0) };
      });
    }
    return allPlayers().map(function (p) {
      return { key: p.id, name: p.name, color: p.color, members: [p], ref: p, score: p.pts,
        sk: cfg.mode === 'last' ? (p.out ? (p.outRound || 0) * 1e5 + p.pts : 1e9 + p.pts) : p.pts };
    });
  }
  function skey(u) { return u.sk !== undefined ? u.sk : u.score; }
  function ranked() { return units().sort(function (a, b) { return skey(b) - skey(a); }); }
  function aliveCount() { return allPlayers().filter(function (p) { return !p.out; }).length; }
  function idleMsg(p) { return p.out ? { s: 'out', alive: aliveCount() } : { s: 'wait', team: teamInfo(p) }; }
  function unitKey(p) { return S.teams.length ? 't' + p.team : p.id; }
  function unitInfo(p, rk) {
    for (var i = 0; i < rk.length; i++) {
      if (rk[i].key === unitKey(p)) return { n: rk[i].name, c: rk[i].color, rank: i + 1, score: rk[i].score, team: S.teams.length > 0 };
    }
    return null;
  }

  /* ---------- Лобби ---------- */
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
        '<div class="row"><h2 class="t">Գիտակ</h2><div class="grow room-title">' + esc(quiz.title) + '</div><button class="kb gray sm" data-act="exit">' + t('exit') + '</button></div>' +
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
    $id('gtog').innerHTML = GAMES.filter(function (g) { return window.PartyGame && PartyGame.has(g.id); }).map(function (g) {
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
  function onlineAsked() {
    return allPlayers().filter(function (p) { return p.on && p.askedQ === S.qi; });
  }

  function startGame() {
    if (S.phase !== 'lobby' || !order.some(function (id) { return P[id].on; }) || !quiz || (soloMode() && order.length > 8)) return;
    S.lim = cfg.mode === 'speed' ? 8 : cfg.secs;
    assignTeams();
    S.started = true; S.qi = 0; S.bag = []; S.n0 = order.length; S.outNow = []; S.miniAt = miniSchedule();
    allPlayers().forEach(function (p) { p.out = false; p.outRound = 0; p.stake = 0; });
    order.forEach(function (id) { sendTo(id, { s: 'team', team: teamInfo(P[id]) }); });
    beginQuestion();
  }

  function askQuestion() {
    var q = quiz.questions[S.qi];
    S.phase = 'q'; S.answers = {}; S.qStart = performance.now();
    order.forEach(function (id) {
      var p = P[id];
      if (p.out) { sendTo(id, { s: 'out', alive: aliveCount() }); return; }
      p.askedQ = S.qi; p.asked++; p.last = null;
      sendTo(id, qPayload(q, S.lim));
    });
    var isNum = q.t === 'num';
    var mediaH = q.m ? '<div class="media">' + GK.media(q.m) + (q.m.k === 'melody' ? '<button class="kb blue sm" data-act="replay">🔁</button>' : '') + '</div>' : '';
    S.lastTick = 99;
    root.innerHTML =
      '<div class="qs' + (q.m ? ' hasmedia' : '') + '">' +
        '<div class="qtop"><div>' + t('q', S.qi + 1, quiz.questions.length) + (cfg.mode !== 'classic' ? ' · ' + t('m_' + cfg.mode) : '') + '</div><div class="qtime" id="qt">' + S.lim + '</div></div>' +
        '<div class="bar"><i id="qbar"></i></div>' +
        mediaH +
        '<div class="qtext' + (q.q.length > 90 || q.m ? ' long' : '') + '">' + esc(q.q) + '</div>' +
        (isNum ? '<div class="numbox"><div class="bignum">🔢</div><div>' + t('numHint') + (q.u ? ' (' + esc(q.u) + ')' : '') + '</div></div>' :
        '<div class="opts">' + q.o.map(function (o, j) {
          return '<div class="opt o' + j + '"><div class="let">' + LET[j] + '</div><div class="tx">' + esc(o) + '</div></div>';
        }).join('') + '</div>') +
        '<div class="foot"><div id="acnt"></div><button class="kb gray sm" data-act="skip">' + t('skipQ') + '</button></div>' +
      '</div>';
    updateAns();
    clearInterval(S.timer);
    S.timer = setInterval(tick, 250);
    try { if (window.PartyMusic) PartyMusic.play('menu'); } catch (e) { /* ignore */ }
    stopMelody();
    GK.sfx.go();
    if (q.m && q.m.k === 'melody') setTimeout(playQMelody, 400);
  }

  function stopMelody() { if (S.mel) { try { S.mel.stop(); } catch (e) { /* ignore */ } S.mel = null; } }
  function playQMelody() {
    stopMelody();
    var q = quiz.questions[S.qi];
    if (q && q.m && q.m.k === 'melody') { try { S.mel = GK.melody.play(q.m.v); } catch (e) { /* ignore */ } }
  }
  function fmtNum(v) { return Number(v).toLocaleString('en-US').replace(/,/g, '\u00a0'); }

  function updateAns() {
    var el = $id('acnt'); if (!el) return;
    var on = onlineAsked();
    var done = on.filter(function (p) { return S.answers[p.id]; }).length;
    el.textContent = t('answered', done, on.length);
  }

  function tick() {
    var left = Math.max(0, S.lim - (performance.now() - S.qStart) / 1000);
    var a = $id('qt'), b = $id('qbar');
    if (a) a.textContent = Math.ceil(left);
    if (b) b.style.width = (left / S.lim * 100) + '%';
    var sec = Math.ceil(left);
    if (left > 0 && sec <= 5 && sec !== S.lastTick) { S.lastTick = sec; GK.sfx.tick(); }
    if (left <= 0) endQuestion();
  }

  function handleAnswer(id, q, a) {
    var p = P[id];
    if (!p || S.phase !== 'q' || q !== S.qi || p.askedQ !== S.qi || S.answers[id]) return;
    var cur = quiz.questions[S.qi];
    if (cur.t === 'num' || a < 0 || a >= cur.o.length) return;
    var tm = (performance.now() - S.qStart) / 1000;
    if (tm > S.lim + 1.5) return;
    S.answers[id] = { a: a, t: Math.min(tm, S.lim) };
    updateAns();
    checkAll();
  }

  function handleNum(id, qn, v) {
    var p = P[id];
    if (!p || S.phase !== 'q' || qn !== S.qi || p.askedQ !== S.qi || S.answers[id]) return;
    var cur = quiz.questions[S.qi];
    if (cur.t !== 'num' || !isFinite(v)) return;
    var tm = (performance.now() - S.qStart) / 1000;
    if (tm > S.lim + 1.5) return;
    S.answers[id] = { v: +v, t: Math.min(tm, S.lim) };
    updateAns();
    checkAll();
  }

  function checkAll() {
    if (S.phase !== 'q') return;
    var on = onlineAsked();
    if (on.length && on.every(function (p) { return S.answers[p.id]; })) endQuestion();
  }

  function endQuestion() {
    if (S.phase !== 'q') return;
    clearInterval(S.timer);
    S.phase = 'res';
    stopMelody();
    var q = quiz.questions[S.qi], isNum = q.t === 'num';
    S.counts = (q.o || []).map(function () { return 0; });
    allPlayers().forEach(function (p) {
      if (p.askedQ !== S.qi) return;
      var a = S.answers[p.id], ok = false, pts = 0, rs = cfg.mode === 'risk' ? RISK[p.stake || 0] : RISK[0];
      if (a) {
        var frac = Math.min(1, a.t / S.lim), spd = cfg.mode === 'speed' ? (1 - frac) : (1 - frac / 2), close = 1;
        if (isNum) {
          a.err = Math.abs(a.v - q.n);
          close = Math.max(0, 1 - a.err / q.r);
          ok = a.err <= q.r * 0.1;
        } else {
          S.counts[a.a]++;
          ok = a.a === q.c;
        }
        if (ok) {
          pts = Math.round(1000 * spd * close);
          if (cfg.mode === 'speed') pts = Math.max(100, pts);
          pts *= rs.m;
        }
      }
      if (ok) { p.ok++; p.tsum += a.t; }
      var before = p.pts;
      p.pts = Math.max(0, before + (ok ? pts : -rs.pen));
      p.last = { q: S.qi, ok: ok, pts: p.pts - before, answered: !!a, stake: cfg.mode === 'risk' ? (p.stake || 0) : 0 };
    });
    S.outNow = [];
    if (cfg.mode === 'last') eliminate();
    var rk = ranked();
    order.forEach(function (id) {
      var p = P[id];
      if (p.askedQ !== S.qi) { sendTo(id, { s: 'wait' }); return; }
      var aa = S.answers[id];
      sendTo(id, { s: 'r', ok: p.last.ok, pts: p.last.pts, answered: p.last.answered, total: p.pts, correct: q.c, u: unitInfo(p, rk), st: p.last.stake, out: !!p.out, alive: aliveCount(),
        nm: isNum ? { n: q.n, v: aa ? aa.v : null, u: q.u || '' } : null });
    });
    GK.sfx.reveal();
    renderResult(q, rk);
  }

  function lbRows(rk, n, off) {
    off = off || 0;
    return rk.slice(off, off + n).map(function (u, i) {
      return '<div class="lbrow"><div class="rk">' + (i + 1 + off) + '</div><div class="dot" style="background:' + u.color + '"></div>' +
        '<div class="nm">' + esc(u.name) + '</div><div class="sc">' + u.score + '</div></div>';
    }).join('');
  }

  function renderResult(q, rk) {
    var last = S.qi + 1 >= quiz.questions.length, leftBlock;
    if (q.t === 'num') {
      var arr = Object.keys(S.answers).map(function (id) { return { p: P[id], a: S.answers[id] }; }).filter(function (x) { return x.p; });
      arr.sort(function (x, y) { return x.a.err - y.a.err; });
      leftBlock = '<div class="card numres"><div class="muted" style="font-size:36px">' + t('numCorrect') + '</div>' +
        '<div class="bignum">' + fmtNum(q.n) + (q.u ? ' <small>' + esc(q.u) + '</small>' : '') + '</div>' +
        '<h3 class="t" style="font-size:34px;margin-top:14px">' + t('closest') + '</h3>' +
        arr.slice(0, 5).map(function (x, i) {
          return '<div class="lbrow"><div class="rk">' + (i + 1) + '</div><div class="nm">' + esc(x.p.name) + '</div><div class="sc">' + fmtNum(x.a.v) + '</div></div>';
        }).join('') + '</div>';
    } else {
      leftBlock = '<div class="opts">' + q.o.map(function (o, j) {
        return '<div class="opt o' + j + (j === q.c ? ' good' : ' dim') + '"><div class="let">' + LET[j] + '</div><div class="tx">' + esc(o) + '</div><div class="cnt">' + S.counts[j] + '</div></div>';
      }).join('') + '</div>';
    }
    root.innerHTML =
      '<div class="qs">' +
        '<div class="qtop"><div>' + t('q', S.qi + 1, quiz.questions.length) + '</div></div>' +
        '<div class="qtext long" style="min-height:130px">' + esc(q.q) + '</div>' +
        '<div class="res">' +
          leftBlock +
          '<div class="card" style="overflow:hidden"><h3 class="t">' + (S.teams.length ? t('teamScore') : t('leaders')) + '</h3>' + lbRows(rk, 8) +
            (cfg.mode === 'last' ? '<div class="muted" style="font-size:30px;margin-top:8px">' + t('alive', aliveCount()) + (S.outNow.length ? '<br>💀 ' + t('outN', S.outNow.map(function (x) { return esc(x.name); }).join(', ')) : '') + '</div>' : '') + '</div>' +
        '</div>' +
        '<div class="row" style="justify-content:flex-end"><button class="kb" data-act="next">' + (last ? t('results') : t('next')) + '</button></div>' +
      '</div>';
  }

  function afterResult() {
    if (S.qi + 1 >= quiz.questions.length) { showEnd(); return; }
    if (cfg.mode === 'last' && S.n0 > 1 && aliveCount() <= 1) { showEnd(); return; }
    S.qi++;
    if (S.miniAt.indexOf(S.qi) >= 0 && startMini()) return;
    beginQuestion();
  }

  /* ---------- Режимы: ставка и выбывание ---------- */
  function beginQuestion() {
    if (cfg.mode === 'risk') startStake(); else askQuestion();
  }

  function startStake() {
    S.phase = 'stake'; S.stake = {}; S.sCd = 6;
    allPlayers().forEach(function (p) { p.stake = 0; });
    order.forEach(function (id) {
      var p = P[id];
      if (p.out) { sendTo(id, { s: 'out', alive: aliveCount() }); return; }
      sendTo(id, { s: 'stake', i: S.qi, n: quiz.questions.length, lim: S.sCd, total: p.pts });
    });
    root.innerHTML =
      '<div class="qs intro">' +
        '<div class="muted" style="font-size:44px">' + t('q', S.qi + 1, quiz.questions.length) + '</div>' +
        '<div class="gn">🎲 ' + t('stakeT') + '</div>' +
        '<div class="cd" id="scd">' + S.sCd + '</div><div id="scnt" style="font-size:38px"></div>' +
        '<div class="vs">' + [['sSafe', 'sSafeD'], ['sRisk', 'sRiskD'], ['sAll', 'sAllD']].map(function (x) {
          return '<div class="card" style="min-width:420px"><div style="font-size:48px">' + t(x[0]) + '</div><div class="muted" style="font-size:28px">' + t(x[1]) + '</div></div>';
        }).join('') + '</div>' +
      '</div>';
    updateStake();
    clearInterval(S.timer);
    S.timer = setInterval(function () {
      S.sCd--;
      var el = $id('scd'); if (el) el.textContent = Math.max(0, S.sCd);
      if (S.sCd > 0 && S.sCd <= 3) GK.sfx.tick();
      if (S.sCd <= 0) endStake();
    }, 1000);
  }

  function stakers() { return allPlayers().filter(function (p) { return p.on && !p.out; }); }
  function updateStake() {
    var el = $id('scnt'); if (!el) return;
    var on = stakers();
    el.textContent = t('stakeCnt', on.filter(function (p) { return S.stake[p.id]; }).length, on.length);
  }
  function handleStake(id, v) {
    var p = P[id];
    if (!p || S.phase !== 'stake' || p.out || S.stake[id] || !(v >= 0 && v <= 2)) return;
    p.stake = v; S.stake[id] = 1;
    updateStake();
    var on = stakers();
    if (on.length && on.every(function (x) { return S.stake[x.id]; })) endStake();
  }
  function endStake() {
    if (S.phase !== 'stake') return;
    clearInterval(S.timer);
    askQuestion();
  }

  function eliminate() {
    var act = allPlayers().filter(function (p) { return !p.out && p.askedQ === S.qi; });
    var Q = quiz.questions.length;
    var keep = Math.max(1, Math.ceil(S.n0 * (Q - (S.qi + 1)) / Q));
    if (act.length <= keep) return;
    act.sort(function (a, b) {
      var ta = S.answers[a.id] ? S.answers[a.id].t : 99, tb = S.answers[b.id] ? S.answers[b.id].t : 99;
      return b.pts - a.pts || ta - tb;
    });
    act.slice(keep).forEach(function (p) { p.out = true; p.outRound = S.qi + 1; S.outNow.push(p); });
  }

  /* ---------- Мини-игра ---------- */
  function pickGame() {
    var avail = availableGames();
    if (!avail.length) return null;
    if (!S.bag.length) S.bag = shuffle(avail.map(function (g) { return g.id; }));
    return gameById(S.bag.pop());
  }

  function pickParticipants(max) {
    var us = shuffle(units().filter(function (u) { return u.members.some(function (m) { return m.on && !m.out; }); }));
    if (us.length < 2) return [];
    us.sort(function (a, b) { return (a.ref.plays || 0) - (b.ref.plays || 0); });
    return us.slice(0, max).map(function (u) {
      var ms = shuffle(u.members.filter(function (m) { return m.on && !m.out; }));
      ms.sort(function (a, b) { return a.plays - b.plays; });
      return { unit: u, player: ms[0] };
    });
  }

  function startMini() {
    var g = pickGame(); if (!g) return false;
    var parts = pickParticipants(g.max); if (parts.length < 2) return false;
    var used = {};
    parts.forEach(function (pt) {
      var c = pt.player.color;
      if (used[c]) { for (var i = 0; i < COLORS.length; i++) if (!used[COLORS[i]]) { c = COLORS[i]; break; } }
      used[c] = 1; pt.color = c; pt.dark = GK.darken(c);
      if (pt.unit.ref !== pt.player) pt.unit.ref.plays = (pt.unit.ref.plays || 0) + 1;
      pt.player.plays++;
    });
    S.mini = { game: g, parts: parts };
    S.pad = parts.map(function (pt) { return pt.player.id; });
    S.phase = 'intro'; S.cd = 5; S.label = '';
    GK.sfx.go();
    order.forEach(function (id) {
      var k = S.pad.indexOf(id);
      if (k >= 0) sendTo(id, { s: 'ready', game: g.name, color: parts[k].color });
      else sendTo(id, { s: 'watch', team: teamInfo(P[id]) });
    });
    renderIntro();
    clearInterval(S.timer);
    S.timer = setInterval(function () {
      S.cd--;
      var el = $id('cd'); if (el) el.textContent = S.cd;
      if (S.cd <= 0) { clearInterval(S.timer); launchMini(); }
    }, 1000);
    return true;
  }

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
    if (S.phase !== 'intro') return;
    S.phase = 'mini';
    var g = S.mini.game;
    var list = S.mini.parts.map(function (pt, i) {
      return { slot: i, name: pt.player.name.toUpperCase().slice(0, 10), color: pt.color, dark: pt.dark, acc: pt.player.acc };
    });
    // Rotate the worker across eligible phones. Other players remain controllers.
    var eligible = S.mini.parts.filter(function (pt) { return pt.player.on && pt.player.worker; });
    eligible.sort(function (a, b) { return (a.player.work || 0) - (b.player.work || 0); });
    if (eligible.length && startRemoteMini(list, eligible[0].player)) return;
    launchLocalMini(list);
  }

  function launchLocalMini(list) {
    var g = S.mini.game, ok = false;
    // No stale joystick from a previous round.
    S.pad.forEach(function (id) {
      var p = P[id]; if (!p) return;
      p.inp = null; p.lastN = 0; p.c = { x: 0, y: 0, act: false, press: false };
    });
    try {
      ok = PartyGame.start({
        gameId: g.id, players: list,
        onExit: function () { finishMini(null); },
        onFinish: function (res) { finishMini(res); }
      });
    } catch (e) { ok = false; }
    if (!ok) { finishMini(null); return; }
    setMiniPads(($id('pad-btn-label') || {}).textContent || 'GO');
    S.panelSince = 0;
    S.parts0 = S.mini.parts.length;
  }

  function setMiniPads(label) {
    S.label = label || 'GO';
    S.pad.forEach(function (id, i) { sendTo(id, { s: 'pad', label: S.label, color: S.mini.parts[i].color }); });
  }

  function startRemoteMini(list, p) {
    var layer = $id('game-layer'), img = $id('remote-frame');
    if (!layer || !img || !ws || ws.readyState !== 1) return false;
    var r = S.remote = { id: ++S.remoteSeq, list: list, worker: p.id, since: Date.now(), last: 0, ready: false, paused: false, decoding: false };
    p.work = (p.work || 0) + 1;
    img.removeAttribute('src');
    $id('remote-status').textContent = t('remoteLoading');
    $id('remote-status').style.display = 'block';
    $id('remote-menu').style.display = 'none';
    layer.classList.add('remote'); layer.classList.add('open');
    document.body.classList.add('playing');
    try { if (window.PartyMusic) PartyMusic.play('game:' + S.mini.game.id); } catch (e) { /* ignore */ }
    sendRaw({ t: 'mini_start', id: r.id, worker: p.id, game: S.mini.game.id, ids: S.pad.slice(), players: list });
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
    $id('remote-menu').style.display = 'none';
    try { if (window.PartyMusic) PartyMusic.duck(false); } catch (e) { /* ignore */ }
  }

  function fallbackMini() {
    if (S.phase !== 'mini' || !S.remote) return;
    var list = S.remote.list;
    stopRemoteMini();
    launchLocalMini(list);
  }

  function onRemoteMini(m) {
    var r = S.remote;
    if (S.phase !== 'mini' || !r || m.id !== r.id) return;
    if (m.t === 'mini_lost') return fallbackMini();
    if (m.t === 'mini_ready' && !r.ready) {
      r.ready = true;
      setMiniPads(m.label);
    } else if (m.t === 'mini_frame') {
      r.last = Date.now();
      var img = $id('remote-frame');
      if (r.decoding) return; // drop obsolete frames instead of buffering them
      r.decoding = true;
      img.onload = function () {
        if (S.remote !== r) return;
        r.decoding = false;
        $id('remote-status').style.display = 'none';
      };
      img.onerror = function () { if (S.remote === r) fallbackMini(); };
      img.src = m.frame;
    } else if (m.t === 'mini_done') {
      stopRemoteMini();
      finishMini({ ranking: m.ranking, places: m.places });
    } else if (m.t === 'mini_sound' && PartyGame.playEffect) PartyGame.playEffect(m.sound);
  }

  function pauseRemote(on) {
    var r = S.remote;
    if (!r) return;
    r.paused = on;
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
    if (S.phase !== 'mini') return;
    stopRemoteMini();
    S.phase = 'miniRes';
    var rows = [];
    if (res && res.ranking) {
      res.ranking.forEach(function (idx, k) {
        var pt = S.mini.parts[idx]; if (!pt) return;
        rows.push({ place: res.places[k], name: pt.unit.name, color: pt.unit.color });
      });
    }
    S.miniRes = rows;
    S.pad = [];
    order.forEach(function (id) { sendTo(id, idleMsg(P[id])); });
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
  function pct(p) { return p.asked ? Math.round(100 * p.ok / p.asked) : 0; }
  function avg(p) { return p.ok ? p.tsum / p.ok : 0; }
  function byOk() {
    return allPlayers().filter(function (p) { return p.asked; }).sort(function (a, b) {
      return b.ok - a.ok || (avg(a) || 99) - (avg(b) || 99);
    });
  }
  function byFast() {
    return allPlayers().filter(function (p) { return p.ok > 0; }).sort(function (a, b) {
      return avg(a) - avg(b) || b.ok - a.ok;
    });
  }

  function endMsg(p) {
    var rk = ranked(), u = unitInfo(p, rk);
    var place = u ? u.rank : 0;
    return { s: 'end', ok: p.ok, asked: p.asked, pct: pct(p), pts: p.pts, place: place, u: unitInfo(p, rk), win: cfg.mode === 'last' && S.n0 > 1 && place === 1 };
  }

  function showEnd() {
    S.phase = 'end'; S.endTab = 'res';
    clearInterval(S.timer);
    stopMelody();
    order.forEach(function (id) { sendTo(id, endMsg(P[id])); });
    renderEnd();
    GK.sfx.win();
    // Keep the results screen cheap to display on old TVs. A large static podium is the focus.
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
      var rows = allPlayers().sort(function (a, b) { return b.pts - a.pts; });
      var ok = byOk().slice(0, 3), fast = byFast().slice(0, 3);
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
    allPlayers().sort(function (a, b) { return b.pts - a.pts; }).forEach(function (p) {
      var tm = S.teams[p.team];
      lines.push([q(p.name), q(tm ? tm.name : ''), p.ok, p.asked, pct(p), p.ok ? avg(p).toFixed(2) : '', p.pts].join(','));
    });
    var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'gitak-results.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- New quiz, same room and phone connections ---------- */
  function validQuiz(q) { return q && typeof q.id === 'string' && Array.isArray(q.questions) && q.questions.length; }

  function storeQuizLocation() {
    try {
      if (!guest) sessionStorage.setItem('gitak_quiz', quizId);
      history.replaceState(null, '', '/host?' + (guest ? 'guest' : 'quiz') + '=' + encodeURIComponent(quizId));
    } catch (e) { /* older TV */ }
  }

  function resetMatch() {
    clearInterval(S.timer); stopMelody(); stopRemoteMini();
    if (window.PartyGame && PartyGame.active()) PartyGame.stop();
    S.started = false; S.teams = []; S.qi = 0; S.answers = {}; S.stake = {};
    S.bag = []; S.pad = []; S.mini = null; S.miniRes = null; S.endTab = 'res'; S.outNow = [];
    allPlayers().forEach(function (p) {
      p.pts = p.ok = p.asked = p.tsum = p.plays = p.outRound = p.stake = p.lastN = p.panelN = 0;
      p.askedQ = p.team = -1; p.out = false; p.last = p.inp = null;
      p.c = { x: 0, y: 0, act: false, press: false };
    });
    sendAll({ s: 'lobby', team: null, reset: true });
  }

  function showQuizPicker() {
    resetMatch();
    S.phase = 'pick'; S.picker = null; S.selecting = false;
    root.innerHTML = '<div class="qs intro"><div class="gn">' + t('loading') + '</div></div>';
    sendRaw({ t: 'quiz_list' });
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
    else if (act === 'gt') { if (gameById(id)) { cfg.games[id] = !cfg.games[id]; updateLobby(); } }
    else if (act === 'format') { cfg.teamSize = id === 'teams' ? Math.max(2, cfg.teamSize) : 1; updateLobby(); }
    else if (act === 'mode') { cfg.mode = id; updateLobby(); }
    else if (act === 'replay') playQMelody();
    else if (act === 'start') startGame();
    else if (act === 'skip') endQuestion();
    else if (act === 'next') afterResult();
    else if (act === 'skipg') { clearInterval(S.timer); S.phase = 'mini'; finishMini(null); }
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

  function prepareQuiz(q) {
    quiz = q;
    /* Перемешиваем ответы один раз, сохраняя порядок при переподключении. */
    var bags = {};
    quiz.questions.forEach(function (x) {
      var k = x.o ? x.o.length : 0;
      if (k < 3) return;
      if (!bags[k] || !bags[k].length) { bags[k] = []; for (var i = 0; i < k; i++) bags[k].push(i); shuffle(bags[k]); }
      var target = bags[k].pop();
      var right = x.o[x.c];
      var rest = shuffle(x.o.filter(function (_, i) { return i !== x.c; }));
      rest.splice(target, 0, right);
      x.o = rest; x.c = target;
    });
  }

  function boot() {
    if ((!guest && !token) || !quizId) { location.href = backTo; return; }
    try {
      if (!guest) sessionStorage.setItem('gitak_quiz', quizId);
      var s = JSON.parse(sessionStorage.getItem(roomStore));
      if (s && s.quiz === quizId) sess = s;
    } catch (e) { /* ignore */ }
    root.innerHTML = '<div class="qs intro"><div class="gn">' + t('loading') + '</div></div>';
    if (guest) return connect();
    fetch('/api/quizzes/' + encodeURIComponent(quizId), { headers: { Authorization: 'Bearer ' + token } })
      .then(function (r) { if (r.status === 401) { location.href = '/teacher'; throw 0; } if (!r.ok) throw new Error('x'); return r.json(); })
      .then(function (q) {
        prepareQuiz(q);
        connect();
      })
      .catch(function (e) { if (e !== 0) showError('loadErr'); });
  }
  boot();
})();
