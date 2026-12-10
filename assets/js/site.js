/* Kestrel shared chrome: header, ticker tape, symbol search, auth state,
   toasts, footer. Pages mark slots with data-k="bar|tape|foot". */
(function (g) {
  'use strict';
  var D = g.KData;

  var LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#ff8a3d"/><path d="M7.5 22.5 13 15l4 4.2 7.5-10" fill="none" stroke="#1b0e05" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24.5" cy="9.2" r="2.2" fill="#1b0e05"/></svg>';
  var ICON = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };
  var COLORS = { stock: '#5aa9ff', crypto: '#ffb547', forex: '#4fd1c5', index: '#c38bff', futures: '#ff7aa8' };

  /* ------------------------------------------------------------ auth */
  var Auth = {
    get: function () { try { return JSON.parse(localStorage.getItem('kestrel.user')); } catch (e) { return null; } },
    set: function (u) { localStorage.setItem('kestrel.user', JSON.stringify(u)); },
    out: function () { localStorage.removeItem('kestrel.user'); location.href = 'index.html'; }
  };

  function initials(name) { return (name || '?').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(function (s) { return s[0].toUpperCase(); }).join(''); }

  function bar(el) {
    var page = document.body.getAttribute('data-page');
    var links = [['chart.html', 'Charts', 'chart'], ['markets.html', 'Markets', 'markets'], ['ideas.html', 'Ideas', 'ideas'], ['pricing.html', 'Pricing', 'pricing'], ['security.html', 'Security', 'security']];
    var u = Auth.get();
    var auth = u
      ? '<div class="usermenu"><button class="avatar" aria-haspopup="true" aria-label="Account menu">' + initials(u.name || u.email) + '</button>' +
        '<div class="usermenu__pop" role="menu"><div class="usermenu__who"><strong>' + esc(u.name || 'Trader') + '</strong><span class="soft">' + esc(u.email) + '</span></div>' +
        '<a href="chart.html" role="menuitem">Open chart</a><a href="security.html#center" role="menuitem">Security center</a><a href="pricing.html" role="menuitem">Plan: ' + esc(u.plan || 'Basic') + '</a>' +
        '<button type="button" data-signout role="menuitem">Sign out</button></div></div>'
      : '<a class="btn btn--ghost btn--sm" href="signin.html">Sign in</a><a class="btn btn--accent btn--sm" href="signup.html">Start free</a>';
    el.outerHTML = '<header class="kbar" role="banner">' +
      '<a class="kbar__brand" href="index.html" aria-label="Kestrel home">' + LOGO + '<span>Kestrel</span></a>' +
      '<nav class="kbar__nav" aria-label="Primary">' + links.map(function (l) { return '<a href="' + l[0] + '"' + (page === l[2] ? ' aria-current="page"' : '') + '>' + l[1] + '</a>'; }).join('') + '</nav>' +
      '<button class="kbar__search" type="button" data-open-search aria-label="Search symbols">' + ICON.search + '<span>Search symbols</span><kbd>/</kbd></button>' +
      '<div class="kbar__auth">' + auth + '</div>' +
      '<button class="icon-btn kbar__menu" type="button" aria-label="Menu" data-menu>' + ICON.menu + '</button>' +
      '</header>';
    var hb = document.querySelector('.kbar');
    var mb = hb.querySelector('[data-menu]');
    mb.addEventListener('click', function () { hb.toggleAttribute('data-open'); });
    var av = hb.querySelector('.avatar');
    if (av) {
      var pop = hb.querySelector('.usermenu__pop');
      av.addEventListener('click', function (e) { e.stopPropagation(); pop.toggleAttribute('data-open'); });
      document.addEventListener('click', function () { pop.removeAttribute('data-open'); });
      hb.querySelector('[data-signout]').addEventListener('click', Auth.out);
    }
  }

  /* ------------------------------------------------------------- tape */
  function tape(el) {
    var syms = ['SPX', 'NDX', 'DJI', 'BTCUSD', 'ETHUSD', 'AAPL', 'NVDA', 'MSFT', 'TSLA', 'EURUSD', 'USDJPY', 'GOLD', 'CL1!', 'AMZN', 'META', 'SOLUSD'];
    function item(s) { return '<a href="chart.html?s=' + encodeURIComponent(s) + '" data-tape="' + s + '"><b>' + s + '</b><span class="num" data-v></span><span class="num" data-c></span></a>'; }
    var html = syms.map(item).join('');
    el.outerHTML = '<div class="tape" aria-label="Market ticker, simulated prices"><div class="tape__track">' + html + html + '</div></div>';
    function upd() {
      document.querySelectorAll('[data-tape]').forEach(function (a) {
        var q = D.quote(a.getAttribute('data-tape'));
        a.querySelector('[data-v]').textContent = D.fmt(q.last, q.sym);
        var c = a.querySelector('[data-c]');
        c.textContent = D.fmtPct(q.chp); c.className = 'num ' + (q.chp >= 0 ? 'up' : 'down');
      });
    }
    upd(); D.onTick(upd);
  }

  /* ------------------------------------------------------------ footer */
  function foot(el) {
    el.outerHTML = '<footer class="kfoot">' +
      '<div class="kfoot__brand"><a class="kbar__brand" href="index.html">' + LOGO + '<span>Kestrel</span></a><p>Charts, screeners and alerts for people who read the market for themselves.</p></div>' +
      '<div><h4>Product</h4><ul><li><a href="chart.html">Charting terminal</a></li><li><a href="markets.html">Screener</a></li><li><a href="markets.html#heatmap">Heatmap</a></li><li><a href="ideas.html">Ideas</a></li></ul></div>' +
      '<div><h4>Account</h4><ul><li><a href="signup.html">Create account</a></li><li><a href="signin.html">Sign in</a></li><li><a href="pricing.html">Plans</a></li></ul></div>' +
      '<div><h4>Trust</h4><ul><li><a href="security.html">Security</a></li><li><a href="security.html#center">Security center</a></li><li><a href="security.html#disclosure">Responsible disclosure</a></li></ul></div>' +
      '<div><h4>Markets</h4><ul><li><a href="chart.html?s=BTCUSD">Bitcoin</a></li><li><a href="chart.html?s=SPX">S&amp;P 500</a></li><li><a href="chart.html?s=EURUSD">EUR/USD</a></li><li><a href="chart.html?s=GOLD">Gold</a></li></ul></div>' +
      '<div class="kfoot__legal"><span>&copy; ' + new Date().getFullYear() + ' Kestrel. Demonstration build.</span><span>All market data on this site is simulated and is not investment advice.</span></div>' +
      '</footer>';
  }

  /* ------------------------------------------------------------ search */
  var searchCb = null;
  function buildSearch() {
    var m = document.createElement('div');
    m.className = 'kmodal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Symbol search');
    m.innerHTML = '<div class="kmodal__box"><div class="kmodal__head">' + ICON.search.replace('<svg', '<svg width="20" height="20"') +
      '<input class="ksearch__input" placeholder="Symbol or company name" autocomplete="off" spellcheck="false" aria-label="Search">' +
      '<button class="icon-btn" type="button" data-close aria-label="Close">' + ICON.close + '</button></div>' +
      '<div class="ksearch__tabs">' + ['All', 'Stocks', 'Crypto', 'Forex', 'Indices', 'Futures'].map(function (t, i) { return '<button type="button" data-f="' + t + '" aria-pressed="' + (i === 0) + '">' + t + '</button>'; }).join('') + '</div>' +
      '<div class="kmodal__body" role="listbox"></div></div>';
    document.body.appendChild(m);
    var inp = m.querySelector('input'), body = m.querySelector('.kmodal__body'), filt = 'All', act = 0;
    var map = { Stocks: 'stock', Crypto: 'crypto', Forex: 'forex', Indices: 'index', Futures: 'futures' };
    function render() {
      var q = inp.value.trim().toLowerCase();
      var list = D.SYMBOLS.filter(function (s) {
        if (filt !== 'All' && s.t !== map[filt]) return false;
        return !q || s.s.toLowerCase().indexOf(q) >= 0 || s.n.toLowerCase().indexOf(q) >= 0;
      });
      act = Math.min(act, Math.max(0, list.length - 1));
      body.innerHTML = list.length ? list.map(function (s, i) {
        var qq = D.quote(s.s);
        return '<a class="ksearch__row" role="option" href="chart.html?s=' + encodeURIComponent(s.s) + '" data-s="' + s.s + '"' + (i === act ? ' data-active' : '') + '>' +
          '<span class="sym">' + logo(s) + '<b>' + s.s + '</b></span><span class="soft">' + esc(s.n) + '</span>' +
          '<span class="num ' + (qq.chp >= 0 ? 'up' : 'down') + '">' + D.fmtPct(qq.chp) + '</span><span class="chip">' + s.x + '</span></a>';
      }).join('') : '<p class="soft" style="padding:1.5rem;margin:0">No symbols match. Try a ticker like NVDA or BTC.</p>';
    }
    function pick(sym) {
      close();
      if (searchCb) searchCb(sym); else location.href = 'chart.html?s=' + encodeURIComponent(sym);
    }
    function close() { m.removeAttribute('data-open'); }
    body.addEventListener('click', function (e) { var a = e.target.closest('[data-s]'); if (a) { e.preventDefault(); pick(a.getAttribute('data-s')); } });
    m.querySelector('[data-close]').addEventListener('click', close);
    m.addEventListener('click', function (e) { if (e.target === m) close(); });
    m.querySelectorAll('[data-f]').forEach(function (b) {
      b.addEventListener('click', function () {
        m.querySelectorAll('[data-f]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true'); filt = b.getAttribute('data-f'); act = 0; render(); inp.focus();
      });
    });
    inp.addEventListener('input', function () { act = 0; render(); });
    inp.addEventListener('keydown', function (e) {
      var rows = body.querySelectorAll('[data-s]');
      if (e.key === 'ArrowDown') { act = Math.min(rows.length - 1, act + 1); render(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { act = Math.max(0, act - 1); render(); e.preventDefault(); }
      else if (e.key === 'Enter' && rows[act]) pick(rows[act].getAttribute('data-s'));
      else if (e.key === 'Escape') close();
    });
    return {
      open: function (prefill) { inp.value = prefill || ''; act = 0; render(); m.setAttribute('data-open', ''); setTimeout(function () { inp.focus(); }, 10); }
    };
  }
  var search;
  function openSearch(prefill) { if (!search) search = buildSearch(); search.open(prefill); }

  /* ------------------------------------------------------------ toast */
  function toast(title, msg, kind) {
    var box = document.querySelector('.ktoasts');
    if (!box) { box = document.createElement('div'); box.className = 'ktoasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var t = document.createElement('div');
    t.className = 'ktoast' + (kind ? ' ktoast--' + kind : '');
    t.innerHTML = '<div><strong>' + esc(title) + '</strong>' + (msg ? '<span class="soft">' + esc(msg) + '</span>' : '') + '</div>';
    box.appendChild(t);
    setTimeout(function () { t.setAttribute('data-out', ''); setTimeout(function () { t.remove(); }, 220); }, 4200);
  }

  function logo(s) { return '<span class="sym__logo" style="background:' + (COLORS[s.t] || '#98a3b6') + '">' + s.s.replace(/USD$|1!$/, '').slice(0, 3) + '</span>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-k="bar"]').forEach(bar);
    document.querySelectorAll('[data-k="tape"]').forEach(tape);
    document.querySelectorAll('[data-k="foot"]').forEach(foot);
    document.addEventListener('click', function (e) { if (e.target.closest('[data-open-search]')) openSearch(); });
    document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
      if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); openSearch(); }
    });
  });

  g.Kestrel = { Auth: Auth, toast: toast, openSearch: openSearch, onPick: function (fn) { searchCb = fn; }, logo: logo, esc: esc, COLORS: COLORS, LOGO: LOGO, initials: initials };
})(window);
