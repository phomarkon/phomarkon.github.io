/* Slop is human. A multiverse of knowledge.
   Each field is its own universe, each idea a planet with moons. Our home planet is what we know.
   Speed. A walker, a plane and a spaceship get the same lifetime. The walker reaches what is near,
   the plane reaches all over one planet, the spaceship crosses wormholes into other universes.
   Direction. Two identical ships race to a far planet. One leans toward it, and the lean is right
   only some of the time, as taste is in the first post. The other has no lean.
   Every discovery lights up the same way, whoever reaches it. The settings are made up for the
   picture. It is an illustration, not data. */
(function () {
  'use strict';

  var host = document.getElementById('space');
  if (!host) return;
  var probe = document.createElement('canvas');
  if (!probe.getContext || !probe.getContext('2d')) return;

  // ---- constants ----
  var TAU = Math.PI * 2;
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function norm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function dist(a, b) { return len(sub(a, b)); }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var rand = Math.random;
  function gauss() {
    var u = 1 - rand(), v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  }
  // two unit vectors at right angles to n
  function perp(n) {
    var e1 = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    return [e1, cross(n, e1)];
  }
  function angle(a, b) { return Math.acos(clamp(dot(a, b), -1, 1)); }

  var ORDER = ['walk', 'plane', 'ship'];
  var LIFE = 14;         // one lifetime, the same for every traveller
  var RACE_LIFE = 20;    // the time both ships get in the direction race
  var RACE_SEED = 15;    // the first race is the same for every reader, later ones are random
  var TASTE = 0.7;       // how often a lean is right, as in the first post
  var AUTO_WALK = true;  // send the walker out the first time the figure is seen
  var STEP = 1 / 60;
  var HOME_R = 1;
  var KINDS = {
    walk:  { name: 'Walk', who: 'The walker', speed: 0.085, reach: 0.075, think: 1.6, wander: 1.7, turn: 2.4 },
    plane: { name: 'Plane', who: 'The plane', speed: 0.34, reach: 0.09, think: 1.0, wander: 0.6, turn: 2.2, alt: 0.11 },
    ship:  { name: 'Spaceship', who: 'The spaceship', speed: 15, accel: 8, warp: 60, sense: 10, turn: 2.8, wobble: 0.25 }
  };
  var RACER = { speed: 13, warp: 70, turn: 2.6, wobble: 0.45 };   // both ships in the race are the same

  // each field of knowledge is its own universe, with its own colours
  var UNIVERSES = [
    { c: [0, 0, 0],      R: 26, mood: [130, 196, 170], deep: [7, 26, 22], pal: { a: [74, 132, 112], b: [176, 210, 186], c: [30, 66, 58], d: [204, 184, 124] } },
    { c: [112, 30, -86], R: 24, mood: [236, 140, 176], deep: [30, 8, 22], pal: { a: [196, 98, 138], b: [242, 196, 210], c: [84, 36, 66], d: [236, 178, 126] } },
    { c: [104, -26, 84], R: 24, mood: [226, 186, 108], deep: [28, 19, 6],  pal: { a: [204, 150, 74], b: [244, 222, 170], c: [98, 64, 32], d: [192, 112, 82] } },
    { c: [236, 14, 10],  R: 30, mood: [132, 160, 240], deep: [6, 11, 34],  pal: { a: [84, 110, 206], b: [190, 206, 250], c: [28, 38, 96], d: [150, 222, 232] } }
  ];
  var LINKS = [[0, 1], [0, 2], [1, 2], [2, 3]];
  var GOAL_UNI = 3;
  var TYPES = ['gas', 'rock', 'ocean', 'ice'];

  var S = {
    uni: [], tubes: [], planets: [], moons: [], ideas: [], land: [], craters: [], home: null, goal: null,
    start: null, startH: null, skyDir: null, trips: {}, race: null, active: null, mode: 'speed', T: 0, nextId: 1, onEnd: null
  };

  // ---- layout ----
  function build() {
    var rnd = mulberry32(21), i, k, n;
    S.uni = UNIVERSES.map(function (u, j) {
      return { i: j, c: u.c, R: u.R, mood: u.mood, deep: u.deep, pal: u.pal, planets: [], ports: [], clouds: [], hops: 99, light: norm([-0.6 + 0.3 * j, 0.7, 0.45 - 0.2 * j]) };
    });
    // how many wormholes away each universe is from the goal
    S.uni[GOAL_UNI].hops = 0;
    for (k = 0; k < 4; k++) LINKS.forEach(function (l) {
      S.uni[l[0]].hops = Math.min(S.uni[l[0]].hops, S.uni[l[1]].hops + 1);
      S.uni[l[1]].hops = Math.min(S.uni[l[1]].hops, S.uni[l[0]].hops + 1);
    });
    // wormholes, curved tubes between the edges of two universes
    S.tubes = [];
    LINKS.forEach(function (l, j) {
      var A = S.uni[l[0]], B = S.uni[l[1]], d = norm(sub(B.c, A.c)), side = norm(cross(d, [0, 1, 0]));
      var tw = j % 2 ? 0.4 : -0.4, lift = [0, (j % 3 - 1) * 0.3, 0];
      var dA = norm(add(add(d, mul(side, tw)), lift)), dB = norm(add(add(mul(d, -1), mul(side, tw)), lift));
      var p0 = add(A.c, mul(dA, A.R)), p3 = add(B.c, mul(dB, B.R)), span = dist(p0, p3);
      var p1 = add(p0, mul(dA, span * 0.38)), p2 = add(p3, mul(dB, span * 0.38));
      var pts = [], cum = [0], N = 96;
      for (var q = 0; q <= N; q++) {
        var t = q / N, m = 1 - t, a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, e = t * t * t;
        pts.push([a * p0[0] + b * p1[0] + c * p2[0] + e * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + e * p3[1], a * p0[2] + b * p1[2] + c * p2[2] + e * p3[2]]);
        if (q) cum.push(cum[q - 1] + dist(pts[q], pts[q - 1]));
      }
      var tube = { a: l[0], b: l[1], pts: pts, cum: cum, len: cum[N] };
      S.tubes.push(tube);
      A.ports.push({ tube: tube, end: 0, pos: p0, to: l[1] });
      B.ports.push({ tube: tube, end: 1, pos: p3, to: l[0] });
    });

    S.planets = [];
    S.moons = [];
    function planet(u, pos, r, type) {
      // a planet knows where it is and whether it is known, not who found it
      var p = { i: S.planets.length, u: u.i, pos: pos, r: r, type: type, seed: 1 + Math.floor(rnd() * 1e9), tilt: (rnd() - 0.5) * 0.9,
        found: false, at: -99, seen: 0, goal: false, moons: [], ring: null, tex: null };
      S.planets.push(p);
      u.planets.push(p);
      return p;
    }
    function free(u, pos, r, gap) {
      for (var j = 0; j < u.planets.length; j++) if (dist(u.planets[j].pos, pos) < gap + r + u.planets[j].r) return false;
      for (j = 0; j < u.ports.length; j++) if (dist(u.ports[j].pos, pos) < 6 + r) return false;
      return true;
    }
    var H = S.uni[0], start = norm([0.22, 0.9, 0.38]);
    S.start = start;
    S.startH = norm(sub([1, 0, 0], mul(start, start[0])));
    S.skyDir = norm(cross(start, [0, 0, 1]));
    S.home = planet(H, [0, 0, 0], HOME_R, 'home');
    // a ringed giant hangs in the sky above the walker
    planet(H, add(mul(start, 1.4), mul(S.skyDir, 7.3)), 1.1, 'gas');
    S.home.found = true;
    [[3.4, 0.3, 'rock'], [4.7, 0.48, 'ocean'], [6, 0.26, 'ice'], [9, 0.4, 'rock'], [10.5, 0.66, 'ocean'],
      [12.1, 0.34, 'ice'], [13.8, 0.85, 'gas'], [15.6, 0.45, 'rock'], [17.5, 0.6, 'ice'], [19.6, 1, 'gas']].forEach(function (s) {
      for (var tries = 0; tries < 400; tries++) {
        var a = rnd() * TAU, pos = [Math.cos(a) * s[0], (rnd() - 0.5) * 2.6, Math.sin(a) * s[0]];
        if (free(H, pos, s[1], 1.2)) { planet(H, pos, s[1], s[2]); break; }
      }
    });
    for (k = 1; k < S.uni.length; k++) {
      var U = S.uni[k], want = k === GOAL_UNI ? 8 : 9;
      if (k === GOAL_UNI) {
        S.goal = planet(U, add(U.c, [6, 2, -5]), 4.2, 'gas');
        S.goal.goal = true;
      }
      for (i = 0, n = 0; i < 4000 && n < want; i++) {
        var v = norm([gauss2(rnd), gauss2(rnd) * 0.55, gauss2(rnd)]), pos = add(U.c, mul(v, U.R * (0.2 + 0.6 * rnd())));
        var r = 0.6 + 1.9 * rnd() * rnd(), type = TYPES[(n + k) % 4];
        if (type === 'gas') r += 0.6;
        if (free(U, pos, r, 4)) { planet(U, pos, r, type); n++; }
      }
    }
    // moons, and rings on some of the big ones
    S.planets.forEach(function (p) {
      var count = p === S.home ? 1 : p.goal ? 3 : p.r > 0.55 ? (rnd() < 0.7 ? 1 + (rnd() < 0.45 ? 1 : 0) : 0) : (rnd() < 0.3 ? 1 : 0);
      for (var j = 0; j < count; j++) {
        var b = perp(norm([Math.sin(rnd() * TAU) * 0.35, 1, Math.cos(rnd() * TAU) * 0.35]));
        var m = { parent: p, i: j, r: p.r * (p.goal ? 0.1 : p === S.home ? 0.16 : 0.13 + 0.09 * rnd()), R: p.r * (p === S.home ? 3.2 : 1.9 + 0.9 * j + 0.5 * rnd()),
          a: rnd() * TAU, w: (0.22 + 0.25 * rnd()) * (rnd() < 0.5 ? 1 : -1), e1: b[0], e2: b[1], pos: [0, 0, 0],
          type: rnd() < 0.5 ? 'rock' : 'ice', seed: 1 + Math.floor(rnd() * 1e9), tilt: 0, u: p.u, tex: null };
        p.moons.push(m);
        S.moons.push(m);
      }
      if (p.goal || (p.type === 'gas' && (p.u === 0 && p.r > 1 || rnd() < 0.6)) || (p.type === 'ice' && p.r > 0.9 && rnd() < 0.5)) p.ring = perp(norm([0.35 * (rnd() - 0.5), 1, 0.4 * (rnd() - 0.2)]));
    });
    // nebulae, the colour of each universe
    S.uni.forEach(function (u) {
      for (var j = 0; j < 12; j++) {
        var v = norm([gauss2(rnd), gauss2(rnd) * 0.5, gauss2(rnd)]);
        u.clouds.push({ pos: add(u.c, mul(v, u.R * (0.1 + 0.7 * rnd()))), s: u.R * (0.35 + 0.5 * rnd()), a: 0.1 + 0.12 * rnd(), warm: rnd() < 0.3 });
      }
    });

    // our home planet, what we know. Ideas wait all over its surface.
    S.ideas = [];
    for (i = 0; i < 9000 && S.ideas.length < 64; i++) {
      var dir = norm([gauss2(rnd), gauss2(rnd), gauss2(rnd)]), ok = angle(dir, start) > 0.1;
      for (k = 0; ok && k < S.ideas.length; k++) if (dot(S.ideas[k].n, dir) > Math.cos(0.2)) ok = false;
      if (ok) S.ideas.push({ n: dir, ang: angle(dir, start), found: false, at: -99, seen: 0 });
    }
    S.ideas.sort(function (a, b) { return a.ang - b.ang; });
    for (i = 0; i < 2; i++) S.ideas[i].known = S.ideas[i].found = true;
    // land, seas and craters, so the home planet looks like a world
    S.land = [];
    for (i = 0; i < 13; i++) {
      var c0 = norm([gauss2(rnd), gauss2(rnd), gauss2(rnd)]), rad = 0.13 + 0.27 * rnd(), wob = [], ph = [rnd() * TAU, rnd() * TAU, rnd() * TAU, rnd() * TAU];
      for (k = 0; k < 48; k++) {
        var aa = k / 48 * TAU;
        wob.push(1 + 0.2 * Math.sin(2 * aa + ph[0]) + 0.12 * Math.sin(3 * aa + ph[1]) + 0.08 * Math.sin(5 * aa + ph[2]) + 0.05 * Math.sin(9 * aa + ph[3]));
      }
      S.land.push({ n: c0, r: rad, wob: wob, shade: rnd() });
    }
    S.craters = [];
    for (i = 0; i < 46; i++) S.craters.push({ n: norm([gauss2(rnd), gauss2(rnd), gauss2(rnd)]), r: 0.015 + 0.06 * rnd() * rnd() });
  }
  function gauss2(rnd) {
    var u = 1 - rnd(), v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  }

  // ---- motion ----
  // a discovery lights up the same way, whoever reaches it
  function reach(o, tr) {
    if (o.seen !== tr.id) { o.seen = tr.id; tr.count++; }
    if (o.found) return;
    o.found = true;
    o.at = S.T;
  }

  // walking and flying both stay with the home planet. Position n and heading h are unit vectors.
  function nearestIdea(tr) {
    var best = null, bd = 9;
    for (var i = 0; i < S.ideas.length; i++) {
      var o = S.ideas[i];
      if (o.seen === tr.id) continue;
      var d = angle(o.n, tr.n);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  function stepSurface(tr, dt) {
    var sp = KINDS[tr.kind];
    tr.decide -= dt;
    if (tr.decide <= 0 || (tr.target && tr.target.seen === tr.id)) {
      tr.decide = sp.think;
      tr.target = rand() < TASTE ? nearestIdea(tr) : null;
    }
    // a heading that drifts, with a lean toward the nearest idea not yet reached
    tr.w += -tr.w * 1.1 * dt + sp.wander * Math.sqrt(dt) * gauss();
    var turn = tr.w * dt;
    if (tr.target) {
      var g = norm(sub(tr.target.n, mul(tr.n, dot(tr.target.n, tr.n))));
      var da = angle(tr.target.n, tr.n);   // turn harder when close, so it never circles
      turn += Math.atan2(dot(cross(tr.n, tr.h), g), dot(tr.h, g)) * Math.min(1, sp.turn * dt + 1.5 * sp.speed * dt / Math.max(da, 0.03));
    }
    tr.turn = turn / dt;
    var side = cross(tr.n, tr.h), c = Math.cos(turn), s = Math.sin(turn);
    tr.h = norm(add(mul(tr.h, c), mul(side, s)));
    var a = sp.speed * dt, ca = Math.cos(a), sa = Math.sin(a), n2 = norm(add(mul(tr.n, ca), mul(tr.h, sa)));
    tr.h = norm(sub(mul(tr.h, ca), mul(tr.n, sa)));
    tr.h = norm(sub(tr.h, mul(n2, dot(tr.h, n2))));
    tr.n = n2;
    tr.phase += a * 140;
    if (tr.kind === 'plane') {
      tr.alt = sp.alt * clamp(tr.t / 1.4, 0, 1) * (2 - clamp(tr.t / 1.4, 0, 1));
      tr.pos = mul(tr.n, HOME_R + tr.alt);
      trail(tr, 0.02);
    }
    var cr = Math.cos(sp.reach);
    for (var i = 0; i < S.ideas.length; i++) if (dot(S.ideas[i].n, tr.n) > cr) reach(S.ideas[i], tr);
    if (dot(tr.path[tr.path.length - 1], tr.n) < Math.cos(0.008)) tr.path.push(tr.n.slice());
  }

  // spaceships fly between planets inside a universe, and between universes only through wormholes
  function tubeAt(tube, s) {
    var c = tube.cum, lo = 0, hi = c.length - 1;
    s = clamp(s, 0, tube.len);
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (c[mid] < s) lo = mid; else hi = mid; }
    var f = (s - c[lo]) / ((c[hi] - c[lo]) || 1);
    return { pos: lerp3(tube.pts[lo], tube.pts[hi], f), tan: norm(sub(tube.pts[hi], tube.pts[lo])) };
  }
  function pick(list, tr, lean) {
    if (!list.length) return null;
    if (!lean) return list[Math.floor(rand() * list.length)];
    var best = null, bd = Infinity;
    list.forEach(function (o) { var d = dist(o.pos, tr.pos); if (d < bd) { bd = d; best = o; } });
    return best;
  }
  // in the lifetime race, the same lean as the walker and the plane, toward the nearest thing not yet reached
  function voyage(tr) {
    var U = S.uni[tr.uni], lean = rand() < TASTE;
    if (tr.here < 3) {
      var open = U.planets.filter(function (p) { return p.seen !== tr.id; });
      if (open.length) return pick(open, tr, lean);
    }
    var ports = U.ports.filter(function (pt) { return pt.tube !== tr.lastTube; });
    return pick(ports.length ? ports : U.ports, tr, lean);
  }
  // in the direction race, a lean toward the goal that is right only some of the time
  function heading(tr) {
    var U = S.uni[tr.uni];
    if (tr.taste && rand() < TASTE) {
      if (tr.uni === GOAL_UNI) return S.goal;
      var best = null, bs = Infinity;
      U.ports.forEach(function (pt) { var sc = S.uni[pt.to].hops * 1000 + dist(pt.pos, tr.pos); if (sc < bs) { bs = sc; best = pt; } });
      return best;
    }
    // without direction, any planet or any wormhole here, at random
    return pick(U.planets.filter(function (p) { return p !== tr.at; }).concat(U.ports), tr, false);
  }
  function steer(tr, goal, speed, turn, h) {
    var dv = sub(goal, tr.pos), d = len(dv) || 1e-6;
    var k = Math.min(1, turn * h + 1.5 * speed * h / Math.max(d, 0.05)); // turn harder when close, so it never circles
    tr.d = norm(lerp3(tr.d, mul(dv, 1 / d), k));
    tr.pos = add(tr.pos, mul(tr.d, speed * h));
    return d;
  }
  function stepShip(tr, dt) {
    var sp = tr.sp;
    if (tr.tube) {
      tr.s += sp.warp * dt * tr.tubeDir;
      var at = tubeAt(tr.tube, tr.s), b = perp(at.tan);
      tr.pos = add(at.pos, mul(b[0], tr.lane));
      tr.d = mul(at.tan, tr.tubeDir);
      trail(tr, 0.8);
      if ((tr.tubeDir > 0 && tr.s >= tr.tube.len) || (tr.tubeDir < 0 && tr.s <= 0)) {
        tr.uni = tr.tubeDir > 0 ? tr.tube.b : tr.tube.a;
        tr.lastTube = tr.tube;
        tr.tube = null;
        tr.to = null;
        tr.at = null;
        tr.here = 0;
        tr.crossings++;
        tr.unis[tr.uni] = 1;
        tr.flash = S.T;
      }
      return;
    }
    var U = S.uni[tr.uni];
    var v = sp.accel ? Math.min(sp.speed, 0.5 + sp.accel * tr.t * tr.t) : sp.speed;
    if (!tr.to) tr.to = tr.choose(tr);
    if (tr.t < 0.5) {
      // lift off straight up from the surface first
      tr.pos = add(tr.pos, mul(tr.up, v * dt));
      tr.d = tr.up;
      trail(tr, 0.05);
      return;
    }
    if (sp.wobble) tr.d = norm(add(tr.d, mul([gauss(), gauss(), gauss()], sp.wobble * Math.sqrt(dt))));
    var d = steer(tr, tr.to.pos, v, sp.turn, dt);
    var off = sub(tr.pos, U.c), r = len(off);
    if (r > U.R + 0.6) tr.pos = add(U.c, mul(off, (U.R + 0.6) / r));   // the edge of a universe is a wall
    trail(tr, 0.12 + 0.02 * v);
    if (sp.sense) {
      for (var j = 0; j < U.planets.length; j++) {
        var p = U.planets[j];
        if (p !== S.home && dist(p.pos, tr.pos) < p.r + sp.sense) reach(p, tr);
      }
    }
    if (tr.race && dist(S.goal.pos, tr.pos) < S.goal.r + 1.2) {
      tr.arrived = true;
      tr.when = tr.t;
      reach(S.goal, tr);
      return;
    }
    if (tr.to.tube) {
      if (d < 1.2) {
        tr.tube = tr.to.tube;
        tr.tubeDir = tr.to.end === 0 ? 1 : -1;
        tr.s = tr.to.end === 0 ? 0 : tr.tube.len;
        tr.flash = S.T;
      }
    } else if (d < tr.to.r + 1.3) {
      if (tr.to !== S.home) reach(tr.to, tr);
      tr.at = tr.to;
      tr.here++;
      tr.to = null;
    }
  }

  function trail(tr, gap) {
    var L = tr.route.length, last = L ? tr.route[L - 1] : null;
    if (!last || Math.abs(last[0] - tr.pos[0]) + Math.abs(last[1] - tr.pos[1]) + Math.abs(last[2] - tr.pos[2]) > gap) {
      tr.route.push([tr.pos[0], tr.pos[1], tr.pos[2], S.T, tr.tube ? 1 : 0]);
      if (tr.route.length > 6000) tr.route.splice(0, 1000);
    }
  }

  function newShip(sp, choose, lane) {
    var n = S.start;
    return { id: S.nextId++, sp: sp, choose: choose, lane: lane, uni: 0, pos: mul(n, HOME_R + 0.02), d: n.slice(), up: n.slice(), to: null, at: S.home,
      tube: null, here: 0, lastTube: null, crossings: 0, unis: { 0: 1 }, flash: -9, route: [], t: 0, count: 0, arrived: false, when: null };
  }
  function newTrip(kind) {
    var tr;
    if (kind === 'ship') tr = newShip(KINDS.ship, voyage, 0);
    else tr = { id: S.nextId++, n: S.start.slice(), h: S.startH.slice(), w: 0, decide: 0, target: null, path: [S.start.slice()], route: [], phase: 0, alt: 0, pos: mul(S.start, HOME_R), turn: 0, t: 0, count: 0 };
    tr.kind = kind;
    tr.done = false;
    tr.delay = 0;
    tr.acc = 0;
    return tr;
  }
  function newRace(seeded) {
    var a = newShip(RACER, heading, 0.7), b = newShip(RACER, heading, -0.7);
    a.taste = true;
    b.taste = false;
    a.race = b.race = true;
    a.d = norm(add(S.start, mul(S.startH, 0.3)));
    b.d = norm(sub(S.start, mul(S.startH, 0.3)));
    a.up = a.d;
    b.up = b.d;
    return { kind: 'race', a: a, b: b, t: 0, done: false, delay: 0, acc: 0, rng: seeded ? mulberry32(RACE_SEED) : null };
  }

  // one fixed step of the world, so the same seed always gives the same race
  function tick(tr) {
    if (tr.kind === 'race') {
      [tr.a, tr.b].forEach(function (sh) { if (!sh.arrived) { stepShip(sh, STEP); sh.t += STEP; } });
      tr.t += STEP;
      if (tr.t >= RACE_LIFE - 1e-6 || (tr.a.arrived && tr.b.arrived)) tr.done = true;
    } else {
      tr.t += STEP;
      if (tr.kind === 'ship') stepShip(tr, STEP); else stepSurface(tr, STEP);
      if (tr.t >= LIFE - 1e-6) tr.done = true;
    }
  }
  function advance(tr, dt) {
    var keep = rand;
    if (tr.rng) rand = tr.rng;
    tr.acc += dt;
    while (tr.acc >= STEP - 1e-9 && !tr.done) { tr.acc -= STEP; tick(tr); }
    rand = keep;
    if (tr.done && S.onEnd) S.onEnd(tr);
  }
  function clock(tr) { return tr ? clamp(tr.t / (tr.kind === 'race' ? RACE_LIFE : LIFE), 0, 1) : 0; }

  // ---- drawing ----
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(mq && mq.matches);
  // the stage is a dark painting in both page themes, so its colours are fixed
  var VOID = [6, 8, 13], CREAM = [244, 236, 218], GOLD = [232, 192, 116], LILY = [238, 132, 172], POND = [130, 196, 170], GREY = [150, 156, 168];
  function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOut(t) { return 1 - (1 - t) * (1 - t) * (1 - t); }

  var canvas, ctx, cw = 0, ch = 0, dpr = 1, vignette = null, reachCv = null, reachCtx = null, edgeCv = null, edgeCtx = null;
  var SPR = {};
  // soft round lights, drawn once and reused
  function sprite(color, soft) {
    var key = color.join(',') + (soft ? 's' : 'h');
    if (SPR[key]) return SPR[key];
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    if (soft) {
      gr.addColorStop(0, rgb(color, 1)); gr.addColorStop(0.35, rgb(color, 0.45)); gr.addColorStop(0.7, rgb(color, 0.1)); gr.addColorStop(1, rgb(color, 0));
    } else {
      gr.addColorStop(0, rgb(color, 1)); gr.addColorStop(0.12, rgb(color, 0.8)); gr.addColorStop(0.3, rgb(color, 0.25)); gr.addColorStop(1, rgb(color, 0));
    }
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    SPR[key] = c;
    return c;
  }
  function blit(img, x, y, r, a) {
    if (r < 0.4 || a < 0.004 || x + r < 0 || y + r < 0 || x - r > cw || y - r > ch) return;
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(img, x - r, y - r, 2 * r, 2 * r);
  }
  function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); }
  function additive(on) { ctx.globalCompositeOperation = on ? 'lighter' : 'source-over'; }

  // ---- camera ----
  var cam = { P: [0, 0, 5], T: [0, 0, 0], D: 5, dir: [0, 0, 1], up: [0, 1, 0], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1], F: 800 };
  var view = { name: 'walk', from: null, p: 1, dur: 2 };
  var camSide = null, planeDir = null, planeUp = [0, 1, 0], shipD = 4, shipW = 0, lastDt = 0;
  var MULTI_T = [120, 0, 0];

  function setCam(rig) {
    cam.T = rig.T; cam.D = rig.D; cam.dir = norm(rig.dir); cam.up = rig.up;
    cam.P = add(rig.T, mul(cam.dir, rig.D));
    var f = mul(cam.dir, -1), r = cross(f, rig.up);
    if (len(r) < 1e-4) r = cross(f, [1, 0, 0]);
    r = norm(r);
    cam.f = f; cam.r = r; cam.u = cross(r, f);
  }
  function basisFor(dir, up) {
    var f = mul(norm(dir), -1), r = cross(f, up);
    if (len(r) < 1e-4) r = cross(f, [1, 0, 0]);
    r = norm(r);
    return { f: f, r: r, u: cross(r, f) };
  }
  function proj(p, o) {
    var vx = p[0] - cam.P[0], vy = p[1] - cam.P[1], vz = p[2] - cam.P[2];
    var z = vx * cam.f[0] + vy * cam.f[1] + vz * cam.f[2];
    o.z = z;
    if (z < cam.D * 0.004) { o.ok = false; return o; }
    var x = vx * cam.r[0] + vy * cam.r[1] + vz * cam.r[2], y = vx * cam.u[0] + vy * cam.u[1] + vz * cam.u[2];
    o.k = cam.F / z;
    o.x = cw / 2 + x * o.k;
    o.y = ch / 2 - y * o.k;
    o.ok = true;
    return o;
  }
  var tmp = {}, tmp2 = {};
  function orbitDir(yaw, pitch) { return [Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw)]; }
  function compact() { return cw < 560; }

  // how far back the camera must sit to hold the whole multiverse, for this shape of stage
  function overview() {
    var drift = reduce ? 0 : S.T * 0.008, c = compact();
    var dir = c ? orbitDir(1.75 + drift, 1.05) : orbitDir(1.9 + drift, 0.42), up = c ? [1, 0, 0] : [0, 1, 0];
    var B = basisFor(dir, up), lo = 50, hi = 4000, top = c ? 44 : 44, bot = c ? 18 : 76, half = (ch - top - bot) / 2;
    for (var it = 0; it < 22; it++) {
      var D = Math.sqrt(lo * hi), P = add(MULTI_T, mul(norm(dir), D)), fits = true;
      for (var i = 0; i < S.uni.length && fits; i++) {
        var u = S.uni[i], v = sub(u.c, P), z = dot(v, B.f) - u.R;
        if (z <= 1) { fits = false; break; }
        var x = Math.abs(dot(v, B.r)) + u.R * 1.15, y = Math.abs(dot(v, B.u)) + u.R * 1.15;
        if (x * cam.F / z > cw * 0.48 || y * cam.F / z > half) fits = false;
      }
      if (fits) hi = D; else lo = D;
    }
    // shift the view so the multiverse sits in that free part
    var dy = top + half - ch / 2;
    return { T: add(MULTI_T, mul(B.u, dy * hi / cam.F)), dir: dir, D: hi, up: up };
  }

  var RIGS = {
    walk: function () {
      var w = walker(), n = w.n;
      if (!camSide) camSide = mul(S.skyDir, -1);
      camSide = norm(sub(camSide, mul(n, dot(camSide, n))));
      return { T: mul(n, HOME_R + 0.075), dir: norm(add(mul(n, 0.17), camSide)), D: compact() ? 0.48 : 0.6, up: n };
    },
    plane: function (dt) {
      // the whole planet, turning slowly to keep the plane on our side of it
      var pl = S.trips.plane, want = norm(add(pl ? pl.n : S.start, mul(S.uni[0].light, 0.9)));
      if (!planeDir) planeDir = want;
      planeDir = norm(lerp3(planeDir, want, Math.min(1, dt * 0.7)));
      planeUp = norm(sub(planeUp, mul(planeDir, dot(planeUp, planeDir))));
      if (len(planeUp) < 0.1) planeUp = perp(planeDir)[0];
      return { T: [0, 0, 0], dir: planeDir, D: compact() ? 3.5 : 3.9, up: planeUp };
    },
    ship: function (dt) {
      // from the home planet out to the whole multiverse, following the ship
      var sh = S.trips.ship, ov = overview();
      var pos = sh ? sh.pos : S.start, far = sh && (sh.tube || sh.crossings > 0);
      var want = far ? ov.D : clamp(len(pos) * (compact() ? 4.4 : 3.4) + 3.9, 3.9, 60);
      // pull back quickly when the ship runs ahead, come in slowly
      if (reduce) shipD = want;
      else shipD = Math.exp(Math.log(shipD) + (Math.log(want) - Math.log(shipD)) * Math.min(1, dt * (far ? 1.1 : want > shipD ? 4 : 0.8)));
      shipW = clamp((Math.log(shipD) - Math.log(3.9)) / (Math.log(ov.D) - Math.log(3.9)), 0, 1);
      var e = ease(shipW), near = lerp3([0, 0, 0], pos, 0.5);
      // look across the way the ship has gone, not along it
      var d0 = norm(add(S.start, mul(S.uni[0].light, 0.45))), u = len(pos) > 0.5 ? norm(pos) : null;
      if (u) d0 = norm(sub(d0, mul(u, dot(d0, u) * 0.8)));
      // the target follows the zoom in plain distance, so what is near stays in frame until we are far out
      var wt = clamp((shipD - 3.9) / (ov.D - 3.9), 0, 1);
      return { T: lerp3(near, ov.T, wt), dir: norm(lerp3(d0, ov.dir, e)), D: shipD, up: norm(lerp3([0, 1, 0], ov.up, e)) };
    },
    race: function () { return overview(); }
  };
  function snapshot() { return { T: cam.T.slice(), dir: cam.dir.slice(), D: cam.D, up: cam.up.slice() }; }
  function setView(name, dur) {
    view.from = snapshot();
    view.name = name;
    view.p = reduce ? 1 : 0;
    view.dur = dur || 2.4;
    if (name === 'plane') planeDir = null;
    if (name === 'ship') { shipD = 3.9; shipW = 0; }
  }
  function updateCamera(dt) {
    var rig = RIGS[view.name](dt);
    if (view.p < 1 && view.from) {
      view.p = Math.min(1, view.p + dt / view.dur);
      var e = ease(view.p), a = view.from;
      var D = Math.exp(Math.log(a.D) + (Math.log(rig.D) - Math.log(a.D)) * e);
      // the target moves in step with the zoom, so the place we leave stays in view
      var w = Math.abs(rig.D - a.D) > 1e-6 ? clamp((D - a.D) / (rig.D - a.D), 0, 1) : e;
      w = clamp(0.25 * e + 0.75 * w, 0, 1);
      var up = norm(lerp3(a.up, rig.up, e));
      if (len(lerp3(a.up, rig.up, e)) < 0.2) up = rig.up;
      rig = { T: lerp3(a.T, rig.T, w), dir: norm(lerp3(a.dir, rig.dir, e)), D: D, up: up };
    }
    setCam(rig);
  }

  // ---- planets ----
  // each planet gets its own face once, drawn flat and kept
  function noisyBlob(g, x, y, r, rnd, sq) {
    var n = 14, i, pts = [];
    for (i = 0; i < n; i++) pts.push(r * (0.65 + 0.5 * rnd()));
    g.beginPath();
    for (i = 0; i <= n; i++) {
      var a = i / n * TAU, rr = pts[i % n];
      g.lineTo(x + Math.cos(a) * rr * (sq || 1), y + Math.sin(a) * rr);
    }
    g.closePath();
  }
  function makeTex(p) {
    var pal = S.uni[p.u].pal, N = p.parent ? 64 : 160, R = N / 2, i;
    var c = document.createElement('canvas');
    c.width = c.height = N;
    var g = c.getContext('2d'), rnd = mulberry32(p.seed);
    g.beginPath();
    g.arc(R, R, R, 0, TAU);
    g.clip();
    function oval(x, y, rx, ry, col, a, rot) {
      g.globalAlpha = a;
      g.fillStyle = rgb(col);
      g.beginPath();
      g.ellipse(x, y, Math.max(0.3, rx), Math.max(0.3, ry), rot || 0, 0, TAU);
      g.fill();
    }
    if (p.type === 'gas') {
      // a banded giant, with a storm
      g.fillStyle = rgb(pal.a);
      g.fillRect(0, 0, N, N);
      g.save();
      g.translate(R, R);
      g.rotate(p.tilt * 0.4);
      g.translate(-R, -R);
      var phi = -Math.PI / 2 - 0.1;
      while (phi < Math.PI / 2) {
        var dp = 0.07 + 0.2 * rnd(), y0 = R - R * 1.06 * Math.sin(phi), y1 = R - R * 1.06 * Math.sin(Math.min(phi + dp, Math.PI / 2 + 0.1));
        var col = mixc([pal.a, pal.b, pal.c, pal.d][Math.floor(rnd() * 4)], pal.a, 0.2 + 0.3 * rnd());
        var amp = (0.5 + 2 * rnd()) * N / 160, ph = rnd() * TAU, fr = 0.03 + 0.05 * rnd();
        g.globalAlpha = 0.9;
        g.fillStyle = rgb(col);
        g.beginPath();
        for (var x = -12; x <= N + 12; x += 6) g.lineTo(x, y0 + Math.sin(x * fr + ph) * amp);
        for (x = N + 12; x >= -12; x -= 6) g.lineTo(x, y1 + Math.sin(x * fr + ph + 1.3) * amp);
        g.closePath();
        g.fill();
        phi += dp;
      }
      if (rnd() < 0.8) {
        var sx = R + (rnd() - 0.5) * N * 0.45, sy = R + (rnd() - 0.5) * N * 0.4;
        oval(sx, sy, N * 0.1, N * 0.055, mixc(pal.d, pal.c, 0.2), 0.85);
        oval(sx, sy, N * 0.055, N * 0.028, mixc(pal.d, [255, 255, 255], 0.35), 0.8);
      }
      g.restore();
    } else if (p.type === 'rock') {
      // a rocky world, mottled and cratered
      g.fillStyle = rgb(mixc(pal.c, [118, 114, 108], 0.45));
      g.fillRect(0, 0, N, N);
      for (i = 0; i < 36; i++) oval(rnd() * N, rnd() * N, (0.06 + 0.16 * rnd()) * N, (0.05 + 0.12 * rnd()) * N, mixc(rnd() < 0.5 ? pal.a : pal.d, [96, 92, 88], 0.45 + 0.3 * rnd()), 0.22, rnd() * 3);
      for (i = 0; i < 26; i++) {
        var cx = rnd() * N, cy = rnd() * N, cr = (0.025 + 0.08 * rnd() * rnd()) * N, dx = cx - R, dy = cy - R, dd = Math.sqrt(dx * dx + dy * dy) / R;
        if (dd > 0.96) continue;
        var sq = Math.sqrt(1 - dd * dd), rot = Math.atan2(dy, dx);
        oval(cx, cy, cr * sq, cr, mixc(pal.c, [0, 0, 0], 0.35), 0.5, rot);
        g.save();
        g.translate(cx, cy);
        g.rotate(rot);
        g.globalAlpha = 0.45;
        g.strokeStyle = rgb(mixc(pal.b, [255, 255, 255], 0.25));
        g.lineWidth = Math.max(0.6, cr * 0.2);
        g.beginPath();
        g.ellipse(0, 0, cr * sq, cr, 0, Math.PI * 0.9, Math.PI * 1.9);
        g.stroke();
        g.restore();
      }
    } else if (p.type === 'ocean') {
      // an ocean world, with land and white clouds
      var gr = g.createLinearGradient(0, 0, N, N);
      gr.addColorStop(0, rgb(mixc(pal.a, [20, 60, 110], 0.5)));
      gr.addColorStop(1, rgb(mixc(pal.c, [10, 24, 60], 0.4)));
      g.fillStyle = gr;
      g.fillRect(0, 0, N, N);
      for (i = 0; i < 6; i++) {
        var lx = rnd() * N, ly = (0.15 + 0.7 * rnd()) * N, lr = (0.1 + 0.16 * rnd()) * N;
        g.globalAlpha = 0.95;
        g.fillStyle = rgb(mixc(pal.d, pal.a, 0.35 + 0.3 * rnd()));
        noisyBlob(g, lx, ly, lr, rnd, 1.3);
        g.fill();
        g.globalAlpha = 0.35;
        g.fillStyle = rgb(mixc(pal.b, pal.d, 0.5));
        noisyBlob(g, lx + lr * 0.15, ly - lr * 0.1, lr * 0.5, rnd, 1.2);
        g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,1)';
      g.lineCap = 'round';
      for (i = 0; i < 11; i++) {
        g.globalAlpha = 0.35 + 0.3 * rnd();
        g.lineWidth = (0.015 + 0.03 * rnd()) * N;
        var cyy = rnd() * N, cxx = rnd() * N, w = (0.15 + 0.3 * rnd()) * N;
        g.beginPath();
        g.ellipse(cxx, cyy, w, w * 0.18, (rnd() - 0.5) * 0.3, rnd() * 3, rnd() * 3 + 1.2 + rnd() * 1.5);
        g.stroke();
      }
      oval(R, 0, N * 0.42, N * 0.12, [240, 246, 250], 0.75);
    } else {
      // an icy world, pale and cracked
      g.fillStyle = rgb(mixc(pal.b, [232, 240, 246], 0.55));
      g.fillRect(0, 0, N, N);
      for (i = 0; i < 18; i++) oval(rnd() * N, rnd() * N, (0.08 + 0.18 * rnd()) * N, (0.06 + 0.12 * rnd()) * N, mixc(pal.b, pal.a, 0.3 + 0.3 * rnd()), 0.22, rnd() * 3);
      g.strokeStyle = rgb(mixc(pal.a, [40, 56, 90], 0.45));
      g.lineWidth = Math.max(0.6, N / 200);
      for (i = 0; i < 13; i++) {
        var px = rnd() * N, py = rnd() * N, a0 = rnd() * TAU;
        g.globalAlpha = 0.3 + 0.3 * rnd();
        g.beginPath();
        g.moveTo(px, py);
        for (var s = 0; s < 6; s++) { a0 += (rnd() - 0.5) * 1.2; px += Math.cos(a0) * N * 0.07; py += Math.sin(a0) * N * 0.07; g.lineTo(px, py); }
        g.stroke();
      }
      oval(R, N * 0.02, N * 0.5, N * 0.16, [255, 255, 255], 0.7);
    }
    // a little darker toward the edge, so it reads as a ball
    g.globalAlpha = 1;
    var lg = g.createRadialGradient(R, R, R * 0.5, R, R, R);
    lg.addColorStop(0, 'rgba(0,0,0,0)');
    lg.addColorStop(1, 'rgba(0,0,0,0.42)');
    g.fillStyle = lg;
    g.fillRect(0, 0, N, N);
    return c;
  }

  // the night side, and the light of its universe along the lit edge
  function lightOn(pos, L) {
    var toCam = norm(sub(cam.P, pos)), lx = dot(L, cam.r), ly = -dot(L, cam.u), ll = Math.sqrt(lx * lx + ly * ly);
    if (ll < 1e-3) { lx = 1; ly = 0; } else { lx /= ll; ly /= ll; }
    return { lx: lx, ly: ly, lz: dot(L, toCam) };
  }
  // the dark side is bounded by the limb and by the terminator, an ellipse in view. A few soft passes blur its edge.
  function nightSide(x, y, r, l) {
    var a = Math.atan2(l.ly, l.lx), p = a + Math.PI / 2, n = r < 12 ? 2 : 6, step = 0.3 / n;
    ctx.fillStyle = 'rgb(3,5,9)';
    ctx.globalAlpha = n === 2 ? 0.4 : 0.16;
    for (var i = 0; i < n; i++) {
      var s0 = clamp(-l.lz + (i - (n - 1) / 2) * step, -0.999, 0.999), rx = Math.max(0.01, (r + 0.4) * Math.abs(s0));
      ctx.beginPath();
      ctx.arc(x, y, r + 0.4, p, p + Math.PI, false);
      if (s0 >= 0) ctx.ellipse(x, y, rx, r + 0.4, a, -Math.PI / 2, Math.PI / 2, false);
      else ctx.ellipse(x, y, rx, r + 0.4, a, -Math.PI / 2, -1.5 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
    }
  }
  function rim(x, y, r, l, mood) {
    var a = Math.atan2(l.ly, l.lx), span = 0.9 + 0.7 * clamp(l.lz + 0.3, 0, 1);
    additive(true);
    ctx.strokeStyle = rgb(mood);
    ctx.lineWidth = clamp(r * 0.05, 0.8, 3);
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(x, y, r + ctx.lineWidth * 0.2, a - span, a + span);
    ctx.stroke();
    ctx.lineWidth = clamp(r * 0.16, 1.5, 9);
    ctx.globalAlpha = 0.12;
    ctx.beginPath();
    ctx.arc(x, y, r + ctx.lineWidth * 0.5, a - span, a + span);
    ctx.stroke();
    additive(false);
  }

  function ringBands(p, back, o) {
    var e1 = p.ring[0], e2 = p.ring[1], N = 64, pal = S.uni[p.u].pal, bands = [[1.45, 1.58, 0.32], [1.66, 1.96, 0.5], [2.04, 2.16, 0.26]];
    bands.forEach(function (bd, j) {
      var R = p.r * (bd[0] + bd[1]) / 2, started = false;
      ctx.beginPath();
      for (var i = 0; i <= N; i++) {
        var a = i / N * TAU, c = Math.cos(a) * R, s = Math.sin(a) * R;
        proj([p.pos[0] + c * e1[0] + s * e2[0], p.pos[1] + c * e1[1] + s * e2[1], p.pos[2] + c * e1[2] + s * e2[2]], tmp2);
        if (!tmp2.ok || (tmp2.z > o.z) !== back) { started = false; continue; }
        if (!started) { ctx.moveTo(tmp2.x, tmp2.y); started = true; } else ctx.lineTo(tmp2.x, tmp2.y);
      }
      ctx.globalAlpha = bd[2] * (back ? 0.55 : 0.9);
      ctx.strokeStyle = rgb(mixc(j === 1 ? pal.b : pal.d, CREAM, 0.2));
      ctx.lineWidth = clamp((bd[1] - bd[0]) * p.r * o.k, 0.5, 40);
      ctx.stroke();
    });
  }

  // the same mark for every discovery, the same size everywhere, whoever made it
  function marker(x, y, o, dim) {
    var age = S.T - o.at, k = (reduce || o.known ? 1 : clamp(age / 0.5, 0, 1)) * (dim || 1);
    var tw = reduce ? 1 : 0.9 + 0.1 * Math.sin(S.T * 1.8 + x * 0.07 + y * 0.03);
    additive(true);
    blit(sprite(GOLD, true), x, y, 15 * tw, 0.55 * k);
    blit(sprite(CREAM, false), x, y, 6, k);
    ctx.strokeStyle = rgb(CREAM);
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.55 * k;
    ctx.beginPath();
    ctx.moveTo(x - 10 * tw, y); ctx.lineTo(x + 10 * tw, y);
    ctx.moveTo(x, y - 10 * tw); ctx.lineTo(x, y + 10 * tw);
    ctx.stroke();
    if (!reduce && !o.known && age >= 0 && age < 1.6) {
      var e = age / 1.6;
      ctx.globalAlpha = 0.75 * (1 - e) * (1 - e);
      ctx.lineWidth = 1.4;
      circle(x, y, 5 + 30 * easeOut(e));
      ctx.stroke();
      blit(sprite(CREAM, true), x, y, 10 + 26 * (1 - e), 0.4 * (1 - e));
    }
    additive(false);
  }

  function drawPlanet(p) {
    var o = p.scr, r = p.r * o.k, U = S.uni[p.u];
    if (r < 0.25) return;
    if (r < 1.8) {
      additive(true);
      blit(sprite(U.mood, true), o.x, o.y, 2.5 + r * 2.5, 0.3);
      additive(false);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = rgb(mixc(U.pal.a, CREAM, 0.35));
      circle(o.x, o.y, Math.max(0.7, r));
      ctx.fill();
    } else {
      var l = lightOn(p.pos, U.light);
      additive(true);
      blit(sprite(U.mood, true), o.x, o.y, r * 1.6, 0.2);
      additive(false);
      if (p.ring) ringBands(p, true, o);
      if (p === S.home) drawHome(o, r, l);
      else {
        if (!p.tex) p.tex = makeTex(p);
        ctx.globalAlpha = 1;
        ctx.drawImage(p.tex, o.x - r, o.y - r, 2 * r, 2 * r);
        nightSide(o.x, o.y, r, l);
        rim(o.x, o.y, r, l, U.mood);
      }
      if (p.ring) ringBands(p, false, o);
    }
    if (p.goal && S.mode === 'race') goalMark(o.x, o.y, Math.max(r, 2));
    if (p.found && p !== S.home) marker(o.x, o.y, p, S.mode === 'race' && !p.goal ? 0.35 : 1);
  }

  function goalMark(x, y, r) {
    var t = reduce ? 0 : S.T;
    additive(true);
    ctx.strokeStyle = rgb(CREAM);
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.7;
    ctx.setLineDash([3, 5]);
    ctx.lineDashOffset = -t * 6;
    circle(x, y, r + 9);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = reduce ? 0.3 : 0.2 + 0.15 * Math.sin(t * 2);
    circle(x, y, r + 15 + (reduce ? 0 : 3 * Math.sin(t * 2)));
    ctx.stroke();
    additive(false);
  }

  function drawMoon(m) {
    var o = m.scr, r = m.r * o.k, U = S.uni[m.u];
    if (r < 0.3) return;
    if (r < 1.5) {
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = rgb(mixc(U.pal.b, CREAM, 0.3));
      circle(o.x, o.y, Math.max(0.6, r));
      ctx.fill();
      return;
    }
    if (!m.tex) m.tex = makeTex(m);
    ctx.globalAlpha = 1;
    ctx.drawImage(m.tex, o.x - r, o.y - r, 2 * r, 2 * r);
    var l = lightOn(m.pos, U.light);
    nightSide(o.x, o.y, r, l);
    rim(o.x, o.y, r, l, U.mood);
  }

  // ---- the home planet ----
  function facing(q) { return dot(q, cam.P) > HOME_R * HOME_R; }
  function horizon() {
    var d = len(cam.P), n = mul(cam.P, 1 / d), R = HOME_R;
    return { n: n, c: mul(n, R * R / d), r: R * Math.sqrt(Math.max(0, 1 - R * R / (d * d))) };
  }
  // a point on the far side is moved to the edge, so shapes wrap round the planet
  function onFront(q, hz) {
    if (facing(q)) return q;
    var u = sub(q, mul(hz.n, dot(q, hz.n)));
    return add(hz.c, mul(norm(u), hz.r));
  }
  function outlinePts(N) {
    var hz = horizon(), b = perp(hz.n), pts = [];
    for (var i = 0; i < N; i++) {
      var a = i / N * TAU, q = add(hz.c, add(mul(b[0], Math.cos(a) * hz.r), mul(b[1], Math.sin(a) * hz.r)));
      var v = sub(q, cam.P), z = Math.max(dot(v, cam.f), cam.D * 0.01), k = cam.F / z;
      pts.push([cw / 2 + dot(v, cam.r) * k, ch / 2 - dot(v, cam.u) * k]);
    }
    return pts;
  }
  function pathPts(g, pts) {
    g.beginPath();
    for (var i = 0; i < pts.length; i++) { if (i) g.lineTo(pts[i][0], pts[i][1]); else g.moveTo(pts[i][0], pts[i][1]); }
    g.closePath();
  }
  function capShape(c, rad, wob, hz) {
    var b = perp(c), n = wob.length, any = false;
    ctx.beginPath();
    for (var i = 0; i <= n; i++) {
      var a = i / n * TAU, rr = rad * wob[i % n];
      var q = mul(add(mul(c, Math.cos(rr)), add(mul(b[0], Math.sin(rr) * Math.cos(a)), mul(b[1], Math.sin(rr) * Math.sin(a)))), HOME_R);
      if (facing(q)) any = true;
      proj(onFront(q, hz), tmp2);
      if (!tmp2.ok) return false;
      if (i) ctx.lineTo(tmp2.x, tmp2.y); else ctx.moveTo(tmp2.x, tmp2.y);
    }
    ctx.closePath();
    return any;
  }

  var ROUND = [];
  for (var ri = 0; ri < 64; ri++) ROUND.push(1);
  function drawHome(o, r, l) {
    if (len(cam.P) <= HOME_R * 1.0005) return;
    var hz = horizon(), pts = outlinePts(r > 200 ? 128 : 72);
    var sea = [30, 84, 82], shallow = [48, 110, 100], landA = [86, 128, 94], landB = [122, 146, 104];
    pathPts(ctx, pts);
    var g = ctx.createRadialGradient(o.x + l.lx * r * 0.5, o.y + l.ly * r * 0.5, 0, o.x, o.y, r * 1.4);
    g.addColorStop(0, rgb(mixc(sea, CREAM, 0.18)));
    g.addColorStop(1, rgb(mixc(sea, VOID, 0.3)));
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    pathPts(ctx, pts);
    ctx.clip();
    S.land.forEach(function (ld) {
      if (dot(ld.n, hz.n) < -Math.sin(ld.r * 1.4)) return;
      // shallow water round the coast, then the land
      if (!capShape(ld.n, ld.r * 1.12, ld.wob, hz)) return;
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = rgb(shallow);
      ctx.fill();
      capShape(ld.n, ld.r, ld.wob, hz);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = rgb(mixc(landA, landB, ld.shade));
      ctx.fill();
    });
    if (r > 50) {
      S.craters.forEach(function (cr) {
        var q = mul(cr.n, HOME_R);
        if (!facing(q)) return;
        var bb = perp(cr.n), M = 14;
        ctx.beginPath();
        for (var j = 0; j <= M; j++) {
          var a = j / M * TAU, qq = add(mul(cr.n, Math.cos(cr.r) * HOME_R), add(mul(bb[0], Math.sin(cr.r) * HOME_R * Math.cos(a)), mul(bb[1], Math.sin(cr.r) * HOME_R * Math.sin(a))));
          proj(qq, tmp2);
          if (!tmp2.ok) return;
          if (j) ctx.lineTo(tmp2.x, tmp2.y); else ctx.moveTo(tmp2.x, tmp2.y);
        }
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = rgb(mixc(landA, VOID, 0.6));
        ctx.fill();
        ctx.globalAlpha = 0.2;
        ctx.strokeStyle = rgb(mixc(landB, CREAM, 0.3));
        ctx.lineWidth = 0.8;
        ctx.stroke();
      });
    }
    // night, the half turned away from this universe's light
    var Ln = mul(S.uni[0].light, -1);
    for (var i = 0; i < 6; i++) {
      if (!capShape(Ln, Math.PI / 2 + (i - 2.5) * 0.045, ROUND, hz)) continue;
      ctx.globalAlpha = 0.17;
      ctx.fillStyle = 'rgb(3,5,9)';
      ctx.fill();
    }
    ctx.restore();
    // the reach of the walker and the plane, a lit area on the ground
    drawReach(pts);
    // its air
    pathPts(ctx, pts);
    additive(true);
    ctx.strokeStyle = rgb(S.uni[0].mood);
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = clamp(r * 0.06, 2, 16);
    ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    additive(false);
    drawIdeas(r);
    if (view.name === 'walk' || (view.from && view.p < 1)) drawWalker();
    drawPlane();
  }

  // the ground a traveller has covered, drawn whole into its own layer so it does not bead, with a fine edge
  function strokeReach(g, list, grow) {
    list.forEach(function (tr) {
      var reachA = KINDS[tr.kind].reach, prev = null;
      for (var i = 0; i < tr.path.length; i++) {
        var q = mul(tr.path[i], HOME_R);
        if (!facing(q)) { prev = null; continue; }
        proj(q, tmp);
        if (!tmp.ok) { prev = null; continue; }
        var w = Math.max(0.5, 2 * reachA * HOME_R * tmp.k + grow);
        if (prev) {
          g.lineWidth = (w + prev[2]) / 2;
          g.beginPath();
          g.moveTo(prev[0], prev[1]);
          g.lineTo(tmp.x, tmp.y);
          g.stroke();
        } else {
          g.beginPath();
          g.arc(tmp.x, tmp.y, w / 2, 0, TAU);
          g.fill();
        }
        prev = [tmp.x, tmp.y, w];
      }
    });
  }
  function drawReach(pts) {
    var list = [S.trips.walk, S.trips.plane].filter(Boolean);
    if (!list.length || !reachCtx) return;
    [[reachCtx, false], [edgeCtx, true]].forEach(function (q) {
      var g = q[0];
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, cw, ch);
      g.strokeStyle = g.fillStyle = rgb(GOLD);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      strokeReach(g, list, 0);
      if (q[1]) {
        g.globalCompositeOperation = 'destination-out';
        strokeReach(g, list, -2.4);
      }
      g.globalCompositeOperation = 'destination-in';
      pathPts(g, pts);
      g.fill();
      g.globalCompositeOperation = 'source-over';
    });
    additive(true);
    ctx.globalAlpha = 0.12;
    ctx.drawImage(reachCv, 0, 0, cw, ch);
    ctx.globalAlpha = 0.55;
    ctx.drawImage(edgeCv, 0, 0, cw, ch);
    additive(false);
  }

  function drawIdeas(r) {
    S.ideas.forEach(function (o) {
      var q = mul(o.n, HOME_R);
      if (!facing(q)) return;
      proj(q, tmp);
      if (!tmp.ok) return;
      if (o.found) { marker(tmp.x, tmp.y, o, S.mode === 'race' ? 0.35 : 1); return; }
      // an idea nobody has reached yet, a faint point waiting
      var s = clamp(0.006 * tmp.k, 0.8, 4);
      additive(true);
      blit(sprite(POND, true), tmp.x, tmp.y, s * 3 + 2, 0.35);
      ctx.globalAlpha = r > 120 ? 0.55 : 0.4;
      ctx.fillStyle = rgb(CREAM);
      circle(tmp.x, tmp.y, s * 0.6);
      ctx.fill();
      additive(false);
    });
  }

  // ---- the travellers ----
  function walker() { return S.trips.walk || { n: S.start, h: S.startH, phase: 0, idle: true }; }
  function limb(x, y, a1, l1, a2, l2) {
    var kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1, ex = kx + Math.sin(a2) * l2, ey = ky + Math.cos(a2) * l2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(kx, ky);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    return [ex, ey];
  }
  // a small person in profile, feet at the origin, about 20 units tall. Returns the front hand.
  function figure(ph, moving) {
    var sw = moving ? Math.sin(ph) : 0, bob = moving ? Math.abs(Math.cos(ph)) * 0.5 : 0;
    var hipY = -9 + bob, shX = 0.9, shY = -15.6 + bob;
    var body = rgb(CREAM), shade = rgb(mixc(CREAM, VOID, 0.45));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    function leg(sgn, col) {
      // angles from straight down, positive is forward. The knee bends while the leg swings forward.
      var th = -0.48 * sw * sgn, bend = moving ? 0.85 * Math.max(0, -Math.cos(ph) * sgn) : 0;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.3;
      var f = limb(0, hipY, th, 4.6, th - bend, 4.5);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(f[0], f[1]);
      ctx.lineTo(f[0] + 1.5, f[1] + 0.1);
      ctx.stroke();
    }
    function arm(sgn, col) {
      var th = -0.5 * sw * sgn;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.9;
      return limb(shX, shY + 0.6, th, 3.6, th + 0.5 + 0.35 * Math.max(0, th), 3.2);
    }
    leg(-1, shade);
    arm(1, shade);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(shX - 1.7, shY);
    ctx.lineTo(shX + 1.9, shY);
    ctx.lineTo(1.9, hipY + 1.2);
    ctx.lineTo(-1.8, hipY + 1.2);
    ctx.closePath();
    ctx.fill();
    leg(1, body);
    var hand = arm(-1, body);
    circle(shX + 0.55, shY - 2.9, 2.25);
    ctx.fill();
    ctx.strokeStyle = rgb(LILY);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(shX - 0.6, shY - 0.3);
    ctx.quadraticCurveTo(shX - 2.4, shY + 0.8 + sw * 0.5, shX - 3.2, shY + 2.2);
    ctx.stroke();
    return hand;
  }
  function drawWalker() {
    var w = walker(), p = mul(w.n, HOME_R);
    if (!facing(add(p, mul(w.n, 0.02)))) return;
    proj(p, tmp);
    if (!tmp.ok) return;
    var hpx = 0.046 * tmp.k, fx = tmp.x, fy = tmp.y;
    if (hpx < 6) return;
    proj(add(p, mul(w.n, 0.05)), tmp2);
    var upA = Math.atan2(tmp2.x - fx, -(tmp2.y - fy));
    proj(add(p, mul(w.h, 0.01)), tmp2);
    var hx = tmp2.x - fx, hy = tmp2.y - fy, ca = Math.cos(-upA), sa = Math.sin(-upA), sx = hx * ca - hy * sa;
    if (Math.abs(sx) > 0.05) w.face = sx > 0 ? 1 : -1;
    var s = hpx / 20, act = S.active, moving = !!(act && act === S.trips.walk && !act.done && act.delay <= 0);
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(upA);
    additive(true);
    blit(sprite(CREAM, true), (w.face || 1) * 5 * s, -3 * s, 40 * s, 0.18);
    additive(false);
    ctx.scale((w.face || 1) * s, s);
    ctx.globalAlpha = 1;
    figure(w.phase, moving);
    ctx.restore();
  }

  // whether the home planet stands between the camera and a point
  function hidden(p) {
    var v = sub(p, cam.P), vv = dot(v, v), t = clamp(-dot(cam.P, v) / vv, 0, 1);
    return t < 0.999 && len(add(cam.P, mul(v, t))) < HOME_R * 0.995;
  }

  // a jet seen from above, wings foreshortened as it banks
  function drawPlaneGlyph(x, y, s, hd, bank) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(hd);
    ctx.scale(s, s);
    ctx.globalAlpha = 1;
    ctx.fillStyle = rgb(CREAM);
    var span = 10.5 * (1 - 0.22 * Math.abs(bank)), L = span * (1 - 0.3 * bank), R = span * (1 + 0.3 * bank);
    ctx.beginPath();
    ctx.moveTo(3.4, -1.1); ctx.lineTo(-2.4, -L); ctx.lineTo(-4.9, -L); ctx.lineTo(-2.6, -1.1); ctx.closePath();
    ctx.moveTo(3.4, 1.1); ctx.lineTo(-2.4, R); ctx.lineTo(-4.9, R); ctx.lineTo(-2.6, 1.1); ctx.closePath();
    ctx.moveTo(-7.2, -0.9); ctx.lineTo(-9.6, -4.3 * (1 - 0.3 * bank)); ctx.lineTo(-10.9, -4.3 * (1 - 0.3 * bank)); ctx.lineTo(-9.9, -0.9); ctx.closePath();
    ctx.moveTo(-7.2, 0.9); ctx.lineTo(-9.6, 4.3 * (1 + 0.3 * bank)); ctx.lineTo(-10.9, 4.3 * (1 + 0.3 * bank)); ctx.lineTo(-9.9, 0.9); ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(11.5, 0);
    ctx.bezierCurveTo(11, -1.6, 8.5, -1.65, 6.5, -1.65);
    ctx.lineTo(-8.5, -1.05); ctx.lineTo(-11, -0.35); ctx.lineTo(-11, 0.35); ctx.lineTo(-8.5, 1.05); ctx.lineTo(6.5, 1.65);
    ctx.bezierCurveTo(8.5, 1.65, 11, 1.6, 11.5, 0);
    ctx.fill();
    additive(true);
    blit(sprite(LILY, false), -3.6, -L, 2.6, 0.9);
    blit(sprite(POND, false), -3.6, R, 2.6, 0.9);
    ctx.restore();
    additive(false);
  }
  function headingOf(pos, d, step) {
    proj(pos, tmp);
    var x = tmp.x, y = tmp.y, k = tmp.k, ok = tmp.ok;
    proj(add(pos, mul(d, step)), tmp2);
    return { x: x, y: y, k: k, ok: ok && tmp2.ok, a: Math.atan2(tmp2.y - y, tmp2.x - x), m: Math.abs(tmp2.x - x) + Math.abs(tmp2.y - y) };
  }
  function turnToward(o, a, rate) {
    if (o.sa == null) { o.sa = a; return 0; }
    var dh = a - o.sa;
    while (dh > Math.PI) dh -= TAU;
    while (dh < -Math.PI) dh += TAU;
    o.sa += dh * Math.min(1, rate);
    return dh;
  }
  function drawPlane() {
    var pl = S.trips.plane;
    if (!pl || view.name !== 'plane') return;
    // the contrail, hidden where the planet is in the way
    var pts = pl.route, n = pts.length, prev = null, i;
    additive(true);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = rgb(CREAM);
    for (i = Math.max(0, n - 260); i < n; i++) {
      var age = S.T - pts[i][3], life = 4;
      if (age > life || hidden(pts[i])) { prev = null; continue; }
      proj(pts[i], tmp);
      if (!tmp.ok) { prev = null; continue; }
      if (prev) {
        var kk = reduce ? 0.5 : 1 - age / life;
        ctx.globalAlpha = 0.5 * kk;
        ctx.lineWidth = clamp(0.012 * tmp.k, 0.6, 4) * (0.5 + 0.5 * kk);
        ctx.beginPath();
        ctx.moveTo(prev[0], prev[1]);
        ctx.lineTo(tmp.x, tmp.y);
        ctx.stroke();
      }
      prev = [tmp.x, tmp.y];
    }
    additive(false);
    if (hidden(pl.pos)) return;
    var hd = headingOf(pl.pos, pl.h, 0.02);
    if (!hd.ok) return;
    if (hd.m > 0.3) turnToward(pl, hd.a, lastDt * 10 + (reduce ? 1 : 0));
    var want = clamp(-(pl.turn || 0) * 0.5, -0.9, 0.9);
    pl.bank = (pl.bank || 0) + (want - (pl.bank || 0)) * Math.min(1, lastDt * 3);
    var px = 0.075 * hd.k;
    if (px < 3) return;
    // its shadow on the ground
    proj(mul(pl.n, HOME_R), tmp2);
    if (tmp2.ok && facing(mul(pl.n, HOME_R))) {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = 'rgb(0,0,0)';
      ctx.beginPath();
      ctx.ellipse(tmp2.x, tmp2.y, px * 0.45, px * 0.2, pl.sa || 0, 0, TAU);
      ctx.fill();
    }
    drawPlaneGlyph(hd.x, hd.y, clamp(px / 22, 0.5, 1.3), pl.sa, pl.done ? 0 : pl.bank);
  }

  // a slim rocket, with a flame that flickers
  function drawShipGlyph(x, y, s, hd, burn, warp, nose) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(hd);
    ctx.scale(s, s);
    if (burn) {
      var L = 8 + (reduce ? 2 : 5 * Math.random()) + warp * 10, g = ctx.createLinearGradient(-8.6, 0, -8.6 - L, 0);
      g.addColorStop(0, rgb(CREAM, 0.95));
      g.addColorStop(0.25, rgb(GOLD, 0.9));
      g.addColorStop(0.6, rgb(LILY, 0.6));
      g.addColorStop(1, rgb(LILY, 0));
      additive(true);
      ctx.fillStyle = g;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(-8.4, -2.2);
      ctx.quadraticCurveTo(-8.6 - L * 0.55, -2.6, -8.6 - L, 0);
      ctx.quadraticCurveTo(-8.6 - L * 0.55, 2.6, -8.4, 2.2);
      ctx.closePath();
      ctx.fill();
      additive(false);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = rgb(mixc(CREAM, VOID, 0.35));
    ctx.beginPath();
    ctx.moveTo(-3.6, -2.9); ctx.lineTo(-8.6, -6.6); ctx.lineTo(-8.9, -2.6); ctx.closePath();
    ctx.moveTo(-3.6, 2.9); ctx.lineTo(-8.6, 6.6); ctx.lineTo(-8.9, 2.6); ctx.closePath();
    ctx.rect(-8.7, -1.9, 1.8, 3.8);
    ctx.fill();
    var g2 = ctx.createLinearGradient(0, -3.1, 0, 3.1);
    g2.addColorStop(0, rgb(CREAM));
    g2.addColorStop(1, rgb(mixc(CREAM, VOID, 0.4)));
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.moveTo(-7.2, -3.1);
    ctx.lineTo(4.2, -3.1);
    ctx.quadraticCurveTo(9.4, -2.7, 12, 0);
    ctx.quadraticCurveTo(9.4, 2.7, 4.2, 3.1);
    ctx.lineTo(-7.2, 3.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgb(nose || LILY);
    ctx.beginPath();
    ctx.moveTo(5.6, -2.95);
    ctx.quadraticCurveTo(9.6, -2.5, 12, 0);
    ctx.quadraticCurveTo(9.6, 2.5, 5.6, 2.95);
    ctx.quadraticCurveTo(6.4, 0, 5.6, -2.95);
    ctx.fill();
    ctx.fillStyle = rgb(POND);
    circle(1.4, 0, 1.35);
    ctx.fill();
    ctx.restore();
  }
  function drawShip(sh, col) {
    if (sh.pos && sh.uni === 0 && !sh.tube && hidden(sh.pos)) return;
    var hd = headingOf(sh.pos, sh.d, Math.max(0.02, cam.D * 0.03));
    if (!hd.ok) return;
    if (hd.m > 0.3 || sh.sa == null) turnToward(sh, hd.a, lastDt * 8 + (reduce ? 1 : 0));
    var px = 0.12 * hd.k, moving = !sh.done && !sh.arrived && S.active && (S.active === sh || S.active.a === sh || S.active.b === sh);
    if (px < 2.5) {
      // far away a ship is a small light in its own colour
      additive(true);
      blit(sprite(col, true), hd.x, hd.y, 9, moving ? 0.8 : 0.45);
      blit(sprite(CREAM, false), hd.x, hd.y, 3, 0.95);
      additive(false);
      return;
    }
    drawShipGlyph(hd.x, hd.y, clamp(px / 21, 0.55, 1.6), sh.sa, moving && S.active.delay <= 0, sh.tube ? 1 : 0, col);
  }

  // the path a ship has flown
  function drawRoute(tr, col, solid, fade) {
    var pts = tr.route, n = pts.length, i, started = false;
    if (n < 2) return;
    additive(true);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = rgb(col);
    ctx.globalAlpha = solid;
    ctx.lineWidth = compact() ? 1.6 : 2;
    ctx.beginPath();
    for (i = 0; i < n; i++) {
      if (len(pts[i]) < 4 && hidden(pts[i])) { started = false; continue; }
      proj(pts[i], tmp);
      if (!tmp.ok) { started = false; continue; }
      if (started) ctx.lineTo(tmp.x, tmp.y); else { ctx.moveTo(tmp.x, tmp.y); started = true; }
    }
    ctx.stroke();
    if (fade && !reduce) {
      var prev = null;
      ctx.lineCap = 'butt';
      for (i = Math.max(0, n - 120); i < n; i++) {
        var age = S.T - pts[i][3];
        proj(pts[i], tmp);
        if (!tmp.ok || age > 1.2) { prev = null; continue; }
        if (prev) {
          ctx.globalAlpha = 0.6 * (1 - age / 1.2);
          ctx.lineWidth = 3.5 * (1 - age / 1.2) + 1;
          ctx.beginPath();
          ctx.moveTo(prev[0], prev[1]);
          ctx.lineTo(tmp.x, tmp.y);
          ctx.stroke();
        }
        prev = [tmp.x, tmp.y];
      }
    }
    additive(false);
  }
  // how far the spaceship can see, the same kind of lit area the walker and the plane leave on the ground
  function drawSense(sh) {
    if (sh.tube || sh.done || !S.active || S.active !== sh || sh.t < 0.5) return;
    proj(sh.pos, tmp);
    if (!tmp.ok) return;
    var r = KINDS.ship.sense * tmp.k;
    if (r < 6 || r > cw * 1.5) return;
    additive(true);
    ctx.fillStyle = ctx.strokeStyle = rgb(GOLD);
    ctx.globalAlpha = 0.045;
    circle(tmp.x, tmp.y, r);
    ctx.fill();
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1;
    ctx.stroke();
    additive(false);
  }

  // a burst at a wormhole mouth as a ship goes in or comes out
  function drawFlash(sh) {
    if (reduce || sh.flash == null) return;
    var f = (S.T - sh.flash) / 1.1;
    if (f < 0 || f >= 1) return;
    proj(sh.pos, tmp);
    if (!tmp.ok) return;
    var into = sh.tube ? (sh.tubeDir > 0 ? sh.tube.b : sh.tube.a) : sh.uni;
    additive(true);
    ctx.strokeStyle = rgb(S.uni[into].mood);
    ctx.globalAlpha = 0.8 * (1 - f) * (1 - f);
    ctx.lineWidth = 1.5;
    circle(tmp.x, tmp.y, 6 + 40 * easeOut(f));
    ctx.stroke();
    blit(sprite(S.uni[into].mood, true), tmp.x, tmp.y, 30 * (1 - f) + 8, 0.5 * (1 - f));
    additive(false);
  }

  // ---- the multiverse ----
  var stars = [], backdrop = [];
  function makeSky() {
    var rnd = mulberry32(77), i, band = perp(norm([0.35, 1, 0.25]));
    stars = [];
    for (i = 0; i < 1500; i++) {
      var v;
      if (i % 3 === 0) {
        // a faint band of the galaxy, denser with stars
        var a = rnd() * TAU, off = gauss2(rnd) * 0.12;
        v = norm(add(add(mul(band[0], Math.cos(a)), mul(band[1], Math.sin(a))), mul(norm([0.35, 1, 0.25]), off)));
      } else v = norm([gauss2(rnd), gauss2(rnd), gauss2(rnd)]);
      var m = Math.pow(rnd(), 3), t = rnd();
      stars.push({ v: v, m: m, s: 0.5 + 1.3 * m, tint: t < 0.15 ? [170, 186, 255] : t < 0.3 ? [255, 214, 170] : [236, 236, 244], ph: rnd() * TAU });
    }
    backdrop = [];
    for (i = 0; i < 22; i++) {
      var aa = i / 22 * TAU + rnd() * 0.2;
      backdrop.push({ v: norm(add(add(mul(band[0], Math.cos(aa)), mul(band[1], Math.sin(aa))), mul(norm([0.35, 1, 0.25]), gauss2(rnd) * 0.08))), s: 0.2 + 0.25 * rnd(), c: rnd() < 0.5 ? [120, 130, 170] : UNIVERSES[i % 4].mood, a: 0.03 + 0.03 * rnd() });
    }
  }
  function projDir(v, o) {
    var z = dot(v, cam.f);
    o.ok = z > 0.05;
    if (!o.ok) return o;
    o.x = cw / 2 + dot(v, cam.r) / z * cam.F;
    o.y = ch / 2 - dot(v, cam.u) / z * cam.F;
    return o;
  }
  function background() {
    // the deep colour of whichever universe we are in
    var mixed = VOID.slice();
    S.uni.forEach(function (u) {
      var w = clamp((u.R * 1.15 - dist(cam.P, u.c)) / (u.R * 0.6), 0, 1);
      if (w > 0) mixed = mixc(mixed, u.deep, w);
    });
    var g = ctx.createLinearGradient(0, 0, cw, ch);
    g.addColorStop(0, rgb(mixc(mixed, [0, 0, 0], 0.1)));
    g.addColorStop(1, rgb(mixc(mixed, VOID, 0.55)));
    additive(false);
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cw, ch);
    additive(true);
    backdrop.forEach(function (b) {
      projDir(b.v, tmp);
      if (tmp.ok) blit(sprite(b.c, true), tmp.x, tmp.y, b.s * cam.F, b.a);
    });
    var t = reduce ? 0 : S.T;
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      projDir(st.v, tmp);
      if (!tmp.ok || tmp.x < 0 || tmp.y < 0 || tmp.x > cw || tmp.y > ch) continue;
      var a = (0.3 + 0.7 * st.m) * (0.8 + 0.2 * Math.sin(t * 1.3 + st.ph));
      if (st.m > 0.55) blit(sprite(st.tint, false), tmp.x, tmp.y, st.s * 3, a * 0.5);
      ctx.globalAlpha = a;
      ctx.fillStyle = rgb(st.tint);
      ctx.fillRect(tmp.x - st.s / 2, tmp.y - st.s / 2, st.s, st.s);
    }
    additive(false);
  }

  function drawUniverses() {
    var list = S.uni.slice().map(function (u) { u.scr = proj(u.c, u.scr || {}); return u; });
    list.sort(function (a, b) { return b.scr.z - a.scr.z; });
    additive(true);
    list.forEach(function (u) {
      var inside = dist(cam.P, u.c) < u.R, o = u.scr;
      u.clouds.forEach(function (c) {
        proj(c.pos, tmp);
        if (!tmp.ok) return;
        var r = c.s * tmp.k, a = c.a * (inside ? 0.8 : 1.25);
        if (r > cw * 2) a *= cw * 2 / r;
        blit(sprite(c.warm ? mixc(u.mood, GOLD, 0.5) : u.mood, true), tmp.x, tmp.y, Math.min(r, cw * 3), a);
      });
      if (!inside && o.ok) {
        var R = u.R * o.k;
        blit(sprite(u.mood, true), o.x, o.y, R * 1.4, 0.2);
        ctx.strokeStyle = rgb(u.mood);
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1;
        circle(o.x, o.y, R);
        ctx.stroke();
        ctx.globalAlpha = 0.1;
        ctx.lineWidth = 6;
        circle(o.x, o.y, Math.max(1, R - 3));
        ctx.stroke();
      }
    });
    additive(false);
  }

  function drawTubes() {
    additive(true);
    ctx.lineCap = 'round';
    S.tubes.forEach(function (tb) {
      var A = S.uni[tb.a].mood, B = S.uni[tb.b].mood, N = tb.pts.length - 1, ringR = 3.2, i;
      // a glowing thread, coloured from one universe into the other
      proj(tb.pts[N >> 1], tmp);
      if (tmp.ok) {
        var mid = ringR * tmp.k, near = clamp(1.6 - mid / (cw * 0.12), 0, 1), p0 = proj(tb.pts[0], {}), p1 = proj(tb.pts[N], {});
        var grad = p0.ok && p1.ok ? ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y) : null;
        if (grad) { grad.addColorStop(0, rgb(A)); grad.addColorStop(1, rgb(B)); }
        ctx.beginPath();
        var started = false;
        for (i = 0; i <= N; i += 2) {
          proj(tb.pts[i], tmp);
          if (!tmp.ok) { started = false; continue; }
          if (started) ctx.lineTo(tmp.x, tmp.y); else { ctx.moveTo(tmp.x, tmp.y); started = true; }
        }
        ctx.strokeStyle = grad || rgb(mixc(A, B, 0.5));
        ctx.globalAlpha = 0.1 * near;
        ctx.lineWidth = clamp(mid * 1.8, 3, 60);
        ctx.stroke();
        ctx.globalAlpha = 0.16 * near;
        ctx.lineWidth = clamp(mid * 0.7, 1.5, 24);
        ctx.stroke();
        ctx.globalAlpha = 0.6 * near;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      // a few faint rings, and a swirl at each mouth
      for (var s = 0; s <= tb.len + 0.1; s += tb.len / 8) {
        var at = tubeAt(tb, s), b = perp(at.tan), end = s < 1 || s > tb.len - 1, rr = ringR * (end ? 1.3 : 1);
        proj(at.pos, tmp);
        if (!tmp.ok) continue;
        var rp = rr * tmp.k, x0 = tmp.x, y0 = tmp.y, fade = clamp(1.6 - rp / (cw * 0.25), 0, 1), cl = mixc(A, B, s / tb.len);
        if (rp < 1.2 || fade <= 0) continue;
        var M = rp > 40 ? 32 : 16, started = false;
        ctx.beginPath();
        for (var j = 0; j <= M; j++) {
          var a = j / M * TAU + (end && !reduce ? S.T * 0.8 : 0);
          proj(add(at.pos, add(mul(b[0], Math.cos(a) * rr), mul(b[1], Math.sin(a) * rr))), tmp2);
          if (!tmp2.ok) { started = false; continue; }
          if (started) ctx.lineTo(tmp2.x, tmp2.y); else { ctx.moveTo(tmp2.x, tmp2.y); started = true; }
        }
        ctx.strokeStyle = rgb(cl);
        ctx.globalAlpha = (end ? 0.8 : 0.18) * fade;
        ctx.lineWidth = end ? 1.6 : 1;
        ctx.stroke();
        if (end) blit(sprite(cl, true), x0, y0, rp * 2.4, 0.5 * fade);
      }
    });
    additive(false);
  }

  function makeLayers() {
    vignette = document.createElement('canvas');
    vignette.width = Math.max(1, Math.round(cw));
    vignette.height = Math.max(1, Math.round(ch));
    var g = vignette.getContext('2d'), gr = g.createRadialGradient(cw / 2, ch * 0.45, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = gr;
    g.fillRect(0, 0, cw, ch);
    reachCv = document.createElement('canvas');
    reachCv.width = Math.max(1, Math.round(cw * dpr));
    reachCv.height = Math.max(1, Math.round(ch * dpr));
    reachCtx = reachCv.getContext('2d');
    edgeCv = document.createElement('canvas');
    edgeCv.width = reachCv.width;
    edgeCv.height = reachCv.height;
    edgeCtx = edgeCv.getContext('2d');
  }

  var bodies = [];
  function render(dt) {
    if (!ctx || !cw) return;
    lastDt = dt;
    updateCamera(dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    background();
    drawUniverses();
    drawTubes();
    var i, t = reduce ? 0 : S.T, race = S.mode === 'race' ? S.race : null, ship = S.mode === 'speed' && view.name === 'ship' ? S.trips.ship : null;
    if (ship) drawRoute(ship, CREAM, 0.35, true);
    if (race) {
      drawRoute(race.b, GREY, 0.7, false);
      drawRoute(race.a, LILY, 0.95, false);
    }
    bodies.length = 0;
    for (i = 0; i < S.moons.length; i++) {
      var m = S.moons[i], p = m.parent, a = m.a + m.w * t, c = Math.cos(a) * m.R, s = Math.sin(a) * m.R;
      m.pos = [p.pos[0] + c * m.e1[0] + s * m.e2[0], p.pos[1] + c * m.e1[1] + s * m.e2[1], p.pos[2] + c * m.e1[2] + s * m.e2[2]];
      m.scr = proj(m.pos, m.scr || {});
      if (m.scr.ok) bodies.push(m);
    }
    for (i = 0; i < S.planets.length; i++) {
      var pl = S.planets[i];
      pl.scr = proj(pl.pos, pl.scr || {});
      if (pl.scr.ok) bodies.push(pl);
    }
    bodies.sort(function (a, b) { return b.scr.z - a.scr.z; });
    bodies.forEach(function (b) { if (b.parent) drawMoon(b); else drawPlanet(b); });
    if (ship) { drawSense(ship); drawFlash(ship); drawShip(ship, LILY); }
    if (race) {
      drawFlash(race.b); drawFlash(race.a);
      drawShip(race.b, GREY);
      drawShip(race.a, LILY);
    }
    ctx.globalAlpha = 1;
    if (vignette) ctx.drawImage(vignette, 0, 0, cw, ch);
    overlays();
  }

  // ---- the figure ----
  var LABEL = 'An animated illustration of a multiverse of knowledge. Each field is its own universe with its own colours, ' +
    'and each idea is a planet with moons. Our home planet is what we know. In the first part a walker, a plane and a spaceship ' +
    'each get the same lifetime. The walker reaches a few discoveries close by, the plane reaches discoveries all over the home planet, ' +
    'and the spaceship flies through wormholes into other universes. In the second part two identical ships race to a far planet. ' +
    'The one with direction, a lean toward the goal that is right only some of the time, usually arrives, and the one without it wanders. ' +
    'Every discovery lights up the same way, whoever reaches it.';
  var HEAD = { speed: 'How far can you get in one lifetime?', race: 'Two identical ships. Only one has direction.' };

  var ICON = {
    walk: '<circle cx="1.4" cy="-7" r="2" fill="currentColor"/><path d="M1 -4.2L0.2 1.8M0.2 1.8L-2.6 8.4M0.2 1.8L2.6 5.2L3.2 8.6M1 -3.6L-2.2 0.4M1 -3.6L3.8 -0.6L4.6 2.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    plane: '<path fill="currentColor" d="M9 0C8.6 -1.3 6.8 -1.4 5.2 -1.4L-6.8 -0.9L-8.8 -0.3L-8.8 0.3L-6.8 0.9L5.2 1.4C6.8 1.4 8.6 1.3 9 0ZM2.8 -1L-2 -8.4L-4 -8.4L-2.2 -1ZM2.8 1L-2 8.4L-4 8.4L-2.2 1ZM-5.8 -0.8L-7.7 -3.6L-8.8 -3.6L-8 -0.8ZM-5.8 0.8L-7.7 3.6L-8.8 3.6L-8 0.8Z"/>',
    ship: '<path fill="currentColor" d="M-6 -2.6L3.4 -2.6Q7.6 -2.2 9.8 0Q7.6 2.2 3.4 2.6L-6 2.6ZM-3 -2.4L-7 -5.4L-7.3 -2.2ZM-3 2.4L-7 5.4L-7.3 2.2Z"/>'
  };
  function icon(kind) {
    return '<svg class="ks-ico" viewBox="-10 -10 20 20" aria-hidden="true" focusable="false">' + ICON[kind] + '</svg>';
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function button(cls, html) {
    var b = el('button', cls, html);
    b.type = 'button';
    return b;
  }

  host.innerHTML = '';
  var frameEl = el('div', 'ks-frame');
  var stage = el('div', 'ks-stage');
  canvas = el('canvas', 'ks-canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', LABEL);
  canvas.textContent = LABEL;
  ctx = canvas.getContext('2d');
  var headEl = el('p', 'ks-head', HEAD.speed);
  var clockEl = el('div', 'ks-clock', '<span>One lifetime</span>');
  var barEl = el('i', 'ks-bar', '<b></b>');
  clockEl.appendChild(barEl);
  var barFill = barEl.firstChild;
  var tagHome = el('span', 'ks-tag', 'What we know');
  var tagGoal = el('span', 'ks-tag ks-tag-goal', 'Where we want to go');
  var tagA = el('span', 'ks-ship ks-ship-a', '<b>With direction</b><em></em>');
  var tagB = el('span', 'ks-ship ks-ship-b', '<b>Without direction</b><em></em>');
  var line = el('p', 'ks-line');
  var lineWhat = el('span', 'ks-what'), lineSay = el('span', 'ks-say');
  [headEl, clockEl, tagHome, tagGoal, tagA, tagB].forEach(function (t) { t.setAttribute('aria-hidden', 'true'); });
  line.setAttribute('aria-live', 'polite');
  line.appendChild(lineWhat);
  line.appendChild(lineSay);
  [canvas, headEl, clockEl, tagHome, tagGoal, tagA, tagB, line].forEach(function (e) { stage.appendChild(e); });
  frameEl.appendChild(stage);

  var placard = el('div', 'ks-placard');
  var controls = el('div', 'ks-controls');
  var modes = el('div', 'ks-seg ks-modes');
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Part');
  var modeSpeed = button('btn ghost ks-opt', 'Speed'), modeRace = button('btn ghost ks-opt', 'Direction');
  modes.appendChild(modeSpeed);
  modes.appendChild(modeRace);
  var go = el('div', 'ks-go');
  go.setAttribute('role', 'group');
  go.setAttribute('aria-label', 'How to travel');
  var btn = {};
  ORDER.forEach(function (k) {
    var b = button('btn ks-trav', icon(k) + '<span>' + KINDS[k].name + '</span>');
    b.setAttribute('data-kind', k);
    b.addEventListener('click', function () { launch(k); });
    go.appendChild(b);
    btn[k] = b;
  });
  var raceBtn = button('btn ks-trav ks-race', icon('ship') + '<span>Launch both ships</span>');
  raceBtn.setAttribute('data-kind', 'race');
  raceBtn.addEventListener('click', function () { launchRace(false); });
  go.appendChild(raceBtn);
  var resetBtn = button('btn ghost ks-reset', 'Reset');
  controls.appendChild(modes);
  controls.appendChild(go);
  controls.appendChild(resetBtn);
  var tally = el('ul', 'ks-tally');
  var tallyEls = {};
  ORDER.concat(['a', 'b']).forEach(function (k) {
    var li = el('li', 'ks-row-' + k, k === 'a' || k === 'b' ? '<i class="ks-dot"></i><b>' + (k === 'a' ? 'With direction' : 'Without direction') + '</b>' : icon(k) + '<b>' + KINDS[k].name + '</b>');
    var n = el('span', 'ks-n'), t = el('span', 'ks-t');
    li.appendChild(n);
    li.appendChild(t);
    tally.appendChild(li);
    tallyEls[k] = { li: li, n: n, t: t };
  });
  placard.appendChild(controls);
  placard.appendChild(tally);
  host.appendChild(frameEl);
  host.appendChild(placard);

  function place(tag, x, y, w, dy, dx) {
    if (w < 0.02 || x == null) { tag.style.opacity = '0'; return; }
    tag.style.opacity = String(w);
    var hw = (tag.offsetWidth || 80) / 2;
    if (dx) x += dx < 0 ? dx - hw : dx + hw;
    x = clamp(x, hw + 8, cw - hw - 8);
    y = clamp(y + dy, 30, ch - 24);
    tag.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%)';
  }
  var lastBar = -1;
  function overlays() {
    // the two labels from the first post, when the whole multiverse is in view
    var w = clamp((Math.log(cam.D) - Math.log(70)) / (Math.log(220) - Math.log(70)), 0, 1), U = S.uni[0].scr, G = S.goal.scr;
    var hr = S.uni[0].R * (U ? U.k : 0);
    if (S.mode === 'race') place(tagHome, U && U.ok ? U.x : null, U ? U.y : 0, w, 0, -(hr + 8));
    else place(tagHome, U && U.ok ? U.x : null, U ? U.y : 0, w, hr + 14);
    place(tagGoal, S.mode === 'race' && G && G.ok ? G.x : null, G ? G.y : 0, w, (S.goal.r * (G ? G.k : 0)) + 30);
    var race = S.mode === 'race' ? S.race : null;
    [[tagA, race && race.a, -1], [tagB, race && race.b, 1]].forEach(function (q) {
      var sh = q[1];
      if (!sh) { place(q[0], null, 0, 0, 0); return; }
      proj(sh.pos, tmp);
      place(q[0], tmp.ok ? tmp.x : null, tmp.y, 1, q[2] * 22);
    });
    var tr = S.mode === 'race' ? S.race : S.active && S.active.kind !== 'race' ? S.active : null, f = clock(tr);
    if (Math.abs(f - lastBar) > 0.002) { barFill.style.width = (f * 100).toFixed(1) + '%'; lastBar = f; }
  }

  // ---- state and controls ----
  function numWord(n) {
    return ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] || String(n);
  }
  function discoveries(n) { return numWord(n) + ' discover' + (n === 1 ? 'y' : 'ies'); }
  function universes(tr) { return Object.keys(tr.unis).length; }
  function raceText(sh) {
    if (sh.arrived) return 'arrived in ' + sh.when.toFixed(1) + ' s';
    return S.race && S.race.done ? 'did not arrive' : sh.t > 0 ? 'flying' : '';
  }
  function renderTally() {
    var speed = S.mode === 'speed';
    ORDER.forEach(function (k) {
      var tr = S.trips[k], e = tallyEls[k];
      e.li.hidden = !speed;
      var n = tr ? tr.count + ' found' : '';
      var t = !tr ? '' : k === 'walk' ? 'close by' : k === 'plane' ? 'one planet' : universes(tr) + ' universe' + (universes(tr) > 1 ? 's' : '');
      if (e.n.textContent !== n) e.n.textContent = n;
      if (e.t.textContent !== t) e.t.textContent = t;
      e.li.classList.toggle('on', !!(S.active && S.active === tr && !tr.done));
    });
    ['a', 'b'].forEach(function (k) {
      var e = tallyEls[k], sh = S.race && S.race[k];
      e.li.hidden = speed;
      var t = sh ? raceText(sh) : '';
      if (e.t.textContent !== t) e.t.textContent = t;
      e.li.classList.toggle('goal', !!(sh && sh.arrived));
    });
    if (S.race) {
      var ta = raceText(S.race.a), tb = raceText(S.race.b);
      if (tagA.lastChild.textContent !== ta) tagA.lastChild.textContent = ta;
      if (tagB.lastChild.textContent !== tb) tagB.lastChild.textContent = tb;
    }
  }
  function say(what, words) {
    lineWhat.textContent = what;
    lineSay.textContent = words;
    line.classList.toggle('on', !!(what || words));
  }

  S.onEnd = function (tr) {
    if (tr.quiet || tr.told) return;
    tr.told = true;
    if (tr.kind === 'race') {
      var a = tr.a, b = tr.b, what, words = 'Direction still matters.';
      if (a.arrived && !b.arrived) what = 'With direction the ship arrived in ' + a.when.toFixed(1) + ' s. Without it, it never did.';
      else if (a.arrived && b.arrived && a.when <= b.when) what = 'With direction the ship arrived in ' + a.when.toFixed(1) + ' s, without it in ' + b.when.toFixed(1) + ' s.';
      else {
        what = b.arrived ? 'This time the ship without direction got there first.' : 'Neither ship reached the goal this time.';
        words = 'A lean is right only some of the time.';
      }
      say(what, words);
    } else {
      var who = KINDS[tr.kind].who;
      say(who + ' reached ' + discoveries(tr.count) + (tr.kind === 'ship' ? ' in ' + numWord(universes(tr)) + ' universes.' : tr.kind === 'plane' ? ' on one planet.' : ' close by.'),
        'The idea shines the same, whoever got there first.');
    }
    renderTally();
  };

  function stopActive(drop) {
    var tr = S.active;
    S.active = null;
    if (!tr || tr.done) return;
    tr.quiet = true;
    if (drop) tr.done = true;
    else finishNow(tr);
  }
  function finishNow(tr) {
    var guard = 0;
    tr.delay = 0;
    while (!tr.done && guard++ < 100) advance(tr, 0.5);
  }
  function launch(kind) {
    if (S.mode !== 'speed') setMode('speed', true);
    stopActive();
    var tr = newTrip(kind);
    S.trips[kind] = tr;
    S.active = tr;
    say('', '');
    var views = { walk: ['walk', 2.4, 0.6], plane: ['plane', 2.8, 1.6], ship: ['ship', 2.6, 1.4] };
    setView(views[kind][0], views[kind][1]);
    tr.delay = views[kind][2];
    if (reduce) { finishNow(tr); render(0); }
    renderTally();
    play();
  }
  var raced = false;
  function launchRace(first) {
    if (S.mode !== 'race') setMode('race', true);
    stopActive();
    S.planets.forEach(function (p) { if (p.goal) { p.found = false; p.at = -99; } });
    var tr = newRace(first);
    raced = true;
    S.race = tr;
    S.active = tr;
    tr.delay = view.name === 'race' && view.p >= 1 ? 0.6 : 2.2;
    say('', '');
    if (reduce) { finishNow(tr); render(0); }
    renderTally();
    play();
  }
  function setMode(m, quiet) {
    if (S.mode !== m) stopActive();
    S.mode = m;
    modeSpeed.classList.toggle('on', m === 'speed');
    modeRace.classList.toggle('on', m === 'race');
    modeSpeed.setAttribute('aria-pressed', m === 'speed' ? 'true' : 'false');
    modeRace.setAttribute('aria-pressed', m === 'race' ? 'true' : 'false');
    ORDER.forEach(function (k) { btn[k].hidden = m !== 'speed'; });
    raceBtn.hidden = m !== 'race';
    headEl.textContent = HEAD[m];
    say('', '');
    if (m === 'race') {
      setView('race', 2.8);
      if (!quiet && !raced) launchRace(true);
    } else {
      var last = S.trips.ship ? 'ship' : S.trips.plane ? 'plane' : 'walk';
      if (!quiet) setView(last === 'ship' ? 'ship' : last, 2.6);
    }
    renderTally();
    if (reduce) render(0);
  }

  function resetAll() {
    stopActive(true);
    S.trips = {};
    S.race = null;
    raced = false;
    S.planets.forEach(function (p) { if (p !== S.home) { p.found = false; p.at = -99; p.seen = 0; } });
    S.ideas.forEach(function (o) { o.seen = 0; if (!o.known) { o.found = false; o.at = -99; } });
    camSide = null;
    say('', '');
    if (S.mode === 'speed') setView('walk', 2.4); else setView('race', 1.5);
    renderTally();
    render(0);
  }

  modeSpeed.addEventListener('click', function () { setMode('speed'); });
  modeRace.addEventListener('click', function () { setMode('race'); });
  resetBtn.addEventListener('click', resetAll);

  // ---- size and the loop ----
  function size() {
    var w = Math.max(240, Math.round(stage.clientWidth || host.clientWidth || 600));
    var c = w < 560;
    var h = c ? clamp(Math.round(w * 1.15), 320, 480) : clamp(Math.round(w * 0.56), 360, 540);
    var r = window.devicePixelRatio || 1;
    if (w === cw && h === ch && r === dpr) return;
    cw = w; ch = h; dpr = r;
    canvas.style.height = h + 'px';
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    cam.F = c ? w * 1.05 : w * 0.82;
    makeLayers();
    render(0);
  }

  var visible = false, raf = 0, last = 0, seen = false;
  function frame(now) {
    raf = 0;
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    S.T += dt;
    var tr = S.active;
    if (tr && !tr.done) {
      if (tr.delay > 0) tr.delay -= dt;
      else advance(tr, dt);
    }
    renderTally();
    render(dt);
    if (visible) raf = requestAnimationFrame(frame);
  }
  function play() {
    if (raf || !visible || reduce) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function pause() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  function onSeen() {
    if (seen) return;
    seen = true;
    if (AUTO_WALK && !reduce) setTimeout(function () { if (!S.trips.walk && S.mode === 'speed' && !S.active) launch('walk'); }, 900);
  }

  build();
  makeSky();
  setMode('speed', true);
  view.p = 1;
  size();

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[es.length - 1].isIntersecting;
      if (visible) { play(); onSeen(); } else pause();
    }, { threshold: 0.1 }).observe(host);
  } else {
    visible = true;
    play();
    onSeen();
  }
  if ('ResizeObserver' in window) {
    var lastW = 0, sizing = 0;
    new ResizeObserver(function () {
      // resize on the next frame, so changing the canvas height never feeds back into this observer
      if (sizing) return;
      sizing = requestAnimationFrame(function () {
        sizing = 0;
        var w = stage.clientWidth;
        if (w !== lastW) { lastW = w; size(); }
      });
    }).observe(host);
  } else {
    window.addEventListener('resize', size);
  }
  window.addEventListener('resize', function () { if ((window.devicePixelRatio || 1) !== dpr) size(); });
  if (mq) {
    var onMotion = function () {
      reduce = mq.matches;
      if (reduce) {
        pause();
        if (S.active && !S.active.done) finishNow(S.active);
        view.p = 1;
        renderTally();
      } else play();
      render(0);
    };
    if (mq.addEventListener) mq.addEventListener('change', onMotion);
    else if (mq.addListener) mq.addListener(onMotion);
  }
})();
