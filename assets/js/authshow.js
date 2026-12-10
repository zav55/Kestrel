/* Right-hand showcase on the auth pages: a live area chart and three quotes. */
(function () {
  'use strict';
  var D = KData, el = document.getElementById('authChart'), tk = document.getElementById('authTicker');
  if (!el) return;
  var c = new KChart(el, { panZoom: false, axes: false, volume: false, interactive: false, grid: false, lastLine: false, type: 'area', rightPad: 2, theme: { bg: 'transparent', line: '#ff8a3d', up: '#ff8a3d', down: '#ff8a3d' } });
  c.setData(D.series('BTCUSD', '1D', 200, D.quote('BTCUSD').last)); c.fit(200);
  var syms = ['BTCUSD', 'SPX', 'NVDA'];
  function draw() {
    tk.innerHTML = syms.map(function (s) {
      var q = D.quote(s);
      return '<div><b>' + D.BY[s].n.split(' /')[0] + '</b><span>' + D.fmt(q.last, s) + '</span><em class="' + (q.chp >= 0 ? 'up' : 'down') + '">' + D.fmtPct(q.chp) + '</em></div>';
    }).join('');
  }
  draw();
  D.onTick(function () { c.updateLast(D.quote('BTCUSD').last); draw(); });
})();
