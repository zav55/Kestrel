/* Kestrel Chart: a dependency-free canvas charting engine.
   Candles, hollow candles, OHLC bars, line, area, Heikin Ashi.
   Overlays: SMA, EMA, Bollinger Bands, VWAP. Panes: Volume, RSI, MACD, Stochastic.
   Drawing tools: trend line, ray, horizontal, vertical, rectangle, Fibonacci, measure.
   Pan (drag), zoom (wheel / pinch), price-axis scaling, crosshair, live updates. */
(function (g) {
  'use strict';

  var DEF_THEME = {
    bg: '#0c0f14', grid: 'rgba(148,163,190,0.07)', text: '#8b95a8', textStrong: '#d7dce6',
    axisLine: 'rgba(148,163,190,0.14)', up: '#22b38a', down: '#ef4f5f',
    cross: 'rgba(170,180,200,0.55)', labelBg: '#2a3140', accent: '#ff8a3d',
    volUp: 'rgba(34,179,138,0.28)', volDown: 'rgba(239,79,95,0.28)',
    draw: '#5aa9ff', font: "11px Inter, system-ui, sans-serif"
  };
  var OVERLAY_COLORS = ['#ffb547', '#5aa9ff', '#c38bff', '#4fd1c5', '#ff7aa8'];
  var FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  var FIB_COLORS = ['#8b95a8', '#ef4f5f', '#ffb547', '#22b38a', '#4fd1c5', '#5aa9ff', '#8b95a8'];

  /* ---------------------------------------------------------- indicators */
  function sma(src, n) {
    var out = new Array(src.length), s = 0;
    for (var i = 0; i < src.length; i++) {
      s += src[i];
      if (i >= n) s -= src[i - n];
      out[i] = i >= n - 1 ? s / n : null;
    }
    return out;
  }
  function ema(src, n) {
    var out = new Array(src.length), k = 2 / (n + 1), prev = null;
    for (var i = 0; i < src.length; i++) {
      if (src[i] == null) { out[i] = null; continue; }
      prev = prev == null ? src[i] : src[i] * k + prev * (1 - k);
      out[i] = i >= n - 1 ? prev : null;
    }
    return out;
  }
  function stdev(src, n, mean) {
    var out = new Array(src.length);
    for (var i = 0; i < src.length; i++) {
      if (mean[i] == null) { out[i] = null; continue; }
      var s = 0;
      for (var j = i - n + 1; j <= i; j++) s += (src[j] - mean[i]) * (src[j] - mean[i]);
      out[i] = Math.sqrt(s / n);
    }
    return out;
  }
  function rsi(c, n) {
    var out = new Array(c.length), ag = 0, al = 0;
    out[0] = null;
    for (var i = 1; i < c.length; i++) {
      var d = c[i] - c[i - 1], gn = d > 0 ? d : 0, ls = d < 0 ? -d : 0;
      if (i <= n) { ag += gn / n; al += ls / n; out[i] = i === n ? 100 - 100 / (1 + ag / (al || 1e-9)) : null; }
      else { ag = (ag * (n - 1) + gn) / n; al = (al * (n - 1) + ls) / n; out[i] = 100 - 100 / (1 + ag / (al || 1e-9)); }
    }
    return out;
  }
  function macd(c, f, s, sig) {
    var ef = ema(c, f), es = ema(c, s);
    var line = c.map(function (_, i) { return ef[i] != null && es[i] != null ? ef[i] - es[i] : null; });
    var first = line.findIndex(function (v) { return v != null; });
    var sigLine = new Array(c.length).fill(null);
    if (first >= 0) {
      var e = ema(line.slice(first), sig);
      for (var i = 0; i < e.length; i++) sigLine[first + i] = e[i];
    }
    var hist = line.map(function (v, i) { return v != null && sigLine[i] != null ? v - sigLine[i] : null; });
    return { line: line, signal: sigLine, hist: hist };
  }
  function stoch(d, n, sm) {
    var k = d.map(function (b, i) {
      if (i < n - 1) return null;
      var hi = -Infinity, lo = Infinity;
      for (var j = i - n + 1; j <= i; j++) { if (d[j].h > hi) hi = d[j].h; if (d[j].l < lo) lo = d[j].l; }
      return hi === lo ? 50 : (b.c - lo) / (hi - lo) * 100;
    });
    var kk = smaNull(k, sm), dd = smaNull(kk, sm);
    return { k: kk, d: dd };
  }
  function smaNull(src, n) {
    var out = new Array(src.length);
    for (var i = 0; i < src.length; i++) {
      var s = 0, ok = true;
      for (var j = i - n + 1; j <= i; j++) { if (j < 0 || src[j] == null) { ok = false; break; } s += src[j]; }
      out[i] = ok ? s / n : null;
    }
    return out;
  }
  function vwap(d) {
    var pv = 0, vv = 0;
    return d.map(function (b) { var tp = (b.h + b.l + b.c) / 3; pv += tp * b.v; vv += b.v; return pv / vv; });
  }
  function heikin(d) {
    var out = [], po, pc;
    d.forEach(function (b, i) {
      var c = (b.o + b.h + b.l + b.c) / 4;
      var o = i ? (po + pc) / 2 : (b.o + b.c) / 2;
      out.push({ t: b.t, o: o, h: Math.max(b.h, o, c), l: Math.min(b.l, o, c), c: c, v: b.v });
      po = o; pc = c;
    });
    return out;
  }

  function niceStep(range, target) {
    var raw = range / Math.max(1, target);
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var n = raw / mag;
    var s = n < 1.5 ? 1 : n < 2.25 ? 2 : n < 3.5 ? 2.5 : n < 7.5 ? 5 : 10;
    return s * mag;
  }
  function decimalsFor(p) { return p >= 10 ? 2 : p >= 1 ? 4 : 5; }
  function fmtP(p, dec) { return p.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function distSeg(px, py, x1, y1, x2, y2, ray) {
    var dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
    var t = L ? ((px - x1) * dx + (py - y1) * dy) / L : 0;
    t = ray ? Math.max(0, t) : Math.max(0, Math.min(1, t));
    var cx = x1 + t * dx, cy = y1 + t * dy;
    return Math.hypot(px - cx, py - cy);
  }

  /* ---------------------------------------------------------------- chart */
  function KChart(el, opts) {
    opts = opts || {};
    this.el = el;
    this.theme = Object.assign({}, DEF_THEME, opts.theme || {});
    this.type = opts.type || 'candles';
    this.axes = opts.axes !== false;
    this.showVolume = opts.volume !== false;
    this.interactive = opts.interactive !== false;
    this.panZoom = opts.panZoom !== false;
    this.showLastLine = opts.lastLine !== false;
    this.grid = opts.grid !== false;
    this.overlays = opts.overlays || [];
    this.panes = opts.panes || [];
    this.drawings = [];
    this.lines = [];
    this.markers = [];
    this.tool = 'cursor';
    this.magnet = false;
    this.selected = null;
    this.reveal = null;
    this.barW = opts.barW || 8;
    this.rightPad = opts.rightPad != null ? opts.rightPad : 6;
    this.right = 0;
    this.yAuto = true; this.yScale = 1; this.yShift = 0;
    this.cross = null;
    this.onCrosshair = opts.onCrosshair || null;
    this.onDrawingsChange = opts.onDrawingsChange || null;
    this.onToolDone = opts.onToolDone || null;
    this.onDraw = opts.onDraw || null;
    this.priceAxisW = this.axes ? 68 : 0;
    this.timeAxisH = this.axes ? 26 : 0;
    this.data = []; this.view = [];

    var c = this.canvas = document.createElement('canvas');
    c.style.display = 'block'; c.style.width = '100%'; c.style.height = '100%';
    c.style.touchAction = this.panZoom ? 'none' : 'pan-y';
    el.appendChild(c);
    this.ctx = c.getContext('2d');
    var self = this;
    this._ro = new ResizeObserver(function () { self.resize(); });
    this._ro.observe(el);
    this.resize();
    if (this.interactive) this._bind();
  }

  var P = KChart.prototype;

  P.resize = function () {
    var r = this.el.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(10, r.width); this.h = Math.max(10, r.height);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.dpr = dpr;
    this.invalidate();
  };

  P.setData = function (bars, opts) {
    opts = opts || {};
    this.data = bars.slice();
    this.step = bars.length > 1 ? bars[1].t - bars[0].t : 60;
    this.dec = opts.decimals != null ? opts.decimals : decimalsFor(bars.length ? bars[bars.length - 1].c : 1);
    if (!opts.keepView) { this.right = this.data.length - 1 + this.rightPad; this.yAuto = true; this.yScale = 1; this.yShift = 0; }
    this._compute();
    this.invalidate();
  };

  P.updateLast = function (price, vol) {
    var b = this.data[this.data.length - 1];
    if (!b) return;
    b.c = price; if (price > b.h) b.h = price; if (price < b.l) b.l = price;
    if (vol) b.v += vol;
    this._compute();
    this.invalidate();
  };

  P.pushBar = function (bar) {
    var atEnd = this.right >= this.data.length - 1;
    this.data.push(bar);
    if (atEnd) this.right += 1;
    this._compute();
    this.invalidate();
  };

  P.setType = function (t) { this.type = t; this._compute(); this.invalidate(); };
  P.setOverlays = function (o) { this.overlays = o; this._compute(); this.invalidate(); };
  P.setPanes = function (p) { this.panes = p; this._compute(); this.invalidate(); };
  P.setTool = function (t) { this.tool = t; this.pending = null; this.canvas.style.cursor = t === 'cursor' ? 'default' : 'crosshair'; this.invalidate(); };
  P.setLines = function (l) { this.lines = l || []; this.invalidate(); };
  P.setMarkers = function (m) { this.markers = m || []; this.invalidate(); };
  P.setDrawings = function (d) { this.drawings = d || []; this.selected = null; this.invalidate(); };
  P.setReveal = function (n) { this.reveal = n; this.invalidate(); };
  P.fit = function (n) {
    n = n || this.data.length;
    var plotW = this.w - this.priceAxisW;
    this.barW = Math.max(1.2, plotW / (n + this.rightPad));
    this.right = this.data.length - 1 + this.rightPad;
    this.invalidate();
  };
  P.zoom = function (f) {
    var plotW = this.w - this.priceAxisW;
    this._zoomAt(plotW * 0.8, f);
  };
  P.reset = function () {
    this.barW = 8; this.right = this.data.length - 1 + this.rightPad;
    this.yAuto = true; this.yScale = 1; this.yShift = 0; this.invalidate();
  };
  P.deleteSelected = function () {
    if (this.selected == null) return false;
    this.drawings.splice(this.selected, 1);
    this.selected = null; this._drawChanged(); this.invalidate();
    return true;
  };
  P.clearDrawings = function () { this.drawings = []; this.selected = null; this._drawChanged(); this.invalidate(); };
  P.snapshot = function () { this._render(true); return this.canvas.toDataURL('image/png'); };
  P.destroy = function () { this._ro.disconnect(); this.canvas.remove(); this._dead = true; };

  P._drawChanged = function () { if (this.onDrawingsChange) this.onDrawingsChange(this.drawings); };

  P._compute = function () {
    var d = this.type === 'heikin' ? heikin(this.data) : this.data;
    this.view = d;
    var closes = this.data.map(function (b) { return b.c; });
    var self = this;
    this.ov = this.overlays.map(function (o, i) {
      var color = o.color || OVERLAY_COLORS[i % OVERLAY_COLORS.length];
      if (o.type === 'sma') return { o: o, color: color, lines: [sma(closes, o.n)] };
      if (o.type === 'ema') return { o: o, color: color, lines: [ema(closes, o.n)] };
      if (o.type === 'vwap') return { o: o, color: color, lines: [vwap(self.data)] };
      if (o.type === 'bb') {
        var m = sma(closes, o.n || 20), sd = stdev(closes, o.n || 20, m), k = o.k || 2;
        return { o: o, color: color, band: true, lines: [m,
          m.map(function (v, j) { return v == null ? null : v + k * sd[j]; }),
          m.map(function (v, j) { return v == null ? null : v - k * sd[j]; })] };
      }
      return { o: o, color: color, lines: [] };
    });
    this.pv = this.panes.map(function (p) {
      if (p.type === 'rsi') return { p: p, rsi: rsi(closes, p.n || 14) };
      if (p.type === 'macd') return { p: p, m: macd(closes, 12, 26, 9) };
      if (p.type === 'stoch') return { p: p, s: stoch(self.data, 14, 3) };
      return { p: p };
    });
  };

  P.invalidate = function () {
    if (this._raf || this._dead) return;
    var self = this;
    this._raf = requestAnimationFrame(function () { self._raf = 0; self._render(); });
  };

  /* geometry */
  P._layout = function () {
    var plotW = this.w - this.priceAxisW;
    var totalH = this.h - this.timeAxisH;
    var paneH = this.panes.length ? Math.min(totalH * 0.22, 150) : 0;
    var mainH = totalH - paneH * this.panes.length;
    this.L = { plotW: plotW, mainH: mainH, paneH: paneH, totalH: totalH };
    return this.L;
  };
  P.xOf = function (i) { return this.L.plotW - (this.right - i) * this.barW; };
  P.iOf = function (x) { return this.right - (this.L.plotW - x) / this.barW; };
  P.yOf = function (p) { return this.L.mainH - 8 - (p - this.ymin) / (this.ymax - this.ymin) * (this.L.mainH - 24); };
  P.pOf = function (y) { return this.ymin + (this.L.mainH - 8 - y) / (this.L.mainH - 24) * (this.ymax - this.ymin); };
  P.tOf = function (i) {
    var d = this.data, n = d.length;
    if (!n) return 0;
    var k = Math.floor(i);
    if (k < 0) return d[0].t + i * this.step;
    if (k >= n - 1) return d[n - 1].t + (i - (n - 1)) * this.step;
    return d[k].t + (i - k) * (d[k + 1].t - d[k].t);
  };
  P.iOfT = function (t) {
    var d = this.data, n = d.length;
    if (!n) return 0;
    if (t <= d[0].t) return (t - d[0].t) / this.step;
    if (t >= d[n - 1].t) return n - 1 + (t - d[n - 1].t) / this.step;
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (d[mid].t <= t) lo = mid; else hi = mid; }
    return lo + (t - d[lo].t) / (d[hi].t - d[lo].t);
  };

  P._visible = function () {
    var n = this.reveal != null ? Math.min(this.reveal, this.view.length) : this.view.length;
    var a = Math.max(0, Math.floor(this.iOf(0)) - 1);
    var b = Math.min(n - 1, Math.ceil(this.right) + 1);
    return { a: a, b: b, n: n };
  };

  P._render = function () {
    if (this._dead) return;
    var ctx = this.ctx, T = this.theme, L = this._layout();
    var w = this.w, h = this.h;
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    if (T.bg !== 'transparent') { ctx.fillStyle = T.bg; ctx.fillRect(0, 0, w, h); }
    var d = this.view;
    if (!d.length) { ctx.restore(); return; }
    var vis = this._visible();
    var a = vis.a, b = vis.b;

    // y range
    var lo = Infinity, hi = -Infinity;
    for (var i = a; i <= b; i++) {
      if (!d[i]) continue;
      if (this.type === 'line' || this.type === 'area') { lo = Math.min(lo, d[i].c); hi = Math.max(hi, d[i].c); }
      else { lo = Math.min(lo, d[i].l); hi = Math.max(hi, d[i].h); }
    }
    var self = this;
    this.ov.forEach(function (o) {
      if (!o.band) return;
      for (var i = a; i <= b; i++) {
        if (o.lines[1][i] != null) { hi = Math.max(hi, o.lines[1][i]); lo = Math.min(lo, o.lines[2][i]); }
      }
    });
    if (!isFinite(lo)) { lo = 0; hi = 1; }
    if (hi === lo) { hi += 1; lo -= 1; }
    var mid = (hi + lo) / 2, half = (hi - lo) / 2 * 1.08;
    if (this.yFixed) { this.ymin = this.yFixed[0]; this.ymax = this.yFixed[1]; }
    else if (this.yAuto) { this.ymin = mid - half; this.ymax = mid + half; }
    else { half *= this.yScale; mid += this.yShift; this.ymin = mid - half; this.ymax = mid + half; }
    this.yAutoRange = [lo, hi];

    // grid + price axis ticks
    var stepP = niceStep(this.ymax - this.ymin, L.mainH / 44);
    var dec = this.dec;
    ctx.font = T.font; ctx.textBaseline = 'middle';
    var ticks = [];
    for (var p = Math.ceil(this.ymin / stepP) * stepP; p <= this.ymax; p += stepP) ticks.push(p);
    if (this.grid) {
      ctx.strokeStyle = T.grid; ctx.lineWidth = 1; ctx.beginPath();
      ticks.forEach(function (p) { var y = Math.round(self.yOf(p)) + 0.5; ctx.moveTo(0, y); ctx.lineTo(L.plotW, y); });
      ctx.stroke();
    }

    // time ticks
    var tticks = this._timeTicks(a, b);
    if (this.grid) {
      ctx.strokeStyle = T.grid; ctx.beginPath();
      tticks.forEach(function (tk) { var x = Math.round(self.xOf(tk.i)) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, L.totalH); });
      ctx.stroke();
    }

    // clip plot
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, L.plotW, L.mainH); ctx.clip();

    // volume
    if (this.showVolume) {
      var vmax = 0;
      for (i = a; i <= (this.reveal != null ? this.data.length - 1 : b); i++) if (this.data[i]) vmax = Math.max(vmax, this.data[i].v);
      var vh = L.mainH * 0.18;
      var bw = Math.max(1, this.barW * 0.72);
      for (i = a; i <= b; i++) {
        var bar = this.data[i]; if (!bar) continue;
        var vy = bar.v / vmax * vh;
        ctx.fillStyle = bar.c >= bar.o ? T.volUp : T.volDown;
        ctx.fillRect(this.xOf(i) - bw / 2, L.mainH - vy, bw, vy);
      }
    }

    // bollinger fill under price
    this.ov.forEach(function (o) {
      if (!o.band) return;
      ctx.beginPath();
      var started = false;
      for (var i = a; i <= Math.min(b, vis.n - 1); i++) { var v = o.lines[1][i]; if (v == null) continue; var x = self.xOf(i), y = self.yOf(v); if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y); }
      for (i = Math.min(b, vis.n - 1); i >= a; i--) { v = o.lines[2][i]; if (v == null) continue; ctx.lineTo(self.xOf(i), self.yOf(v)); }
      ctx.closePath();
      ctx.fillStyle = hexA(o.color, 0.07); ctx.fill();
    });

    this._series(a, b, vis.n);

    // overlays
    this.ov.forEach(function (o) {
      o.lines.forEach(function (line, li) {
        ctx.beginPath(); ctx.lineWidth = o.band && li ? 1 : 1.5;
        ctx.strokeStyle = o.band && li ? hexA(o.color, 0.6) : o.color;
        var started = false;
        for (var i = a; i <= Math.min(b, vis.n - 1); i++) {
          var v = line[i]; if (v == null) { started = false; continue; }
          var x = self.xOf(i), y = self.yOf(v);
          if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
    });

    // markers
    this.markers.forEach(function (m) {
      var i = self.iOfT(m.t), x = self.xOf(i), y = self.yOf(m.price);
      var buy = m.side === 'buy';
      ctx.fillStyle = buy ? T.up : T.down;
      ctx.beginPath();
      var yy = buy ? y + 14 : y - 14;
      ctx.moveTo(x, buy ? y + 4 : y - 4);
      ctx.lineTo(x - 6, yy); ctx.lineTo(x + 6, yy); ctx.closePath(); ctx.fill();
      if (m.label) { ctx.fillStyle = T.textStrong; ctx.textAlign = 'center'; ctx.fillText(m.label, x, buy ? yy + 10 : yy - 10); }
    });

    // horizontal external lines (alerts, positions)
    this.lines.forEach(function (ln) {
      var y = Math.round(self.yOf(ln.price)) + 0.5;
      ctx.strokeStyle = ln.color || T.accent; ctx.lineWidth = 1;
      ctx.setLineDash(ln.dash || [6, 4]);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(L.plotW, y); ctx.stroke(); ctx.setLineDash([]);
      if (ln.label) {
        ctx.font = T.font; var tw = ctx.measureText(ln.label).width + 12;
        ctx.fillStyle = ln.color || T.accent; roundRect(ctx, 8, y - 9, tw, 18, 3); ctx.fill();
        ctx.fillStyle = '#0c0f14'; ctx.textAlign = 'left'; ctx.fillText(ln.label, 14, y);
      }
    });

    this._drawings();
    if (this.onDraw) this.onDraw(ctx, this);
    ctx.restore();

    // panes
    var top = L.mainH;
    for (var pi = 0; pi < this.pv.length; pi++) { this._pane(this.pv[pi], top, L.paneH, a, b, vis.n); top += L.paneH; }

    // axes
    if (this.axes) {
      ctx.fillStyle = T.bg === 'transparent' ? 'rgba(0,0,0,0)' : T.bg;
      ctx.fillRect(L.plotW, 0, this.priceAxisW, h);
      ctx.fillRect(0, L.totalH, w, this.timeAxisH);
      ctx.strokeStyle = T.axisLine; ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(L.plotW + 0.5, 0); ctx.lineTo(L.plotW + 0.5, L.totalH);
      ctx.moveTo(0, L.totalH + 0.5); ctx.lineTo(w, L.totalH + 0.5);
      for (var k = 1; k <= this.pv.length; k++) { var py = Math.round(L.mainH + L.paneH * (k - 1)) + 0.5; ctx.moveTo(0, py); ctx.lineTo(w, py); }
      ctx.stroke();
      ctx.fillStyle = T.text; ctx.textAlign = 'left'; ctx.font = T.font;
      var lastY = vis.n ? this.yOf(this.data[vis.n - 1].c) : -99;
      ticks.forEach(function (p) { var y = self.yOf(p); if (y > 8 && y < L.mainH - 6 && Math.abs(y - lastY) > 14) ctx.fillText(fmtP(p, dec), L.plotW + 8, y); });
      ctx.textAlign = 'center';
      tticks.forEach(function (tk) { var x = self.xOf(tk.i); if (x > 20 && x < L.plotW - 20) { ctx.fillStyle = tk.major ? T.textStrong : T.text; ctx.fillText(tk.label, x, L.totalH + 13); } });
    }

    // last price
    if (this.showLastLine && vis.n) {
      var last = this.data[vis.n - 1];
      var ly = Math.round(this.yOf(last.c)) + 0.5;
      var col = last.c >= last.o ? T.up : T.down;
      if (ly > 0 && ly < L.mainH) {
        ctx.strokeStyle = col; ctx.setLineDash([2, 3]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(L.plotW, ly); ctx.stroke(); ctx.setLineDash([]);
        if (this.axes) this._axisLabel(ly, fmtP(last.c, dec), col, '#fff');
      }
    }
    this.lines.forEach(function (ln) {
      var y = Math.round(self.yOf(ln.price)) + 0.5;
      if (self.axes && y > 0 && y < L.mainH) self._axisLabel(y, fmtP(ln.price, dec), ln.color || T.accent, '#0c0f14');
    });

    // crosshair
    if (this.cross && this.interactive) {
      var cx = this.cross.x, cy = this.cross.y;
      if (cx < L.plotW && cy < L.totalH) {
        var ci = Math.round(this.iOf(cx));
        var sx = Math.round(this.xOf(ci)) + 0.5;
        if (this.magnet && d[ci] && cy < L.mainH) {
          var cand = [d[ci].o, d[ci].h, d[ci].l, d[ci].c], best = cand[0];
          cand.forEach(function (v) { if (Math.abs(self.yOf(v) - cy) < Math.abs(self.yOf(best) - cy)) best = v; });
          cy = this.yOf(best);
        }
        var syy = Math.round(cy) + 0.5;
        ctx.strokeStyle = T.cross; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, L.totalH); ctx.moveTo(0, syy); ctx.lineTo(L.plotW, syy); ctx.stroke();
        ctx.setLineDash([]);
        if (this.axes) {
          if (cy < L.mainH) this._axisLabel(syy, fmtP(this.pOf(cy), dec), T.labelBg, '#e6e9ef');
          var tl = this._fmtTimeFull(this.tOf(ci));
          ctx.font = T.font; var tw = ctx.measureText(tl).width + 14;
          ctx.fillStyle = T.labelBg; roundRect(ctx, sx - tw / 2, L.totalH + 2, tw, this.timeAxisH - 4, 3); ctx.fill();
          ctx.fillStyle = '#e6e9ef'; ctx.textAlign = 'center'; ctx.fillText(tl, sx, L.totalH + 13);
        }
      }
    }
    ctx.restore();
  };

  P._axisLabel = function (y, text, bg, fg) {
    var ctx = this.ctx, L = this.L;
    ctx.font = this.theme.font;
    ctx.fillStyle = bg; roundRect(ctx, L.plotW + 1, y - 9, this.priceAxisW - 2, 18, 3); ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, L.plotW + 8, y);
  };

  P._series = function (a, b, n) {
    var ctx = this.ctx, T = this.theme, d = this.view, self = this;
    var bw = Math.max(1, Math.min(this.barW * 0.72, this.barW - 1));
    var lastI = Math.min(b, n - 1);
    if (this.type === 'line' || this.type === 'area') {
      ctx.beginPath();
      for (var i = a; i <= lastI; i++) { var x = this.xOf(i), y = this.yOf(d[i].c); if (i === a) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      var col = this.theme.line || T.draw;
      if (this.type === 'area') {
        ctx.save();
        ctx.lineTo(this.xOf(lastI), this.L.mainH); ctx.lineTo(this.xOf(a), this.L.mainH); ctx.closePath();
        var gr = ctx.createLinearGradient(0, 0, 0, this.L.mainH);
        gr.addColorStop(0, hexA(col, 0.32)); gr.addColorStop(1, hexA(col, 0));
        ctx.fillStyle = gr; ctx.fill(); ctx.restore();
        ctx.beginPath();
        for (i = a; i <= lastI; i++) { x = this.xOf(i); y = this.yOf(d[i].c); if (i === a) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      }
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      return;
    }
    // wicks batched by colour for speed
    ['up', 'down'].forEach(function (side) {
      ctx.strokeStyle = T[side]; ctx.lineWidth = Math.max(1, Math.min(2, self.barW / 8));
      ctx.beginPath();
      for (var i = a; i <= lastI; i++) {
        var bar = d[i], up = bar.c >= bar.o;
        if ((side === 'up') !== up) continue;
        var x = Math.round(self.xOf(i)) + 0.5;
        if (self.type === 'bars') {
          ctx.moveTo(x, self.yOf(bar.h)); ctx.lineTo(x, self.yOf(bar.l));
          ctx.moveTo(x - bw / 2, self.yOf(bar.o)); ctx.lineTo(x, self.yOf(bar.o));
          ctx.moveTo(x, self.yOf(bar.c)); ctx.lineTo(x + bw / 2, self.yOf(bar.c));
        } else {
          ctx.moveTo(x, self.yOf(bar.h)); ctx.lineTo(x, self.yOf(Math.max(bar.o, bar.c)));
          ctx.moveTo(x, self.yOf(Math.min(bar.o, bar.c))); ctx.lineTo(x, self.yOf(bar.l));
        }
      }
      ctx.stroke();
      if (self.type === 'bars') return;
      for (i = a; i <= lastI; i++) {
        bar = d[i]; up = bar.c >= bar.o;
        if ((side === 'up') !== up) continue;
        var x0 = self.xOf(i) - bw / 2;
        var y1 = self.yOf(Math.max(bar.o, bar.c)), y2 = self.yOf(Math.min(bar.o, bar.c));
        var hh = Math.max(1, y2 - y1);
        if (self.type === 'hollow' && up) { ctx.strokeRect(Math.round(x0) + 0.5, Math.round(y1) + 0.5, Math.max(1, Math.round(bw) - 1), Math.max(1, Math.round(hh))); }
        else { ctx.fillStyle = T[side]; ctx.fillRect(Math.round(x0), Math.round(y1), Math.max(1, Math.round(bw)), Math.max(1, Math.round(hh))); }
      }
    });
  };

  P._pane = function (pv, top, H, a, b, n) {
    var ctx = this.ctx, T = this.theme, self = this, L = this.L;
    var lastI = Math.min(b, n - 1);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, top, L.plotW + this.priceAxisW, H); ctx.clip();
    var lo, hi, series = [];
    if (pv.p.type === 'rsi') { lo = 0; hi = 100; series = [{ v: pv.rsi, c: '#c38bff' }]; }
    else if (pv.p.type === 'stoch') { lo = 0; hi = 100; series = [{ v: pv.s.k, c: '#5aa9ff' }, { v: pv.s.d, c: '#ffb547' }]; }
    else if (pv.p.type === 'macd') {
      lo = Infinity; hi = -Infinity;
      for (var i = a; i <= lastI; i++) {
        [pv.m.line[i], pv.m.signal[i], pv.m.hist[i]].forEach(function (v) { if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } });
      }
      if (!isFinite(lo)) { lo = -1; hi = 1; }
      var mm = Math.max(Math.abs(lo), Math.abs(hi)) * 1.1; lo = -mm; hi = mm;
      series = [{ v: pv.m.line, c: '#5aa9ff' }, { v: pv.m.signal, c: '#ffb547' }];
    }
    var yOf = function (v) { return top + 6 + (hi - v) / (hi - lo) * (H - 12); };
    if (pv.p.type === 'rsi' || pv.p.type === 'stoch') {
      var y70 = yOf(pv.p.type === 'rsi' ? 70 : 80), y30 = yOf(pv.p.type === 'rsi' ? 30 : 20);
      ctx.fillStyle = 'rgba(195,139,255,0.06)'; ctx.fillRect(0, y70, L.plotW, y30 - y70);
      ctx.strokeStyle = 'rgba(148,163,190,0.25)'; ctx.setLineDash([3, 3]); ctx.beginPath();
      ctx.moveTo(0, y70); ctx.lineTo(L.plotW, y70); ctx.moveTo(0, y30); ctx.lineTo(L.plotW, y30); ctx.stroke(); ctx.setLineDash([]);
    }
    if (pv.p.type === 'macd') {
      var bw = Math.max(1, this.barW * 0.6), z = yOf(0);
      for (i = a; i <= lastI; i++) {
        var hv = pv.m.hist[i]; if (hv == null) continue;
        var prev = pv.m.hist[i - 1];
        ctx.fillStyle = hv >= 0 ? (prev != null && hv < prev ? 'rgba(34,179,138,0.45)' : T.up) : (prev != null && hv > prev ? 'rgba(239,79,95,0.45)' : T.down);
        var yy = yOf(hv); ctx.fillRect(this.xOf(i) - bw / 2, Math.min(yy, z), bw, Math.abs(yy - z) || 1);
      }
    }
    series.forEach(function (s) {
      ctx.beginPath(); ctx.strokeStyle = s.c; ctx.lineWidth = 1.4; var st = false;
      for (var i = a; i <= lastI; i++) { var v = s.v[i]; if (v == null) { st = false; continue; } var x = self.xOf(i), y = yOf(v); if (!st) { ctx.moveTo(x, y); st = true; } else ctx.lineTo(x, y); }
      ctx.stroke();
    });
    // label + axis
    ctx.font = T.font; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    var lastVal = series[0] && series[0].v[lastI];
    var name = pv.p.type === 'rsi' ? 'RSI 14' : pv.p.type === 'macd' ? 'MACD 12 26 9' : 'Stoch 14 3 3';
    ctx.fillStyle = T.text; ctx.fillText(name, 8, top + 12);
    if (lastVal != null) { ctx.fillStyle = series[0].c; ctx.fillText(lastVal.toFixed(2), 8 + ctx.measureText(name).width + 10, top + 12); }
    if (this.axes) {
      ctx.fillStyle = T.text;
      var marks = pv.p.type === 'macd' ? [hi * 0.6, 0, lo * 0.6] : pv.p.type === 'rsi' ? [70, 30] : [80, 20];
      marks.forEach(function (m) { ctx.fillText(Math.abs(m) < 1 && m !== 0 ? m.toFixed(3) : m.toFixed(m === 0 ? 0 : 2), L.plotW + 8, yOf(m)); });
    }
    ctx.restore();
  };

  P._timeTicks = function (a, b) {
    var out = [], d = this.data, step = this.step || 60;
    var minPx = 90, every = 1;
    var opts = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256];
    for (var k = 0; k < opts.length; k++) { if (opts[k] * this.barW >= minPx) { every = opts[k]; break; } every = opts[k]; }
    var startI = Math.floor(this.iOf(0)), endI = Math.ceil(this.right);
    for (var i = startI; i <= endI; i++) {
      var t = this.tOf(i);
      var slot = Math.round(t / step);
      if (slot % every !== 0) continue;
      var dt = new Date(t * 1000), prev = new Date(this.tOf(i - every) * 1000);
      var label, major = false;
      if (step < 86400) {
        if (dt.getDate() !== prev.getDate()) { label = dt.getDate() + ' ' + MON[dt.getMonth()]; major = true; }
        else label = pad(dt.getHours()) + ':' + pad(dt.getMinutes());
      } else {
        if (dt.getFullYear() !== prev.getFullYear()) { label = '' + dt.getFullYear(); major = true; }
        else if (dt.getMonth() !== prev.getMonth()) { label = MON[dt.getMonth()]; major = true; }
        else label = '' + dt.getDate();
      }
      out.push({ i: i, label: label, major: major });
    }
    return out;
  };
  P._fmtTimeFull = function (t) {
    var d = new Date(t * 1000);
    var s = d.getDate() + ' ' + MON[d.getMonth()] + " '" + String(d.getFullYear()).slice(2);
    if (this.step < 86400) s += '  ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    return s;
  };

  /* -------------------------------------------------------------- drawings */
  P._pt = function (p) { return { x: this.xOf(this.iOfT(p.t)), y: this.yOf(p.p) }; };

  P._drawings = function () {
    var ctx = this.ctx, self = this, T = this.theme, L = this.L;
    var all = this.drawings.slice();
    if (this.pending && this.pending.b) all.push(this.pending);
    all.forEach(function (dr, idx) {
      var sel = idx === self.selected;
      var col = dr.color || T.draw;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = sel ? 2 : 1.5;
      var A = self._pt(dr.a), B = dr.b ? self._pt(dr.b) : A;
      ctx.beginPath();
      if (dr.type === 'trend' || dr.type === 'ray' || dr.type === 'measure') {
        var ex = B.x, ey = B.y;
        if (dr.type === 'ray' && (B.x !== A.x || B.y !== A.y)) {
          var k = (L.plotW * 3) / (Math.hypot(B.x - A.x, B.y - A.y) || 1);
          ex = A.x + (B.x - A.x) * k; ey = A.y + (B.y - A.y) * k;
        }
        if (dr.type === 'measure') {
          var up = dr.b.p >= dr.a.p;
          ctx.fillStyle = up ? 'rgba(34,179,138,0.16)' : 'rgba(239,79,95,0.16)';
          ctx.fillRect(Math.min(A.x, B.x), Math.min(A.y, B.y), Math.abs(B.x - A.x), Math.abs(B.y - A.y));
          ctx.strokeStyle = up ? T.up : T.down;
          var chg = dr.b.p - dr.a.p, pct = chg / dr.a.p * 100;
          var bars = Math.round(self.iOfT(dr.b.t) - self.iOfT(dr.a.t));
          var txt = (chg >= 0 ? '+' : '') + fmtP(chg, self.dec) + ' (' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%)  ' + bars + ' bars';
          ctx.font = T.font; var tw = ctx.measureText(txt).width + 14;
          var lx = (A.x + B.x) / 2 - tw / 2, ly = up ? Math.min(A.y, B.y) - 26 : Math.max(A.y, B.y) + 6;
          ctx.fillStyle = up ? T.up : T.down; roundRect(ctx, lx, ly, tw, 20, 4); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, lx + 7, ly + 10);
          ctx.beginPath();
        }
        ctx.moveTo(A.x, A.y); ctx.lineTo(ex, ey); ctx.stroke();
      } else if (dr.type === 'hline') {
        ctx.moveTo(0, A.y); ctx.lineTo(L.plotW, A.y); ctx.stroke();
        ctx.font = T.font; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
        ctx.fillText(fmtP(dr.a.p, self.dec), L.plotW - 6, A.y - 3);
      } else if (dr.type === 'vline') {
        ctx.moveTo(A.x, 0); ctx.lineTo(A.x, L.mainH); ctx.stroke();
      } else if (dr.type === 'rect') {
        ctx.fillStyle = hexA(col, 0.12);
        ctx.fillRect(Math.min(A.x, B.x), Math.min(A.y, B.y), Math.abs(B.x - A.x), Math.abs(B.y - A.y));
        ctx.strokeRect(Math.min(A.x, B.x), Math.min(A.y, B.y), Math.abs(B.x - A.x), Math.abs(B.y - A.y));
      } else if (dr.type === 'fib') {
        var x1 = Math.min(A.x, B.x), x2 = Math.max(A.x, B.x, x1 + 40);
        ctx.font = T.font; ctx.textBaseline = 'bottom'; ctx.textAlign = 'left';
        FIB.forEach(function (f, fi) {
          var pp = dr.b.p + (dr.a.p - dr.b.p) * f;
          var y = self.yOf(pp);
          if (fi < FIB.length - 1) {
            var y2 = self.yOf(dr.b.p + (dr.a.p - dr.b.p) * FIB[fi + 1]);
            ctx.fillStyle = hexA(FIB_COLORS[fi], 0.08); ctx.fillRect(x1, Math.min(y, y2), x2 - x1, Math.abs(y2 - y));
          }
          ctx.strokeStyle = FIB_COLORS[fi]; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
          ctx.fillStyle = FIB_COLORS[fi]; ctx.fillText(f + ' (' + fmtP(pp, self.dec) + ')', x1 + 4, y - 2);
        });
        ctx.strokeStyle = hexA(col, 0.5); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); ctx.setLineDash([]);
      }
      if (sel || dr === self.pending) {
        [A, dr.b ? B : null].forEach(function (pt) {
          if (!pt || dr.type === 'hline' || dr.type === 'vline') return;
          ctx.fillStyle = T.bg; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
      }
    });
  };

  P._hit = function (x, y) {
    for (var i = this.drawings.length - 1; i >= 0; i--) {
      var dr = this.drawings[i], A = this._pt(dr.a), B = dr.b ? this._pt(dr.b) : A;
      if (Math.hypot(x - A.x, y - A.y) < 7) return { i: i, h: 'a' };
      if (dr.b && Math.hypot(x - B.x, y - B.y) < 7) return { i: i, h: 'b' };
      var d = Infinity;
      if (dr.type === 'trend' || dr.type === 'measure') d = distSeg(x, y, A.x, A.y, B.x, B.y);
      else if (dr.type === 'ray') d = distSeg(x, y, A.x, A.y, B.x, B.y, true);
      else if (dr.type === 'hline') d = Math.abs(y - A.y);
      else if (dr.type === 'vline') d = Math.abs(x - A.x);
      else if (dr.type === 'rect' || dr.type === 'fib') {
        var inX = x >= Math.min(A.x, B.x) - 4 && x <= Math.max(A.x, B.x) + 4;
        var inY = y >= Math.min(A.y, B.y) - 4 && y <= Math.max(A.y, B.y) + 4;
        d = inX && inY ? 0 : Infinity;
      }
      if (d < 6) return { i: i, h: 'body' };
    }
    return null;
  };

  P._toPt = function (x, y) {
    var i = this.iOf(x), p = this.pOf(y);
    if (this.magnet) {
      var bi = Math.round(i), b = this.data[bi];
      if (b) {
        var self = this, best = b.c;
        [b.o, b.h, b.l, b.c].forEach(function (v) { if (Math.abs(self.yOf(v) - y) < Math.abs(self.yOf(best) - y)) best = v; });
        i = bi; p = best;
      }
    }
    return { t: this.tOf(i), p: p };
  };

  /* --------------------------------------------------------------- input */
  P._zoomAt = function (x, f) {
    var i = this.iOf(x);
    this.barW = Math.max(1.2, Math.min(60, this.barW * f));
    this.right = i + (this.L.plotW - x) / this.barW;
    this._clampRight();
    this.invalidate();
  };
  P._clampRight = function () {
    var n = this.data.length, vis = this.L.plotW / this.barW;
    this.right = Math.max(Math.min(this.right, n - 1 + vis * 0.8), Math.min(n - 1, vis * 0.2));
  };

  P._bind = function () {
    var c = this.canvas, self = this;
    var ptrs = new Map(), drag = null, pinch = null;
    function pos(e) { var r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function emitCross() {
      if (!self.onCrosshair) return;
      if (!self.cross) { self.onCrosshair(null); return; }
      var i = Math.round(self.iOf(self.cross.x));
      var n = self.reveal != null ? Math.min(self.reveal, self.view.length) : self.view.length;
      i = Math.max(0, Math.min(n - 1, i));
      self.onCrosshair({ i: i, bar: self.view[i], raw: self.data[i] });
    }

    c.addEventListener('pointerdown', function (e) {
      if (!self.panZoom) return;
      c.setPointerCapture && c.setPointerCapture(e.pointerId);
      var p = pos(e); ptrs.set(e.pointerId, p);
      if (ptrs.size === 2) {
        var v = Array.from(ptrs.values());
        pinch = { d: Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y), barW: self.barW, mx: (v[0].x + v[1].x) / 2 };
        drag = null; return;
      }
      var L = self.L;
      if (p.x > L.plotW) { drag = { kind: 'yscale', y: p.y, s: self.yScale, ymin: self.ymin, ymax: self.ymax }; return; }
      if (p.y > L.totalH) { drag = { kind: 'xscale', x: p.x, barW: self.barW }; return; }
      var t = self.tool;
      if (t !== 'cursor' && t !== 'cross' && p.y < L.mainH) {
        var pt = self._toPt(p.x, p.y);
        if (t === 'hline' || t === 'vline') {
          self.drawings.push({ type: t, a: pt });
          self._drawChanged(); self.invalidate();
          if (self.onToolDone) self.onToolDone(t);
          return;
        }
        if (self.pending && self.pending.await) {
          self.pending.b = pt; self._finishPending(); return;
        }
        self.pending = { type: t, a: pt, b: pt, sx: p.x, sy: p.y };
        drag = { kind: 'draw' };
        return;
      }
      var hit = self._hit(p.x, p.y);
      if (hit) {
        self.selected = hit.i;
        var dr = self.drawings[hit.i];
        drag = { kind: 'move', h: hit.h, start: self._toPt(p.x, p.y), a: Object.assign({}, dr.a), b: dr.b ? Object.assign({}, dr.b) : null };
        self.invalidate(); return;
      }
      if (self.selected != null) { self.selected = null; self.invalidate(); }
      drag = { kind: 'pan', x: p.x, y: p.y, right: self.right, yShift: self.yShift };
      c.style.cursor = 'grabbing';
    });

    c.addEventListener('pointermove', function (e) {
      var p = pos(e);
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
      if (pinch && ptrs.size === 2) {
        var v = Array.from(ptrs.values());
        var dd = Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y);
        var target = pinch.barW * dd / pinch.d;
        self._zoomAt(pinch.mx, target / self.barW); return;
      }
      if (e.pointerType !== 'touch' || !drag) { self.cross = p; emitCross(); }
      if (drag) {
        if (drag.kind === 'pan') {
          self.right = drag.right - (p.x - drag.x) / self.barW;
          self._clampRight();
          if (!self.yAuto) { var per = (self.ymax - self.ymin) / (self.L.mainH - 24); self.yShift = drag.yShift + (p.y - drag.y) * per; }
        } else if (drag.kind === 'yscale') {
          if (self.yAuto) { self.yAuto = false; self.yScale = 1; self.yShift = 0; }
          self.yScale = Math.max(0.1, Math.min(20, drag.s * Math.exp((p.y - drag.y) / 120)));
        } else if (drag.kind === 'xscale') {
          self._zoomAt(self.L.plotW, Math.max(1.2, Math.min(60, drag.barW * Math.exp((drag.x - p.x) / -150))) / self.barW);
        } else if (drag.kind === 'draw' && self.pending) {
          self.pending.b = self._toPt(p.x, p.y);
        } else if (drag.kind === 'move') {
          var dr = self.drawings[self.selected], now = self._toPt(p.x, p.y);
          var dt = now.t - drag.start.t, dp = now.p - drag.start.p;
          if (drag.h === 'a') dr.a = now;
          else if (drag.h === 'b') dr.b = now;
          else { dr.a = { t: drag.a.t + dt, p: drag.a.p + dp }; if (drag.b) dr.b = { t: drag.b.t + dt, p: drag.b.p + dp }; }
        }
      } else if (self.pending && self.pending.await) {
        self.pending.b = self._toPt(p.x, p.y);
      } else if (self.tool === 'cursor') {
        var L = self.L;
        c.style.cursor = p.x > L.plotW ? 'ns-resize' : p.y > L.totalH ? 'ew-resize' : self._hit(p.x, p.y) ? 'move' : 'default';
      }
      self.invalidate();
    });

    function up(e) {
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (drag && drag.kind === 'draw' && self.pending) {
        var p = pos(e);
        if (Math.hypot(p.x - self.pending.sx, p.y - self.pending.sy) < 5) { self.pending.await = true; }
        else self._finishPending();
      }
      if (drag && drag.kind === 'move') self._drawChanged();
      drag = null;
      if (self.tool === 'cursor') c.style.cursor = 'default';
    }
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') { self.cross = null; emitCross(); self.invalidate(); } });

    c.addEventListener('wheel', function (e) {
      if (!self.panZoom) return;
      e.preventDefault();
      var p = pos(e);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        self.right += e.deltaX / self.barW; self._clampRight(); self.invalidate(); return;
      }
      if (p.x > self.L.plotW) {
        if (self.yAuto) { self.yAuto = false; self.yScale = 1; self.yShift = 0; }
        self.yScale = Math.max(0.1, Math.min(20, self.yScale * Math.exp(e.deltaY / 400)));
        self.invalidate(); return;
      }
      self._zoomAt(p.x, Math.exp(-e.deltaY / 500));
    }, { passive: false });

    c.addEventListener('dblclick', function (e) {
      if (!self.panZoom) return;
      var p = pos(e);
      if (p.x > self.L.plotW) { self.yAuto = true; self.invalidate(); }
      else if (self.tool === 'cursor' && !self._hit(p.x, p.y)) self.reset();
    });
  };

  P._finishPending = function () {
    var pd = this.pending; this.pending = null;
    if (!pd) return;
    var dr = { type: pd.type, a: pd.a, b: pd.b };
    if (pd.type !== 'measure') { this.drawings.push(dr); this.selected = this.drawings.length - 1; this._drawChanged(); }
    else { this.drawings.push(dr); var self = this, idx = this.drawings.length - 1; setTimeout(function () { var k = self.drawings.indexOf(dr); if (k >= 0) { self.drawings.splice(k, 1); if (self.selected === idx) self.selected = null; self.invalidate(); } }, 4000); }
    this.invalidate();
    if (this.onToolDone) this.onToolDone(pd.type);
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function hexA(hex, a) {
    if (hex.indexOf('rgb') === 0) return hex;
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
  }

  /* Sparkline helper for lists and cards */
  function spark(canvas, values, color, fill) {
    var r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = r.width || canvas.width, h = r.height || canvas.height;
    canvas.width = w * dpr; canvas.height = h * dpr;
    var ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var lo = Math.min.apply(null, values), hi = Math.max.apply(null, values);
    if (hi === lo) hi = lo + 1;
    ctx.beginPath();
    values.forEach(function (v, i) { var x = i / (values.length - 1) * w, y = 2 + (hi - v) / (hi - lo) * (h - 4); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
    if (fill) {
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
      var gr = ctx.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, hexA(color, 0.25)); gr.addColorStop(1, hexA(color, 0));
      ctx.fillStyle = gr; ctx.fill();
    }
  }

  g.KChart = KChart;
  g.KChart.spark = spark;
  g.KChart.hexA = hexA;
  g.KChart.ind = { sma: sma, ema: ema, rsi: rsi, macd: macd };
})(window);
