/* RFC 6238 TOTP (SHA-1, 30 s, 6 digits) with Web Crypto. Works with any
   standard authenticator app when the secret is entered manually. */
(function (g) {
  'use strict';
  var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  function secret(len) {
    var b = new Uint8Array(len || 20); crypto.getRandomValues(b);
    var bits = '', out = '';
    b.forEach(function (x) { bits += x.toString(2).padStart(8, '0'); });
    for (var i = 0; i + 5 <= bits.length; i += 5) out += A[parseInt(bits.slice(i, i + 5), 2)];
    return out;
  }
  function decode(s) {
    s = s.replace(/[\s=-]/g, '').toUpperCase();
    var bits = '', out = [];
    for (var i = 0; i < s.length; i++) { var v = A.indexOf(s[i]); if (v < 0) continue; bits += v.toString(2).padStart(5, '0'); }
    for (var j = 0; j + 8 <= bits.length; j += 8) out.push(parseInt(bits.slice(j, j + 8), 2));
    return new Uint8Array(out);
  }
  function code(sec, step) {
    if (step == null) step = Math.floor(Date.now() / 30000);
    var msg = new Uint8Array(8), s = step;
    for (var i = 7; i >= 0; i--) { msg[i] = s & 0xff; s = Math.floor(s / 256); }
    return crypto.subtle.importKey('raw', decode(sec), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
      .then(function (k) { return crypto.subtle.sign('HMAC', k, msg); })
      .then(function (sig) {
        var h = new Uint8Array(sig), o = h[h.length - 1] & 0xf;
        var n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
        return String(n % 1e6).padStart(6, '0');
      });
  }
  function verify(sec, c) {
    var now = Math.floor(Date.now() / 30000);
    return Promise.all([code(sec, now - 1), code(sec, now), code(sec, now + 1)]).then(function (cs) { return cs.indexOf(String(c)) >= 0; });
  }
  function recovery(n) {
    var out = [];
    for (var i = 0; i < (n || 10); i++) {
      var b = new Uint8Array(5); crypto.getRandomValues(b);
      var s = Array.from(b).map(function (x) { return x.toString(36).padStart(2, '0').slice(-2); }).join('');
      out.push(s.slice(0, 5) + '-' + s.slice(5, 10));
    }
    return out;
  }
  function strength(pw) {
    if (!pw) return { score: 0, label: '' };
    var s = 0;
    if (pw.length >= 8) s++; if (pw.length >= 12) s++; if (pw.length >= 16) s++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
    if (/\d/.test(pw)) s++; if (/[^A-Za-z0-9]/.test(pw)) s++;
    if (/^(password|qwerty|letmein|123456|kestrel|trading)/i.test(pw) || /(.)\1{3,}/.test(pw)) s = Math.min(s, 1);
    var score = Math.min(4, Math.max(1, Math.round(s * 4 / 6)));
    return { score: score, label: ['', 'Weak', 'Fair', 'Good', 'Strong'][score] };
  }
  g.KTotp = { secret: secret, code: code, verify: verify, recovery: recovery, strength: strength };
})(window);
