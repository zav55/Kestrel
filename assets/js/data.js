/* Kestrel market data.
   Everything here is SIMULATED. Series are generated from a seeded random walk
   with volatility regimes, so a symbol always draws the same history for the
   same timeframe, and a live feed nudges the last bar forward in real time. */
(function (g) {
  'use strict';

  var SYMBOLS = [
    // stocks
    { s: 'AAPL', n: 'Apple Inc.', x: 'NASDAQ', t: 'stock', sec: 'Technology', p: 231.48, v: 0.015, cap: 3480 },
    { s: 'MSFT', n: 'Microsoft Corp.', x: 'NASDAQ', t: 'stock', sec: 'Technology', p: 438.12, v: 0.014, cap: 3260 },
    { s: 'NVDA', n: 'NVIDIA Corp.', x: 'NASDAQ', t: 'stock', sec: 'Technology', p: 142.67, v: 0.028, cap: 3490 },
    { s: 'GOOGL', n: 'Alphabet Inc. Class A', x: 'NASDAQ', t: 'stock', sec: 'Communication', p: 176.35, v: 0.017, cap: 2170 },
    { s: 'AMZN', n: 'Amazon.com Inc.', x: 'NASDAQ', t: 'stock', sec: 'Consumer', p: 213.9, v: 0.019, cap: 2240 },
    { s: 'META', n: 'Meta Platforms Inc.', x: 'NASDAQ', t: 'stock', sec: 'Communication', p: 598.21, v: 0.021, cap: 1510 },
    { s: 'TSLA', n: 'Tesla Inc.', x: 'NASDAQ', t: 'stock', sec: 'Consumer', p: 351.42, v: 0.034, cap: 1120 },
    { s: 'JPM', n: 'JPMorgan Chase & Co.', x: 'NYSE', t: 'stock', sec: 'Financials', p: 243.15, v: 0.012, cap: 690 },
    { s: 'V', n: 'Visa Inc.', x: 'NYSE', t: 'stock', sec: 'Financials', p: 312.06, v: 0.011, cap: 610 },
    { s: 'XOM', n: 'Exxon Mobil Corp.', x: 'NYSE', t: 'stock', sec: 'Energy', p: 112.84, v: 0.013, cap: 495 },
    { s: 'CVX', n: 'Chevron Corp.', x: 'NYSE', t: 'stock', sec: 'Energy', p: 154.3, v: 0.014, cap: 278 },
    { s: 'UNH', n: 'UnitedHealth Group', x: 'NYSE', t: 'stock', sec: 'Healthcare', p: 562.7, v: 0.016, cap: 518 },
    { s: 'LLY', n: 'Eli Lilly & Co.', x: 'NYSE', t: 'stock', sec: 'Healthcare', p: 801.55, v: 0.019, cap: 760 },
    { s: 'JNJ', n: 'Johnson & Johnson', x: 'NYSE', t: 'stock', sec: 'Healthcare', p: 153.92, v: 0.009, cap: 370 },
    { s: 'WMT', n: 'Walmart Inc.', x: 'NYSE', t: 'stock', sec: 'Consumer', p: 92.18, v: 0.01, cap: 740 },
    { s: 'KO', n: 'Coca-Cola Co.', x: 'NYSE', t: 'stock', sec: 'Staples', p: 63.4, v: 0.008, cap: 273 },
    { s: 'PG', n: 'Procter & Gamble', x: 'NYSE', t: 'stock', sec: 'Staples', p: 172.6, v: 0.008, cap: 405 },
    { s: 'CAT', n: 'Caterpillar Inc.', x: 'NYSE', t: 'stock', sec: 'Industrials', p: 389.1, v: 0.016, cap: 188 },
    { s: 'BA', n: 'Boeing Co.', x: 'NYSE', t: 'stock', sec: 'Industrials', p: 158.24, v: 0.022, cap: 118 },
    { s: 'AMD', n: 'Advanced Micro Devices', x: 'NASDAQ', t: 'stock', sec: 'Technology', p: 127.73, v: 0.027, cap: 207 },
    { s: 'NFLX', n: 'Netflix Inc.', x: 'NASDAQ', t: 'stock', sec: 'Communication', p: 912.4, v: 0.02, cap: 390 },
    { s: 'NEE', n: 'NextEra Energy', x: 'NYSE', t: 'stock', sec: 'Utilities', p: 75.33, v: 0.012, cap: 155 },
    // crypto
    { s: 'BTCUSD', n: 'Bitcoin / US Dollar', x: 'CRYPTO', t: 'crypto', sec: 'Crypto', p: 98412.5, v: 0.03, cap: 1950 },
    { s: 'ETHUSD', n: 'Ethereum / US Dollar', x: 'CRYPTO', t: 'crypto', sec: 'Crypto', p: 3712.4, v: 0.036, cap: 447 },
    { s: 'SOLUSD', n: 'Solana / US Dollar', x: 'CRYPTO', t: 'crypto', sec: 'Crypto', p: 224.61, v: 0.048, cap: 107 },
    { s: 'XRPUSD', n: 'XRP / US Dollar', x: 'CRYPTO', t: 'crypto', sec: 'Crypto', p: 2.31, v: 0.055, cap: 132 },
    { s: 'DOGEUSD', n: 'Dogecoin / US Dollar', x: 'CRYPTO', t: 'crypto', sec: 'Crypto', p: 0.4012, v: 0.06, cap: 59 },
    // forex
    { s: 'EURUSD', n: 'Euro / US Dollar', x: 'FX', t: 'forex', sec: 'Forex', p: 1.0532, v: 0.004, cap: 0 },
    { s: 'GBPUSD', n: 'British Pound / US Dollar', x: 'FX', t: 'forex', sec: 'Forex', p: 1.2741, v: 0.005, cap: 0 },
    { s: 'USDJPY', n: 'US Dollar / Japanese Yen', x: 'FX', t: 'forex', sec: 'Forex', p: 151.86, v: 0.005, cap: 0 },
    { s: 'AUDUSD', n: 'Australian Dollar / US Dollar', x: 'FX', t: 'forex', sec: 'Forex', p: 0.6412, v: 0.006, cap: 0 },
    { s: 'USDCAD', n: 'US Dollar / Canadian Dollar', x: 'FX', t: 'forex', sec: 'Forex', p: 1.4183, v: 0.004, cap: 0 },
    // indices & futures
    { s: 'SPX', n: 'S&P 500 Index', x: 'INDEX', t: 'index', sec: 'Index', p: 6052.8, v: 0.009, cap: 0 },
    { s: 'NDX', n: 'Nasdaq 100 Index', x: 'INDEX', t: 'index', sec: 'Index', p: 21487.3, v: 0.012, cap: 0 },
    { s: 'DJI', n: 'Dow Jones Industrial Average', x: 'INDEX', t: 'index', sec: 'Index', p: 44312.6, v: 0.008, cap: 0 },
    { s: 'DAX', n: 'DAX 40 Index', x: 'INDEX', t: 'index', sec: 'Index', p: 20310.4, v: 0.01, cap: 0 },
    { s: 'GOLD', n: 'Gold Spot / US Dollar', x: 'COMEX', t: 'futures', sec: 'Commodities', p: 2668.3, v: 0.009, cap: 0 },
    { s: 'CL1!', n: 'Crude Oil Futures', x: 'NYMEX', t: 'futures', sec: 'Commodities', p: 68.42, v: 0.02, cap: 0 },
    { s: 'NG1!', n: 'Natural Gas Futures', x: 'NYMEX', t: 'futures', sec: 'Commodities', p: 3.214, v: 0.035, cap: 0 },
    { s: 'SI1!', n: 'Silver Futures', x: 'COMEX', t: 'futures', sec: 'Commodities', p: 31.24, v: 0.017, cap: 0 }
  ];
  var BY = {};
  SYMBOLS.forEach(function (d) { BY[d.s] = d; });

  var TF = { '1m': 60, '5m': 300, '15m': 900, '1H': 3600, '4H': 14400, '1D': 86400, '1W': 604800 };
  var TF_SCALE = { '1m': 0.12, '5m': 0.26, '15m': 0.42, '1H': 0.6, '4H': 0.95, '1D': 1, '1W': 2.1 };

  function hash(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) {
    var u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function decimals(p) {
    if (p >= 1000) return 2;
    if (p >= 10) return 2;
    if (p >= 1) return 4;
    return 5;
  }

  /* Generate n bars ending at the symbol's reference price. */
  function series(sym, tf, n, endPrice) {
    var meta = BY[sym] || { p: 100, v: 0.02 };
    tf = tf || '1D'; n = n || 500;
    var r = rng(hash(sym + '|' + tf));
    var vol = meta.v * TF_SCALE[tf];
    var rets = [], regime = 1, drift = 0;
    for (var i = 0; i < n; i++) {
      if (r() < 0.04) regime = 0.6 + r() * 1.3;               // volatility regime shifts
      if (r() < 0.03) drift = (r() - 0.5) * vol * 0.5;          // trend segments
      rets.push(gauss(r) * vol * regime + drift);
    }
    // walk backwards from the end price so the last close lands on it
    var closes = new Array(n);
    closes[n - 1] = endPrice || meta.p;
    for (var j = n - 1; j > 0; j--) closes[j - 1] = closes[j] / Math.exp(rets[j]);
    var step = TF[tf];
    var now = Math.floor(Date.now() / 1000);
    var last = Math.floor(now / step) * step;
    var bars = [];
    var baseVol = (meta.cap ? meta.cap * 2e4 : 8e5) * (0.4 + TF_SCALE[tf]);
    for (var k = 0; k < n; k++) {
      var c = closes[k];
      var o = k ? closes[k - 1] * (1 + gauss(r) * vol * 0.08) : c / Math.exp(rets[0]);
      var span = Math.abs(c - o);
      var wick = c * vol * (0.25 + r() * 0.7);
      var h = Math.max(o, c) + wick * r() + span * 0.1;
      var l = Math.min(o, c) - wick * r() - span * 0.1;
      var v = baseVol * (0.5 + Math.abs(rets[k]) / vol * 0.6) * Math.exp(gauss(r) * 0.35);
      bars.push({ t: last - (n - 1 - k) * step, o: o, h: h, l: l, c: c, v: v });
    }
    return bars;
  }

  /* Live feed: one price per symbol, random-walked every tick. */
  var live = {};
  var subs = [];
  var feedRng = rng(Date.now() & 0xffffffff);
  function price(sym) {
    if (!live[sym]) {
      var m = BY[sym];
      var r = rng(hash(sym + '|day'));
      var chg = gauss(r) * m.v * 0.9;
      var open = m.p / (1 + chg);
      var base = (m.cap ? m.cap * 2e4 : 8e5) * 1.4;
      live[sym] = { last: m.p, open: open, high: Math.max(open, m.p) * (1 + r() * m.v * 0.4), low: Math.min(open, m.p) * (1 - r() * m.v * 0.4), vol: base * (0.6 + r()) };
    }
    return live[sym];
  }
  SYMBOLS.forEach(function (d) { price(d.s); });

  function tick() {
    SYMBOLS.forEach(function (d) {
      var L = live[d.s];
      var step = d.v * 0.045 * gauss(feedRng);
      L.last = L.last * Math.exp(step);
      if (L.last > L.high) L.high = L.last;
      if (L.last < L.low) L.low = L.last;
      L.vol += L.vol * 0.0004 * feedRng();
    });
    subs.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
  }
  var timer = setInterval(tick, 1000);

  function quote(sym) {
    var m = BY[sym], L = price(sym);
    var ch = L.last - L.open;
    return { sym: sym, meta: m, last: L.last, open: L.open, high: L.high, low: L.low, vol: L.vol, ch: ch, chp: ch / L.open * 100 };
  }

  function fmt(p, sym) {
    var d = decimals(sym && BY[sym] ? BY[sym].p : p);
    return p.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function fmtVol(v) {
    if (v >= 1e12) return (v / 1e12).toFixed(2) + 'T';
    if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
    if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K';
    return v.toFixed(0);
  }
  function fmtPct(p) { return (p >= 0 ? '+' : '') + p.toFixed(2) + '%'; }
  function fmtCh(c, sym) { return (c >= 0 ? '+' : '') + fmt(c, sym); }

  g.KData = {
    SYMBOLS: SYMBOLS, BY: BY, TF: TF,
    series: series, quote: quote, rng: rng, hash: hash, gauss: gauss,
    onTick: function (fn) { subs.push(fn); return function () { subs = subs.filter(function (f) { return f !== fn; }); }; },
    fmt: fmt, fmtVol: fmtVol, fmtPct: fmtPct, fmtCh: fmtCh, decimals: decimals,
    stop: function () { clearInterval(timer); }
  };
})(window);
