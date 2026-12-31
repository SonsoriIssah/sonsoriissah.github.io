/* Used by plan.html: joins what you did in the copy on your computer with what you did online. */
var Sync = (function () {
'use strict';
/* ------------------------------------------------------------------
   SYNC: bringing the copy on your computer and the online copy together.
   A browser keeps what you do in the two copies apart, so this joins them.
   The course sites only ever gain from it: every answer, pass and mock of both copies is kept,
   because a course site left open in a tab can write back old answers, which must not look like
   a removal. So "Reset" on a course site has to be pressed in both copies.
   Your ticks and study times can also be removed: BASE is what both copies had after the last
   sync, and what one copy no longer has was removed there.
   If a course site changes how it saves, look at its line in RULES. A rule takes the two
   values that differ (this copy, the online copy, the last sync) and gives the one to keep.
------------------------------------------------------------------- */
function none(x) { return x === undefined || x === null || x === ''; }
function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
function keysOf(a, b) { var seen = {}; return Object.keys(isObj(a) ? a : {}).concat(Object.keys(isObj(b) ? b : {})).filter(function (k) { if (k === '__proto__' || seen['$' + k]) return false; return (seen['$' + k] = true); }); }
function each(rule) {   // the same rule for every entry of a group
  return function (a, b, base) {
    if (!isObj(a)) return isObj(b) ? b : none(a) ? b : a;
    if (!isObj(b)) return a;
    var m = {}; keysOf(a, b).forEach(function (k) { m[k] = none(a[k]) ? b[k] === undefined ? a[k] : b[k] : none(b[k]) ? a[k] : rule(a[k], b[k], isObj(base) ? base[k] : undefined); });
    return m;
  };
}
function top(a, b) {   // the better result: more points, passed over not passed
  if (none(a)) return b === undefined ? a : b;
  if (none(b)) return a;
  if (isObj(a) && isObj(b)) return each(top)(a, b);
  if (Array.isArray(a) && Array.isArray(b)) return a.length ? a : b;
  if (typeof a === 'object' || typeof b === 'object' || typeof a === 'string' || typeof b === 'string') return a;
  return typeof a === typeof b ? a > b ? a : b : a || b;
}
function mine(a) { return a; }
function least(a, b) { return !a ? b : !b ? a : a < b ? a : b; }   // a best time, where 0 means none yet
function most(score) { return function (a, b) { return score(b) > score(a) ? b : a; }; }   // keep one whole record, the one with the higher score
function field(f) { return function (x) { return x && x[f] || 0; }; }
function when(d) { var p = /^(\d+) (\w{3})\w* (\d{4})$/.exec(d); if (typeof d === 'number') return d; return (p ? new Date(+p[3], MONTHS.map(function (n) { return n.slice(0, 3); }).indexOf(p[2]), +p[1]).getTime() : Date.parse(d)) || 0; }
// Two lists of results. id: the field that names one (without it, two are the same when everything in them is). cap: how many the site keeps.
function list(id, date, cap, newestFirst, pick) {
  return function (a, b) {
    var at = {}, out = [];
    [a, b].forEach(function (l) {
      var n = {}; (Array.isArray(l) ? l : []).forEach(function (x) {
        var k = '$' + (id && isObj(x) && !none(x[id]) ? x[id] : JSON.stringify(x)); n[k] = (n[k] || 0) + 1; k += '#' + n[k];
        if (at[k] === undefined) { at[k] = out.length; out.push(x); } else if (pick) out[at[k]] = pick(out[at[k]], x);
      });
    });
    if (date) out = out.map(function (x, i) { return { x: x, t: when(x && x[date]), i: i }; }).sort(function (p, q) { return p.t - q.t || (newestFirst ? q.i - p.i : p.i - q.i); }).map(function (p) { return p.x; });
    if (cap) out = out.slice(-cap);
    return newestFirst ? out.reverse() : out;
  };
}
function text(a, b, base) {   // something you wrote. Changed in one copy: take the change. Changed in both: keep both.
  if (typeof a !== 'string' || typeof b !== 'string') return top(a, b);
  if (a.indexOf(b) >= 0) return a;
  if (b.indexOf(a) >= 0 || a === base) return b;
  return b === base ? a : a + '\n\n--- From the online copy ---\n' + b;
}
function written(f, score) {   // a record with your text in it, and your mark
  return function (a, b, base) { var m = {}, r = score(b) > score(a) ? b : a, k; for (k in r) m[k] = r[k]; if (!none(a[f]) || !none(b[f])) m[f] = text(none(a[f]) ? '' : a[f], none(b[f]) ? '' : b[f], isObj(base) ? base[f] : undefined); return m; };
}
var RULES = {
  alg: { tries: top, ck: each(function (a, b) { var r = b.passed && (!a.passed || b.passed < a.passed) ? b : a.passed ? a : top(b.tries, 0) > top(a.tries, 0) ? b : a; return (a.open || b.open) && !r.open ? Object.assign({}, r, { open: true }) : r; }), best: each(least), fms: list('', 'd', 20, true) },
  java: { drill: each(function (a, b) { var m = top(a, b); m.b = least(a.b, b.b); return m; }), mocks: list('', 'd') },
  db: { drill: each(function (a, b) { var m = top(a, b); m.best = least(a.best, b.best); return m; }), mocks: list('', 'd'), wr: each(written('txt', field('s'))) },
  sad: { answers: each(most(field('tries'))), saved: list(), notes: each(text), theory: each(written('text', field('score'))), mocks: list('', 'date') },
  elec: { ans: each(most(field('t'))), rc: each(most(field('t'))), pr: each(most(field('ok'))), mocks: list('d', 'd') },
  linux: { q: each(function (a, b) { var m = top(a, b), r = most(field('ts'))(a, b); m.last = r.last; return m; }), mocks: list('date', 'date', 20, true) },
  eth: { mcq: each(most(field('n'))), q: each(most(function (x) { return x && typeof x.got === 'number' ? x.got : -1; })), notes: each(text), mocks: list('at', 'at', 12, false, most(function (x) { return x.marked ? 1 + (x.score && x.score.got || 0) : 0; })), drills: list('at', 'at', 30),
    sq: function (a, b) { return { res: each(most(function (x) { return when(x && x.at); }))(isObj(a) ? a.res : {}, isObj(b) ? b.res : {}) || {} }; } },
  lit: { answers: each(mine) }
};
// What each copy keeps for itself: a paper you are in the middle of, colours, the page you were on.
var OWN = { alg: 'last theme ex wk fmSet fmCur fmPrev fmLost', java: 'last exam', db: 'exam', sad: 'theme', elec: 'theme mock last', linux: 'theme mockCur mockSet', eth: 'theme last draft live', lit: 'section shuffle retry order pos view' };
var TEXTS = { db: ['wr', 'txt'], sad: ['theory', 'text'], eth: ['notes'] };   // your own writing, remembered from the last sync

// One course: what both copies have together, and what to save in each of them.
function mergeSite(k, a, b, base) {
  k = ruleOf(k); if (!a && !b) return null;
  var own = OWN[k].split(' '), both = {};
  keysOf(a, b).forEach(function (g) { var x = a && a[g], y = b && b[g], v; if (own.indexOf(g) >= 0) return; v = (RULES[k][g] || top)(x, y, base && base[g]); if (v !== undefined) both[g] = v; });
  function side(s) {
    var out = {}; Object.keys(both).forEach(function (g) { out[g] = both[g]; });
    own.forEach(function (g) { if (s && s[g] !== undefined) out[g] = s[g]; });
    if (both.sq) out.sq = { mode: s && isObj(s.sq) && s.sq.mode || 'end', live: s && isObj(s.sq) && isObj(s.sq.live) ? s.sq.live : {}, res: both.sq.res };
    return out;
  }
  return { both: both, a: side(a), b: side(b) };
}
// The plan itself: ticks { lesson: day }, then study times.
function mergeTicks(a, b, base) {
  var m = {}; keysOf(a, b).forEach(function (id) {
    var x = a[id], y = b[id], z = base && base[id];
    if (x && y) m[id] = x === y ? x : x === z ? y : y === z ? x : x < y ? x : y;
    else if ((x || y) !== z) m[id] = x || y;   // only one copy has it: new there, or removed in the other
  });
  return m;
}
function mergeTime(a, b, done, baseLog) {
  a = isObj(a) ? a : {}; b = isObj(b) ? b : {};
  function log(t) { return (Array.isArray(t.log) ? t.log : []).filter(function (x) { return isObj(x) && x.to > x.from; }); }
  function has(t, from) { return log(t).some(function (x) { return x.from === from; }); }
  var both = { log: list('from', 'from')(log(a), log(b)).filter(function (x) { return has(a, x.from) && has(b, x.from) || !baseLog || baseLog.indexOf(x.from) < 0; }), went: {}, no: {}, ask: [] };
  keysOf(a.went, b.went).forEach(function (id) { both.went[id] = [a.went && a.went[id] || '', b.went && b.went[id] || ''].sort()[1]; });
  keysOf(a.no, b.no).forEach(function (id) { if (!done[id]) both.no[id] = 1; });
  both.ask = list()(a.ask, b.ask).filter(function (id) { return !done[id] && !both.no[id]; });
  if (a.seen || b.seen) both.seen = 1;
  function side(t) { return { run: t.run || null, log: both.log, went: both.went, ask: both.ask, no: both.no, seen: both.seen }; }   // a clock that is on stays where you started it
  return { both: both, a: side(a), b: side(b) };
}

/* A copy is { name in the browser's storage: text }. mergeAll joins two and gives a: what to save here, b: what to save online,
   base: what to remember of it, gain: what each copy got. */
function syncKeys() { return Object.keys(STORE).map(function (k) { return STORE[k]; }).concat(KEY, TKEY); }
function parse(s) { try { var x = JSON.parse(s); return isObj(x) ? x : null; } catch (e) { return null; } }
function mergeAll(a, b, base) {
  var out = { a: {}, b: {}, base: { text: {} }, gain: { a: { sites: {} }, b: { sites: {} } } }, x, y, m, oldText = base && base.text || {};
  function put(key, m) { ['a', 'b'].forEach(function (s) { var old = parse((s === 'a' ? a : b)[key]); if (!old || !same(old, m[s])) out[s][key] = JSON.stringify(m[s]); }); }
  Object.keys(STORE).forEach(function (k) {
    var key = STORE[k], t = TEXTS[k]; x = parse(a[key]); y = parse(b[key]); m = mergeSite(k, x, y, oldText[k]); if (!m) return;
    put(key, m);
    if (!same(m.both, x ? mergeSite(k, x, null).both : {})) out.gain.a.sites[ruleOf(k)] = 1;
    if (!same(m.both, y ? mergeSite(k, y, null).both : {})) out.gain.b.sites[ruleOf(k)] = 1;
    if (t && isObj(m.both[t[0]])) { out.base.text[k] = {}; out.base.text[k][t[0]] = {}; Object.keys(m.both[t[0]]).forEach(function (id) { var v = m.both[t[0]][id], o; if (!t[1]) o = v; else { o = {}; o[t[1]] = v && v[t[1]]; } out.base.text[k][t[0]][id] = o; }); }
  });
  x = parse(a[KEY]) || {}; y = parse(b[KEY]) || {}; m = mergeTicks(x, y, base && base.done); put(KEY, { a: m, b: m });
  var ta = parse(a[TKEY]) || {}, tb = parse(b[TKEY]) || {}, t = mergeTime(ta, tb, m, base && base.log); put(TKEY, t);
  out.base.done = m; out.base.log = t.both.log.map(function (e) { return e.from; });
  function gained(g, ticks, time) {
    var had = (time.log || []).map(function (e) { return e.from; });
    g.ticks = Object.keys(m).filter(function (id) { return !ticks[id]; }).length; g.unticks = Object.keys(ticks).filter(function (id) { return !m[id]; }).length;
    g.time = t.both.log.reduce(function (s, e) { return s + (had.indexOf(e.from) < 0 ? e.to - e.from : 0); }, 0); g.sites = Object.keys(g.sites);
  }
  gained(out.gain.a, x, ta); gained(out.gain.b, y, tb);
  return out;
}
function same(a, b) {   // the order of the names does not matter, and an empty group is the same as none
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every(function (x, i) { return same(x, b[i]); });
  if (isObj(a) && isObj(b)) return keysOf(a, b).every(function (k) { return same(a[k], b[k]); });
  return bare(a) && bare(b);
}
function bare(x) { return none(x) || typeof x === 'object' && !Object.keys(x).length; }

function ruleOf(k) { return RULES[k] ? k : 'lit'; }   // the three literature quizzes save in the same way

/* ------------------------------------------------------------------
   The link between the copies. A page may not read what another address saved, so the copy on
   your computer opens the online plan in a small window (plan.html#sync) and the two talk:
     online: hello   computer: give me yours   online: data   computer: save this   online: saved   computer: bye
   Nothing leaves this browser. The first time, the online window asks you to press Connect. That makes a
   secret word both copies remember, so another website cannot open the window and take your results.
------------------------------------------------------------------- */
var LINK = 'study-sync-v1', FILE = location.protocol === 'file:';
var popup = !FILE && location.hash === '#sync', talk = null, said = null;
function home() { return SITE.replace(/\/$/, ''); }
function info() { try { return parse(localStorage.getItem(LINK)) || {}; } catch (e) { return {}; } }
function setInfo(x) { try { localStorage.setItem(LINK, JSON.stringify(x)); return true; } catch (e) { return false; } }
function copyNow() { var o = {}; syncKeys().forEach(function (k) { var v = localStorage.getItem(k); if (v !== null) o[k] = v; }); return o; }
function sameCopy(a, b) { return syncKeys().every(function (k) { return a[k] === b[k]; }); }
function saveCopy(data) {   // all of it or nothing
  var keys = Object.keys(data), old = copyNow();
  try { keys.forEach(function (k) { localStorage.setItem(k, data[k]); }); return true; }
  catch (e) { keys.forEach(function (k) { localStorage.removeItem(k); }); keys.forEach(function (k) { if (old[k] !== undefined) localStorage.setItem(k, old[k]); }); return false; }
}
function secret() { var a = new Uint32Array(4); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (n) { return n.toString(36); }).join('-'); }
// A short sign of everything that is synced, to see whether you did more since the last time.
function sign(copy) {
  function plain(x) { return Array.isArray(x) ? '[' + x.map(plain).join() + ']' : isObj(x) ? '{' + Object.keys(x).sort().filter(function (k) { return !bare(x[k]); }).map(function (k) { return k + ':' + plain(x[k]); }).join() + '}' : JSON.stringify(x); }
  var done = parse(copy[KEY]) || {}, s = plain(done) + plain(mergeTime(parse(copy[TKEY]) || {}, null, done).both), h = 5381, i;
  Object.keys(STORE).forEach(function (k) { var x = parse(copy[STORE[k]]); s += k + (x ? plain(mergeSite(k, x, null).both) : '{}'); });
  for (i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36) + '.' + s.length;
}

/* ---------- on your computer ---------- */
function begin() {
  if (talk && !talk.win.closed) { talk.win.focus(); return; }
  if (navigator.onLine === false) return tell(false, 'You are offline. Connect to the internet and press Sync again. Your work here is safe.');
  var w = window.open(home() + '/plan.html#sync', '_blank', 'popup,width=480,height=460');
  if (!w) return tell(false, 'The browser blocked the sync window. Allow pop-ups for this page, then press Sync again.');
  talk = { win: w, from: Date.now(), heard: false, rounds: 0, gain: null, timer: setInterval(watch, 400) }; said = null; drawSync();
}
function watch() {
  if (talk.win.closed) stop(false, 'The sync window was closed too early. ' + (talk.rounds ? 'Press Sync again to finish.' : 'Nothing was changed.'));
  else if (!talk.heard && Date.now() - talk.from > 25000) { talk.win.close(); stop(false, 'The online plan did not answer. Check your internet and press Sync again. Nothing was changed.'); }
}
function stop(ok, words) { clearInterval(talk.timer); talk = null; tell(ok, words); }
function tell(ok, words) { said = { ok: ok, text: words }; drawSync(); }
function send(m) { talk.win.postMessage(m, home()); }
function push(m) { talk.m = m; talk.id = secret(); send({ study: 'save', id: talk.id, data: m.b }); }
function heard(e) {
  var d = e.data, i = info(), m, first, now;
  if (!talk || e.source !== talk.win || e.origin !== home() || !isObj(d)) return;
  talk.heard = true;
  if (d.study === 'hello') return send({ study: 'give', token: i.token });
  if (d.study === 'full') { talk.win.close(); return stop(false, 'The online copy could not save, because this browser has no room left for it. Nothing was changed there.'); }
  if (d.study === 'data' && isObj(d.data)) {
    if (++talk.rounds > 6) { talk.win.close(); return stop(false, 'The two copies kept changing. Close the other tabs of your courses and press Sync again.'); }
    talk.token = d.token; talk.online = d.data;
    if (!talk.id || talk.id !== d.id) talk.base = i.id && i.id === d.id ? i.base : null;   // the last sync counts only if both copies remember the same one
    m = mergeAll(copyNow(), talk.online, talk.base); if (!talk.gain) { talk.gain = m.gain; talk.first = !talk.base; }
    return push(m);
  }
  if (d.study === 'saved' && d.id === talk.id) {
    now = Object.assign({}, talk.online, talk.m.b); first = talk.first; talk.first = false;
    if (!saveCopy(mergeAll(copyNow(), now, talk.base).a)) { talk.win.close(); return stop(false, 'The online copy has your progress now, but this copy could not save the progress from there.'); }
    talk.online = now; talk.base = talk.m.base;
    if (first) askAbout();
    draw();   // may tick lessons that the new results finish, so look once more
    setInfo({ token: talk.token, id: talk.id, base: talk.base, at: Date.now(), sign: sign(copyNow()) });
    m = mergeAll(copyNow(), now, talk.base);
    if (Object.keys(m.b).length && ++talk.rounds < 6) return push(m);
    send({ study: 'bye' }); m = talk.gain; stop(true, 'Synced. The online copy got ' + gainText(m.b) + '. This copy got ' + gainText(m.a) + '.' + (m.a.sites.length ? ' If a course page is open in another tab, reload it.' : ''));
  }
}
// Tests that were passed online before the copies first met: ask about them, as the plan does on its first visit.
function askAbout() {
  load(); loadT(); readSites();
  Object.keys(BY).forEach(function (id) { if (!done[id] && !T.no[id] && T.ask.indexOf(id) < 0 && state(BY[id].c, BY[id].l).ok) T.ask.push(id); });
  saveT();
}
function gainText(g) {
  var a = []; if (g.ticks) a.push(count(g.ticks, 'tick')); if (g.unticks) a.push(count(g.unticks, 'tick') + ' removed'); if (g.time >= 6e4) a.push(time(g.time) + ' of study time');
  if (g.sites.length) a.push('answers and results in ' + g.sites.map(function (c) { return COURSES[c].name; }).join(', '));
  return a.length ? a.join(', ') : 'nothing new';
}
function atTime(ms) { var d = new Date(ms); return (stamp(d) === stamp(new Date()) ? 'today' : words(stamp(d))) + ' at ' + two(d.getHours()) + ':' + two(d.getMinutes()); }
function drawSync() {
  var box = $('sync'), i = info(), b, was; if (!FILE) { if (!LOCAL && i.at) $('note').textContent += ' Last synced with the copy on your computer ' + atTime(i.at) + '.'; return; }
  was = document.activeElement && document.activeElement.id === 'syncnow';
  b = button(talk ? 'Syncing…' : 'Sync with online', '', begin); b.id = 'syncnow';
  box.replaceChildren.apply(box, [el('div', 'row', [b, el('span', 'muted small', talk ? 'Look at the small window that opened.' : !i.at ? 'This copy and the online copy are not joined yet.' : 'Last synced ' + atTime(i.at) + '. ' + (i.sign === sign(copyNow()) ? 'Nothing new here since then.' : 'You did more here since then.'))]),
    said ? el('p', 'box ' + (said.ok ? 'good' : 'warn'), said.text) : null].filter(Boolean));
  if (was) b.focus({ preventScroll: true });
}

/* ---------- the small online window ---------- */
function serve() {
  var boss = window.opener, box = el('section'), i = info(), trusted = false, sent;
  document.body.className = 'syncing'; document.querySelector('main').append(box); box.setAttribute('aria-live', 'polite');
  function show(title, kids) { box.replaceChildren.apply(box, [el('h2', '', title)].concat(kids)); }
  function say(m) { boss.postMessage(m, '*'); }   // a page opened from a folder has no address to name. Your results go only to a trusted one.
  function give() { sent = copyNow(); say({ study: 'data', token: i.token, id: i.id, data: sent }); }
  if (!boss) { show('Sync', [el('p', '', 'Open the study plan in the CS2 folder on your computer and press “Sync with online” there.'), el('a', 'btn', 'Open the online plan')]); box.querySelector('a').href = 'plan.html'; return; }
  show('Syncing…', [el('p', 'muted', 'Waiting for the copy on your computer.')]);
  window.addEventListener('message', function (e) {
    var d = e.data, ok; if (e.source !== boss || !/^(null|file:\/\/)$/.test(e.origin) || !isObj(d)) return;
    if (d.study === 'give') {
      if (i.token && d.token === i.token) { trusted = true; return give(); }
      ok = button('Connect', 'go', function () { i = { token: secret(), id: i.id, at: i.at }; if (!setInfo(i)) return show('Not possible', [el('p', '', 'This browser is not saving anything for this page. Private windows do that.')]); trusted = true; show('Syncing…', []); give(); });
      show('Join your two copies?', [el('p', '', 'This brings your ticks, study times and test results from the study plan on your computer together with this online copy. Nothing you did in either copy is lost.'),
        el('p', '', 'Press Connect only if you have just pressed “Sync with online” yourself. You need to do this once.'), el('div', 'row', [ok, button('Cancel', '', function () { window.close(); })])]);
      ok.focus();
    }
    if (d.study === 'save' && trusted && isObj(d.data) && typeof d.id === 'string') {
      if (!sameCopy(sent, copyNow())) return give();   // you did something online in the meantime: join again
      if (!Object.keys(d.data).every(function (k) { return syncKeys().indexOf(k) >= 0 && typeof d.data[k] === 'string' && parse(d.data[k]); })) return;
      if (!saveCopy(d.data)) return say({ study: 'full' });
      i.id = d.id; i.at = Date.now(); setInfo(i); sent = copyNow(); say({ study: 'saved', id: d.id });
    }
    if (d.study === 'bye' && trusted) { show('Synced', [el('p', '', 'Both copies are the same now. You can close this window.')]); setTimeout(function () { window.close(); }, 1200); }
  });
  say({ study: 'hello' });
}

return { popup: popup, serve: serve, draw: drawSync, heard: heard, mergeAll: mergeAll, sign: sign };
})();
