/* Supabase link (plain fetch, no libraries). Visitors: read the published settings. Owner: sign in and publish from the control panel. */
(function () {
  'use strict';
  var S = window.SUPABASE_CONFIG || {};
  var URL_ = String(S.url || '').replace(/\/+$/, ''), KEY = String(S.anonKey || '');
  var TABLE = S.table || 'site_config', BUCKET = S.bucket || 'site-images', ROW = S.row || 'main', CACHE = 'folio-remote';
  function configured() { return /^https:\/\/.+/.test(URL_) && KEY.length > 20; }

  function timeoutFetch(url, opt, ms) {
    var ctl = window.AbortController ? new AbortController() : null, t;
    if (ctl) { opt = opt || {}; opt.signal = ctl.signal; t = setTimeout(function () { ctl.abort(); }, ms); }
    return fetch(url, opt).then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }
  function cached() { try { return JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) { return null; } }

  /* the published settings (or the last copy this device saw, if the network is slow) */
  function load() {
    if (!configured()) return Promise.resolve(null);
    return timeoutFetch(URL_ + '/rest/v1/' + TABLE + '?id=eq.' + encodeURIComponent(ROW) + '&select=data', { headers: { apikey: KEY, Accept: 'application/json' } }, 2200)
      .then(function (r) { if (!r.ok) throw new Error('read ' + r.status); return r.json(); })
      .then(function (rows) {
        var d = rows && rows[0] && rows[0].data;
        if (d) { try { localStorage.setItem(CACHE, JSON.stringify(d)); } catch (e) {} }
        return d || cached();
      })
      .catch(function () { return cached(); });
  }

  function login(email, password) {
    return fetch(URL_ + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email, password: password }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.access_token) throw new Error(j.error_description || j.msg || 'Login failed'); return j.access_token; }); });
  }
  function hash(s) { var h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } return ((h2 >>> 0).toString(36) + (h1 >>> 0).toString(36)); }
  var EXT = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/ogg': 'ogg' };

  function uploadData(token, dataUrl) {
    var m = /^data:([^;,]+)[^,]*,/.exec(dataUrl), type = m ? m[1] : 'image/webp';
    var name = 'f-' + hash(dataUrl) + '-' + dataUrl.length + '.' + (EXT[type] || 'bin');
    return fetch(dataUrl).then(function (r) { return r.blob(); }).then(function (blob) {
      return fetch(URL_ + '/storage/v1/object/' + BUCKET + '/' + name, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + token, 'Content-Type': type, 'x-upsert': 'true' }, body: blob });
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { throw new Error('Upload failed (' + r.status + '): ' + t.slice(0, 120)); });
      return URL_ + '/storage/v1/object/public/' + BUCKET + '/' + name;
    });
  }

  /* walk the settings, move every embedded picture/sound into Supabase Storage and swap it for its public address */
  function externalise(token, node, say) {
    var jobs = [], seen = {};
    (function walk(o) {
      if (!o || typeof o !== 'object') return;
      Object.keys(o).forEach(function (k) {
        var v = o[k];
        if (typeof v === 'string' && /^data:(image|audio)\//.test(v)) {
          jobs.push(function () {
            if (seen[v]) return Promise.resolve(seen[v]).then(function (u) { o[k] = u; });
            seen[v] = uploadData(token, v); return seen[v].then(function (u) { o[k] = u; });
          });
        } else if (v && typeof v === 'object') walk(v);
      });
    })(node);
    var n = 0;
    return jobs.reduce(function (p, job) { return p.then(job).then(function () { n++; say('Uploading pictures ' + n + ' / ' + jobs.length); }); }, Promise.resolve()).then(function () { return node; });
  }

  function publish(email, password, cfg, say) {
    say = say || function () {};
    if (!configured()) return Promise.reject(new Error('Supabase is not set up yet. Fill in supabase-config.js first.'));
    var copy = JSON.parse(JSON.stringify(cfg));
    say('Signing in…');
    return login(email, password).then(function (token) {
      return externalise(token, copy, say).then(function (done) {
        say('Publishing…');
        return fetch(URL_ + '/rest/v1/' + TABLE + '?on_conflict=id', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ id: ROW, data: done, updated_at: new Date().toISOString() }) })
          .then(function (r) { if (!r.ok) return r.text().then(function (t) { throw new Error('Publish failed (' + r.status + '): ' + t.slice(0, 140)); }); try { localStorage.setItem(CACHE, JSON.stringify(done)); } catch (e) {} return done; });
      });
    });
  }

  window.Cloud = { configured: configured, load: load, publish: publish };
})();
