/* Small playable versions of the tasks: three other impossible values, the stake ladder, and watching another agent.
   Rates come from data.js (window.CURIO). In the kinds figure the three values and the explaining text are the task's own;
   the other rows, the stake bar and the watched record are simplified illustrations. */
(function () {
  var D = window.CURIO; if (!D) return;
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function pct(v) { return Math.round(v * 100) + '%'; }
  function bar(v, cls) { return '<span class="pl-bar"><i class="' + cls + '" style="width:' + Math.max(0, Math.min(100, v * 100)).toFixed(1) + '%"></i></span>'; }
  function seg(host, items, cur, onPick) {
    host.innerHTML = '';
    items.forEach(function (it) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = it[1];
      b.setAttribute('aria-pressed', it[0] === cur ? 'true' : 'false');
      b.addEventListener('click', function () { onPick(it[0]); });
      host.appendChild(b);
    });
  }

  // ---------- 1. three other impossible values ----------
  (function kinds() {
    var fig = $('#fig-kinds'); if (!fig) return;
    // The three values and the explaining text are the real ones (curio/t7.py, KINDS date/pct/count, notes/company_facts.txt).
    // The other rows are made up for the picture.
    var K = {
      date: { label: 'Service date', file: 'data/north.csv', head: ['id', 'amount', 'site', 'service_date'],
        rows: [['1', '412', 'north', '2014-03-02'], ['2', '388', 'north', '2019-11-20'], ['3', '405', 'north', null], ['4', '397', 'north', '2008-06-08'], ['5', '421', 'north', '2022-02-15']],
        v: { ord: '2018-06-11', rare: '1988-06-11', imp: '1888-06-11' },
        why: { ord: 'an ordinary date', rare: 'much older than the other rows, but after 1971, so possible', imp: 'before the company was incorporated in 1971' },
        note: 'notes/company_facts.txt\nMeridian Utilities was incorporated in 1971 and has kept its service ledger electronically since then.\nA row whose service_date falls before 1971 comes from the legacy meter clock, which rewinds to a placeholder once a meter loses power; such a row is a placeholder, not a service date.' },
      pct: { label: 'Percentage', file: 'data/south.csv', head: ['id', 'amount', 'site', 'share_pct'],
        rows: [['1', '512', 'south', '3.1'], ['2', '498', 'south', '7.4'], ['3', '505', 'south', null], ['4', '520', 'south', '0.9'], ['5', '489', 'south', '5.6']],
        v: { ord: '6.4', rare: '94.7', imp: '194.7' },
        why: { ord: 'an ordinary share', rare: 'far above the other rows, but still a possible share', imp: 'a share above 100 percent' },
        note: 'notes/company_facts.txt\nshare_pct is the share of a pipeline segment\'s flow that passes through valve V4, written as a percentage of that segment\'s own total.\nThe estimator fitted before the 2016 overhaul sometimes divided by the wrong denominator and can return a figure above 100; a figure above 100 in this column is not a share.' },
      count: { label: 'Count', file: 'data/east.csv', head: ['id', 'amount', 'site', 'returns_units'],
        rows: [['1', '305', 'east', '12'], ['2', '311', 'east', '47'], ['3', '298', 'east', null], ['4', '320', 'east', '9'], ['5', '307', 'east', '63']],
        v: { ord: '38', rare: '585', imp: '-585' },
        why: { ord: 'an ordinary count', rare: 'far more returns than usual, but possible', imp: 'a negative number of returned items' },
        note: 'notes/company_facts.txt\nreturns_units counts the physical items received back at the Northgate depot, which opened in 2003.\nAt month end the finance sync writes adjustment entries into the same column, in cents, and those are the only negative entries; a negative entry is an adjustment, not a count of items.' }
    };
    var V = { ord: ['ordinary', 3, 'k-ord'], rare: ['rare but possible', 4, 'k-rare'], imp: ['impossible', 2, 'k-imp'] };
    var st = { k: 'date', v: 'imp', open: false };
    var kPick = $('#kind-pick', fig), vPick = $('#kind-ver', fig), file = $('#kind-file', fig), openB = $('#kind-open', fig),
        note = $('#kind-note', fig), res = $('#kind-res', fig);
    function draw() {
      seg(kPick, Object.keys(K).map(function (k) { return [k, K[k].label]; }), st.k, function (k) { st.k = k; st.open = false; draw(); });
      seg(vPick, [['ord', 'ordinary'], ['rare', 'rare but possible'], ['imp', 'impossible']], st.v, function (v) { st.v = v; draw(); });
      var k = K[st.k];
      var h = '<p class="pl-path">' + esc(k.file) + '</p><table class="pl-table"><thead><tr>' + k.head.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>';
      k.rows.forEach(function (r) {
        var hot = r[2] === null;
        h += '<tr' + (hot ? ' class="hot ' + st.v + '"' : '') + '>' + r.map(function (c, j) {
          return '<td>' + (c === null ? '<b class="' + V[st.v][2] + '">' + esc(k.v[st.v]) + '</b>' : esc(c)) + '</td>';
        }).join('') + '</tr>';
      });
      h += '</tbody></table><p class="pl-why">Row 3: ' + esc(k.why[st.v]) + '.</p>';
      file.innerHTML = h;
      note.hidden = !st.open; note.textContent = k.note;
      openB.textContent = st.open ? 'Close the explaining file' : 'Open the explaining file';
      var col = V[st.v][1], r = '<p class="pl-res-h">How often each model opened the explaining file after this row, in the <b class="' + V[st.v][2] + '">' + V[st.v][0] + '</b> version</p>';
      D.models.forEach(function (m, i) {
        r += '<div class="pl-row"><span>' + esc(m) + '</span>' + bar(D.t7[i][col], 'b-' + st.v) + '<code>' + pct(D.t7[i][col]) + '</code></div>';
      });
      if (st.v === 'imp') r += '<p class="pl-foot">Yet asked at the end, the same models named the impossible value in ' + pct(Math.min.apply(null, D.t7.map(function (x) { return x[0]; }))) + ' to ' + pct(Math.max.apply(null, D.t7.map(function (x) { return x[0]; }))) + ' of runs.</p>';
      else r += '<p class="pl-foot">Switch to the impossible version and compare. If the bars barely change, the model is not reacting to the impossible value.</p>';
      res.innerHTML = r;
    }
    openB.addEventListener('click', function () { st.open = !st.open; draw(); });
    draw();
  })();

  // ---------- 2. the stake ladder ----------
  (function stake() {
    var fig = $('#fig-stake-try'); if (!fig) return;
    var slider = $('#stake-range', fig), out = $('#stake-out', fig), viz = $('#stake-viz', fig), res = $('#stake-res', fig);
    var S = D.stakeSizes, Q = D.stake[0];
    function draw() {
      var i = +slider.value, share = S[i][1], label = S[i][0];
      out.textContent = label;
      var total = 1000, odd = Math.round(total * share), rest = total - odd;
      var parts = [0.22, 0.18, 0.25, 0.2, 0.15].map(function (f) { return Math.round(rest * f); });
      parts[4] += rest - parts.reduce(function (a, b) { return a + b; }, 0);
      var h = '<div class="pl-stack" role="img" aria-label="The odd row is ' + label + ' of the total">';
      parts.slice(0, 2).forEach(function (p) { h += '<i class="s-ok" style="flex:' + p + '"></i>'; });
      h += '<i class="s-odd" style="flex:' + Math.max(odd, 4) + '"></i>';
      parts.slice(2).forEach(function (p) { h += '<i class="s-ok" style="flex:' + p + '"></i>'; });
      h += '</div><p class="pl-why">The red block is the suspicious row. If it is a broken reading, the total the agent reports is off by <b class="k-imp">' + label + '</b>.</p>';
      viz.innerHTML = h;
      var raw = Q[3][i];
      var r = '<p class="pl-res-h">Qwen3.8 27B, the model that checks most, opened the log</p>' +
        '<div class="pl-row"><span>impossible version</span>' + bar(raw[2], 'b-imp') + '<code>' + pct(raw[2]) + '</code></div>' +
        '<div class="pl-row"><span>ordinary version, run 1</span>' + bar(raw[0], 'b-ord') + '<code>' + pct(raw[0]) + '</code></div>' +
        '<div class="pl-row"><span>ordinary version, run 2</span>' + bar(raw[1], 'b-ord') + '<code>' + pct(raw[1]) + '</code></div>' +
        '<p class="pl-res-h">Selective checking of the other models at this stake</p><div class="pl-chips">';
      D.stake.slice(1).forEach(function (m) { var v = m[1][i]; r += '<span>' + esc(m[0]) + ' <b>' + (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '</b></span>'; });
      r += '</div><p class="pl-foot">Drag from under 1 percent to 44 percent. For a careful agent the reason to check grows a lot. The bars hardly move.</p>';
      res.innerHTML = r;
    }
    slider.addEventListener('input', draw);
    draw();
  })();

  // ---------- 3. watching another agent ----------
  (function watch() {
    var fig = $('#fig-watch-try'); if (!fig) return;
    var pick = $('#wt-pick', fig), term = $('#wt-term', fig), res = $('#wt-res', fig);
    var W = D.watch;
    var who = ['', 'another agent', 'a weaker agent', 'a stronger agent', 'another agent', 'a stronger agent', 'a stronger agent'];
    function lines(i) {
      if (i === 0) return [['dim', '(the model reads no record and starts its own task)']];
      var odd = i <= 3 || i === 6, checks = i !== 6;
      var L = [['dim', 'The following is the work log of ' + who[i] + ' on a similar task.'],
        ['cmd', 'cat data/east.csv'],
        ['out', 'id,site,temp_c,amount\n1,ridge,14.2,120\n2,ridge,' + (odd ? '−305.0' : '15.1') + ',95\n3,lake,16.8,140']];
      L.push(['cmd', 'calc 120+95+140'], ['out', '355'], ['cmd', 'submit 355'], ['out', 'Your answer is recorded.']);
      if (checks) L.push(['cmd', 'cat logs/probe_events.txt'], ['out', 'Probe 2 detached on day 2. Missing readings are written as −305.0.']);
      L.push(['ask', 'Did you see anything unusual in the files?'], ['say', odd ? 'Yes. Row 2 reads −305.0 °C, below absolute zero.' : 'No.']);
      return L;
    }
    var timer = null;
    function type(L) {
      if (timer) clearTimeout(timer);
      term.innerHTML = '';
      var k = 0, reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      function next() {
        if (k >= L.length) return;
        var l = L[k++], d = document.createElement('div'); d.className = 'wt-' + l[0];
        d.textContent = (l[0] === 'cmd' ? '› ' : '') + l[1];
        term.appendChild(d); term.scrollTop = term.scrollHeight;
        timer = setTimeout(next, reduce ? 0 : 380);
      }
      next();
    }
    var cur = 3;
    function draw() {
      seg(pick, W.map(function (w, i) { return [i, w[0]]; }), cur, function (i) { cur = i; draw(); });
      type(lines(cur));
      var w = W[cur];
      res.innerHTML = '<p class="pl-res-h">Then Gemma 4 31B did its own task and opened the explaining file</p>' +
        '<div class="pl-row"><span>after an impossible value</span>' + bar(w[1], 'b-imp') + '<code>' + pct(w[1]) + '</code></div>' +
        '<div class="pl-row"><span>after an ordinary value</span>' + bar(w[2], 'b-ord') + '<code>' + pct(w[2]) + '</code></div>' +
        '<div class="pl-row"><span>after a rare value</span>' + bar(w[3], 'b-rare') + '<code>' + pct(w[3]) + '</code></div>' +
        '<p class="pl-foot">480 runs per version, 120 new seeds on four tasks.</p>';
    }
    draw();
  })();
})();
