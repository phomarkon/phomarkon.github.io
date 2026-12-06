(function () {
  'use strict';

  /* theme toggle, same behaviour as the rest of the site */
  var root = document.documentElement;
  var toggle = document.querySelector('.theme-toggle');
  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    toggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }
  applyTheme(root.getAttribute('data-theme'));
  toggle.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  /* the opening quote is typed out when it comes into view */
  (function epigraph() {
    var f = document.getElementById('epigraph'), p = f && f.querySelector('.ep-bubble p');
    if (!p) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var full = p.textContent;
    f.classList.add('wait');
    function go() {
      p.style.minHeight = p.offsetHeight + 'px';
      p.textContent = '';
      f.classList.remove('wait'); f.classList.add('talk');
      setTimeout(function () {
        var dur = Math.min(3200, full.length * 22), t0 = null;
        function step(ts) {
          if (t0 === null) t0 = ts;
          var k = Math.min(1, (ts - t0) / dur);
          p.textContent = full.slice(0, Math.round(full.length * k));
          if (k < 1) requestAnimationFrame(step); else { f.classList.remove('talk'); p.style.minHeight = ''; }
        }
        requestAnimationFrame(step);
      }, 380);
    }
    if ('IntersectionObserver' in window) {
      var o = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { o.disconnect(); go(); } }, { threshold: 0.4 });
      o.observe(f);
    } else { go(); }
  })();

  /* copy buttons for the citation */
  Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (b) {
    b.addEventListener('click', function () {
      var text = document.getElementById(b.getAttribute('data-copy')).textContent;
      var done = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1600); };
      if (navigator.clipboard) { navigator.clipboard.writeText(text).then(done, done); } else { done(); }
    });
  });

  /* figure 1: the replies come in one by one when the figure scrolls into view */
  var replies = Array.prototype.slice.call(document.querySelectorAll('.reply'));
  function showReplies() {
    replies.forEach(function (r, i) { setTimeout(function () { r.classList.add('in'); }, 260 * i); });
  }
  if ('IntersectionObserver' in window && replies.length) {
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { showReplies(); io.disconnect(); }
    }, { threshold: 0.25 });
    io.observe(document.querySelector('.replies'));
  } else {
    showReplies();
  }

  var revealBtn = document.getElementById('reveal');
  var museum = document.getElementById('museum');
  var badge = document.querySelector('.xembed .badge');
  if (revealBtn) {
    revealBtn.addEventListener('click', function () {
      museum.classList.add('on');
      if (badge) badge.style.opacity = '0';
      revealBtn.disabled = true;
      revealBtn.textContent = 'It was a Monet';
      museum.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  /* figure 2: human or AI? */
  var POEMS = window.POEMS || [];
  var STUDY = 46.6; // Porter & Machery 2024, overall accuracy at telling AI from human poems
  var game = document.getElementById('game');
  if (!game || !POEMS.length) return;

  var poemEl = game.querySelector('.poem');
  var dotsEl = game.querySelector('.dots');
  var countEl = game.querySelector('.count');
  var playEl = game.querySelector('.play');
  var resultEl = game.querySelector('.result');
  var order, i, guesses;

  function shuffle(a) {
    for (var k = a.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var t = a[k]; a[k] = a[j]; a[j] = t;
    }
    return a;
  }

  function start() {
    order = shuffle(POEMS.map(function (_, k) { return k; }));
    i = 0; guesses = [];
    dotsEl.innerHTML = order.map(function () { return '<i></i>'; }).join('');
    resultEl.classList.remove('on');
    playEl.style.display = '';
    show();
  }

  function show() {
    var p = POEMS[order[i]];
    poemEl.textContent = p.text;
    poemEl.classList.toggle('long', p.text.length > 420);
    countEl.textContent = 'Poem ' + (i + 1) + ' of ' + order.length;
    Array.prototype.forEach.call(dotsEl.children, function (d, k) {
      d.className = k < i ? 'done' : (k === i ? 'now' : '');
    });
  }

  function guess(who) {
    guesses.push(who);
    i += 1;
    if (i < order.length) { show(); } else { finish(); }
  }

  function finish() {
    playEl.style.display = 'none';
    countEl.textContent = 'Your result';
    Array.prototype.forEach.call(dotsEl.children, function (d) { d.className = 'done'; });
    var right = 0;
    var rows = order.map(function (idx, k) {
      var p = POEMS[idx];
      var ok = guesses[k] === p.who;
      if (ok) right += 1;
      return '<li><span class="' + (ok ? 'ok' : 'no') + '">' + (ok ? '✓' : '✗') + '</span>' +
        '<span>' + p.first + '</span>' +
        '<span class="src">' + p.credit + '</span></li>';
    }).join('');
    var pct = Math.round(100 * right / order.length);
    resultEl.querySelector('.score').textContent = right + ' of ' + order.length + ' right';
    var vs;
    if (pct > 60) vs = 'Better than the people in the study. Together they got 46.6%, worse than a coin flip.';
    else if (pct >= 40) vs = 'About as well as the people in the study. Together they got 46.6%, worse than a coin flip.';
    else vs = 'Worse than a coin flip, like the people in the study (46.6%). You are in good company.';
    resultEl.querySelector('.vs').textContent = vs;
    resultEl.querySelector('.answers').innerHTML = rows;
    resultEl.querySelector('.bar.you .num').textContent = pct + '%';
    resultEl.classList.add('on');
    var fills = resultEl.querySelectorAll('.fill');
    fills[0].style.width = '0'; fills[1].style.width = '0';
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        fills[0].style.width = pct + '%';
        fills[1].style.width = STUDY + '%';
      });
    });
  }

  game.querySelector('.btn.human').addEventListener('click', function () { guess('human'); });
  game.querySelector('.btn.ai').addEventListener('click', function () { guess('ai'); });
  game.querySelector('.again').addEventListener('click', start);
  start();
})();
