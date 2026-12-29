/* Gitak: a selected phone runs and renders the existing mini-game engine.
   The TV receives bounded JPEG frames; all phones keep their normal controllers. */
(function () {
  'use strict';
  var job = null, send = null, writable = null;
  // Only render resolution and transport cadence change; physics uses the same world/clock.
  var PROFILES = {
    normal: {width:800,height:450,ms:80,jpeg:0.65,cap:100*1024},
    lite: {width:640,height:360,ms:1000/8,jpeg:0.42,cap:40*1024},
    low: {width:480,height:270,ms:1000/6,jpeg:0.48,cap:40*1024}
  };
  function profile(name) { return PROFILES[name] || PROFILES.normal; }

  function capable() {
    return !!(window.PartyGame && PartyGame.workerPause && document.getElementById('worker-canvas') &&
      window.requestAnimationFrame && window.WebSocket);
  }

  function stop() {
    if (!job) return;
    job = null;
    PartyGame.stop();
    window.PartyNet = null;
  }

  function start(m) {
    stop();
    if (!capable() || document.hidden || !PartyGame.has(m.game)) {
      send({ t: 'mini_failed', id: m.id });
      return;
    }
    var j = job = { id: m.id, ids: m.ids, profile: profile(m.quality), controls: m.ids.map(function (_, i) {
      return { x: 0, y: 0, act: false, press: false, on: m.online[i], input: null, lastN: null, last: 0 };
    }) };
    window.PartyNet = {
      poll: function () {
        var now = Date.now();
        j.controls.forEach(function (c) {
          var a = c.input, fresh = a && now - c.last < 700;
          c.press = !!(fresh && (c.lastN === null ? a.a : a.n !== c.lastN));
          if (a) c.lastN = a.n;
          c.x = fresh ? a.x : 0;
          c.y = fresh ? a.y : 0;
          c.act = !!(fresh && (a.a || c.press));
        });
      },
      ctl: function (slot) {
        var c = j.controls[slot];
        return c && c.on ? c : null;
      },
      vib: function () {}
    };
    try {
      if (!PartyGame.start({
        gameId: m.game, players: m.players,
        worker: {
          interval: function () { return j.profile.ms; },
          size: function () { return j.profile; },
          frame: function (canvas) {
            if (job !== j || !writable()) return;
            // JPEG is understood by old TV browsers. Never enqueue stale frames.
            try {
              var p = j.profile, frame = canvas.toDataURL('image/jpeg', p.jpeg);
              if (frame.length > p.cap) frame = canvas.toDataURL('image/jpeg', 0.32);
              if (frame.length > p.cap) frame = canvas.toDataURL('image/jpeg', 0.22);
              if (frame.length <= p.cap && frame.indexOf('data:image/jpeg;base64,') === 0)
                send({ t: 'mini_frame', id: j.id, frame: frame });
            } catch (e) { send({ t: 'mini_failed', id: j.id }); }
          },
          sound: function (name) { if (job === j) send({ t: 'mini_sound', id: j.id, sound: name }); },
          done: function (result) {
            if (job !== j) return;
            send({ t: 'mini_done', id: j.id, ranking: result.ranking, places: result.places });
            job = null;
            window.PartyNet = null;
          }
        }
      })) throw new Error('Unavailable game');
      send({ t: 'mini_ready', id: j.id, label: PartyGame.actionLabel() || 'GO' });
    } catch (e) {
      stop();
      send({ t: 'mini_failed', id: m.id });
    }
  }

  function receive(m) {
    if (m.t === 'mini_start') { start(m); return true; }
    if (m.t === 'mini_input' || m.t === 'mini_off') {
      if (job && job.id === m.mini) {
        var c = job.controls[job.ids.indexOf(m.id)];
        if (c) {
          c.on = m.t === 'mini_input';
          c.input = c.on ? m : null;
          c.last = Date.now();
          if (!c.on) c.lastN = null;
        }
      }
      return true;
    }
    if (m.t === 'mini_quality') {
      if (job && job.id === m.id) job.profile = profile(m.quality);
      return true;
    }
    if (m.t === 'mini_stop' || m.t === 'mini_pause') {
      if (job && job.id === m.id) {
        if (m.t === 'mini_stop') stop();
        else PartyGame.workerPause(m.paused);
      }
      return true;
    }
    return false;
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && job) {
      send({ t: 'mini_failed', id: job.id });
      stop();
    }
  });
  window.GitakWorker = {
    init: function (sender, canSend) { send = sender; writable = canSend; },
    capable: capable, receive: receive, stop: stop
  };
})();
