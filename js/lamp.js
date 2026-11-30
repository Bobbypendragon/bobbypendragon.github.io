/* The lamp's pull string: a small rope simulation (Verlet integration), drawn as one SVG path.
   Drag it, swing it, brush it with the mouse or pull it down until it clicks. theme.js does the actual switching and
   hears ordinary clicks, so the lamp, the keyboard and screen readers work without any of this.
   The loop stops when the string is at rest. With reduced motion there is no simulation: the string just follows. */
(function () {
  'use strict';
  var btn = document.querySelector('.theme-toggle');
  if (!btn) { return; }
  var lamp = btn.querySelector('.lamp');
  var line = btn.querySelector('.rope-line');
  var bob = btn.querySelector('.rope-bob');
  var grab = btn.querySelector('.lamp-grab');
  var menu = document.querySelector('.menu-toggle');
  var root = document.documentElement;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  var N = 9;             // points on the string
  var REST = 52, TUCKED = 8, STRETCH = 46, PULL = 24;  // px: lengths, the most it stretches, the pull that clicks
  var GRAVITY = 1500, STEP = 1 / 120;
  var PIVOT = { x: 22, y: -4 }, HOOK = { x: 31, y: 24 };
  var pts = [], len = REST, lenV = 0, tilt = 0;
  var drag = null, skipClick = false, frame = 0, last = 0, spare = 0, quiet = 0;

  function tucked() {
    return root.classList.contains('is-scrolled') || Boolean(menu && menu.getAttribute('aria-expanded') === 'true');
  }
  function target() { return tucked() ? TUCKED : REST; }
  function hook() {
    var c = Math.cos(tilt), s = Math.sin(tilt), x = HOOK.x - PIVOT.x, y = HOOK.y - PIVOT.y;
    return { x: PIVOT.x + x * c - y * s, y: PIVOT.y + x * s + y * c };
  }
  function bounds() {  // keep the string inside the window, so it can never make the page scroll sideways
    var left = btn.getBoundingClientRect().left;
    return { min: 12 - left, max: root.clientWidth - 12 - left };
  }
  function hang() {
    var h;
    tilt = 0;
    len = target();
    lenV = 0;
    h = hook();
    pts = [];
    for (var i = 0; i < N; i += 1) {
      var y = h.y + len * i / (N - 1);
      pts.push({ x: h.x, y: y, px: h.x, py: y });
    }
  }
  function draw() {
    var d = 'M' + pts[0].x.toFixed(2) + ' ' + pts[0].y.toFixed(2);
    for (var i = 1; i < N - 1; i += 1) {
      var mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      d += 'Q' + pts[i].x.toFixed(2) + ' ' + pts[i].y.toFixed(2) + ' ' + mx.toFixed(2) + ' ' + my.toFixed(2);
    }
    var e = pts[N - 1], b = pts[N - 3];
    d += 'L' + e.x.toFixed(2) + ' ' + e.y.toFixed(2);
    line.setAttribute('d', d);
    var a = Math.atan2(e.y - b.y, e.x - b.x) * 180 / Math.PI - 90;
    bob.setAttribute('transform', 'translate(' + e.x.toFixed(2) + ' ' + e.y.toFixed(2) + ') rotate(' + a.toFixed(1) + ')');
    grab.hidden = tucked();
    var lim = bounds();  // the 40 px grab area stays inside the window too
    var gx = Math.max(lim.min - 12, Math.min(lim.max - 28, e.x - 20));
    grab.style.transform = 'translate(' + gx.toFixed(1) + 'px,' + (e.y - 14).toFixed(1) + 'px)';
    lamp.style.transform = 'rotate(' + (tilt * 180 / Math.PI).toFixed(2) + 'deg)';
  }

  function step() {
    var i, p, q, vx, vy, dx, dy, dist, diff, wp, wq, h, lim = bounds();
    if (!drag) {  // the length is a spring too: let go of a stretched string and it bounces
      lenV += ((target() - len) * 420 - lenV * 18) * STEP;
      len += lenV * STEP;
    }
    for (i = 1; i < N; i += 1) {
      p = pts[i];
      vx = (p.x - p.px) * .994;
      vy = (p.y - p.py) * .994;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + GRAVITY * STEP * STEP;
    }
    var end = pts[N - 1];
    if (drag) {
      h = pts[0];
      dx = drag.x - h.x;
      dy = drag.y - h.y;
      dist = Math.hypot(dx, dy) || 1;
      var reach = Math.min(dist, REST + STRETCH);
      end.x = h.x + dx / dist * reach;
      end.y = h.y + dy / dist * reach;
      len = Math.max(target(), reach);
      lenV = 0;
    }
    // the lamp leans the way the string pulls it
    var lean = Math.max(-.16, Math.min(.16, (pts[0].x - end.x) / 260));
    tilt += (lean - tilt) * .12;
    var seg = Math.max(1, len) / (N - 1);
    for (var k = 0; k < 14; k += 1) {
      h = hook();
      pts[0].x = h.x;
      pts[0].y = h.y;
      for (i = 0; i < N - 1; i += 1) {
        p = pts[i];
        q = pts[i + 1];
        dx = q.x - p.x;
        dy = q.y - p.y;
        dist = Math.hypot(dx, dy) || .001;
        diff = (dist - seg) / dist;
        wp = i === 0 ? 0 : 1;
        wq = i + 1 === N - 1 ? (drag ? 0 : .3) : 1;  // the bob is heavier than the string
        if (wp + wq === 0) { continue; }
        p.x += dx * diff * wp / (wp + wq);
        p.y += dy * diff * wp / (wp + wq);
        q.x -= dx * diff * wq / (wp + wq);
        q.y -= dy * diff * wq / (wp + wq);
      }
    }
    for (i = 1; i < N; i += 1) { pts[i].x = Math.max(lim.min, Math.min(lim.max, pts[i].x)); }
  }
  function tick(now) {
    frame = 0;
    if (document.hidden) { last = 0; return; }
    spare += Math.min(.05, last ? (now - last) / 1000 : STEP);
    last = now;
    while (spare >= STEP) { step(); spare -= STEP; }
    draw();
    var moving = Math.abs(len - target()) + Math.abs(lenV) * .05 + Math.abs(tilt) * 20;
    pts.forEach(function (p) { moving += Math.hypot(p.x - p.px, p.y - p.py); });
    quiet = drag || moving > .35 ? 0 : quiet + 1;
    if (quiet < 30) { frame = requestAnimationFrame(tick); } else { last = 0; hang(); draw(); }
  }
  function wake() {
    quiet = 0;
    if (calm.matches) { hang(); draw(); return; }
    if (!frame) { last = 0; frame = requestAnimationFrame(tick); }
  }
  function kick(vx, vy) {  // push the lower half of the string (px per step)
    if (calm.matches) { return; }
    for (var i = Math.floor(N / 2); i < N; i += 1) { pts[i].px -= vx; pts[i].py -= vy; }
    wake();
  }

  // ---- pulling
  function local(e) {
    var r = btn.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  grab.addEventListener('pointerdown', function (e) {
    if (e.button) { return; }
    var p = local(e), end = pts[N - 1];
    drag = { x: end.x, y: end.y, ox: end.x - p.x, oy: end.y - p.y, sx: p.x, sy: p.y, moved: false, clicked: false };
    skipClick = false;
    grab.setPointerCapture(e.pointerId);
    btn.classList.add('is-dragging');
    wake();
  });
  grab.addEventListener('pointermove', function (e) {
    if (!drag) { return; }
    var p = local(e), h = pts[0], lim = bounds();
    drag.x = Math.max(lim.min, Math.min(lim.max, p.x + drag.ox));
    drag.y = p.y + drag.oy;
    if (Math.hypot(p.x - drag.sx, p.y - drag.sy) > 5) { drag.moved = true; }
    var out = Math.hypot(drag.x - h.x, drag.y - h.y) - REST;
    if (!drag.clicked && out > PULL && drag.y > h.y) {  // far enough: the switch clicks, once per pull
      drag.clicked = true;
      btn.click();
    }
    if (calm.matches) {
      var reach = Math.min(Math.max(0, out), STRETCH) + REST, a = Math.atan2(drag.y - h.y, drag.x - h.x);
      pts.forEach(function (q, i) { q.x = h.x + Math.cos(a) * reach * i / (N - 1); q.y = h.y + Math.sin(a) * reach * i / (N - 1); });
      draw();
    }
  });
  function letGo(e) {
    if (!drag) { return; }
    skipClick = drag.moved && e.type === 'pointerup';  // a swing or a pull is not also a click
    drag = null;
    btn.classList.remove('is-dragging');
    wake();
    setTimeout(function () { skipClick = false; }, 60);
  }
  grab.addEventListener('pointerup', letGo);
  grab.addEventListener('pointercancel', letGo);
  btn.addEventListener('click', function (e) {
    if (skipClick) {
      skipClick = false;
      e.stopImmediatePropagation();
      return;
    }
    if (!drag && !tucked()) { lenV += 420; kick(.7, 0); }  // a click or a key gives the string a tug
  }, true);

  // ---- brushing past with the mouse
  document.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || drag || calm.matches || tucked()) { return; }
    var r = btn.getBoundingClientRect();
    if (e.clientY - r.top > 120 || Math.abs(e.clientX - r.left - 31) > 70) { return; }
    var p = local(e), hit = false;
    for (var i = 2; i < N; i += 1) {
      if (Math.hypot(pts[i].x - p.x, pts[i].y - p.y) < 13) {
        pts[i].px -= Math.max(-1.6, Math.min(1.6, e.movementX * .12));
        hit = true;
      }
    }
    if (hit) { wake(); }
  }, { passive: true });

  // ---- scrolling, resizing, the phone menu
  var lastY = window.scrollY;
  window.addEventListener('scroll', function () {
    var dy = window.scrollY - lastY;
    lastY = window.scrollY;
    if (!tucked()) { kick(Math.max(-.8, Math.min(.8, dy * .03)), 0); }
    wake();
  }, { passive: true });
  window.addEventListener('resize', wake);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { wake(); } });
  if (menu) { new MutationObserver(wake).observe(menu, { attributes: true, attributeFilter: ['aria-expanded'] }); }
  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['class'] });  // theme.js sets is-scrolled
  if (calm.addEventListener) { calm.addEventListener('change', wake); }

  hang();
  draw();
  kick(.9, 0);  // a small sway on arrival, so people notice it moves
}());
