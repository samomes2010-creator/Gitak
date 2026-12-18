/* Полный экран: кнопка ⛶ и клавиша F */
(function () {
  var el = document.documentElement;
  var btn = document.getElementById('fs-btn');
  var can = !!(el.requestFullscreen || el.webkitRequestFullscreen);
  if (!can) { if (btn) btn.style.display = 'none'; return; }
  function isFs() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function toggle() {
    try {
      if (isFs()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
      else {
        var r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
        if (r && r.catch) r.catch(function () {});
        try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {}); } catch (e) {}
      }
    } catch (e) {}
  }
  function sync() { if (btn) btn.querySelector('.snd-ico').textContent = isFs() ? '🗗' : '⛶'; }
  if (btn) btn.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'f' || e.key === 'F' || e.key === 'а' || e.key === 'А') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var t = e.target && e.target.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA') return;
      toggle();
    }
  });
})();
