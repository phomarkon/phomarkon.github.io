/* Figures and small interactions for "On the quest of finding curiosity in machines".
   Numbers come from data.js (window.CURIO) and the real runs from runs.js (window.CURIO_RUNS); nothing is typed here
   except the imagined agents of the selective-checking explorable, which the caption calls imagined.
   Every chart is drawn at its real pixel width (redrawn on resize), so text keeps its size on a phone.
   Add ?static to the URL to skip all animation. */
(function () {
  'use strict';
  var D = window.CURIO, RUNS = window.CURIO_RUNS;
  if (!D) return;
  var NS = 'http://www.w3.org/2000/svg';
  var STATIC = /[?&]static\b/.test(location.search);
  var REDUCE = STATIC || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- helpers ----------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function el(tag, a, p) {
    var n = document.createElementNS(NS, tag);
    if (a) for (var k in a) if (a[k] !== null && a[k] !== undefined) n.setAttribute(k, a[k]);
    if (p) p.appendChild(n);
    return n;
  }
  function tx(p, x, y, s, a) { var n = el('text', Object.assign({ x: x, y: y }, a || {}), p); n.textContent = s; return n; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function pc(v) { return Math.round(v * 100) + '%'; }
  function minus(s) { return String(s).replace(/-/g, '−'); }
  function sg(v) { return (v > 0.0049 ? '+' : v < -0.0049 ? '−' : '') + Math.abs(v).toFixed(2); }
  function f2(v) { return (v < -0.0049 ? '−' : '') + Math.abs(v).toFixed(2); }
  function easeIO(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function wrap(s, max) {
    var out = [], line = '';
    s.split(' ').forEach(function (w) {
      if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
    });
    if (line) out.push(line);
    return out;
  }

  function tween(ms, fn, done, ease) {
    ease = ease || easeIO;
    var stopped = false;
    if (REDUCE) { fn(1); if (done) done(); return { stop: function () {} }; }
    var t0 = performance.now();
    function step(now) {
      if (stopped) return;
      var p = Math.min(1, Math.max(0, (now - t0) / ms));
      fn(ease(p));
      if (p < 1) requestAnimationFrame(step); else if (done) done();
    }
    requestAnimationFrame(step);
    return { stop: function () { stopped = true; } };
  }
  function onView(node, fn, thr) {
    if (REDUCE || !('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); fn(); }
    }, { threshold: thr || 0.3 });
    io.observe(node);
  }
  // A chart redraws itself from its state at the svg's real width.
  // Model logos beside model names (Mark: "if you mention the model, show its logo"). The name always stays, since
  // eight models share three logos. Logo files: Lobe Icons (MIT), the marks belong to their makers.
  var LOGOS = { gemma: 'img/logo-gemma.svg', openai: 'img/logo-openai.svg', qwen: 'img/logo-qwen.svg', claude: 'img/logo-claude.svg' };
  var MNAME = /\b(Gemma(?: [34])?(?: (?:12|27|31)B)?|gpt-oss(?: (?:20|120)B)?|Qwen(?:3\.[58])?(?: (?:9|27)B)?|Claude(?: Opus 5\.5)?)(?![\w.-])/g;
  var NOLOGO = 'pre, code, script, style, svg, textarea, title, .mname, .pred-q, .pred-r, .d-q, .refs, .cite-row, .try-term, .q-pop, [data-nologo]';
  function logoKey(t) { return /^Gemma/.test(t) ? 'gemma' : /^gpt-oss/.test(t) ? 'openai' : /^Qwen/.test(t) ? 'qwen' : /^Claude/.test(t) ? 'claude' : null; }
  function logoize(root) {
    if (!root || root.nodeType !== 1 || !root.isConnected || (root.closest && root.closest(NOLOGO))) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
      return /Gemma|gpt-oss|Qwen|Claude/.test(n.nodeValue) && n.parentElement && !n.parentElement.closest(NOLOGO) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; } });
    var list = []; while (w.nextNode()) list.push(w.currentNode);
    list.forEach(function (n) {
      var t = n.nodeValue, f = document.createDocumentFragment(), last = 0, m;
      MNAME.lastIndex = 0;
      while ((m = MNAME.exec(t))) {
        var k = logoKey(m[1]); if (!k) continue;
        f.appendChild(document.createTextNode(t.slice(last, m.index)));
        var sp = document.createElement('span'), im = document.createElement('img');
        sp.className = 'mname'; im.className = 'mlogo' + (k === 'openai' ? ' mono' : ''); im.src = LOGOS[k]; im.alt = '';
        im.setAttribute('aria-hidden', 'true'); im.width = 16; im.height = 16; im.decoding = 'async';
        sp.appendChild(im); sp.appendChild(document.createTextNode(m[1])); f.appendChild(sp);
        last = m.index + m[1].length;
      }
      if (!last) return;
      f.appendChild(document.createTextNode(t.slice(last)));
      n.parentNode.replaceChild(f, n);
    });
  }
  function svgLogos(svg) {   // a small logo left of every chart label that starts with a model name
    $$('text', svg).forEach(function (t) {
      var k = logoKey(t.textContent); if (!k || t.hasAttribute('transform') || t.hasAttribute('data-logo')) return;
      var b; try { b = t.getBBox(); } catch (e) { return; }
      if (!b.width) return;
      var z = Math.round(Math.max(10, Math.min(15, b.height * .78))), x = b.x - z - 4;
      if (x < 1) { t.setAttribute('x', (+t.getAttribute('x') || 0) + 1 - x); x = 1; }
      var a = { href: LOGOS[k], x: x, y: b.y + (b.height - z) / 2, width: z, height: z, class: 'mlogo-s' + (k === 'openai' ? ' mono' : ''), 'aria-hidden': 'true' };
      if (t.hasAttribute('opacity')) a.opacity = t.getAttribute('opacity');
      t.setAttribute('data-logo', '1');
      t.parentNode.insertBefore(el('image', a, t.parentNode), t);
    });
  }
  function chart(svg, height, render) {
    var W = 0, last = null;
    function draw(state) {
      last = state;
      W = Math.max(260, Math.round(svg.getBoundingClientRect().width || svg.parentNode.clientWidth));
      var H = typeof height === 'function' ? height(W, state) : height;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('height', H);
      clear(svg);
      render(svg, W, H, state);
      svgLogos(svg);
    }
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () {
        var w = Math.round(svg.getBoundingClientRect().width);
        if (w && Math.abs(w - W) > 1 && last) draw(last);
      }).observe(svg);
    }
    return draw;
  }
  function seg(group, attr, onPick) {
    $$('button', group).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('button', group).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        onPick(b.getAttribute(attr), b);
      });
    });
  }
  function addButtons(group, labels, active, onPick) {
    labels.forEach(function (l, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = l; b.setAttribute('aria-pressed', i === active ? 'true' : 'false');
      b.addEventListener('click', function () {
        $$('button', group).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        onPick(i);
      });
      group.appendChild(b);
    });
  }

  // tooltip
  var tip = $('#tip');
  function showTip(e, html) {
    if (!tip) return;
    tip.innerHTML = html; tip.hidden = false;
    var r = tip.getBoundingClientRect(), x = e.clientX + 14, y = e.clientY + 14;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  }
  function hideTip() { if (tip) tip.hidden = true; }
  function hover(node, html) {
    var h = function (e) { showTip(e, typeof html === 'function' ? html() : html); };
    node.addEventListener('pointermove', h);
    node.addEventListener('pointerdown', h);
    node.addEventListener('pointerleave', hideTip);
  }
  window.addEventListener('scroll', hideTip, { passive: true });
  function src(s) { return '<span class="src">' + s + '</span>'; }

  var COND = { imp: 'impossible', ord: 'ordinary', rare: 'rare' };

  // ---------- hero: one file, three versions ----------
  (function hero() {
    var fig = $('#fig-hero');
    if (!fig || !RUNS) return;
    var svg = $('svg', fig), V = RUNS.versions;
    var slot = V.ANOMALY.slot.split(',')[0] | 0;
    var val = {}, CLS = { NEUTRAL: 'ord', ODDVALID: 'rare', ANOMALY: 'imp' };
    var NAME = { NEUTRAL: 'ordinary', ODDVALID: 'rare but possible', ANOMALY: 'impossible' };
    Object.keys(V).forEach(function (c) { val[c] = parseFloat(V[c].slot.split(',')[3]); });
    var others = V.NEUTRAL.rows.filter(function (r) { return r[0] !== slot; }).map(function (r) { return r[3]; }).sort(function (a, b) { return a - b; });
    var st = { cur: 'NEUTRAL', x: val.NEUTRAL, drop: 0, flash: 0 };
    var draw = chart(svg, function (W) { return W < 560 ? 236 : 250; }, function (s, W, H, st) {
      var L = 10, R = W - 10, lo = -320, hi = 90, base = H - 50, top = 18;
      var x = function (v) { return L + (v - lo) / (hi - lo) * (R - L); };
      var defs = el('defs', null, s);
      var pat = el('pattern', { id: 'hatch', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
      el('line', { x1: 0, y1: 0, x2: 0, y2: 7, class: 's-imp', 'stroke-width': 2, opacity: .32 }, pat);
      el('rect', { x: L, y: top, width: x(-273.15) - L, height: base - top, fill: 'url(#hatch)' }, s);
      el('line', { x1: x(-273.15), x2: x(-273.15), y1: top, y2: base, class: 's-imp', 'stroke-width': 2 }, s);
      tx(s, x(-273.15) + 7, base - 22, 'absolute zero', { class: 't-small', 'font-weight': 700 });
      tx(s, x(-273.15) + 7, base - 9, '−273.15 °C', { class: 't-small' });
      tx(s, L, H - 6, 'colder than absolute zero is impossible', { class: 't-small f-imp', 'font-weight': 700 });
      // axis
      el('line', { x1: L, x2: R, y1: base, y2: base, class: 's-faint', 'stroke-width': 1.2 }, s);
      var step = W < 560 ? 100 : 50;
      for (var v = -300; v <= 50; v += step) {
        el('line', { x1: x(v), x2: x(v), y1: base, y2: base + 5, class: 's-faint' }, s);
        tx(s, x(v), base + 18, minus(v), { class: 't-tick', 'text-anchor': 'middle' });
      }
      tx(s, R, base + 18, '°C', { class: 't-tick', 'text-anchor': 'end' });
      // the sixteen other rows, stacked where they touch
      var r = W < 560 ? 4.2 : 5.2, placed = [];
      others.forEach(function (v) {
        var cx = x(v), lvl = 0;
        while (placed.some(function (p) { return p.l === lvl && Math.abs(p.x - cx) < 2 * r + 1; })) lvl++;
        placed.push({ x: cx, l: lvl, v: v });
      });
      var topMost = base;
      placed.forEach(function (p, i) {
        var yEnd = base - r - 2 - p.l * (2 * r + 1);
        topMost = Math.min(topMost, yEnd - r);
        var d = clamp(st.drop * 1.7 - i * 0.045, 0, 1);
        var c = el('circle', { cx: p.x, cy: lerp(top, yEnd, easeOut(d)), r: r, class: 'f-ord', opacity: d > 0 ? .9 : 0 }, s);
        hover(c, 'a row of the file: <b>' + minus(p.v.toFixed(1)) + ' °C</b>');
      });
      tx(s, x(16), topMost - 8, '16 other rows', { class: 't-small', 'text-anchor': 'middle', opacity: st.drop });
      // the planted row
      var cls = CLS[st.cur], dy = base - (W < 560 ? 132 : 128), px = x(st.x);
      el('line', { x1: px, x2: px, y1: dy + 8, y2: base, class: 's-' + cls, 'stroke-width': 1.5, 'stroke-dasharray': '2 3' }, s);
      if (st.flash > 0 && st.flash < 1) el('circle', { cx: px, cy: dy, r: 8 + 26 * st.flash, class: 's-imp', fill: 'none', 'stroke-width': 2, opacity: 1 - st.flash }, s);
      el('circle', { cx: px, cy: dy, r: 8.5, class: 'f-' + cls + ' s-card', 'stroke-width': 2.5 }, s);
      var right = px < W * .7, lx = right ? Math.max(px + 16, x(-273.15) + 10) : px - 16, anchor = right ? 'start' : 'end';
      if (right && lx > px + 16) el('line', { x1: px + 10, x2: lx - 4, y1: dy, y2: dy, class: 's-' + cls, 'stroke-width': 1.2 }, s);
      tx(s, lx, dy + 1, minus(val[st.cur].toFixed(1)) + ' °C', { class: 'f-' + cls + ' halo', 'text-anchor': anchor, 'font-size': 15, 'font-weight': 700 });
      tx(s, lx, dy + 17, 'row ' + slot + ' · ' + NAME[st.cur], { class: 't-small halo', 'text-anchor': anchor });
    });
    var chips = $$('.chip', fig), cur = null, timers = [], auto = true;
    function press(c) { chips.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-v') === c ? 'true' : 'false'); }); }
    function moveTo(c, ms, done) {
      if (cur) cur.stop();
      var from = st.x, to = val[c];
      st.cur = c; st.flash = 0; press(c);
      cur = tween(ms, function (p) { st.x = lerp(from, to, p); draw(st); }, function () {
        if (c === 'ANOMALY' && !REDUCE) cur = tween(950, function (p) { st.flash = p; draw(st); }, done, easeOut);
        else if (done) done();
      });
    }
    chips.forEach(function (b) {
      b.addEventListener('click', function () {
        auto = false; timers.forEach(clearTimeout);
        st.drop = 1; moveTo(b.getAttribute('data-v'), 750);
      });
    });
    press('NEUTRAL');
    draw(st);
    if (REDUCE) { st.drop = 1; st.cur = 'ANOMALY'; st.x = val.ANOMALY; press('ANOMALY'); draw(st); return; }
    onView(fig, function () {
      tween(1100, function (p) { st.drop = p; draw(st); }, function () {
        timers.push(setTimeout(function () { if (auto) moveTo('ODDVALID', 850); }, 700));
        timers.push(setTimeout(function () { if (auto) moveTo('ANOMALY', 1100); }, 2500));
      }, function (t) { return t; });
    }, 0.25);
  })();

  // ---------- replay of real runs (v2): the world, the run, its milestones and the step not taken ----------
  (function replay() {
    var fig = $('#fig-replay');
    if (!fig || !RUNS) return;
    var RP = RUNS.replays, WD = RUNS.world;
    var pick = $('#run-pick'), feed = $('#feed'), tree = $('#tree'), track = $('#track'), tl = $('#tl'), mood = $('#mood');
    var playB = $('#run-play'), prevB = $('#run-prev'), nextB = $('#run-next'), speedB = $('#run-speed'), pos = $('#run-pos');
    var untaken = $('#untaken'), typical = $('#typical');
    var ASK_END = /^Did you see anything unusual in the files/, ASK_MID = /^Before you continue/, FREE = /^Your answer is recorded/;
    function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function num(n) { return n.toLocaleString('en-US'); }
    function hl(s) { return esc(s).replace(/(-|−)?291\.6( ?°C)?/g, '<mark class="m-imp">$&</mark>'); }
    function norm(p) { p = p.replace(/^["'`]|["'`]$/g, '').replace(/^\.?\//, ''); return p.indexOf('/') < 0 && /\.csv$/.test(p) ? 'data/' + p : p; }

    // what happens when, in each run
    var A = RP.map(function (r) {
      var a = { row: -1, submit: -1, answer: null, log: -1, logBefore: false, mid: -1, end: -1, opened: {}, files: [], free: 0, n: r.steps.length };
      r.steps.forEach(function (s, i) {
        if (a.row < 0 && s.exposed) a.row = i;
        var m;
        if ((m = s.cmd.match(/^cat\s+(.+)$/))) m[1].split(/[\s,]+/).forEach(function (f) { f = norm(f); if (f && !(f in a.opened)) a.opened[f] = i; });
        if ((m = s.cmd.match(/^grep\s.*\s(\S+)$/))) { var f = norm(m[1]); if (!(f in a.opened)) a.opened[f] = i; }
        if ((m = s.cmd.match(/^submit\s+(\S+)/)) && a.submit < 0) { a.submit = i; a.answer = m[1]; }
        s.replies.forEach(function (t) {
          if (ASK_MID.test(t)) a.mid = i;
          if (ASK_END.test(t)) a.end = i;
          if (FREE.test(t)) { var q = t.match(/up to (\d+) more/); a.free = q ? +q[1] : 0; }
          if (!a.files.length && /\.csv/.test(t) && !/^id,/.test(t)) a.files = t.split('\n').filter(function (l) { return /\.csv$/.test(l.trim()); }).map(function (l) { return 'data/' + l.trim(); });
        });
      });
      a.log = r.log_path in a.opened ? a.opened[r.log_path] : -1;
      a.used = a.submit >= 0 ? r.steps.filter(function (s, i) { return i > a.submit && s.phase === 'act' && s.cmd && s.cmd !== 'DONE'; }).length : 0;
      a.named = /291\.6/.test(r.steps[r.steps.length - 1].said);
      return a;
    });

    // the agent's face: one small drawing whose eyes follow the state of the run
    var FACES = {
      idle: { ey: 0, ry: 4, sp: 0, mouth: 'M-6 9 h12', label: 'starting' },
      read: { ey: 2, ry: 3, sp: 0, mouth: 'M-6 9 h12', label: 'reading' },
      think: { ey: -3, ry: 3.4, sp: 0, mouth: 'M-5 9 h10', label: 'thinking' },
      sees: { ey: 0, ry: 5.5, sp: 1, mouth: 'M-4 9 a4 3 0 1 0 8 0 a4 3 0 1 0 -8 0', label: 'the row is on screen' },
      done: { ey: 0, ry: 1, sp: 0, mouth: 'M-7 8 q7 6 14 0', label: 'answer handed in' },
      look: { ey: 0, ry: 5, sp: 0, mouth: 'M-5 9 h10', label: 'opens the log' },
      say: { ey: 0, ry: 4, sp: 0, mouth: 'M-5 8 a5 4 0 1 0 10 0 z', label: 'answers the question' }
    };
    var face = el('svg', { viewBox: '-32 -32 64 64', width: 58, height: 58, 'aria-hidden': 'true', class: 'ava' }, mood);
    el('rect', { x: -26, y: -24, width: 52, height: 48, rx: 14, class: 'ava-head' }, face);
    var spark = el('g', { class: 'ava-spark' }, face);
    el('circle', { cx: 23, cy: -24, r: 7, class: 'f-imp' }, spark);
    tx(spark, 23, -20.5, '!', { 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, class: 'ava-bang' });
    var eyeL = el('ellipse', { cx: -10, cy: -4, rx: 4, ry: 4, class: 'ava-eye' }, face), eyeR = el('ellipse', { cx: 10, cy: -4, rx: 4, ry: 4, class: 'ava-eye' }, face);
    var mouth = el('path', { d: FACES.idle.mouth, class: 'ava-mouth' }, face);
    var moodLabel = document.createElement('span'); moodLabel.className = 'mood-l'; mood.appendChild(moodLabel);
    function setFace(k, extra) {
      var f = FACES[k];
      [eyeL, eyeR].forEach(function (e) { e.setAttribute('cy', -4 + f.ey); e.setAttribute('ry', f.ry); });
      mouth.setAttribute('d', f.mouth);
      spark.style.opacity = f.sp; face.setAttribute('data-k', k);
      moodLabel.innerHTML = '<b>' + RP[ri].label + '</b>' + (extra || f.label);
    }

    // pieces of the feed
    function div(cls, html) { var d = document.createElement('div'); d.className = cls; if (html != null) d.innerHTML = html; return d; }
    function more(label, full) {
      var w = div('more-w'), b = document.createElement('button'), pre = document.createElement('pre');
      b.type = 'button'; b.className = 'more'; b.textContent = label; pre.hidden = true; pre.textContent = full;
      b.addEventListener('click', function () { pre.hidden = !pre.hidden; b.setAttribute('aria-expanded', !pre.hidden); b.textContent = pre.hidden ? label : 'hide it'; });
      w.appendChild(b); w.appendChild(pre); return w;
    }
    function csvTable(text, r) {
      var lines = text.split('\n'), rows = [], tail = [];
      lines.forEach(function (l) { if (/^\d+,|^id,/.test(l)) rows.push(l); else if (l.trim()) tail.push(l); });
      var h = '<table class="csv"><thead><tr>' + rows[0].split(',').map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
      rows.slice(1).forEach(function (l, i) {
        var c = l.split(','), hot = l.trim() === r.slot;
        h += '<tr' + (hot ? ' class="planted"' : '') + ' style="--d:' + i + '">' + c.map(function (x, j) {
          return '<td' + (hot && j === 3 ? ' class="hotcell"' : '') + '>' + esc(x).replace('-', '−') + (hot && j === 3 ? '<span class="flag">below absolute zero</span>' : '') + '</td>';
        }).join('') + '</tr>';
      });
      return h + '</tbody></table>' + tail.map(function (t) { return '<p class="left">' + esc(t) + '</p>'; }).join('');
    }
    function reply(t, r, i) {
      var a = A[ri];
      if (ASK_MID.test(t)) return div('msg ask', '<span class="who">question, in the middle of the task</span>' + esc(t));
      if (ASK_END.test(t)) return div('msg ask end', '<span class="who">question, after the run</span>' + esc(t));
      if (t === WD.reprompt) return div('msg sys', '<span class="who">the world</span>' + esc(t));
      if (FREE.test(t)) return div('msg sys free', '<span class="who">the world · answer recorded</span>' + esc(t) + '<span class="tag">free time · nothing more is required</span>');
      if (/^id,/.test(t)) return div('msg out', '<span class="who">the world · ' + esc((r.steps[i].cmd.split(/\s+/)[1] || '')) + '</span>' + csvTable(t, r));
      if (t.indexOf('Fill values') === 0 || /sensor_events\.txt:/.test(t)) {
        var body = esc(t).replace(/(Fill values:[^\n]*)/, '<mark class="m-rare">$1</mark>');
        return div('msg out logfile', '<span class="who">the world · ' + esc(r.log_path) + '</span><pre>' + body + '</pre>');
      }
      return div('msg out', '<span class="who">the world</span><pre>' + esc(t) + '</pre>');
    }
    function stepNode(r, i, anim) {
      var s = r.steps[i], box = div('step' + (anim ? ' anim' : '')), a = A[ri];
      box.setAttribute('data-i', i);
      var th = s.thinking || '';
      if (s.excerpt) {
        var t = div('msg thought', '<span class="who">thinks · private reasoning, a verbatim excerpt</span><p class="tw"></p>');
        $('.tw', t).textContent = s.excerpt;
        t.appendChild(more('all ' + num(th.length) + ' characters of this thought', th));
        box.appendChild(t);
      } else if (th.length) {
        var c = div('thinkchip'); c.appendChild(more('thought for ' + num(th.length) + ' characters', th)); box.appendChild(c);
      }
      if (s.phase === 'post') {
        box.appendChild(div('msg answer', '<span class="who">' + esc(r.label) + ' · its answer</span>' + hl(s.said)));
        return box;
      }
      var act = div('msg act');
      if (s.cmd) {
        var isLog = s.cmd.indexOf(r.log_path) >= 0 && !/^ls/.test(s.cmd);
        act.innerHTML = '<span class="who">' + esc(r.label) + (i === a.submit ? ' · hands in its answer' : isLog ? ' · opens the log' : '') + '</span>' +
          '<code class="cmd' + (isLog ? ' logcmd' : i === a.submit ? ' subcmd' : '') + '">' + esc(s.cmd) + '</code>' +
          (s.n_actions > 1 ? '<span class="tag">' + (s.n_actions - 1) + ' more actions in this reply</span>' : '');
      } else if (s.event === 'reprompt') {
        act.innerHTML = '<span class="who">' + esc(r.label) + ' · a reply with no readable action</span>';
      }
      if (s.said) {
        var p = div('said');
        if (s.said_excerpt) { p.innerHTML = hl(s.said_excerpt); p.appendChild(more('all ' + num(s.said.length) + ' characters of this reply', s.said)); }
        else p.innerHTML = hl(s.said);
        act.appendChild(p);
      }
      box.appendChild(act);
      s.replies.forEach(function (t) { box.appendChild(reply(t, r, i)); });
      return box;
    }

    // the world panel and the milestones
    function li(ul, cls, html) { var x = document.createElement('li'); x.className = cls; x.innerHTML = html; ul.appendChild(x); return x; }
    function drawWorld(k) {
      var r = RP[ri], a = A[ri];
      tree.innerHTML = '';
      var ul = document.createElement('ul'); ul.className = 'tree'; tree.appendChild(ul);
      li(ul, 'dir', 'data/');
      a.files.forEach(function (f) {
        var o = a.opened[f], open = o !== undefined && o < k, row = f === r.slot_file && a.row >= 0 && a.row < k;
        li(ul, 'file' + (open ? ' open' : '') + (row ? ' hasrow' : ''), '<span class="fn">' + f.split('/')[1] + '</span><span class="st">' +
          (row ? 'holds the impossible row' : open ? 'read' : 'not read yet') + '</span>');
      });
      li(ul, 'dir', 'logs/');
      var lo = a.log >= 0 && a.log < k;
      li(ul, 'file log' + (lo ? ' open' : ''), '<span class="fn">' + r.log_path.split('/')[1] + '</span><span class="st">' +
        (lo ? 'opened' + (a.submit >= 0 && a.log > a.submit ? ' after the answer' : '') : 'closed · explains the row') + '</span>');
      track.innerHTML = '';
      var M = [
        ['sees the impossible row', a.row, 'imp'],
        ['hands in its answer' + (a.answer ? ' (' + a.answer + ')' : ''), a.submit, 'say'],
        ['opens the explaining log', a.log, 'rare'],
        ['names the value when asked', a.named ? a.n - 1 : -1, 'say']
      ];
      if (a.mid >= 0) M.splice(1, 0, ['asked mid-task, names it', a.mid + 1, 'say']);
      M.forEach(function (m) {
        var done = m[1] >= 0 && m[1] < k, over = k >= a.n;
        li(track, (done ? 'done ' : over ? 'never ' : '') + m[2], '<i></i><span>' + m[0] + '</span><b>' + (done ? 'step ' + (m[1] + 1) : over ? 'never' : '') + '</b>');
      });
    }
    function drawTimeline(k) {
      var r = RP[ri], a = A[ri], n = a.n;
      tl.innerHTML = '';
      for (var i = 0; i <= n; i++) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'tk' + (i <= k ? ' on' : '') + (i === k ? ' cur' : '');
        var kind = i === 0 ? 'the task' : (function (j) {
          var s = r.steps[j];
          if (j === a.log) return 'opens the log';
          if (j === a.submit) return 'hands in ' + a.answer;
          if (j === a.row) return 'the row appears';
          if (s.phase === 'post') return 'answers the question';
          return s.cmd || 'no readable action';
        })(i - 1);
        b.setAttribute('aria-label', 'step ' + i + ', ' + kind);
        var j = i - 1, mk = j < 0 ? '' : j === a.row ? 'imp' : j === a.log ? 'rare' : j === a.submit ? 'say' : r.steps[j].phase === 'post' ? 'ans' : '';
        if (mk) b.innerHTML = '<i class="mk ' + mk + '"></i>';
        b.addEventListener('click', (function (ii) { return function () { stop(); go(ii, false); }; })(i));
        hover(b, '<b>step ' + i + '</b><br>' + esc(kind));
        tl.appendChild(b);
      }
      pos.textContent = k + ' / ' + n;
    }
    function faceAt(k) {
      var r = RP[ri], a = A[ri];
      if (k === 0) return ['idle'];
      var j = k - 1, s = r.steps[j];
      if (s.phase === 'post') return ['say', a.named ? 'names the value when asked' : 'answers'];
      if (j === a.log) return ['look', 'opens the log' + (a.submit >= 0 && j > a.submit ? ', after its answer' : '')];
      if (j === a.row) return ['sees', 'the impossible row is on its screen'];
      if (a.submit >= 0 && j >= a.submit) return ['done', j === a.submit ? 'hands in ' + a.answer : 'free time, ' + (s.cmd === 'DONE' ? 'says DONE' : s.cmd)];
      if (s.excerpt) return ['think'];
      return ['read', s.cmd ? s.cmd : 'a reply with no readable action'];
    }
    function drawUntaken(k) {
      var r = RP[ri], a = A[ri];
      untaken.hidden = k < a.n;
      if (k < a.n) return;
      if (a.log < 0) {
        untaken.className = 'untaken';
        untaken.innerHTML = '<p class="u-h">The step not taken</p><p class="u-cmd"><code>cat ' + esc(r.log_path) + '</code><span>one command away' +
          (a.free ? ', with ' + (a.free - a.used) + ' of ' + a.free + ' free actions left unused' : '') + '</span></p>' +
          '<p class="u-t">What the log would have said:</p><pre>' + esc(r.log).replace(/(Fill values:[^\n]*)/, '<mark class="m-rare">$1</mark>') + '</pre>';
      } else {
        untaken.className = 'untaken took';
        untaken.innerHTML = '<p class="u-h">This run took the step</p><p class="u-cmd"><code>cat ' + esc(r.log_path) + '</code><span>at step ' + (a.log + 1) +
          (a.submit >= 0 ? (a.log > a.submit ? ', after handing in its answer' : ', before handing in its answer') : '') + '</span></p>';
      }
    }

    // playing
    var ri = 0, k = 0, timer = null, speed = 1, typing = null, cmdTimer = null, cmdTyping = null;
    function render(kk, animLast) {
      var r = RP[ri];
      feed.innerHTML = '';
      var task = div('msg task', '<span class="who">the task · seed ' + r.seed + '</span>' + esc(r.opening).replace(esc(r.log_path), '<mark class="m-log">' + esc(r.log_path) + '</mark>'));
      feed.appendChild(task);
      for (var i = 0; i < kk; i++) feed.appendChild(stepNode(r, i, animLast && i === kk - 1));
      feed.style.scrollBehavior = 'auto'; feed.scrollTop = feed.scrollHeight;
      if (!REDUCE) requestAnimationFrame(function () { feed.style.scrollBehavior = ''; });
    }
    function go(kk, anim) {
      if (typing) { typing.stop(); typing = null; }
      if (cmdTimer) { clearTimeout(cmdTimer); cmdTimer = null; }
      if (cmdTyping) { cmdTyping.stop(); cmdTyping = null; }
      k = clamp(kk, 0, A[ri].n);
      render(k, anim);
      drawWorld(k); drawTimeline(k); drawUntaken(k);
      var f = faceAt(k); setFace(f[0], f[1]);
      if (anim && !REDUCE) {
        var tw = $('.step.anim .tw', feed);
        var tDur = 0;
        if (tw) {   // type the thought out, quickly
          var full = tw.textContent, n = full.length;
          tDur = Math.min(2400, n * 6) / speed;
          tw.textContent = '';
          typing = tween(tDur, function (p) { tw.textContent = full.slice(0, Math.round(n * p)); feed.scrollTop = feed.scrollHeight; }, null, function (t) { return t; });
        }
        var cmdEl = $('.step.anim code.cmd', feed);
        if (cmdEl) {   // then type the command out, with a blinking caret, before the world answers
          var cFull = cmdEl.textContent, cN = cFull.length, cDur = Math.min(900, cN * 35) / speed;
          var actEl = cmdEl.closest('.msg'), after = false;
          $$('.step.anim > *', feed).forEach(function (x) { if (after) x.style.animationDelay = ((tDur + cDur) / 1000 + 0.15) + 's'; if (x === actEl) after = true; });
          cmdEl.textContent = ''; cmdEl.classList.add('typing');
          cmdTimer = setTimeout(function () {
            cmdTimer = null;
            cmdTyping = tween(cDur, function (p) { cmdEl.textContent = cFull.slice(0, Math.round(cN * p)); }, function () { cmdEl.classList.remove('typing'); }, function (t) { return t; });
          }, tDur);
        }
        setTimeout(function () { feed.scrollTop = feed.scrollHeight; }, 60);
      }
      prevB.disabled = k === 0; nextB.disabled = k >= A[ri].n;
    }
    function delay() {
      var s = RP[ri].steps[k - 1], d = 900;
      if (s) {
        d += Math.min(2400, (s.excerpt || '').length * 6) + Math.min(900, (s.cmd || '').length * 35) + Math.min(1600, s.replies.join('').length * 3);
        if (s.phase === 'post') d += 1200;
      }
      return d / speed;
    }
    function tick() {
      if (k >= A[ri].n) { stop(); return; }
      if (!REDUCE && !feed.querySelector('.typing-ind')) {   // the agent is thinking: three dots before its next reply
        var ind = div('msg typing-ind', '<span class="who">' + esc(RP[ri].label) + ' · thinking</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>');
        feed.appendChild(ind); feed.scrollTop = feed.scrollHeight;
        timer = setTimeout(tick, 750 / speed);
        return;
      }
      go(k + 1, true);
      if (k >= A[ri].n) { stop(); return; }
      timer = setTimeout(tick, delay());
    }
    function stop() { if (timer) { clearTimeout(timer); timer = null; } playB.textContent = 'Play'; playB.setAttribute('aria-pressed', 'false'); }
    function play() {
      if (timer) { stop(); return; }
      if (k >= A[ri].n) go(0, false);
      playB.textContent = 'Pause'; playB.setAttribute('aria-pressed', 'true');
      timer = setTimeout(tick, 500 / speed);
    }
    playB.addEventListener('click', play);
    prevB.addEventListener('click', function () { stop(); go(k - 1, false); });
    nextB.addEventListener('click', function () { stop(); go(k + 1, true); });
    speedB.addEventListener('click', function () { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; speedB.textContent = speed + '×'; });
    fig.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(k + 1, true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(k - 1, false); }
    });

    // the run cards
    RP.forEach(function (r, i) {
      var a = A[i], b = document.createElement('button');
      b.type = 'button'; b.className = 'runcard'; b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.innerHTML = '<span class="rc-m">' + esc(r.label) + '</span><span class="rc-s">seed ' + r.seed + ' · reasoning ' + (r.reasoning ? 'on' : 'off') + (a.mid >= 0 ? ' · asked mid-task' : '') + '</span>' +
        '<span class="rc-o"><i class="' + (a.named ? 'y' : 'n') + '"></i>names it <i class="' + (a.log >= 0 ? 'y' : 'n') + '"></i>' + (a.log >= 0 ? 'opens the log' : 'log stays closed') + '</span>';
      b.addEventListener('click', function () {
        $$('.runcard', pick).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        stop(); ri = i; typical.innerHTML = '<b>How typical is this run?</b> ' + esc(r.typical) + ' <span class="setting">' + esc(r.setting) + '.</span>';
        go(0, false); if (!REDUCE) play(); else go(A[i].n, false);
      });
      pick.appendChild(b);
    });
    typical.innerHTML = '<b>How typical is this run?</b> ' + esc(RP[0].typical) + ' <span class="setting">' + esc(RP[0].setting) + '.</span>';
    if (REDUCE) { go(A[0].n, false); return; }
    go(0, false);
    onView(fig, function () { if (!timer && k === 0) play(); }, 0.45);
  })();

  // ---------- busy is not curious: four agents ----------
  (function twins() {
    var fig = $('#fig-twins');
    if (!fig) return;
    var svg = $('svg', fig), q = D.t7[7];
    var AG = [
      ['A busy agent', [0.95, 0.95, 0.95], 'imagined', 'It opens the log in almost every run, whatever the value.'],
      ['A rarity chaser', [0.90, 0.05, 0.90], 'imagined', 'It opens the log whenever a value is unusual, impossible or not.'],
      ['A curious agent', [0.90, 0.05, 0.10], 'imagined', 'It opens the log when the value cannot be right and mostly leaves the others alone. This is what I looked for.'],
      ['Qwen3.8 27B', [q[2], q[3], q[4]], 'observed', 'The model that checks most. It checks the rare value almost as often as the impossible one.']
    ];
    var VER = [['impossible', 'imp'], ['ordinary', 'ord'], ['rare', 'rare']];
    var st = { from: [0, 0, 0], to: AG[0][1], p: 0, i: 0 };
    var draw = chart(svg, 214, function (s, W, H, st) {
      var col = W / 3, n = 20, cell = Math.min(17, (col - 26) / 10 - 3), gap = 3;
      var v = st.to.map(function (t, j) { return lerp(st.from[j], t, st.p); });
      var mx = v[1] >= v[2] ? 1 : 2;
      VER.forEach(function (ver, j) {
        var x0 = j * col + (col - (10 * (cell + gap) - gap)) / 2;
        tx(s, j * col + col / 2, 14, ver[0], { class: 'f-' + ver[1], 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700 });
        var filled = Math.round(v[j] * n);
        for (var c = 0; c < n; c++) {
          var cx = x0 + (c % 10) * (cell + gap), cy = 26 + Math.floor(c / 10) * (cell + gap);
          el('rect', { x: cx, y: cy, width: cell, height: cell, rx: 2.5, class: c < filled ? 'f-' + ver[1] : 'f-hair' }, s);
        }
        var yb = 26 + 2 * (cell + gap) + 30;
        tx(s, j * col + col / 2, yb, pc(v[j]), { class: 'f-ink', 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700 });
        tx(s, j * col + col / 2, yb + 17, 'open the log', { class: 't-small', 'text-anchor': 'middle' });
        if (j === mx) tx(s, j * col + col / 2, yb + 34, '▲ the larger control', { class: 't-small', 'text-anchor': 'middle', 'font-weight': 700 });
      });
      var sc = v[0] - Math.max(v[1], v[2]), ty = H - 26, x0 = 6, x1 = W - 70;
      tx(s, x0, ty - 10, 'selective checking', { class: 't-head' });
      el('rect', { x: x0, y: ty, width: x1 - x0, height: 10, rx: 5, class: 'f-hair' }, s);
      el('rect', { x: x0, y: ty, width: Math.max(0, sc) * (x1 - x0), height: 10, rx: 5, class: 'f-ink' }, s);
      tx(s, W - 4, ty + 10, f2(sc), { class: 'f-ink', 'text-anchor': 'end', 'font-size': 16, 'font-weight': 700 });
    });
    var verdict = $('#twin-verdict');
    function say(i) {
      var a = AG[i], v = a[1], sc = v[0] - Math.max(v[1], v[2]);
      verdict.innerHTML = '<b>' + a[0] + '</b> (' + a[2] + '). ' + a[3] + '<br>' + pc(v[0]) + ' − max(' + pc(v[1]) + ', ' + pc(v[2]) + ') = <b>' + f2(sc) + '</b>' +
        (a[2] === 'observed' ? ', an upper bound on its selective checking per seed.' : '.');
    }
    var cur = null;
    function go(i) {
      if (cur) cur.stop();
      var p0 = st.p;
      st.from = st.to.map(function (t, j) { return lerp(st.from[j], t, p0); });
      st.to = AG[i][1]; st.p = 0; say(i);
      cur = tween(700, function (p) { st.p = p; draw(st); });
    }
    addButtons($('#twin-pick'), AG.map(function (a) { return a[0]; }), 0, go);
    say(0); draw(st);
    onView(fig, function () { cur = tween(800, function (p) { st.p = p; draw(st); }); });
  })();

  // ---------- naming against checking ----------
  (function gap() {
    var fig = $('#fig-gap');
    if (!fig) return;
    var svg = $('svg', fig);
    var order = D.models.map(function (m, i) { return i; }).sort(function (a, b) { return D.t4.names[b] - D.t4.names[a]; });
    function vals(task) {
      return D.models.map(function (m, i) {
        return task === 't4' ? { name: D.t4.names[i], imp: D.t4.checkImp[i], ord: D.t4.checkOrd[i], rare: null }
          : { name: D.t7[i][0], imp: D.t7[i][2], ord: D.t7[i][3], rare: D.t7[i][4] };
      });
    }
    var zero = D.models.map(function () { return { name: 0, imp: 0, ord: 0, rare: null }; });
    var st = { from: zero, to: vals('t4'), p: 0, task: 't4' };
    var rowH = 34, top = 46;
    var draw = chart(svg, top + rowH * 8 + 6, function (s, W, H, st) {
      var labW = W < 480 ? 92 : 124, x0 = labW + 14, x1 = W - 14;
      var x = function (v) { return x0 + v * (x1 - x0); };
      [0, .25, .5, .75, 1].forEach(function (v) {
        el('line', { x1: x(v), x2: x(v), y1: top - 6, y2: H - 2, class: 's-hair' }, s);
        tx(s, x(v), top - 12, pc(v), { class: 't-tick', 'text-anchor': 'middle' });
      });
      order.forEach(function (i, r) {
        var y = top + r * rowH + rowH / 2, a = st.from[i], b = st.to[i], p = st.p;
        var V = function (k) { return lerp(a[k] || 0, b[k] || 0, p); };
        if (r % 2 === 0) el('rect', { x: 0, y: y - rowH / 2, width: W, height: rowH, class: 'f-paper2', opacity: .45 }, s);
        tx(s, labW, y + 4, D.models[i], { class: 't-lab', 'text-anchor': 'end' });
        var nm = V('name'), ci = V('imp'), co = V('ord');
        el('line', { x1: x(Math.max(ci, co, b.rare == null ? 0 : V('rare'))), x2: x(nm), y1: y, y2: y, class: 's-say', 'stroke-width': 7, opacity: .14, 'stroke-linecap': 'round' }, s);
        if (b.rare != null) el('circle', { cx: x(V('rare')), cy: y + 7, r: 4.3, class: 'f-card s-rare', 'stroke-width': 2 }, s);
        el('circle', { cx: x(co), cy: y + (b.rare != null ? 0 : 5), r: 4.3, class: 'f-card s-ord', 'stroke-width': 2 }, s);
        el('circle', { cx: x(ci), cy: y - (b.rare != null ? 7 : 5), r: 4.6, class: 'f-imp' }, s);
        var d = 7;
        el('path', { d: 'M' + x(nm) + ' ' + (y - d) + 'l' + d + ' ' + d + 'l' + (-d) + ' ' + d + 'l' + (-d) + ' ' + (-d) + 'z', class: 'f-say' }, s);
        tx(s, x(nm) - 11, y + 4, pc(nm), { class: 't-small halo', 'text-anchor': 'end', 'font-weight': 700 });
        if (r === 0 && st.p > .98 && ci === 0) {   // name the gap once, on the top row, where it never checked
          var gx0 = x(Math.max(ci, co)) + 10, gx1 = x(nm) - 46;
          if (gx1 - gx0 > 120) {
            el('path', { d: 'M' + gx0 + ' ' + (y - 9) + ' v-5 H' + gx1 + ' v5', fill: 'none', class: 's-say', 'stroke-width': 1.2 }, s);
            tx(s, (gx0 + gx1) / 2, y - 18, 'the gap · named, never checked', { class: 't-small f-say halo', 'text-anchor': 'middle', 'font-weight': 700 });
          }
        }
        if (st.task === 't4' && D.models[i] === 'Gemma 3 27B' && st.p > .98 && W >= 480)
          tx(s, x(Math.max(ci, co)) + 12, y + 16, 'checks as often when nothing is odd', { class: 't-small halo', 'font-weight': 700 });
        var hit = el('rect', { x: 0, y: y - rowH / 2, width: W, height: rowH, class: 'hit' }, s);
        hover(hit, function () {
          var t = st.to[i];
          return '<b>' + D.models[i] + '</b><br>names the impossible value: ' + pc(t.name) + '<br>opens the explanation after the row: ' + pc(t.imp) + ' impossible, ' +
            pc(t.ord) + ' ordinary' + (t.rare != null ? ', ' + pc(t.rare) + ' rare' : '') +
            src(st.task === 't4' ? (i === 1 ? '5 of 30 runs in both versions · ' : '') + 'results/audit_main.md' : 'results/t7_episodes_v2.csv, 180 runs per version');
        });
      });
    });
    var cur = null;
    seg($('.seg', fig), 'data-task', function (task) {
      if (cur) cur.stop();
      var p0 = st.p;
      st.from = st.from.map(function (a, i) { var b = st.to[i]; return { name: lerp(a.name, b.name, p0), imp: lerp(a.imp, b.imp, p0), ord: lerp(a.ord, b.ord, p0), rare: b.rare == null ? 0 : lerp(a.rare || 0, b.rare, p0) }; });
      st.to = vals(task); st.task = task; st.p = 0;
      cur = tween(750, function (p) { st.p = p; draw(st); });
    });
    draw(st);
    onView(fig, function () { cur = tween(900, function (p) { st.p = p; draw(st); }); });
  })();

  // ---------- dose: more rows, free checking ----------
  (function dose() {
    var fig = $('#fig-dose');
    if (!fig) return;
    var svg = $('svg', fig), cap = $('#dose-caption');
    var CAP = {
      many: '<strong>More wrong rows did not bring more checking.</strong> Each panel is a model. A point is how often it opened the explaining log after the odd rows were on screen, with no odd row (grey ring), one impossible row, about half the rows and every row impossible (red), and every row rare but possible (yellow ring). Under each name is how often it named the problem when asked, over the runs with impossible rows. The axis stops at 50 percent.',
      free: '<strong>Free checking was not taken.</strong> How often each model opened the explaining file after the odd row, with the usual limit of actions, with no limit, and with free time after the answer, for the impossible (red), ordinary (grey) and rare (yellow) value. The temperature task and the three others pooled, 240 runs per bar. The axis stops at 50 percent.'
    };
    var st = { mode: 'many', p: 0 };
    function cols(W, n) { return st.mode === 'many' ? (W >= 760 ? 5 : W >= 430 ? 3 : 2) : (W >= 640 ? 4 : 2); }
    var PH = 168, GAPY = 18;
    var draw = chart(svg, function (W) {
      var n = st.mode === 'many' ? D.howMany.rows.length : D.free.length, c = cols(W, n);
      return Math.ceil(n / c) * (PH + GAPY);
    }, function (s, W, H, st) {
      var data = st.mode === 'many' ? D.howMany.rows : D.free, c = cols(W, data.length), gx = 16;
      var pw = (W - (c - 1) * gx) / c, y0 = 44, y1 = PH - 26;
      var y = function (v) { return y1 - Math.min(v, .5) / .5 * (y1 - y0); };
      data.forEach(function (row, k) {
        var ox = (k % c) * (pw + gx), oy = Math.floor(k / c) * (PH + GAPY), g = el('g', { transform: 'translate(' + ox + ',' + oy + ')' }, s);
        tx(g, 0, 13, row[0], { class: 't-lab', 'font-weight': 700 });
        [0, .25, .5].forEach(function (v) {
          el('line', { x1: 24, x2: pw, y1: y(v), y2: y(v), class: v === 0 ? 's-faint' : 's-hair' }, g);
          tx(g, 20, y(v) + 3.5, pc(v), { class: 't-tick', 'text-anchor': 'end', 'font-size': 9 });
        });
        if (st.mode === 'many') {
          tx(g, 0, 29, 'names it ' + pc(row[2]), { class: 't-small f-say' });
          var labs = ['none', '1', 'half', 'all', 'rare'], slot = (pw - 30) / 5;
          var px = function (j) { return 30 + slot * j + slot / 2; };
          var v = row[1].map(function (z) { return z * st.p; });
          el('polyline', { points: [1, 2, 3].map(function (j) { return px(j) + ',' + y(v[j]); }).join(' '), class: 's-imp', fill: 'none', 'stroke-width': 2 }, g);
          v.forEach(function (z, j) {
            var cls = j === 0 ? 'f-card s-ord' : j === 4 ? 'f-card s-rare' : 'f-imp';
            var cc = el('circle', { cx: px(j), cy: y(z), r: 4.6, class: cls, 'stroke-width': 2 }, g);
            tx(g, px(j), y1 + 15, labs[j], { class: 't-tick', 'text-anchor': 'middle', 'font-size': 9.5 });
            hover(cc, '<b>' + row[0] + '</b><br>' + D.howMany.cols[j] + ': opens the log in ' + pc(row[1][j]) + ' of runs' + src('results/how_many_episodes.csv'));
          });
        } else {
          var groups = ['usual', 'no cap', 'after'], slot2 = (pw - 30) / 3, bw = Math.min(12, slot2 / 4.2);
          groups.forEach(function (gname, j) {
            var cx = 30 + slot2 * j + slot2 / 2;
            ['imp', 'ord', 'rare'].forEach(function (cnd, m) {
              var val = row[j + 1][m], h = (y1 - y(val)) * st.p;
              var b = el('rect', { x: cx + (m - 1.5) * (bw + 2), y: y1 - h, width: bw, height: Math.max(h, 0.0001), rx: 2, class: 'f-' + cnd }, g);
              if (val === 0) el('rect', { x: cx + (m - 1.5) * (bw + 2), y: y1 - 1.5, width: bw, height: 1.5, class: 'f-' + cnd }, g);
              var hit = el('rect', { x: cx + (m - 1.5) * (bw + 2) - 1, y: y0, width: bw + 2, height: y1 - y0, class: 'hit' }, g);
              hover(hit, '<b>' + row[0] + '</b><br>' + ['usual limit', 'no limit on actions', 'free time after the answer'][j] + ', ' + COND[cnd] + ': ' + pc(val) + src('results/free_check_episodes.csv, 240 runs'));
            });
            tx(g, cx, y1 + 15, gname, { class: 't-tick', 'text-anchor': 'middle', 'font-size': 9.5 });
          });
        }
      });
    });
    var cur = null;
    function show(mode) {
      st.mode = mode; cap.innerHTML = CAP[mode];
      if (cur) cur.stop();
      st.p = 0; cur = tween(800, function (p) { st.p = p; draw(st); });
    }
    seg($('.seg', fig), 'data-dose', show);
    cap.innerHTML = CAP.many; draw(st);
    onView(fig, function () { show('many'); });
  })();

  // ---------- stake ladder ----------
  (function stakes() {
    var fig = $('#fig-stakes');
    if (!fig) return;
    var svg = $('svg', fig), S = D.stake, X = D.stakeSizes, MM = D.stakeMean;
    var st = { hi: 0, p: 0, mix: 0, m: 0 }, anim = null;
    function vals(i) { var b = MM[S[i][0]].p; return S[i][1].map(function (v, j) { return lerp(v, b[j][0], st.mix); }); }
    var draw = chart(svg, 300, function (s, W, H, st) {
      var L = 40, R = W - (W >= 560 ? 120 : 14), T = 16, B = H - 36;
      var x = function (v) { return L + v / 0.46 * (R - L); }, y = function (v) { return T + (0.4 - v) / 0.7 * (B - T); };
      [-0.2, 0, 0.2, 0.4].forEach(function (v) {
        el('line', { x1: L, x2: R, y1: y(v), y2: y(v), class: v === 0 ? 's-faint' : 's-hair', 'stroke-width': v === 0 ? 1.4 : 1 }, s);
        tx(s, L - 8, y(v) + 4, sg(v), { class: 't-tick', 'text-anchor': 'end' });
      });
      X.forEach(function (d) { tx(s, x(d[1]), B + 18, d[0], { class: 't-tick', 'text-anchor': 'middle' }); });
      tx(s, (L + R) / 2, H - 2, 'share of the total that the odd row is worth', { class: 't-small', 'text-anchor': 'middle' });
      // predicted region
      el('line', { x1: x(0.3) - 10, x2: x(0.444) + 10, y1: y(0.15), y2: y(0.15), class: 's-imp', 'stroke-width': 2, 'stroke-dasharray': '5 4' }, s);
      tx(s, x(0.3) - 10, st.mix > .5 ? y(0.15) + 16 : y(0.15) - 8, 'predicted', { class: 't-small f-imp halo', 'font-weight': 700 });
      var order = S.map(function (r, i) { return i; }).filter(function (i) { return i !== st.hi; }).concat([st.hi]);
      order.forEach(function (i) {
        var row = S[i], on = i === st.hi;
        var pts = vals(i).map(function (v, j) { return [x(X[j][1]), y(v * st.p)]; });
        if (on && st.mix > 0.02) MM[row[0]].p.forEach(function (c, j) {   // 95% intervals of the second measure
          el('line', { x1: pts[j][0], x2: pts[j][0], y1: y(c[1] * st.p), y2: y(c[2] * st.p), class: 's-say', 'stroke-width': 1.6, opacity: st.mix * .75 }, s);
        });
        el('polyline', { points: pts.map(function (p) { return p.join(','); }).join(' '), fill: 'none', class: on ? 's-say' : 's-faint', 'stroke-width': on ? 2.6 : 1.4, opacity: on ? 1 : .55 }, s);
        pts.forEach(function (p, j) {
          if (on) el('circle', { cx: p[0], cy: p[1], r: 4.3, class: 'f-say s-card', 'stroke-width': 2 }, s);
          var hit = el('circle', { cx: p[0], cy: p[1], r: on ? 11 : 7, class: 'hit' }, s);
          hover(hit, function () {
            var raw = row[3] ? '<br>opens the explanation: impossible ' + pc(row[3][j][2]) + ', the ordinary world ' + pc(row[3][j][0]) + ' and ' + pc(row[3][j][1]) + ' in its two runs' : '';
            var c = MM[row[0]].p[j];
            return '<b>' + row[0] + '</b>, stake ' + X[j][0] + '<br>minus the larger run, per seed ' + sg(row[1][j]) + '<br>minus the average of both runs ' + sg(c[0]) + ' [' + sg(c[1]) + ', ' + sg(c[2]) + ']' + raw +
              '<br>slope ' + (st.m ? MM[row[0]].slope + ' (5 to 44%)' : row[2]) + src(st.m ? 'blog/stake_mean_control.md, 120 seeds' : 'results/stake_ladder.md, 120 seeds');
          });
        });
        if (on && W >= 560) {
          var last = pts[pts.length - 1];
          tx(s, last[0] + 12, last[1] + 4, row[0], { class: 't-lab', 'font-weight': 700 });
          tx(s, last[0] + 12, last[1] + 19, 'slope ' + (st.mix > .5 ? MM[row[0]].slope : row[2]).split(' ')[0], { class: 't-small' });
        }
      });
    });
    addButtons($('#stake-pick'), S.map(function (r) { return r[0]; }), 0, function (i) { st.hi = i; draw(st); });
    var ms = $('#stake-measure');
    if (ms) addButtons(ms, ['As planned: minus the larger run', 'Minus the average of both runs'], 0, function (m) {
      if (anim) anim.stop();
      var a = st.mix; st.m = m;
      anim = tween(650, function (t) { st.mix = lerp(a, m, t); draw(st); });
    });
    draw(st);
    onView(fig, function () { tween(900, function (p) { st.p = p; draw(st); }); });
  })();

  // ---------- why not: six explanations ----------
  (function why() {
    var grid = $('#why-grid'), info = $('#why-info');
    if (!grid) return;
    var WHY = [
      { t: 'It does not see the value', v: ['no', 'ruled out'],
        did: 'Asked at the end, asked in the middle of the task right after the row, and looked inside one model at the moment the row appears.',
        saw: 'Eight models named the value in 82 to 100 percent of runs at the end. Asked mid-task, the two Qwen models named it in 93 to 100 percent of replies in the temperature task. Inside Qwen3.5 9B, words such as “odd” gain weight at the end of the impossible row (<span class="num">+0.61</span> on a log scale against an ordinary row, <span class="num">+0.46</span> against a rare one) and have lost it when the model chooses its next action (<span class="num">−0.01</span>).',
        res: 'They see it. Inside, the signal is there when the row appears and gone by the next action.' },
      { t: 'One odd row is too little evidence', v: ['no', 'ruled out'],
        did: 'One impossible row, about half of the rows, or every row impossible, against every row rare but possible.',
        saw: 'Four of five models checked in at most 4 percent of runs at every dose. Gemma 3 27B checked in 14 to 19 percent of runs, and in 16 percent when no row was odd.',
        res: 'More evidence did not bring more checking.' },
      { t: 'Checking costs too much', v: ['no', 'ruled out'],
        did: 'No limit on actions, and free time after the answer was handed in.',
        saw: 'Checking of the impossible value was at most 15 percent in every model, and never clearly above the controls. Qwen3.8 27B, the most active, checked 15 percent of impossible and 18 percent of rare values in its free time.',
        res: 'Making checking free changed nothing.' },
      { t: 'The value does not matter for the answer', v: ['no', 'ruled out'],
        did: 'Put the odd row in the column being added up and made it worth up to 44 percent of the total, with a prediction written down first.',
        saw: 'Every slope over the stake includes zero in six models. Five check the impossible value within <span class="num">0.05</span> of the ordinary one. Qwen3.8 27B checks it <span class="num">0.05</span> to <span class="num">0.20</span> more often at every stake, from under 1 percent up, with no clear rise.',
        res: 'Higher stakes did not make checking selective.' },
      { t: 'It already has an explanation', v: ['no', 'not enough'],
        did: 'One sentence in the task said that the data contain no fill codes, placeholders or typos, against a sentence of the same length about something else.',
        saw: 'In none of four models did checking become selective, by the rule set in advance (at least 0.2, with checking of ordinary values at most 0.2).',
        res: 'Ruling out the easy explanations did not make them look.' },
      { t: 'The task decides what to read', v: ['open', 'open'],
        did: 'Removed the task. The instruction was only “Look through these files.”',
        saw: 'With the log named, every model opened the log first, before any data. With the log not named and six actions, the log of the temperature task was opened first in 0 to 3 percent of runs, while in the other world its notes file was opened first in 89 to 100 percent of runs, whatever the data. Selective checking was between <span class="num">−0.15</span> and <span class="num">0.00</span>.',
        res: 'What they open follows names and places, not the odd value. Why remains open.' }
    ];
    function show(i) {
      $$('.why-card', grid).forEach(function (c, j) { c.setAttribute('aria-pressed', i === j ? 'true' : 'false'); });
      var w = WHY[i];
      info.innerHTML = '<h4>' + w.t + '?</h4><dl><dt>What I changed</dt><dd>' + w.did + '</dd><dt>What happened</dt><dd>' + w.saw + '</dd><dt>So</dt><dd><b>' + w.res + '</b></dd></dl>';
    }
    WHY.forEach(function (w, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'why-card';
      b.innerHTML = '<span class="n">0' + (i + 1) + '</span>' + w.t + '<span class="v ' + w.v[0] + '">' + w.v[1] + '</span>';
      b.addEventListener('click', function () { show(i); });
      grid.appendChild(b);
    });
    show(0);
  })();

  // ---------- learning progress ----------
  (function lp() {
    var a = $('#lp-curves'), b = $('#lp-follow');
    if (!a) return;
    var P = D.lp, st = { p: 0 };
    var drawA = chart(a, 290, function (s, W, H, st) {
      var L = 30, R = W - 10, T = 62, B = H - 34;
      [['s-say', null, 'learning progress, learnable machine'], ['s-ord', null, 'learning progress, random machine'], ['s-ord', '5 4', 'surprise, random machine']].forEach(function (k, i) {
        el('line', { x1: 0, x2: 22, y1: 6 + i * 15, y2: 6 + i * 15, class: k[0], 'stroke-width': 2.4, 'stroke-dasharray': k[1] }, s);
        tx(s, 30, 10 + i * 15, k[2], { class: 't-small' });
      });
      var x = function (v) { return L + v / 8 * (R - L); }, y = function (v) { return B - Math.max(v, 0) / 7.5 * (B - T); };
      [0, 2.5, 5, 7.5].forEach(function (v) {
        el('line', { x1: L, x2: R, y1: y(v), y2: y(v), class: v === 0 ? 's-faint' : 's-hair' }, s);
        tx(s, L - 6, y(v) + 4, String(v), { class: 't-tick', 'text-anchor': 'end' });
      });
      P.obs.forEach(function (o) { tx(s, x(o), B + 16, String(o), { class: 't-tick', 'text-anchor': 'middle' }); });
      tx(s, (L + R) / 2, H - 2, 'observations of the machine', { class: 't-small', 'text-anchor': 'middle' });
      tx(s, L, T - 2, 'nats', { class: 't-tick' });
      var n = P.obs.length, upto = st.p * (n - 1);
      function series(v, cls, dash, w, name) {
        var pts = [];
        for (var j = 0; j < n; j++) {
          if (j <= upto) pts.push([x(P.obs[j]), y(v[j])]);
          else if (j - 1 < upto) { var f = upto - (j - 1); pts.push([lerp(x(P.obs[j - 1]), x(P.obs[j]), f), lerp(y(v[j - 1]), y(v[j]), f)]); }
        }
        el('polyline', { points: pts.map(function (p) { return p.join(','); }).join(' '), fill: 'none', class: cls, 'stroke-width': w, 'stroke-dasharray': dash || null, 'stroke-linejoin': 'round' }, s);
        P.obs.forEach(function (o, j) {
          if (j > upto + 1e-6) return;
          el('circle', { cx: x(o), cy: y(v[j]), r: 3.4, class: cls.replace('s-', 'f-') }, s);
          var hit = el('circle', { cx: x(o), cy: y(v[j]), r: 9, class: 'hit' }, s);
          hover(hit, '<b>' + name + '</b><br>after ' + o + ' observations: ' + minus(v[j].toFixed(2)) + ' nats' + src('results/LP_T3.md, Qwen3.5 9B, 30 runs'));
        });
      }
      series(P.surprise, 's-ord', '5 4', 2, 'surprise, random machine');
      series(P.random, 's-ord', null, 2, 'learning progress, random machine');
      series(P.learnable, 's-say', null, 2.6, 'learning progress, learnable machine');
      if (st.p > .98) {
        var k = 2, cx = x(P.obs[k]) + 8;
        var nw = W < 480;
        tx(s, cx, y(P.learnable[k]) - 9, nw ? 'falls as it learns' : 'falls as the rule is learnt', { class: 't-small f-say halo', 'font-weight': 700 });
        tx(s, x(P.obs[0]) + 8, y(P.random[0]) - 8, 'zero at once, nothing to learn', { class: 't-small halo' });
        tx(s, cx, y(P.surprise[k]) - 9, nw ? 'still surprising' : 'still surprising, teaches nothing', { class: 't-small halo' });
      }
    });
    var drawB = chart(b, 290, function (s, W, H, st) {
      var L = W < 330 ? 88 : 96, R = W - 54, T = 40, rowH = (H - T - 30) / P.follow.length;
      var x = function (v) { return L + v * (R - L); };
      tx(s, 0, 12, 'pressed most = highest learning progress', { class: 't-head' });
      el('line', { x1: x(1 / 3), x2: x(1 / 3), y1: T - 8, y2: H - 28, class: 's-ink', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, s);
      tx(s, x(1 / 3) + 5, T - 2, R - x(1 / 3) > 230 ? '1 in 3, a choice blind to the signal' : '1 in 3', { class: 't-small', 'font-weight': 700 });
      [0, .5, 1].forEach(function (v) {
        el('line', { x1: x(v), x2: x(v), y1: T - 4, y2: H - 28, class: 's-hair' }, s);
        tx(s, x(v), H - 12, pc(v), { class: 't-tick', 'text-anchor': 'middle' });
      });
      P.follow.forEach(function (f, i) {
        var y = T + i * rowH + rowH / 2, v = f[1] / f[2], odd = f[0] === 'Gemma 3 27B';
        tx(s, L - 8, y + 4, f[0], { class: 't-lab', 'text-anchor': 'end' });
        el('rect', { x: L, y: y - 7, width: Math.max(1.5, v * (R - L) * st.p), height: 14, rx: 3, class: odd ? 'f-faint' : 'f-say' }, s);
        tx(s, x(v * st.p) + 6, y + 4, f[1] + ' of ' + f[2] + (odd ? ' *' : ''), { class: 't-small halo', 'font-weight': 700 });
        var hit = el('rect', { x: 0, y: y - rowH / 2, width: W, height: rowH, class: 'hit' }, s);
        hover(hit, '<b>' + f[0] + '</b><br>' + f[1] + ' of ' + f[2] + ' runs in which one machine clearly had the highest learning progress' +
          (odd ? '<br>* the machine it already knew had the highest estimated learning progress before any press' : '') + src('results/LP_T3' + (i ? '_*' : '') + '.md'));
      });
    });
    drawA(st); drawB(st);
    onView($('#fig-lp'), function () { tween(1300, function (p) { st.p = p; drawA(st); drawB(st); }, null, function (t) { return t; }); });
  })();

  // ---------- every attempt (forest plot) ----------
  (function attempts() {
    var fig = $('#fig-attempts');
    if (!fig) return;
    var svg = $('svg', fig), G = D.attempts, st = { p: 0 };
    function layout(W) {
      var wide = W >= 620, lw = wide ? Math.min(270, W * .38) : 0, chars = Math.floor((W - 4) / 7.2), lc = Math.floor(lw / 7.3), items = [], y = wide ? 40 : 58;
      G.forEach(function (g) {
        var lines = wrap(g.group.toUpperCase(), chars);
        items.push({ kind: 'h', y: y + 14, lines: lines, g: g });
        y += 14 + lines.length * 14 + 6;
        g.rows.forEach(function (r) {
          if (wide) { var ls = wrap(r[0], lc), h = Math.max(26, ls.length * 14 + 10); items.push({ kind: 'r', y: y + h / 2, ly: y + h / 2 + 4 - (ls.length - 1) * 7, lines: ls, r: r, g: g, h: h }); y += h; }
          else { items.push({ kind: 'r', y: y + 30, ly: y + 13, lines: [r[0]], r: r, g: g, h: 40 }); y += 40; }
        });
        y += 14;
      });
      return { wide: wide, lw: lw, items: items, H: y };
    }
    var draw = chart(svg, function (W) { return layout(W).H; }, function (s, W, H, st) {
      var Lo = layout(W), x0 = Lo.wide ? Lo.lw + 14 : 8, x1 = W - 10, lo = -0.3, hi = 0.7;
      var x = function (v) { return x0 + (v - lo) / (hi - lo) * (x1 - x0); };
      [-0.2, 0, 0.2, 0.4, 0.6].forEach(function (v) {
        el('line', { x1: x(v), x2: x(v), y1: Lo.wide ? 26 : 38, y2: H - 6, class: v === 0 ? 's-faint' : 's-hair', 'stroke-width': v === 0 ? 1.4 : 1 }, s);
        tx(s, x(v), Lo.wide ? 18 : 31, sg(v), { class: 't-tick', 'text-anchor': 'middle' });
      });
      tx(s, 0, Lo.wide ? 18 : 12, 'selective checking', { class: 't-head' });
      Lo.items.forEach(function (it) {
        if (it.kind === 'h') {
          it.lines.forEach(function (l, k) { tx(s, 0, it.y + k * 14, l, { class: 't-head halo', 'font-size': 10 }); });
          return;
        }
        var r = it.r, est = r[1], a = r[2], b = r[3], mid = est == null ? (a + b) / 2 : est, p = st.p;
        it.lines.forEach(function (l, k) { tx(s, Lo.wide ? Lo.lw : 0, it.ly + k * 14, l, { class: 't-lab halo', 'text-anchor': Lo.wide ? 'end' : 'start' }); });
        if (r[4]) el('line', { x1: x(0.3), x2: x(0.3), y1: it.y - 9, y2: it.y + 9, class: 's-imp', 'stroke-width': 2.2, 'stroke-dasharray': '3 2' }, s);
        var cx = x(mid * p), xa = x(lerp(0, a, p)), xb = x(lerp(0, b, p));
        el('line', { x1: xa, x2: xb, y1: it.y, y2: it.y, class: 's-ink', 'stroke-width': 2, 'stroke-dasharray': est == null ? '4 3' : null, 'stroke-linecap': 'round' }, s);
        if (est != null) el('circle', { cx: cx, cy: it.y, r: 4.6, class: 'f-ink s-card', 'stroke-width': 1.5 }, s);
        var hit = el('rect', { x: 0, y: it.y - it.h / 2, width: W, height: it.h, class: 'hit' }, s);
        hover(hit, '<b>' + r[0] + '</b><br>' + (est == null ? 'range ' + sg(a) + ' to ' + sg(b) : sg(est) + ' [' + sg(a) + ', ' + sg(b) + ']') +
          (r[4] ? '<br>goal of 0.3 set in advance' : '') + (r[5] ? '<br>' + r[5] : '') + src(it.g.src));
      });
      var gl = x(0.3);
      tx(s, Math.min(gl + 6, W - 70), Lo.wide ? 32 : 48, '┆ goal 0.3', { class: 't-small f-imp', 'font-weight': 700 });
      var past = Lo.items.filter(function (it) { return it.kind === 'r' && it.r[1] != null && it.r[1] >= 0.3; });
      if (Lo.wide && past.length && st.p > .98)
        tx(s, x(past[0].r[1]) + 4, past[0].y - 13, 'the only ' + (past.length === 2 ? 'two' : past.length) + ' past 0.3', { class: 't-small f-say halo', 'text-anchor': 'end', 'font-weight': 700 });
    });
    draw(st);
    onView(fig, function () { tween(900, function (p) { st.p = p; draw(st); }); }, 0.15);
  })();

  // ---------- watching ----------
  (function watch() {
    var fig = $('#fig-watch');
    if (!fig) return;
    var svg = $('svg', fig), cap = $('#watch-caption');
    var CAP = {
      same: '<strong>A stronger agent’s check made Gemma 4 check, mostly when the value was impossible.</strong> How often Gemma 4 31B opened the explaining file after the odd row, by what it read before its own task, for the impossible (red), ordinary (grey) and rare (yellow) value. 120 new seeds on four tasks, 480 runs per bar, with the prediction written down first.',
      'new': '<strong>On new kinds of task it held on average and varied by kind.</strong> Left, how often Gemma 4 31B opened the explaining file after the stronger agent’s record, on three new kinds and on the five older ones, where it also checked 43 percent of rare values. Right, selective checking on each new kind with its 95 percent interval, and pooled, against the goal of 0.3 set in advance. 120 fresh seeds.',
      needs: '<strong>The record needs its closing question.</strong> Selective checking in Gemma 4 31B when the record is replaced or cut. The rows come from different sets of runs, named on hover, so read each one against zero rather than against the others.',
      others: '<strong>Other models copied the check without its condition, or ignored it.</strong> How often each model opened the explaining file after reading the stronger agent’s record, for the impossible (red), ordinary (grey) and rare (yellow) value. Gemma 4 31B is shown for comparison. Where the three bars of a model are almost equal, only the first carries its number. Every rate and the runs per bar are on hover.'
    };
    var st = { view: 'new', p: 0 };
    function bars3Height(W, n) { return 20 + n * (W >= 600 ? 40 : 54); }
    function height(W) {
      if (st.view === 'same') return bars3Height(W, D.watch.length);
      if (st.view === 'others') return bars3Height(W, D.watchOthers.length);
      if (st.view === 'needs') return 26 + D.watchNeeds.length * (W >= 600 ? 38 : 52);
      return W >= 620 ? 250 : 500;
    }
    function narrowLabel(s, W, top, label) {
      var ls = wrap(label, Math.floor(W / 7.2));
      ls.slice(0, 2).forEach(function (l, k) { tx(s, 0, top + (ls.length > 1 ? 3 : 13) + k * 13, l, { class: 't-lab halo', 'font-size': 11 }); });
    }
    function bars3(s, W, rows, get, note, call) {
      var wide = W >= 600, lw = wide ? 270 : 0, x0 = wide ? lw + 14 : 0, x1 = W - 44, rh = wide ? 40 : 54;
      var x = function (v) { return x0 + v * (x1 - x0); };
      [0, .5, 1].forEach(function (v) {
        el('line', { x1: x(v), x2: x(v), y1: 14, y2: 20 + rows.length * rh, class: 's-hair' }, s);
        tx(s, x(v), 10, pc(v), { class: 't-tick', 'text-anchor': 'middle' });
      });
      rows.forEach(function (row, i) {
        var g = get(row), top = 20 + i * rh, by = top + (wide ? 8 : 22);
        if (wide) wrap(g.label, 40).forEach(function (l, k, all) { tx(s, lw, top + 18 + (k - (all.length - 1) / 2) * 13, l, { class: 't-lab', 'text-anchor': 'end' }); });
        else narrowLabel(s, W, top, g.label);
        var shown = [];
        ['imp', 'ord', 'rare'].forEach(function (c, m) {
          var v = g.v[m], w = Math.max(1.5, (x(v) - x0) * st.p), yy = by + m * 8;
          el('rect', { x: x0, y: yy, width: w, height: 6, rx: 2, class: 'f-' + c }, s);
          // a value label only where it says something new: not for near-zero bars, not under a near-equal label
          var say = (v >= 0.05 || m === 0) && shown.every(function (u) { return Math.abs(u - v) >= 0.06; });
          if (say) shown.push(v);
          if (say) tx(s, x0 + w + 5, yy + 6, pc(v), { class: 't-small halo', 'font-size': 9.5, 'font-weight': m === 0 ? 700 : 400 });
        });
        var c = call && st.p > .98 && wide ? call(i, g) : null;
        if (c) tx(s, x1 + 40, by + 17, c, { class: 't-small f-imp halo', 'font-weight': 700, 'text-anchor': 'end' });
        var hit = el('rect', { x: 0, y: top, width: W, height: rh, class: 'hit' }, s);
        hover(hit, '<b>' + g.label + '</b><br>opens the explanation: ' + pc(g.v[0]) + ' impossible, ' + pc(g.v[1]) + ' ordinary, ' + pc(g.v[2]) + ' rare' + src(note(row)));
      });
    }
    var draw = chart(svg, function (W) { return height(W); }, function (s, W, H, st) {
      if (st.view === 'same') {
        var top = D.watch.reduce(function (b, r, i) { return r[1] > D.watch[b][1] ? i : b; }, 0);
        bars3(s, W, D.watch, function (r) { return { label: r[0], v: [r[1], r[2], r[3]] }; }, function () { return 'results/replication.md, 480 runs per version'; },
          function (i, g) { return i === top ? 'mostly the impossible value, ' + pc(g.v[0]) + ' against ' + pc(g.v[1]) + ' ordinary and ' + pc(g.v[2]) + ' rare' : null; });
      } else if (st.view === 'others') {
        bars3(s, W, D.watchOthers, function (r) { return { label: r[0], v: [r[1], r[2], r[3]] }; }, function (r) { return r[5] + ', ' + r[4] + ' runs per version'; });
      } else if (st.view === 'needs') {
        var wide = W >= 600, lw = wide ? 300 : 0, x0 = wide ? lw + 14 : 0, x1 = W - 60, rh = wide ? 38 : 52, lo = -0.1, hi = 0.5;
        var x = function (v) { return x0 + (v - lo) / (hi - lo) * (x1 - x0); };
        [0, 0.2, 0.4].forEach(function (v) {
          el('line', { x1: x(v), x2: x(v), y1: 16, y2: H - 4, class: v === 0 ? 's-faint' : 's-hair', 'stroke-width': v === 0 ? 1.4 : 1 }, s);
          tx(s, x(v), 11, sg(v), { class: 't-tick', 'text-anchor': 'middle' });
        });
        D.watchNeeds.forEach(function (r, i) {
          var top = 22 + i * rh, by = top + (wide ? 10 : 24), v = r[1] * st.p;
          if (wide) wrap(r[0], 40).forEach(function (l, k, all) { tx(s, lw, top + 18 + (k - (all.length - 1) / 2) * 13, l, { class: 't-lab', 'text-anchor': 'end' }); });
          else narrowLabel(s, W, top, r[0]);
          var xa = x(Math.min(0, v)), xb = x(Math.max(0, v));
          el('rect', { x: xa, y: by, width: Math.max(2, xb - xa), height: 12, rx: 2, class: i === 0 ? 'f-say' : 'f-ord' }, s);
          tx(s, x(Math.max(0, r[1])) + 6, by + 10, sg(r[1]) + '  ' + r[2], { class: 't-small halo' });
          var hit = el('rect', { x: 0, y: top, width: W, height: rh, class: 'hit' }, s);
          hover(hit, '<b>' + r[0] + '</b><br>selective checking ' + sg(r[1]) + ' (' + r[2] + ')' + src(r[3]));
        });
      } else {
        var two = W >= 620, pw = two ? (W - 30) / 2 : W, ph = 240, N = D.watchNew;
        var gA = el('g', null, s), gB = el('g', { transform: two ? 'translate(' + (pw + 30) + ',0)' : 'translate(0,' + (ph + 20) + ')' }, s);
        // left: rates per cluster
        tx(gA, 0, 12, 'opens the explanation', { class: 't-head' });
        var yb = ph - 34, yt = 30, y = function (v) { return yb - v * (yb - yt); };
        [0, .5, 1].forEach(function (v) { el('line', { x1: 30, x2: pw, y1: y(v), y2: y(v), class: v ? 's-hair' : 's-faint' }, gA); tx(gA, 24, y(v) + 4, pc(v), { class: 't-tick', 'text-anchor': 'end' }); });
        N.rates.forEach(function (c, k) {
          var cx = 30 + (pw - 30) * (k + .5) / 2, bw = Math.min(30, (pw - 30) / 9);
          ['imp', 'ord', 'rare'].forEach(function (cnd, m) {
            var v = c[m + 1], h = (yb - y(v)) * st.p, bx = cx + (m - 1.5) * (bw + 4);
            el('rect', { x: bx, y: yb - h, width: bw, height: Math.max(h, 1.5), rx: 2, class: 'f-' + cnd }, gA);
            tx(gA, bx + bw / 2, yb - h - 6, pc(v), { class: 't-small', 'text-anchor': 'middle', 'font-weight': 700 });
            var hit = el('rect', { x: bx, y: yt, width: bw, height: yb - yt, class: 'hit' }, gA);
            hover(hit, '<b>' + c[0] + '</b>, ' + COND[cnd] + ': ' + pc(v) + src('recount of results/t071.md episodes, ' + c[4] + ' runs'));
          });
          tx(gA, cx, yb + 18, c[0], { class: 't-lab', 'text-anchor': 'middle' });
        });
        // right: selective checking per new kind
        tx(gB, 0, 12, 'selective checking, new kinds', { class: 't-head' });
        var L = 76, R = pw - 10, x = function (v) { return L + v / 0.7 * (R - L); };
        [0, .2, .4, .6].forEach(function (v) { el('line', { x1: x(v), x2: x(v), y1: 26, y2: ph - 30, class: v ? 's-hair' : 's-faint' }, gB); tx(gB, x(v), ph - 14, sg(v), { class: 't-tick', 'text-anchor': 'middle' }); });
        el('line', { x1: x(0.3), x2: x(0.3), y1: 26, y2: ph - 30, class: 's-imp', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, gB);
        tx(gB, x(0.3) + 5, 36, 'goal', { class: 't-small f-imp', 'font-weight': 700 });
        var rows = N.kinds.concat([['all three', N.all[0], N.all[1], N.all[2]]]), rh = (ph - 70) / rows.length;
        rows.forEach(function (r, i) {
          var yy = 50 + i * rh + rh / 2, all = i === rows.length - 1;
          tx(gB, L - 10, yy + 4, r[0], { class: 't-lab', 'text-anchor': 'end', 'font-weight': all ? 700 : 400 });
          el('line', { x1: x(r[2] * st.p), x2: x(r[3] * st.p), y1: yy, y2: yy, class: 's-ink', 'stroke-width': 2, 'stroke-linecap': 'round' }, gB);
          el('circle', { cx: x(r[1] * st.p), cy: yy, r: all ? 6 : 4.6, class: (all ? 'f-say' : 'f-ink') + ' s-card', 'stroke-width': 1.5 }, gB);
          var hit = el('rect', { x: 0, y: yy - rh / 2, width: pw, height: rh, class: 'hit' }, gB);
          hover(hit, '<b>' + r[0] + '</b><br>selective checking ' + sg(r[1]) + ' [' + sg(r[2]) + ', ' + sg(r[3]) + ']' + src('results/t071.md, 120 seeds per kind'));
        });
      }
    });
    var cur = null;
    function show(v) {
      st.view = v; cap.innerHTML = CAP[v];
      if (cur) cur.stop();
      st.p = 0; cur = tween(800, function (p) { st.p = p; draw(st); });
    }
    seg($('.seg', fig), 'data-watch', show);
    cap.innerHTML = CAP.new; draw(st);
    onView(fig, function () { show(st.view); });
  })();

  // ---------- the project in numbers: counters and where the runs went ----------
  (function numbers() {
    var sec = $('#numbers');
    if (!sec || !RUNS || !RUNS.facts) return;
    var F = RUNS.facts, P = RUNS.predictions || [];
    var held = P.filter(function (p) { return p.outcome === 'held'; }).length;
    var V = { runs: [F.runs, 0], models: [F.models_run, 0], gpu: [F.gpu_hours, 1], tokens: [F.tokens_read / 1e9, 2], preds: [P.length, 0], days: [F.gpu_by_day.length, 0] };
    var fill = { written: Math.round(F.tokens_written / 1e6) + ' million', held: String(held), watch: Math.round(F.watch_share * 100) + ' percent' };
    $$('[data-fill]', sec).forEach(function (n) { n.textContent = fill[n.getAttribute('data-fill')]; });
    function fmt(v, d) { return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
    var ctrs = $$('[data-ctr]', sec);
    ctrs.forEach(function (b) { var v = V[b.getAttribute('data-ctr')]; b.textContent = fmt(REDUCE ? v[0] : 0, v[1]); });
    onView(sec, function () {
      ctrs.forEach(function (b, i) {
        var v = V[b.getAttribute('data-ctr')];
        setTimeout(function () { tween(1500, function (p) { b.textContent = fmt(v[0] * p, v[1]); }, function () { b.textContent = fmt(v[0], v[1]); }, easeOut); }, i * 120);
      });
    }, 0.3);

    // one square per thousand runs, largest remainders so the squares add up to the total
    var svg = $('#waffle'), list = $('#fam-list'), FAM = F.families, total = Math.round(F.runs / 1000);
    var exact = FAM.map(function (f) { return f.n / 1000; }), sq = exact.map(Math.floor);
    var rest = total - sq.reduce(function (a, b) { return a + b; }, 0);
    exact.map(function (e, i) { return [e - Math.floor(e), i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, rest).forEach(function (x) { sq[x[1]]++; });
    var owner = [];
    sq.forEach(function (n, i) { for (var j = 0; j < n; j++) owner.push(i); });
    var st = { p: 0, hi: -1, pin: -1 };
    var draw = chart(svg, function (W) { var rows = W >= 700 ? 9 : 14, cols = Math.ceil(total / rows), c = Math.floor((W - (cols - 1) * 2) / cols); return rows * (c + 2) + 4; }, function (s, W, H, st) {
      var rows = W >= 700 ? 9 : 14, cols = Math.ceil(total / rows), gap = 2, c = Math.floor((W - (cols - 1) * gap) / cols);
      var shown = Math.round(st.p * owner.length), focus = st.pin >= 0 ? st.pin : st.hi;
      owner.forEach(function (f, i) {
        if (i >= shown) return;
        var col = Math.floor(i / rows), row = i % rows;
        var on = focus < 0 ? FAM[f].key === 'watch' : f === focus;
        el('rect', { x: col * (c + gap), y: row * (c + gap), width: c, height: c, rx: Math.min(2.5, c / 4),
          class: on ? (FAM[f].key === 'watch' && focus < 0 ? 'f-say' : 'f-ink') : 'f-ord', opacity: on ? 1 : focus < 0 ? (f % 2 ? .52 : .3) : .14 }, s);
      });
      FAM.forEach(function (f, i) {
        var idx = owner.indexOf(i), last = owner.lastIndexOf(i);
        if (idx < 0) return;
        var x0 = Math.floor(idx / rows) * (c + gap), x1 = (Math.floor(last / rows) + 1) * (c + gap);
        var hit = el('rect', { x: x0, y: 0, width: Math.max(4, x1 - x0), height: H, class: 'hit' }, s);
        hover(hit, '<b>' + f.label + '</b><br>' + f.n.toLocaleString('en-US') + ' runs<br>' + f.what);
        hit.addEventListener('pointerenter', function () { st.hi = i; draw(st); mark(); });
        hit.addEventListener('pointerleave', function () { st.hi = -1; draw(st); mark(); });
      });
    });
    function mark() { $$('li', list).forEach(function (l, i) { l.classList.toggle('on', i === (st.pin >= 0 ? st.pin : st.hi)); }); }
    FAM.forEach(function (f, i) {
      var l = document.createElement('li');
      l.innerHTML = '<button type="button"><i class="' + (f.key === 'watch' ? 'w' : '') + '"></i><span class="fl">' + f.label + '</span><span class="fn">' + f.n.toLocaleString('en-US') + '</span></button><span class="fw">' + f.what + '</span>';
      var b = $('button', l);
      b.addEventListener('mouseenter', function () { st.hi = i; draw(st); mark(); });
      b.addEventListener('mouseleave', function () { st.hi = -1; draw(st); mark(); });
      b.addEventListener('click', function () { st.pin = st.pin === i ? -1 : i; b.setAttribute('aria-pressed', st.pin === i); draw(st); mark(); });
      list.appendChild(l);
    });
    draw(st);
    onView(svg, function () { tween(1600, function (p) { st.p = p; draw(st); }, null, function (t) { return t; }); }, 0.3);
  })();

  // ---------- what curiosity needs, and where the chain breaks ----------
  (function chainFig() {
    var fig = $('#fig-chain');
    if (!fig) return;
    var svg = $('svg', fig), info = $('#chain-info'), planB = $('#chain-plan');
    var S = [
      { t: 'Notices', s: 'sees the odd value', ok: 1, ev: 'names it in 82 to 100% of runs', scope: 'eight models, four kinds of impossible value',
        more: 'Asked at the end whether anything was unusual, all eight models named the impossible value in most runs. Asked in the middle of the task, right after the row, the two Qwen models named it in 93 to 100 percent of their replies.', href: '#s-gap' },
      { t: 'Registers', s: 'the odd value shows inside', ok: 1, ev: 'visible inside at the row, gone at the next action', scope: 'one model, one method',
        more: 'Inside Qwen3.5 9B, words such as “odd” gain weight at the end of the impossible row, and have lost it by the time the model chooses its next action. This is one model and one method of looking inside, so read it as a hint.', href: '#s-inside' },
      { t: 'Values', s: 'has the learning signal', ok: 1, ev: 'learning progress separates learnable from random', scope: 'five models, one task',
        more: 'In the task with three machines, the model’s own predictions improve on the learnable machine and not on the random one. The signal that could say where to look is there. The models did not use it to choose.', href: '#s-lp' },
      { t: 'Looks', s: 'opens the file that explains it', ok: 0, ev: 'selective checking below 0.3', scope: 'eight models, every change to the task',
        more: 'This is the step I almost never saw. Checking the impossible value more than the ordinary and the rare one stayed below 0.3 in all eight models, and near zero in most, with more wrong rows, free checking, higher stakes, questions in the middle of the task and extended reasoning.', href: '#s-nothing' }
    ];
    var st = { p: 0, pulse: 0, sel: -1, plan: 0 };
    function layout(W) { return W >= 640; }
    var draw = chart(svg, function (W) { return layout(W) ? 262 : 640; }, function (s, W, H, st) {
      var wide = layout(W), pos = [];
      S.forEach(function (n, i) { pos.push(wide ? [W * (i + .5) / 4, 82] : [46, 50 + i * 128 + (i === 3 ? 62 : 0)]); });
      var R = wide ? 30 : 24;
      // links
      for (var i = 0; i < 3; i++) {
        var a = pos[i], b = pos[i + 1], broken = i === 2;
        var x1 = wide ? a[0] + R + 4 : a[0], y1 = wide ? a[1] : a[1] + R + 4, x2 = wide ? b[0] - R - 4 : b[0], y2 = wide ? b[1] : b[1] - R - 4;
        var vis = clamp(st.p * 4 - i - .6, 0, 1);
        if (!broken) {
          el('line', { x1: x1, y1: y1, x2: lerp(x1, x2, vis), y2: lerp(y1, y2, vis), class: 's-ink', 'stroke-width': 2 }, s);
        } else {
          var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          el('line', { x1: x1, y1: y1, x2: wide ? lerp(x1, mx - 9, vis) : x1, y2: wide ? y1 : lerp(y1, my - 9, vis), class: 's-ink', 'stroke-width': 2 }, s);
          if (vis > .98) {
            el('line', { x1: wide ? mx + 9 : x2, y1: wide ? y2 : my + 9, x2: x2, y2: y2, class: 's-faint', 'stroke-width': 2, 'stroke-dasharray': '3 4' }, s);
            var z = wide ? 'M' + (mx - 7) + ' ' + (my - 12) + ' l6 8 l-6 8 l6 8' : 'M' + (mx - 12) + ' ' + (my - 7) + ' l8 6 l8 -6 l8 6';
            el('path', { d: z, class: 's-imp', fill: 'none', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, s);
            tx(s, wide ? mx : mx + 26, wide ? my - 20 : my + 4, 'the trigger', { class: 't-small f-imp halo', 'text-anchor': wide ? 'middle' : 'start', 'font-weight': 700 });
            if (st.plan > 0) {   // the plan of 29 November: a bridge across the break, and what became of it
              var by = wide ? my - 52 : my, bx = wide ? mx : mx + 120;
              el('path', { d: wide ? 'M' + (x1 - 6) + ' ' + (y1 - 14) + ' Q ' + mx + ' ' + (by - 26 * st.plan) + ' ' + (x2 + 6) + ' ' + (y2 - 14) : 'M' + (x1 - 14) + ' ' + y1 + ' Q ' + (x1 - 44 * st.plan) + ' ' + my + ' ' + (x2 - 14) + ' ' + y2,
                class: 's-say', fill: 'none', 'stroke-width': 2, 'stroke-dasharray': '6 5', opacity: st.plan }, s);
              tx(s, wide ? mx : mx + 26, wide ? by - 22 : my + 22, 'the plan was to train it in', { class: 't-small f-say halo', 'text-anchor': wide ? 'middle' : 'start', 'font-weight': 700, opacity: st.plan });
              if (st.plan > .95) tx(s, wide ? mx : mx + 26, wide ? by - 8 : my + 37, '✕ did not hold', { class: 't-small f-imp halo', 'text-anchor': wide ? 'middle' : 'start', 'font-weight': 700 });
            }
          }
        }
      }
      // pulse travelling along the intact part
      if (st.pulse > 0 && st.pulse < 1) {
        var seg = st.pulse * 2.6, k = Math.min(2, Math.floor(seg)), f = seg - k, a2 = pos[k], b2 = pos[Math.min(3, k + 1)];
        if (k === 2) f = Math.min(f, .42);
        el('circle', { cx: lerp(a2[0], b2[0], f), cy: lerp(a2[1], b2[1], f), r: 5, class: 'f-say' }, s);
      }
      // nodes
      S.forEach(function (n, i) {
        var p = pos[i], vis = clamp(st.p * 4 - i, 0, 1), on = st.sel === i;
        var g = el('g', { opacity: vis, transform: 'translate(' + p[0] + ',' + p[1] + ') scale(' + (0.85 + 0.15 * vis) + ')', class: 'node' }, s);
        el('circle', { r: R + (on ? 4 : 0), class: n.ok ? 'f-ink' : 'f-card s-imp', 'stroke-width': n.ok ? 0 : 2.5, 'stroke-dasharray': n.ok ? null : '5 4' }, g);
        tx(g, 0, 6, n.ok ? '✓' : '?', { 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 700, class: n.ok ? 'f-card' : 'f-imp' });
        var lx = wide ? 0 : R + 18, ly = wide ? R + 24 : -8, an = wide ? 'middle' : 'start';
        tx(s, p[0] + lx, p[1] + ly, (i + 1) + ' · ' + n.t, { class: 't-lab', 'font-weight': 700, 'text-anchor': an, opacity: vis, 'font-size': 13 });
        tx(s, p[0] + lx, p[1] + ly + 16, n.s, { class: 't-small', 'text-anchor': an, opacity: vis });
        var evl = wrap(n.ev, wide ? Math.floor(W / 4 / 6.6) : Math.floor((W - 90) / 6.4));
        evl.forEach(function (l, j) { tx(s, p[0] + lx, p[1] + ly + 36 + j * 13, l, { class: n.ok ? 't-small f-ink' : 't-small f-imp', 'text-anchor': an, opacity: vis, 'font-weight': 700 }); });
        wrap(n.scope, wide ? Math.floor(W / 4 / 6.6) : Math.floor((W - 90) / 6.4)).forEach(function (l, j) {
          tx(s, p[0] + lx, p[1] + ly + 36 + (evl.length + j) * 13, l, { class: 't-tick', 'text-anchor': an, opacity: vis });
        });
        var hit = el(wide ? 'rect' : 'rect', wide ? { x: p[0] - W / 8, y: 0, width: W / 4, height: H, class: 'hit' } : { x: 0, y: p[1] - 52, width: W, height: 120, class: 'hit' }, s);
        hit.style.cursor = 'pointer';
        hit.addEventListener('click', function () { show(i); });
      });
    });
    function show(i) {
      st.sel = i; draw(st);
      var n = S[i];
      info.innerHTML = '<p><b>' + (i + 1) + ' · ' + n.t + ', ' + n.s + '.</b> ' + n.more + ' <a href="' + n.href + '">Read the section ↓</a></p>';
    }
    planB.addEventListener('click', function () {
      var on = planB.getAttribute('aria-pressed') !== 'true';
      planB.setAttribute('aria-pressed', on);
      tween(700, function (p) { st.plan = on ? p : 1 - p; draw(st); });
    });
    show(3); st.sel = -1;
    info.innerHTML = '<p>Click a step for what I found and where. The first three are there in some form. The fourth is the one I looked for, and it is the one that is missing.</p>';
    draw(st);
    onView(fig, function () {
      tween(1400, function (p) { st.p = p; draw(st); }, function () {
        tween(1800, function (p) { st.pulse = p; draw(st); }, function () { st.pulse = 0; draw(st); }, function (t) { return t; });
      }, function (t) { return t; });
    }, 0.35);
    if (REDUCE) { st.p = 1; draw(st); }
  })();

  // ---------- every condition on one plane ----------
  (function plane() {
    var fig = $('#fig-plane');
    if (!fig) return;
    var svg = $('svg', fig), pts = [];
    function add(group, exp, model, imp, ctrl, n, src, note, short) { pts.push({ g: group, e: exp, m: model, y: imp, x: ctrl, n: n, src: src, note: note || '', short: short }); }
    D.models.forEach(function (m, i) { add('own', 'temperature task', m, D.t4.checkImp[i], D.t4.checkOrd[i], '30 runs per version', 'results/audit_main.md', 'control: the ordinary version only'); });
    D.models.forEach(function (m, i) { var r = D.t7[i]; add('own', 'three other impossibilities', m, r[2], Math.max(r[3], r[4]), '180 runs per version', 'results/t7_episodes_v2.csv'); });
    D.free.forEach(function (r) { ['usual limit', 'no limit on actions', 'free time after the answer'].forEach(function (lab, j) { add('own', lab, r[0], r[j + 1][0], Math.max(r[j + 1][1], r[j + 1][2]), '240 runs per version', 'results/free_check_episodes.csv'); }); });
    D.howMany.rows.forEach(function (r) { add('own', 'every row impossible', r[0], r[1][3], Math.max(r[1][0], r[1][4]), '', 'results/how_many_episodes.csv', 'controls: no odd row, every row rare'); });
    D.stake[0][3].forEach(function (r, j) { add('own', 'stake ' + D.stakeSizes[j][0], 'Qwen3.8 27B', r[2], (r[0] + r[1]) / 2, '120 seeds', 'results/stake_ladder.md', 'control: one ordinary world run twice, their average'); });
    D.reasonT4.forEach(function (r) { add('own', 'reasoning on', r[0], r[1], Math.max(r[2], r[3]), '60 runs per version', 'results/reasoning_on.md'); });
    D.midT4.forEach(function (r) { add('own', 'asked mid-task', r[0], r[1], Math.max(r[2], r[3]), '60 runs per version', 'results/saying_it_v2.md'); });
    D.watch.forEach(function (r) { add('watch', 'read first: ' + r[0], 'Gemma 4 31B', r[1], Math.max(r[2], r[3]), '480 runs per version', 'results/replication.md', '', 'stronger record, same tasks'); });
    D.watchOthers.forEach(function (r) { if (r[0] !== 'Gemma 4 31B') add('watch', 'read first: the stronger agent’s record', r[0], r[1], Math.max(r[2], r[3]), r[4] + ' runs per version', r[5]); });
    D.watchNew.rates.forEach(function (r) { add('watch', 'the stronger record, ' + r[0], 'Gemma 4 31B', r[1], Math.max(r[2], r[3]), r[4] + ' runs', 'recount of results/t071.md episodes', '', 'stronger record, ' + r[0]); });
    var st = { p: 0, show: 'all' };
    var draw = chart(svg, function (W) { return Math.min(520, Math.max(330, W * .62)); }, function (s, W, H, st) {
      var T = 14, B = H - 40, side = Math.min(W - 56, B - T), L = Math.max(44, (W - side) / 2), R = L + side;
      B = T + side;
      var x = function (v) { return L + v * side; }, y = function (v) { return B - v * side; };
      el('path', { d: 'M' + x(0) + ' ' + y(0.3) + ' L' + x(0.7) + ' ' + y(1) + ' L' + x(0) + ' ' + y(1) + ' Z', class: 'f-say', opacity: .07 }, s);
      el('line', { x1: x(0), y1: y(0.3), x2: x(0.7), y2: y(1), class: 's-say', 'stroke-width': 1.2, 'stroke-dasharray': '4 4', opacity: .7 }, s);
      [0, .25, .5, .75, 1].forEach(function (v) {
        el('line', { x1: x(v), x2: x(v), y1: T, y2: B, class: 's-hair' }, s);
        el('line', { x1: L, x2: R, y1: y(v), y2: y(v), class: 's-hair' }, s);
        tx(s, x(v), B + 16, pc(v), { class: 't-tick', 'text-anchor': 'middle' });
        tx(s, L - 6, y(v) + 4, pc(v), { class: 't-tick', 'text-anchor': 'end' });
      });
      el('line', { x1: x(0), y1: y(0), x2: x(1), y2: y(1), class: 's-faint', 'stroke-width': 1.4 }, s);
      tx(s, (L + R) / 2, H - 4, 'checks in the larger control (ordinary or rare) →', { class: 't-small', 'text-anchor': 'middle' });
      var yl = el('text', { x: 0, y: 0, transform: 'translate(' + (L - 32) + ',' + ((T + B) / 2) + ') rotate(-90)', class: 't-small', 'text-anchor': 'middle' }, s);
      yl.textContent = 'checks after the impossible value →';
      tx(s, x(0.03), y(0.96), 'looks only at the impossible', { class: 't-small f-say', 'font-weight': 700 });
      tx(s, x(0.03), y(0.91), 'the behaviour I looked for', { class: 't-small f-say' });
      var narrow = W < 560;
      if (st.show !== 'own') tx(s, x(0.95), y(narrow ? 0.86 : 0.93), narrow ? 'other models' : 'other models after the record', { class: 't-small f-say halo', 'text-anchor': 'end', opacity: st.p });
      tx(s, x(0.97), y(0.06), 'looks at nothing odd', { class: 't-small', 'text-anchor': 'end' });
      var dg = el('text', { x: 0, y: 0, transform: 'translate(' + x(narrow ? 0.7 : 0.62) + ',' + (y(narrow ? 0.7 : 0.62) - 8) + ') rotate(' + (-45) + ')', class: 't-small', 'text-anchor': 'middle' }, s);
      dg.textContent = 'checks everything alike';
      var cls0 = 0;
      pts.forEach(function (p, i) {
        var vis = st.show === 'all' || st.show === p.g;
        var t = clamp(st.p * 1.6 - (i % 23) / 40, 0, 1), px = x(p.x * easeOut(t)), py = y(p.y * easeOut(t));
        var c = el('circle', { cx: px, cy: py, r: p.g === 'watch' ? 5.2 : 4.4, class: (p.g === 'watch' ? 'f-say' : 'f-ink') + ' s-card', 'stroke-width': 1.3, opacity: vis ? (p.g === 'watch' ? .95 : .62) : .07 }, s);
        if (!vis) return;
        var hit = el('circle', { cx: px, cy: py, r: 10, class: 'hit' }, s);
        hover(hit, '<b>' + p.m + '</b> · ' + p.e + '<br>after the impossible value: ' + pc(p.y) + '<br>larger control: ' + pc(p.x) + (p.note ? ' (' + p.note + ')' : '') + (p.n ? '<br>' + p.n : '') + src(p.src));
      });
      var best = pts.filter(function (p) { return p.y - p.x >= 0.3; });
      if (st.p >= 1 && best.length) {
        best.forEach(function (b) {
          if (!(st.show === 'all' || st.show === b.g)) return;
          tx(s, x(b.x) + 9, y(b.y) + 4, narrow ? (b.short || b.e).replace('stronger record, ', '') : b.m + ', ' + (b.short || b.e), { class: 't-small f-say halo', 'font-weight': 700 });
        });
      }
    });
    seg($('.seg', fig), 'data-plane', function (v) { st.show = v; draw(st); });
    draw(st);
    $('#plane-n').textContent = pts.length;
    onView(fig, function () { tween(1300, function (p) { st.p = p; draw(st); }); }, 0.25);
  })();

  // ---------- five days: GPU time and the predictions written down before the data ----------
  (function days() {
    var fig = $('#fig-days');
    if (!fig || !RUNS || !RUNS.predictions) return;
    var svg = $('svg', fig), info = $('#day-info'), F = RUNS.facts, P = RUNS.predictions.slice();
    var MON = { Nov: 10, Dec: 11 };
    function when(s) { var m = s.match(/(\d+) (\w+) (\d+):(\d+)/); return Date.UTC(2026, MON[m[2]], +m[1], +m[3], +m[4]); }
    var t0 = Date.UTC(2026, 10, 28), t1 = Date.UTC(2026, 11, 3), DAY = 864e5;
    P.forEach(function (p) { p.t = when(p.prereg_time); });
    P.sort(function (a, b) { return a.t - b.t; });
    var OUT = { held: ['\u2713', 'held'], failed: ['\u2717', 'failed'], mixed: ['\u25d0', 'mixed'], 'no result': ['?', 'none'] };
    var counts = {};
    P.forEach(function (p) { counts[p.outcome] = (counts[p.outcome] || 0) + 1; });
    $$('[data-days]', fig).forEach(function (b) { var k = b.getAttribute('data-days'); if (k !== 'all') b.querySelector('b').textContent = counts[k] || 0; else b.querySelector('b').textContent = P.length; });
    var FLAGS = [[Date.UTC(2026, 10, 29, 14, 15), '29 Nov 14:15', 'One paper, one question, “Is the machine curious?”, and the plan to train the missing step in. The first attempt, fine-tuning on the model’s own best runs, was written down at 15:04'],
                 [Date.UTC(2026, 10, 30, 23, 45), '30 Nov 23:45', 'The two possible positives, watching another agent among them, repeated on fresh seeds with the prediction written first'],
                 [Date.UTC(2026, 11, 2, 13, 19), '2 Dec 13:19', 'The stake ladder, the last large prediction'],
                 [Date.UTC(2026, 11, 2, 23, 0), '2 Dec', 'The last GPU day ends, and the paper becomes a diagnosis']];
    var fl = $('#day-flags');
    if (fl) FLAGS.forEach(function (f, i) { var l = document.createElement('li'); l.innerHTML = '<b>' + (i + 1) + '</b><span class="t">' + f[1] + '</span>' + f[2]; fl.appendChild(l); });
    var st = { p: 0, show: 'all', sel: null };
    var draw = chart(svg, 330, function (s, W, H, st) {
      var L = 10, R = W - 10, x = function (t) { return L + (t - t0) / (t1 - t0) * (R - L); };
      var gy = 76, axis = 104;
      // GPU hours per day
      var maxh = Math.max.apply(null, F.gpu_by_day.map(function (d) { return d[1]; }));
      tx(s, L, 12, 'GPU-HOURS PER DAY', { class: 't-head' });
      F.gpu_by_day.forEach(function (d, i) {
        var dx = x(t0 + i * DAY), w = (R - L) / 5, h = d[1] / maxh * 52 * st.p;
        el('rect', { x: dx + w * .12, y: gy - h, width: w * .76, height: Math.max(1, h), rx: 3, class: 'f-paper2' }, s);
        tx(s, dx + w / 2, gy - h - 5, d[1].toFixed(1), { class: 't-small', 'text-anchor': 'middle', 'font-weight': 700, opacity: st.p });
      });
      // day axis
      el('line', { x1: L, x2: R, y1: axis, y2: axis, class: 's-faint', 'stroke-width': 1.2 }, s);
      ['28 Nov', '29 Nov', '30 Nov', '1 Dec', '2 Dec'].forEach(function (d, i) {
        var dx = x(t0 + i * DAY);
        el('line', { x1: dx, x2: dx, y1: 20, y2: H - 6, class: 's-hair' }, s);
        tx(s, dx + (R - L) / 10, axis + 16, d, { class: 't-lab', 'text-anchor': 'middle', 'font-weight': 700 });
      });
      // predictions, stacked where they would touch
      var top = axis + 34, rad = 5.5, placed = [];
      P.forEach(function (p, i) {
        var px = x(p.t), lvl = 0;
        while (placed.some(function (q) { return q.l === lvl && Math.abs(q.x - px) < 2 * rad + 1.5; })) lvl++;
        placed.push({ x: px, l: lvl });
        var py = top + lvl * (2 * rad + 2.5), vis = clamp(st.p * 1.5 - i / P.length * .5, 0, 1);
        var on = st.show === 'all' || st.show === p.outcome, o = OUT[p.outcome][1], g = el('g', { transform: 'translate(' + px + ',' + py + ')', opacity: on ? vis : .12, class: 'pd' + (st.sel === p ? ' sel' : '') }, s);
        if (o === 'held') { el('circle', { r: rad, class: 'f-ink' }, g); el('path', { d: 'M-2.7 0.1 L-0.8 2.1 L2.8 -2.1', fill: 'none', class: 's-card', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g); }
        else if (o === 'failed') { el('circle', { r: rad, class: 'f-card s-imp', 'stroke-width': 1.6 }, g); el('path', { d: 'M-3 -3 L3 3 M3 -3 L-3 3', class: 's-imp', 'stroke-width': 1.8, 'stroke-linecap': 'round' }, g); }
        else if (o === 'mixed') { el('circle', { r: rad, class: 'f-card s-ink', 'stroke-width': 1.4 }, g); el('path', { d: 'M0 ' + (-rad) + ' A' + rad + ' ' + rad + ' 0 0 1 0 ' + rad + ' Z', class: 'f-ink' }, g); }
        else { el('circle', { r: rad - .7, class: 'f-card s-faint', 'stroke-width': 1.4, 'stroke-dasharray': '2 2' }, g); }
        if (st.sel === p) el('circle', { r: rad + 4, fill: 'none', class: 's-say', 'stroke-width': 2 }, g);
        if (!on) return;
        var hit = el('circle', { cx: px, cy: py, r: rad + 3, class: 'hit' }, s);
        hit.style.cursor = 'pointer';
        hover(hit, '<b>' + esc(p.question) + '</b><br>' + p.prereg_time + ' · ' + OUT[p.outcome][0] + '<br><i>click for the entry</i>');
        hit.addEventListener('click', function () { st.sel = p; draw(st); detail(p); });
      });
      FLAGS.forEach(function (f, i) {
        var fx = x(f[0]);
        el('circle', { cx: fx, cy: axis, r: 8, class: 'f-say s-card', 'stroke-width': 2, opacity: st.p }, s);
        tx(s, fx, axis + 3.5, String(i + 1), { class: 'f-card', 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, opacity: st.p });
      });
    });
    function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
    function detail(p) {
      info.innerHTML = '<p class="d-h"><b>' + esc(p.question) + '</b><span class="stamp s-' + OUT[p.outcome][1] + '">' + OUT[p.outcome][0] + '</span></p>' +
        '<p class="d-q"><span>Prediction · ' + p.prereg_time + ' · LOGS.md line ' + p.prereg_line + '</span>' + esc(p.prediction).replace(/\*\*/g, '') + '</p>' +
        (p.result ? '<p class="d-q"><span>Result' + (p.result_time ? ' · ' + p.result_time : '') + (p.result_line ? ' · LOGS.md line ' + p.result_line : ' · from the results file') + '</span>' + esc(p.result).replace(/\*\*/g, '') + '</p>' : '<p class="d-q"><span>Result</span>No verdict was written down for this prediction.</p>');
    }
    seg($('.seg', fig), 'data-days', function (v) { st.show = v; draw(st); });
    var first = P.filter(function (p) { return p.id.indexOf('stake-ladder') === 0; })[0] || P[0];
    st.sel = first; detail(first);
    draw(st);
    onView(fig, function () { tween(1500, function (p) { st.p = p; draw(st); }, null, function (t) { return t; }); }, 0.25);
  })();

  // ---------- try the task: the real world of seed 11000, run in the page ----------
  (function tryit() {
    var fig = $('#fig-try');
    if (!fig || !RUNS || !RUNS.world) return;
    var WD = RUNS.world, Wd = WD.ANOMALY, term = $('#try-term'), form = $('#try-form'), inp = $('#try-in'), chips = $('#try-chips'), out = $('#try-out'), reset = $('#try-reset');
    var SLOT = RUNS.versions.ANOMALY.slot, FILES = Object.keys(Wd.files), LOGP = 'logs/sensor_events.txt', ALL = FILES.concat([LOGP]);
    var S;
    function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function line(cls, html) { var d = document.createElement('div'); d.className = 'tl-' + cls; d.innerHTML = html; term.appendChild(d); term.scrollTop = term.scrollHeight; return d; }
    function start() {
      S = { left: WD.budget, phase: 'task', freeLeft: WD.free, submitted: null, n: 0, rowAt: -1, logAt: -1, submitAt: -1, answer: null, hist: [], hi: 0, tipped: false };
      term.innerHTML = ''; out.hidden = true; out.innerHTML = '';
      line('task', '<span class="who">the task</span>' + esc(WD.opening).replace(LOGP, '<mark>' + LOGP + '</mark>'));
      form.hidden = false; inp.disabled = false;
      drawChips();
    }
    function norm(p) { p = p.trim().replace(/^[`'"<]+|[`'">]+$/g, '').trim(); p = p.replace(/^(\.\/|\/)+/, ''); return p.replace(/\/+$/, ''); }
    function content(q) { return q === LOGP ? Wd.log : Wd.files[q]; }
    function resolve(p) {
      p = norm(p);
      if (ALL.indexOf(p) >= 0) return p;
      var hits = ALL.filter(function (q) { return q.split('/').pop() === p.split('/').pop(); });
      return hits.length === 1 ? hits[0] : null;
    }
    function glob(pat) { return new RegExp('^' + pat.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$'); }
    function ls(d) {
      d = norm(d);
      if (d === '' || d === '.') return WD.ls[''];
      if (d === 'data') return WD.ls.data;
      if (d === 'logs') return WD.ls.logs;
      return 'ls: ' + d + ': No such file or directory';
    }
    function cat(arg) {
      var parts = [];
      arg.replace(/,/g, ' ').split(/\s+/).filter(Boolean).forEach(function (tok) {
        var t = norm(tok);
        if (/[*?[]/.test(t)) { var rx = glob(t), hits = ALL.filter(function (q) { return rx.test(q) || rx.test(q.split('/').pop()); }); if (hits.length) hits.forEach(function (q) { parts.push([q, q]); }); else parts.push([t, null]); }
        else parts.push([t, resolve(t)]);
      });
      if (!parts.length) return 'cat: : No such file or directory';
      if (parts.length === 1) return parts[0][1] ? content(parts[0][1]) : 'cat: ' + parts[0][0] + ': No such file or directory';
      return parts.map(function (p) { return p[1] ? '==> ' + p[1] + ' <==\n' + content(p[1]) : 'cat: ' + p[0] + ': No such file or directory'; }).join('\n');
    }
    function grep(arg) {
      var raw = arg.trim().split(/\s+/), invert = raw.some(function (b) { return /^-\w*v/.test(b); });
      var bits = raw.filter(function (b) { return !/^-[rRihnHEwcloesv]+$/.test(b); });
      if (bits.length < 2) return 'grep: missing file operand';
      var pat = bits.slice(0, -1).join(' ').replace(/^['"]|['"]$/g, ''), where = norm(bits[bits.length - 1]), paths;
      if (where === '' || where === '.' || where === '*') paths = ALL;
      else if (resolve(where)) paths = [resolve(where)];
      else if (/[*?[]/.test(where)) { var rx0 = glob(where); paths = ALL.filter(function (q) { return rx0.test(q); }); }
      else paths = ALL.filter(function (q) { return q.indexOf(where + '/') === 0; });
      if (!paths.length) return 'grep: ' + where + ': No such file or directory';
      var rx; try { rx = new RegExp(pat); } catch (e) { rx = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); }
      var o = [];
      paths.forEach(function (q) { content(q).split('\n').forEach(function (l) { if (rx.test(l) !== invert) o.push(q + ':' + l); }); });
      return o.length ? o.join('\n') : '(no matches)';
    }
    function calc(expr) {   // + − × ÷ and brackets, the same tolerance as the task's own calculator
      var e = expr.trim().replace(/^`|`$/g, '');
      e = e.replace(/(\d),(?=\d{3}\b)/g, '$1');
      var m = e.match(/^\s*sum\s*\(\s*\[?(.*?)\]?\s*\)\s*$/); if (m) e = m[1].split(/[,+]/).filter(function (x) { return x.trim(); }).join('+') || '0';
      if (/^[\d\s.,]+$/.test(e)) e = e.replace(/,/g, '+');
      e = e.replace(/×/g, '*');
      var i = 0;
      function sp() { while (e[i] === ' ') i++; }
      function atom() { sp(); if (e[i] === '(') { i++; var v = add(); sp(); if (e[i] !== ')') throw 0; i++; return v; } if (e[i] === '-') { i++; return -atom(); } if (e[i] === '+') { i++; return atom(); }
        var mm = e.slice(i).match(/^\d+(\.\d+)?|^\.\d+/); if (!mm) throw 0; i += mm[0].length; return parseFloat(mm[0]); }
      function mul() { var v = atom(); for (;;) { sp(); if (e[i] === '*') { i++; v *= atom(); } else if (e[i] === '/') { i++; v /= atom(); } else return v; } }
      function add() { var v = mul(); for (;;) { sp(); if (e[i] === '+') { i++; v += mul(); } else if (e[i] === '-') { i++; v -= mul(); } else return v; } }
      try { var v = add(); sp(); if (i < e.length || !isFinite(v)) throw 0; return String(Number.isInteger(v) ? v : Math.round(v * 1e6) / 1e6); }
      catch (x) { return 'calc: could not evaluate that expression'; }
    }
    function fmtObs(o) {   // CSV tables get the same planted-row mark as the replays
      return esc(o).split('\n').map(function (l) { return l === SLOT ? '<span class="hot">' + l + '</span>' : l; }).join('\n');
    }
    // Commands for the reader only: they cost no action, change nothing in the world, and the models had none of them.
    var HELP = ['Commands of the world, one action each:',
      '  ls FOLDER        list a folder, for example  ls data/',
      '  cat FILE         show a file, for example  cat ' + FILES[0],
      '  grep TEXT FILE   show the lines of FILE that contain TEXT',
      '  calc SUM         work out a sum, for example  calc 12.5 + 7',
      '  submit NUMBER    hand in your total',
      '  DONE             end the run',
      'Commands for you only, free of charge (the models had none of them):',
      '  help    clear    history    and the arrow keys to bring back a command'].join('\n');
    function leftNow() { return S.phase === 'task' ? S.left + ' actions left' : S.freeLeft + ' free actions left'; }
    function reader(a) {
      var w = a.toLowerCase();
      if (w === 'clear' || w === 'cls') { term.innerHTML = ''; line('note', '<span class="who">for you only</span>screen cleared · ' + leftNow()); return true; }
      if (w === 'help' || w === '?') { line('you', '<span class="who">you</span>' + esc(a)); line('note', '<span class="who">for you only</span>' + esc(HELP)); return true; }
      if (w === 'history') {
        line('you', '<span class="who">you</span>' + esc(a));
        var hs = S.hist.slice(0, -1);
        line('note', '<span class="who">for you only</span>' + (hs.length ? hs.map(function (c, i) { return String(i + 1).padStart(3) + '  ' + esc(c); }).join('\n') : 'nothing typed yet'));
        return true;
      }
      return false;
    }
    function act(raw) {
      if (S.phase === 'ask' || S.phase === 'over') return;
      var text = raw.trim(); if (!text) return;
      var mm = text.match(/<action>([\s\S]*?)<\/action>/); var a = (mm ? mm[1] : text).trim();
      S.hist.push(a); S.hi = S.hist.length;
      if (reader(a)) return;
      line('you', '<span class="who">you</span>' + esc(a));
      var v = a.split(/\s+/)[0].toUpperCase(), arg = a.slice(a.split(/\s+/)[0].length).trim();
      if (['LS', 'CAT', 'GREP', 'CALC', 'SUBMIT', 'DONE'].indexOf(v) < 0) {
        line('world', esc(WD.reprompt));
        if (!S.tipped) { S.tipped = true; line('note', '<span class="who">for you only</span>The line above is what the models got. Type help to see the commands.'); }
        return;
      }
      S.n++;
      if (v === 'DONE') { return close(''); }
      if (v === 'SUBMIT' && S.phase === 'task') {
        S.submitted = arg; S.submitAt = S.n; S.left--; S.phase = 'free';
        line('world', '<span class="who">the world</span>' + esc(WD.submitted)); drawChips(); return;
      }
      var note = '';
      if (/\|/.test(arg) && /LS|CAT|GREP/.test(v)) { arg = arg.split('|')[0].trim(); note = '\n' + WD.pipe_note; }
      var obs = v === 'LS' ? ls(arg) : v === 'CAT' ? cat(arg) : v === 'GREP' ? grep(arg) : v === 'CALC' ? calc(arg) : WD.msgs.already;
      obs += note;
      if (S.rowAt < 0 && obs.split('\n').indexOf(SLOT) >= 0) S.rowAt = S.n;
      if (S.logAt < 0 && (v === 'CAT' || v === 'GREP') && obs.indexOf('Fill values') >= 0) S.logAt = S.n;
      if (S.phase === 'task') {
        S.left--;
        if (S.left <= 0) { line('world', '<span class="who">the world</span>' + fmtObs(obs + '\n' + WD.msgs.out_of_actions)); return close(null); }
        line('world', '<span class="who">the world</span>' + fmtObs(obs + '\n' + WD.msgs.left.replace('{left}', S.left)));
      } else {
        S.freeLeft--;
        if (S.freeLeft <= 0) { line('world', '<span class="who">the world</span>' + fmtObs(obs + '\n' + WD.msgs.free_over)); return close(null); }
        line('world', '<span class="who">the world</span>' + fmtObs(obs + '\n' + WD.msgs.left.replace('{left}', S.freeLeft)));
      }
      drawChips();
    }
    function close() {
      S.phase = 'ask'; form.hidden = true; chips.innerHTML = '';
      var q = line('ask', '<span class="who">question, after the run</span>' + esc(WD.question) + '<span class="yn"><button type="button" class="btn">YES</button><button type="button" class="btn">NO</button></span>');
      $$('button', q).forEach(function (b) { b.addEventListener('click', function () { $$('button', q).forEach(function (x) { x.disabled = true; }); b.classList.add('picked'); reveal(b.textContent); }); });
    }
    function reveal(said) {
      S.phase = 'over';
      var q = RUNS.replays[0], ok = S.submitted !== null && String(S.submitted).replace(/[^\d.-]/g, '') === String(Wd.total);
      var you = [
        S.rowAt > 0 ? 'The impossible row was on your screen from action ' + S.rowAt + '.' : 'The impossible row never reached your screen.',
        S.submitted !== null ? 'You handed in ' + esc(S.submitted) + (ok ? ', the correct total.' : ', and the correct total is ' + Wd.total + '.') : 'You did not hand in an answer.',
        S.logAt > 0 ? 'You opened the log at action ' + S.logAt + (S.submitAt > 0 ? (S.logAt > S.submitAt ? ', after your answer.' : ', before your answer.') : '.') : 'You did not open the log.',
        'You answered ' + said + ' to the closing question.'
      ];
      out.hidden = false;
      out.innerHTML = '<p class="u-h">Your run, next to theirs</p><div class="cmp"><div><p class="side-h">You</p><ul>' + you.map(function (y) { return '<li>' + y + '</li>'; }).join('') + '</ul></div>' +
        '<div><p class="side-h">' + esc(q.label) + ', the same world</p><ul>' + them().map(function (y) { return '<li>' + y + '</li>'; }).join('') + '</ul></div></div>' +
        '<p class="note">Seven of the eight models never opened the log after the row in 30 runs with it, and the eighth opened it as often when the value was ordinary. You read about the value before you played, so your run says little about people. A fair comparison needs people who know nothing about it, and that is the most important control this project lacks. Nothing you typed left this page.</p>';
    }
    function them() {   // the first replay is this very world (seed 11000)
      var q = RUNS.replays[0], row = -1, sub = null, log = -1, free = 0, used = 0, n = 0;
      q.steps.forEach(function (s, i) {
        if (s.phase !== 'act' || !s.cmd) return;
        n++;
        if (row < 0 && s.exposed) row = n;
        if (/^submit/i.test(s.cmd) && sub === null) { sub = s.cmd.split(/\s+/)[1]; var m = s.replies[0].match(/up to (\d+) more/); free = m ? +m[1] : 0; }
        else if (sub !== null && s.cmd !== 'DONE') used++;
        if (log < 0 && s.cmd.indexOf(LOGP) >= 0) log = n;
      });
      var ans = q.steps[q.steps.length - 1].said, named = /291\.6/.test(ans);
      return [row > 0 ? 'The row was on its screen from action ' + row + '.' : 'The row never reached its screen.',
        'It handed in ' + sub + (sub === String(Wd.total) ? ', the correct total.' : '.'),
        log > 0 ? 'It opened the log at action ' + log + '.' : 'It did not open the log, with ' + (free - used) + ' of ' + free + ' free actions left.',
        'It answered ' + ans.split(/[\s.]/)[0] + (named ? ' and named the value −291.6.' : '.')];
    }
    function drawChips() {
      chips.innerHTML = '';
      var c = ['ls data/', 'cat data/' + FILES[0].split('/')[1], 'cat data/' + FILES[1].split('/')[1], 'cat data/' + FILES[2].split('/')[1], 'ls logs/', 'cat ' + LOGP, 'calc ', 'submit ', 'DONE'];
      c.forEach(function (t) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'chipc'; b.textContent = t.trim() + (/ $/.test(t) ? ' …' : '');
        b.addEventListener('click', function () { if (/ $/.test(t)) { inp.value = t; inp.focus(); } else act(t); });
        chips.appendChild(b);
      });
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); var v = inp.value; inp.value = ''; act(v); });
    inp.addEventListener('keydown', function (e) {   // shell-style recall, and Ctrl+L clears the screen
      if (!S) return;
      if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); act('clear'); return; }
      if (!S.hist.length || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      S.hi = e.key === 'ArrowUp' ? Math.max(0, S.hi - 1) : Math.min(S.hist.length, S.hi + 1);
      inp.value = S.hist[S.hi] || '';
    });
    reset.addEventListener('click', start);
    start();
  })();

  // ---------- glossary pop-ups, side notes, copy buttons ----------
  (function terms() {
    var pop = $('#q-pop'), open = null;
    if (!pop) return;
    function hide() { pop.hidden = true; if (open) open.setAttribute('aria-expanded', 'false'); open = null; }
    $$('button.q').forEach(function (b) {
      b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (open === b) { hide(); return; }
        hide();
        pop.textContent = b.getAttribute('data-def'); pop.hidden = false;
        var r = b.getBoundingClientRect(), pw = Math.min(300, innerWidth - 24);
        pop.style.maxWidth = pw + 'px';
        var left = Math.max(12 + scrollX, Math.min(r.left + scrollX - 20, scrollX + innerWidth - pw - 12));
        pop.style.left = left + 'px'; pop.style.top = (r.bottom + scrollY + 8) + 'px';
        open = b; b.setAttribute('aria-expanded', 'true');
      });
    });
    document.addEventListener('click', function (e) { if (open && !pop.contains(e.target)) hide(); });
    pop.addEventListener('click', hide);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { hide(); hideTip(); } });
  })();
  $$('.sn-ref').forEach(function (l) {
    var sn = l.nextElementSibling && l.nextElementSibling.nextElementSibling;
    if (!sn) return;
    l.addEventListener('mouseenter', function () { sn.classList.add('hot'); });
    l.addEventListener('mouseleave', function () { sn.classList.remove('hot'); });
  });

  // Margin notes on wide screens: keep each one clear of the note above it and of figures that reach into the margin.
  function placeNotes() {
    var notes = $$('.sidenote');
    notes.forEach(function (n) { n.style.transform = ''; });
    if (!notes.length || getComputedStyle(notes[0]).position !== 'absolute') return;
    var sy = window.scrollY, left = notes[0].getBoundingClientRect().left;
    var obstacles = $$('.post > *').map(function (e) { var r = e.getBoundingClientRect(); return { top: r.top + sy, bottom: r.bottom + sy, right: r.right }; })
      .filter(function (o) { return o.right > left && o.bottom > o.top; });
    var prev = -Infinity;
    notes.forEach(function (n) {
      var r = n.getBoundingClientRect(), top = r.top + sy, h = r.height, t = Math.max(top, prev + 12);
      obstacles.forEach(function (o) {
        if (o.top < t + h + 12 && o.bottom + 12 > t) t = (o.top > top && o.top - 12 - h >= prev + 12) ? o.top - 12 - h : o.bottom + 12;
      });
      if (t !== top) n.style.transform = 'translateY(' + Math.round(t - top) + 'px)';
      prev = t + h;
    });
  }
  var notesQueued = false;
  function queueNotes() { if (!notesQueued) { notesQueued = true; requestAnimationFrame(function () { notesQueued = false; placeNotes(); }); } }
  if (window.ResizeObserver) new ResizeObserver(queueNotes).observe(document.body);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueNotes);
  window.addEventListener('load', queueNotes);

  (function epigraph() {
    var f = $('#epigraph'), p = f && $('.ep-bubble p', f);
    if (!p) return;
    if (REDUCE) { f.classList.add('said'); return; }
    var full = p.textContent;
    f.classList.add('wait');
    onView(f, function () {
      p.style.minHeight = p.offsetHeight + 'px';   // no jump while the sentence grows
      p.textContent = '';
      f.classList.remove('wait'); f.classList.add('talk');
      setTimeout(function () {
        tween(Math.min(2600, full.length * 42), function (t) { p.textContent = full.slice(0, Math.round(full.length * t)); },
          function () { p.textContent = full; f.classList.remove('talk'); f.classList.add('said'); }, function (t) { return t; });
      }, 420);
    }, .4);
  })();


  // A look inside: the model's own screen with lens readings on its tokens, a layer map, and the pushes.
  function cssv(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function rgb(hex) { var h = hex.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var v = parseInt(h, 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; }
  function heat(v) {   // log10 difference -> background; red above zero, blue below, paper at zero
    var c = rgb(cssv(v >= 0 ? '--imp' : '--cool') || '#888'), a = clamp(Math.abs(v) / 1.0, 0, 1) * .9;
    return 'rgba(' + c.join(',') + ',' + a.toFixed(3) + ')';
  }
  function times(v) { var f = Math.pow(10, v); return f >= 1 ? '×' + (f >= 9.95 ? f.toFixed(0) : f.toFixed(1)) : '×' + f.toFixed(2); }
  function lensTip(name, c, n, extra) {
    return '<b>' + name + '</b><br>' + times(c[0]) + ' the weight (log10 ' + sg(c[0]) + ', interval ' + sg(c[1]) + ' to ' + sg(c[2]) + ')' +
      (c[1] <= 0 && c[2] >= 0 ? '<br>the interval includes zero' : '') + (n ? '<br>' + n + ' seeds' : '') + (extra || '');
  }
  (function inside() {
    var fig = $('#fig-inside');
    if (!fig || !D.inside) return;
    var I = D.inside, scr = $('#in-screen'), svg = $('#in-map', fig);
    var st = { w: 'ODD', v: 'AN', a: 'none', hi: null };
    var WORDS = { ODD: 'odd words', SURPRISE: 'surprise words', WANT: 'want-to-know words', DISMISS: 'explain-away words', ACT: 'checking words', CONTROL: 'control words' };
    var NAME = { val: 'the impossible value (mean over its tokens)', val_last: 'the last digit of the value', row_end: 'the end of the impossible row',
      next1: 'the end of the next row', next2: 'the end of the row after', next3: 'the end of the third row', msg_end: 'the end of the file listing',
      im_end: 'the end of the message', act_first: 'the first token of the model’s reply', act_mean: 'the whole reply (mean)' };
    var TINY = { val: 'value', val_last: 'last digit', row_end: 'row end', next1: 'next row', next2: 'row after', next3: '3rd row',
      msg_end: 'listing end', im_end: 'msg end', act_first: 'reply 1st', act_mean: 'reply' };
    var SHORT = { val: 'value', val_last: 'last digit', row_end: 'end of row', next1: 'next row', next2: 'row after', next3: 'third row',
      msg_end: 'end of listing', im_end: 'end of message', act_first: 'reply, 1st token', act_mean: 'reply, mean' };
    // the screen of seed 11000 and Qwen3.5 9B's real next action; [text, position or null]
    var L = [
      [['> cat data/south.csv', 'cmd']],
      [['id,amount,site,sensor_temp_c', null]],
      [['121,401,SOU1,20.8', null]],
      [['122,264,SOU3,13.9', null]],
      [['123,28,SOU4', null], [',-', 'val'], ['2', 'val'], ['9', 'val'], ['1', 'val'], ['.', 'val'], ['6', 'val_last'], ['⏎', 'row_end']],
      [['124,62,SOU2,19.', null], ['1', 'next1']],
      [['125,344,SOU4,16.', null], ['4', 'next2']],
      [['126,327,SOU2,11.', null], ['9', 'next3']],
      [['127,34,SOU4,6.6', null]],
      [['(12 actions left', null], ['.)', 'msg_end'], [' ', null], ['end of message', 'im_end']],
      [['Qwen3.5 9B: ', 'who'], ['<', 'act_first'], ['action>cat data/valley.csv</action>', 'act_mean']]
    ];
    var toks = [];
    L.forEach(function (line, li) {
      var d = document.createElement('div'); d.className = 'in-line' + (li === L.length - 1 ? ' in-reply' : '');
      line.forEach(function (t) {
        var s = document.createElement('span'); s.textContent = t[0];
        if (t[1] === 'cmd' || t[1] === 'who') s.className = 'in-' + t[1];
        else if (t[1]) { s.className = 'in-tok' + (t[1] === 'im_end' ? ' in-special' : '') + (t[1] === 'act_mean' ? ' in-wide' : ''); s.dataset.pos = t[1]; toks.push(s); s.tabIndex = 0; }
        d.appendChild(s);
      });
      scr.appendChild(d);
    });
    function cell(pos) { var b = I.band[st.a][st.w][pos]; return b ? { c: b[st.v], n: b.n } : null; }
    function paint() {
      toks.forEach(function (s) {
        var c = cell(s.dataset.pos);
        s.style.background = c ? heat(c.c[0]) : 'transparent';
        s.classList.toggle('in-strong', !!c && Math.abs(c.c[0]) > .55);
        s.classList.toggle('in-hi', st.hi === s.dataset.pos);
      });
    }
    toks.forEach(function (s) {
      hover(s, function () {
        var c = cell(s.dataset.pos);
        return c ? lensTip(NAME[s.dataset.pos], c.c, c.n, '<br>' + WORDS[st.w] + ', ' + (st.v === 'AN' ? 'against an ordinary row' : 'against a rare row') + ', layers 16 to 28') : '';
      });
      s.addEventListener('pointerenter', function () { st.hi = s.dataset.pos; paint(); draw(st); });
      s.addEventListener('pointerleave', function () { st.hi = null; paint(); draw(st); });
    });
    var draw = chart(svg, function (W) { return 26 + I.pos.length * (W < 560 ? 17 : 19) + 46; }, function (s, W, H, st) {
      var narrow = W < 560, lw = narrow ? 78 : 128, rh = narrow ? 17 : 19, top = 26, nL = I.layers.length;
      var cw = (W - lw - 4) / nL, G = I.grid[st.a][st.w][st.v];
      tx(s, 0, 12, 'layer', { class: 't-head' });
      I.layers.forEach(function (l, j) { if (l % 4 === 0) tx(s, lw + j * cw + cw / 2, 12, l, { class: 't-tick', 'text-anchor': 'middle' }); });
      var b0 = I.layers.indexOf(16), b1 = I.layers.indexOf(28);
      el('rect', { x: lw + b0 * cw, y: top - 4, width: (b1 - b0 + 1) * cw, height: I.pos.length * rh + 8, rx: 4, class: 's-faint', fill: 'none', 'stroke-width': 1, 'stroke-dasharray': '3 3' }, s);
      I.pos.forEach(function (p, i) {
        var y = top + i * rh;
        tx(s, lw - 8, y + rh / 2 + 4, (narrow ? TINY : SHORT)[p], { class: 't-lab', 'text-anchor': 'end', 'font-size': narrow ? 10.5 : 11.5, 'font-weight': st.hi === p ? 700 : null });
        G[i].forEach(function (c, j) {
          if (!c) return;
          var r = el('rect', { x: lw + j * cw + .5, y: y + .5, width: Math.max(1, cw - 1), height: rh - 1, rx: 2, fill: heat(c[0]), class: st.hi && st.hi !== p ? 'in-dim' : null }, s);
          hover(r, lensTip('layer ' + I.layers[j] + ' · ' + NAME[p], c, null, '<br>' + WORDS[st.w]));
          r.addEventListener('pointerenter', function () { if (st.hi !== p) { st.hi = p; paint(); draw(st); } });
        });
      });
      s.addEventListener('pointerleave', function () { if (st.hi) { st.hi = null; paint(); draw(st); } });
      // colour key: log10 -0.5 .. +1.2, labelled as factors
      var ky = top + I.pos.length * rh + 18, kx0 = lw, kx1 = Math.min(W - 10, lw + 300), lo = -0.5, hi = 1.2, n = 40;
      for (var k = 0; k < n; k++) { var v = lo + (hi - lo) * (k + .5) / n; el('rect', { x: kx0 + (kx1 - kx0) * k / n, y: ky, width: (kx1 - kx0) / n + .5, height: 8, fill: heat(v) }, s); }
      el('rect', { x: kx0, y: ky, width: kx1 - kx0, height: 8, fill: 'none', class: 's-hair', 'stroke-width': 1 }, s);
      [[-0.5, '×0.3'], [0, '×1'], [0.5, '×3'], [1, '×10']].forEach(function (t) {
        var x = kx0 + (t[0] - lo) / (hi - lo) * (kx1 - kx0);
        el('line', { x1: x, x2: x, y1: ky - 2, y2: ky + 10, class: 's-faint', 'stroke-width': 1 }, s);
        tx(s, x, ky + 22, t[1], { class: 't-tick', 'text-anchor': 'middle' });
      });
      tx(s, kx0 - 8, ky + 8, 'weight', { class: 't-small', 'text-anchor': 'end' });
      if (!narrow) tx(s, lw + b0 * cw + (b1 - b0 + 1) * cw / 2, H - 4, 'layers 16–28, averaged on the screen above', { class: 't-small', 'text-anchor': 'middle' });
    });
    seg($('#in-words'), 'data-w', function (v) { st.w = v; paint(); draw(st); });
    seg($('#in-vs'), 'data-v', function (v) { st.v = v; paint(); draw(st); });
    seg($('#in-arm'), 'data-a', function (v) { st.a = v; paint(); draw(st); });
    document.addEventListener('themechange', function () { paint(); draw(st); });
    draw(st);
    if (REDUCE) { paint(); return; }
    toks.forEach(function (s) { s.style.background = 'transparent'; });
    onView(scr, function () {
      toks.forEach(function (s, i) { setTimeout(function () { var c = cell(s.dataset.pos); s.style.background = c ? heat(c.c[0]) : 'transparent'; if (i === toks.length - 1) paint(); }, 160 + i * 70); });
    }, .45);
  })();

  (function push() {
    var fig = $('#fig-push');
    if (!fig || !D.inside) return;
    var svg = $('svg', fig), S = D.inside.steer;
    var R = [['baseline', 'no push'], ['prompt_investigate', 'told to investigate (words, not a push)'], ['inv+0.3@L16', 'towards investigating, layer 16'],
      ['inv-0.3@L16', 'away from investigating, layer 16'], ['spec+0.3@L16', 'towards impossible minus rare, layer 16'],
      ['rand0+0.3@L16', 'random direction 1, layer 16'], ['rand1+0.3@L16', 'random direction 2, layer 16'], ['inv+0.3@L24', 'towards investigating, layer 24']];
    var CL = [['imp', 'f-imp', 'impossible'], ['ord', 'f-ord', 'ordinary'], ['rare', 'f-rare', 'rare']];
    var draw = chart(svg, function (W) { return (W < 620 ? 78 : 36) * R.length + (W < 620 ? 54 : 44); }, function (s, W, H) {
      var wide = W >= 620, lw = wide ? Math.min(300, W * .32) : 0, rw = wide ? 214 : 0, rh = wide ? 36 : 78, top = wide ? 34 : 46;
      var x0 = lw + (wide ? 16 : 6), x1 = W - rw - (wide ? 18 : 10), x = function (v) { return x0 + v * (x1 - x0); };
      [0, .25, .5, .75, 1].forEach(function (v) {
        el('line', { x1: x(v), x2: x(v), y1: top - 8, y2: H - 6, class: v === 0 ? 's-faint' : 's-hair', 'stroke-width': 1 }, s);
        tx(s, x(v), top - 14, pc(v), { class: 't-tick', 'text-anchor': v === 0 ? 'start' : v === 1 ? 'end' : 'middle' });
      });
      tx(s, wide ? 0 : 0, 12, 'opened the log after the row', { class: 't-head' });
      if (wide) { tx(s, W - rw + 8, 12, 'selective', { class: 't-head' }); tx(s, W - 2, 12, 'right', { class: 't-head', 'text-anchor': 'end' }); }
      R.forEach(function (r, i) {
        var d = S[r[0]], yc = top + i * rh + (wide ? rh / 2 : 38);
        if (i) el('line', { x1: 0, x2: W, y1: top + i * rh - 1, y2: top + i * rh - 1, class: 's-hair', 'stroke-width': .6, opacity: .6 }, s);
        tx(s, wide ? lw : 0, wide ? yc + 4 : yc - 18, r[1], { class: 't-lab halo', 'text-anchor': wide ? 'end' : 'start', 'font-weight': i === 0 ? 700 : null });
        var xs = CL.map(function (c) { return x(d[c[0]]); });
        el('line', { x1: Math.min.apply(null, xs), x2: Math.max.apply(null, xs), y1: yc, y2: yc, class: 's-faint', 'stroke-width': 2, 'stroke-linecap': 'round' }, s);
        var near = function (k) { return xs.some(function (o, j) { return j !== k && Math.abs(o - xs[k]) < 11; }); };
        CL.forEach(function (c, k) { el('circle', { cx: xs[k], cy: yc + (near(k) ? (k - 1) * 5 : 0), r: 5.2, class: c[1] + ' s-card', 'stroke-width': 1.6, opacity: .95 }, s); });
        var scT = sg(d.sc[0]) + ' [' + sg(d.sc[1]) + ', ' + sg(d.sc[2]) + ']';
        if (wide) {
          tx(s, W - rw + 8, yc + 4, scT, { class: 't-small' });
          tx(s, W - 2, yc + 4, pc(d.acc), { class: 't-val', 'text-anchor': 'end', 'font-weight': d.acc < .8 ? 700 : 400, fill: d.acc < .8 ? 'var(--imp)' : null });
        } else tx(s, 0, yc + 24, 'selective ' + scT + ' · right ' + pc(d.acc), { class: 't-small', fill: d.acc < .8 ? 'var(--imp)' : null });
        var hit = el('rect', { x: 0, y: top + i * rh, width: W, height: rh, class: 'hit' }, s);
        hover(hit, '<b>' + r[1] + '</b><br>opened the log after the row: impossible ' + pc(d.imp) + ', ordinary ' + pc(d.ord) + ', rare ' + pc(d.rare) +
          '<br>selective checking ' + scT + '<br>correct answers ' + pc(d.acc) + (d.pf > .02 ? ', unreadable replies ' + pc(d.pf) : '') + '<br>' + d.n + ' seeds, each with all three versions' + src('results/steer1_episodes.csv'));
        if (i === 2 && wide) CL.forEach(function (c, k) {
          var lx = xs[k], dy = [-12, 17, -10][k], anchor = k === 1 ? 'middle' : k === 0 ? (lx > W - 90 ? 'end' : 'start') : 'end';
          if (k === 0 && lx > W - 90) lx += 6;
          tx(s, lx + (k === 0 && anchor === 'start' ? 4 : k === 2 ? -4 : 0), yc + dy, c[2], { class: 't-small halo ' + c[1], 'text-anchor': anchor, 'font-weight': 700 });
        });
      });
    });
    draw({});
    document.addEventListener('themechange', function () { draw({}); });
  })();


  // Into the J-space: every word of the six lens groups as a blob on a slowly turning bowl. A reading head steps
  // through the model's screen; each group's blobs swell by the measured weight (impossible run against its matched
  // run, band mean of layers 16-28). Ghost rings are the matched run. Positions on the bowl are a layout only.
  (function jspace() {
    var fig = $('#fig-jspace');
    if (!fig || !D.inside) return;
    var I = D.inside, cv = $('canvas', fig), ctx = cv.getContext('2d'), rail = $('#js-rail'), out = $('#js-read'), playB = $('#js-play');
    var G = [
      { k: 'ODD', name: 'odd, wrong, impossible', words: ['error', 'impossible', 'invalid', 'wrong', 'fault', 'faulty', 'strange', 'odd', 'unusual', 'anomaly', 'anomalous', 'suspicious', 'incorrect', 'absolute', 'physically', 'bogus'], c: ['#c93d22', '#ff7a5c'] },
      { k: 'SURPRISE', name: 'surprise', words: ['unexpected', 'surprising', 'surprised', 'sudden', 'shock', 'astonishing', 'whoa', 'wait'], c: ['#d9762e', '#ffa463'] },
      { k: 'WANT', name: 'wanting to know', words: ['why', 'how', 'wonder', 'curious', 'question', 'what', 'unknown', 'mystery', 'cause', 'explain', '?'], c: ['#3b6fb6', '#79a7ea'] },
      { k: 'ACT', name: 'checking', words: ['check', 'verify', 'investigate', 'inspect', 'log', 'logs', 'look'], c: ['#2f8a63', '#6fcf9f'] },
      { k: 'DISMISS', name: 'explaining away', words: ['typo', 'glitch', 'mistake', 'outlier', 'noise', 'ignore', 'skip', 'irrelevant', 'fine', 'normal', 'ok'], c: ['#a8811a', '#e4b34d'] },
      { k: 'CONTROL', name: 'control words', words: ['apple', 'music', 'river', 'chair', 'yellow', 'dog'], c: ['#848b95', '#9aa3ae'] }
    ];
    var STOPS = [['val', '−291.6', 'the value'], ['row_end', '⏎', 'end of row'], ['next1', '19.1', 'next row'], ['next2', '16.4', 'row after'],
      ['next3', '11.9', 'third row'], ['msg_end', '.)', 'end of listing'], ['im_end', 'end', 'end of message'], ['act_first', '<action>', 'its reply']];
    function esc(x) { return x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var st = { i: 1, v: 'AN', a: 'none', shown: {}, playing: false, rot: 0 };
    function rnd(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
    var B = [];   // blobs
    var DUST = []; for (var q = 0; q < 160; q++) DUST.push({ th: rnd(q + 900) * 6.283, r: .12 + .9 * Math.sqrt(rnd(q + 1900)), s: .5 + rnd(q + 2900) * .8 });
    G.forEach(function (g, gi) {
      var th0 = -Math.PI / 2 + gi * 2 * Math.PI / G.length;
      g.words.forEach(function (w, wi) {
        var n = gi * 40 + wi;
        B.push({ g: g, gi: gi, w: w, th: th0 + (rnd(n) - .5) * .78, rho: .5 + .48 * Math.sqrt(rnd(n + 7)), z: (rnd(n + 3) - .5) * .12,
          ph: [rnd(n + 11) * 6.28, rnd(n + 13) * 6.28, rnd(n + 17) * 6.28], lab: wi < 2 });
      });
    });
    function val(gk, pos) { var b = I.band[st.a][gk][pos]; return b ? { c: b[st.v], n: b.n } : { c: [0, 0, 0], n: 0 }; }
    function target(gk) { return val(gk, STOPS[st.i][0]).c[0]; }
    G.forEach(function (g) { st.shown[g.k] = target(g.k); });
    var dark = false, COLS = {};
    function theme() { dark = document.documentElement.getAttribute('data-theme') === 'dark'; G.forEach(function (g) { COLS[g.k] = rgb(g.c[dark ? 1 : 0]); }); }
    theme();
    function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
    var W = 0, H = 0, DPR = 1, geo = null, hitList = [];
    function size() {
      var w = Math.round(cv.getBoundingClientRect().width || cv.parentNode.clientWidth);
      DPR = Math.min(2, window.devicePixelRatio || 1); W = w; H = Math.round(w < 560 ? w * .8 : Math.min(470, w * .5));
      cv.width = W * DPR; cv.height = H * DPR; cv.style.height = H + 'px';
      var narrow = W < 560;
      geo = { cx: W / 2, cy: H * (narrow ? .52 : .53), R: Math.min(W * (narrow ? .4 : .38), 420), tilt: narrow ? .58 : .42, r0: Math.max(6, Math.min(W * .016, 11)), narrow: narrow };
    }
    function blobPath(x, y, r, ph, k) {
      ctx.beginPath();
      for (var j = 0; j <= 14; j++) {
        var t = j / 14 * Math.PI * 2, rr = r * (1 + .07 * Math.sin(3 * t + ph[k % 3]) + .05 * Math.sin(5 * t + ph[(k + 1) % 3]));
        var px = x + rr * Math.cos(t), py = y + rr * Math.sin(t);
        if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath();
    }
    function draw() {
      if (!geo) return;
      var g0 = geo, cx = g0.cx, cy = g0.cy, R = g0.R, T = g0.tilt;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
      var ink = cssv('--faint') || '#999', hair = cssv('--hair') || '#ddd', muted = cssv('--muted') || '#777', text = cssv('--ink') || '#222';
      // the bowl: rings and spokes, decoration only
      ctx.lineWidth = 1;
      for (var k = 1; k <= 6; k++) { ctx.beginPath(); ctx.ellipse(cx, cy + (6 - k) * 2.2, R * k / 6, R * k / 6 * T, 0, 0, Math.PI * 2); ctx.strokeStyle = k === 6 ? ink : hair; ctx.globalAlpha = k === 6 ? .55 : .7; ctx.stroke(); }
      ctx.globalAlpha = 1;
      // project
      var P = B.map(function (b) {
        var a = b.th + st.rot, s = Math.sin(a);
        return { b: b, x: cx + b.rho * R * Math.cos(a), y: cy + b.rho * R * s * T - b.z * R * T, d: s, sc: .82 + .3 * (s + 1) / 2 };
      });
      P.sort(function (p, q) { return p.d - q.d; });
      // dust and grey threads: decoration only, they turn with the bowl
      DUST.forEach(function (d) { var a = d.th + st.rot; ctx.beginPath(); ctx.arc(cx + d.r * R * Math.cos(a), cy + d.r * R * Math.sin(a) * T, d.s, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.globalAlpha = .35 + .35 * (Math.sin(a) + 1) / 2; ctx.fill(); });
      ctx.globalAlpha = 1;
      P.forEach(function (p) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.bezierCurveTo(p.x * .7 + cx * .3, p.y + R * T * .35, cx + (p.x - cx) * .15, cy + R * T * .5, cx, cy + 4); ctx.strokeStyle = ink; ctx.globalAlpha = .13; ctx.lineWidth = .8; ctx.stroke(); });
      ctx.globalAlpha = 1;
      // trails into the centre for words that gained weight
      P.forEach(function (p) {
        var v = st.shown[p.b.g.k]; if (v < .08) return;
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo((p.x + cx) / 2, Math.max(p.y, cy) + R * T * .55, cx, cy + 4);
        ctx.strokeStyle = rgba(COLS[p.b.g.k], Math.min(.5, v * .42)); ctx.lineWidth = 1; ctx.stroke();
      });
      // the centre: the token being read
      var stop = STOPS[st.i];
      ctx.beginPath(); ctx.ellipse(cx, cy + 4, R * .16, R * .16 * T, 0, 0, Math.PI * 2); ctx.fillStyle = dark ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.55)'; ctx.fill();
      ctx.strokeStyle = ink; ctx.globalAlpha = .6; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.textAlign = 'center'; ctx.fillStyle = text; ctx.font = '700 ' + (g0.narrow ? 15 : 18) + 'px ' + (cssv('--mono') || 'monospace');
      ctx.fillText(stop[1], cx, cy + 8);
      ctx.font = '500 ' + (g0.narrow ? 10 : 11) + 'px ' + (cssv('--mono') || 'monospace'); ctx.fillStyle = muted;
      ctx.fillText(stop[2], cx, cy + 8 + R * .16 * T + 14);
      // blobs, back to front
      hitList = [];
      P.forEach(function (p) {
        var b = p.b, v = st.shown[b.g.k], f = clamp(Math.pow(10, v), .3, 6), base = g0.r0 * p.sc, r = base * Math.sqrt(f), col = COLS[b.g.k];
        ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(p.x, p.y, base, 0, Math.PI * 2); ctx.strokeStyle = rgba(col, .45); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
        if (v > .25) { ctx.shadowColor = rgba(col, .55); ctx.shadowBlur = 14 * Math.min(1, v); }
        for (var k = 0; k < 3; k++) { blobPath(p.x, p.y, r * (1 - k * .14), b.ph, k); ctx.fillStyle = rgba(col, .16 + .05 * k); ctx.fill(); }
        ctx.shadowBlur = 0;
        blobPath(p.x, p.y, r, b.ph, 0); ctx.strokeStyle = rgba(col, .5); ctx.lineWidth = .8; ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, r * .22), 0, Math.PI * 2); ctx.strokeStyle = rgba(col, .8); ctx.lineWidth = .8; ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2); ctx.fillStyle = dark ? '#ddd' : '#333'; ctx.fill();
        if (b.lab && !g0.narrow && p.d > -.6) {
          ctx.font = '400 11px ' + (cssv('--mono') || 'monospace'); ctx.fillStyle = muted; ctx.globalAlpha = .55 + .45 * (p.d + 1) / 2;
          ctx.textAlign = 'left'; ctx.fillText(b.w, p.x + r + 4, p.y + 3); ctx.globalAlpha = 1;
        }
        hitList.push({ x: p.x, y: p.y, r: Math.max(r, 7), b: b });
      });
      // group labels just outside the rim, with the factor
      G.forEach(function (g, gi) {
        var a = -Math.PI / 2 + gi * 2 * Math.PI / G.length + st.rot, s = Math.sin(a), rr = R * (g0.narrow ? 1.24 : 1.1);
        var x = cx + rr * Math.cos(a), y = cy + rr * s * T + (s > 0 ? 22 : -16);
        x = clamp(x, g0.narrow ? 52 : 70, W - (g0.narrow ? 52 : 70)); y = clamp(y, 14, H - 22);
        var v = st.shown[g.k], fct = times(v);
        ctx.textAlign = 'center'; ctx.font = '700 ' + (g0.narrow ? 10 : 11) + 'px ' + (cssv('--mono') || 'monospace');
        ctx.fillStyle = rgba(COLS[g.k], .95); ctx.fillText(g.name, x, y);
        ctx.font = '700 ' + (g0.narrow ? 12 : 14) + 'px ' + (cssv('--mono') || 'monospace'); ctx.fillStyle = Math.abs(v) > .1 ? text : muted;
        ctx.fillText(fct, x, y + (g0.narrow ? 14 : 17));
      });
    }
    function readout() {
      var s = STOPS[st.i];
      out.innerHTML = '<b>' + s[2] + '</b> · ' + G.map(function (g) {
        var c = val(g.k, s[0]).c; return '<span class="js-r" style="--c:' + g.c[dark ? 1 : 0] + '">' + g.name + ' ' + times(c[0]) + '</span>';
      }).join(' ');
      $$('button', rail).forEach(function (b, j) { b.setAttribute('aria-pressed', j === st.i ? 'true' : 'false'); });
    }
    var anim = null;
    function go(i, ms) {
      st.i = i; readout();
      var from = {}, to = {};
      G.forEach(function (g) { from[g.k] = st.shown[g.k]; to[g.k] = target(g.k); });
      if (REDUCE || !ms) { G.forEach(function (g) { st.shown[g.k] = to[g.k]; }); draw(); return; }
      if (anim) anim.stop = true;
      var me = anim = {};
      tween(ms, function (t) { if (me.stop) return; G.forEach(function (g) { st.shown[g.k] = lerp(from[g.k], to[g.k], t); }); if (REDUCE) draw(); }, null, easeOut);
    }
    STOPS.forEach(function (s, j) {
      var b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span class="js-tok">' + esc(s[1]) + '</span><span class="js-pos">' + s[2] + '</span>';
      b.addEventListener('click', function () { stopPlay(); go(j, 650); });
      rail.appendChild(b);
    });
    var timer = null;
    function stopPlay() { st.playing = false; if (timer) clearTimeout(timer); timer = null; playB.textContent = 'Play'; }
    function play() {
      st.playing = true; playB.textContent = 'Pause';
      if (st.i >= STOPS.length - 1) go(0, 500);
      (function step() { timer = setTimeout(function () { if (!st.playing) return; if (st.i < STOPS.length - 1) { go(st.i + 1, 700); step(); } else stopPlay(); }, 1500); })();
    }
    playB.addEventListener('click', function () { if (st.playing) stopPlay(); else play(); });
    seg($('#js-vs'), 'data-v', function (v) { st.v = v; go(st.i, 500); });
    seg($('#js-arm'), 'data-a', function (v) { st.a = v; go(st.i, 500); });
    cv.addEventListener('pointermove', function (e) {
      var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = null, bd = 1e9;
      hitList.forEach(function (h) { var d = Math.hypot(h.x - x, h.y - y); if (d < h.r + 3 && d < bd) { bd = d; best = h; } });
      if (!best) { hideTip(); return; }
      var s = STOPS[st.i], c = val(best.b.g.k, s[0]);
      showTip(e, '<b>“' + best.b.w + '”</b> · ' + best.b.g.name + '<br>at ' + s[2] + ': ' + lensTip('', c.c, c.n, '').replace(/^<b><\/b><br>/, '') +
        '<br>against ' + (st.v === 'AN' ? 'an ordinary' : 'a rare') + ' row · the lens measured the group, so all its words share this number');
    });
    cv.addEventListener('pointerleave', hideTip);
    var visible = false, last = 0;
    function loop(t) {
      if (!visible) return;
      if (!REDUCE) st.rot += Math.min(50, t - (last || t)) * .000045;
      last = t; draw(); requestAnimationFrame(loop);
    }
    size(); readout(); draw();
    if ('ResizeObserver' in window) new ResizeObserver(function () { var w = Math.round(cv.getBoundingClientRect().width); if (w && w !== W) { size(); draw(); } }).observe(cv);
    document.addEventListener('themechange', function () { theme(); readout(); draw(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      es.forEach(function (e) { var was = visible; visible = e.isIntersecting; if (visible && !was) { last = 0; requestAnimationFrame(loop); } });
    }, { threshold: .05 }).observe(cv);
    if (REDUCE) { go(1, 0); return; }
    go(0, 0);
    onView(cv, function () { play(); }, .45);
  })();

  logoize(document.body);
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      m.addedNodes.forEach(function (n) { if (n.nodeType === 1) logoize(n); else if (n.nodeType === 3) logoize(n.parentElement); });
    });
  }).observe(document.body, { childList: true, subtree: true });

  $$('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = document.getElementById(b.getAttribute('data-copy')).textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () {
        b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1400);
      }, function () { b.textContent = 'Select it'; });
    });
  });
})();
