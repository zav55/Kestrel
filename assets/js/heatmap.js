/* Squarified treemap for market heatmaps. items: [{key, label, sub, value, chp}] */
(function (g) {
  'use strict';
  function worst(row, w) {
    var s = 0, mx = -Infinity, mn = Infinity;
    row.forEach(function (r) { s += r.a; mx = Math.max(mx, r.a); mn = Math.min(mn, r.a); });
    return Math.max(w * w * mx / (s * s), (s * s) / (w * w * mn));
  }
  function squarify(items, x, y, w, h) {
    var total = items.reduce(function (s, i) { return s + i.value; }, 0);
    var area = w * h, out = [];
    var rest = items.map(function (i) { return { it: i, a: i.value / total * area }; });
    while (rest.length) {
      var side = Math.min(w, h), row = [rest[0]], k = 1;
      while (k < rest.length && worst(row.concat(rest[k]), side) <= worst(row, side)) { row.push(rest[k]); k++; }
      rest = rest.slice(k);
      var rs = row.reduce(function (s, r) { return s + r.a; }, 0);
      if (w >= h) {
        var cw = rs / h, cy = y;
        row.forEach(function (r) { var rh = r.a / cw; out.push({ it: r.it, x: x, y: cy, w: cw, h: rh }); cy += rh; });
        x += cw; w -= cw;
      } else {
        var ch = rs / w, cx = x;
        row.forEach(function (r) { var rw = r.a / ch; out.push({ it: r.it, x: cx, y: y, w: rw, h: ch }); cx += rw; });
        y += ch; h -= ch;
      }
    }
    return out;
  }
  function color(chp) {
    var t = Math.max(-1, Math.min(1, chp / 3));
    if (t >= 0) return 'rgb(' + Math.round(38 - 20 * t) + ',' + Math.round(44 + 120 * t) + ',' + Math.round(54 + 60 * t) + ')';
    t = -t; return 'rgb(' + Math.round(38 + 170 * t) + ',' + Math.round(44 - 4 * t) + ',' + Math.round(54 + 6 * t) + ')';
  }
  function render(el, items, opts) {
    opts = opts || {};
    var r = el.getBoundingClientRect(), gap = opts.gap == null ? 2 : opts.gap;
    items = items.slice().sort(function (a, b) { return b.value - a.value; });
    var cells = squarify(items, 0, 0, r.width, r.height);
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.innerHTML = cells.map(function (c) {
      var big = c.w > 70 && c.h > 44, tiny = c.w < 38 || c.h < 24;
      var fs = Math.max(10, Math.min(22, Math.sqrt(c.w * c.h) / 6));
      var tag = opts.href ? 'a' : 'div';
      return '<' + tag + (opts.href ? ' href="' + opts.href(c.it) + '"' : '') + ' class="hm__cell" data-key="' + c.it.key + '" style="left:' + (c.x + gap / 2) + 'px;top:' + (c.y + gap / 2) + 'px;width:' + Math.max(0, c.w - gap) + 'px;height:' + Math.max(0, c.h - gap) + 'px;background:' + color(c.it.chp) + ';font-size:' + fs + 'px" title="' + c.it.label + ' ' + (c.it.chp >= 0 ? '+' : '') + c.it.chp.toFixed(2) + '%">' +
        (tiny ? '' : '<b>' + c.it.label + '</b>' + (big ? '<span>' + (c.it.chp >= 0 ? '+' : '') + c.it.chp.toFixed(2) + '%</span>' : '')) + '</' + tag + '>';
    }).join('');
  }
  g.KHeat = { render: render, color: color };
})(window);
