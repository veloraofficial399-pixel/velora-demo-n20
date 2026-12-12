/* Our Moments, the photo mala, alive:
   - each row's photos drop onto the cord one after another as it comes into view, and swing till they settle;
   - scrolling is a breeze: the photos on screen swing with it (a spring brings each back to its tilt), with a soft idle sway;
   - a tap lifts the photo, swings it (its neighbours on the cord a little), rose petals fly from it, then it opens full screen
     (left and right arrows, a swipe or the keyboard go to the next one; a tap outside or the cross closes it).
   One small animation loop, running only while the photos are on screen. Reduced motion: no movement, a tap opens at once. */
(function () {
  var sec = document.querySelector('.moments'); if (!sec || sec.hidden) return;
  var figs = [].slice.call(sec.querySelectorAll('.moment')); if (!figs.length) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- the swing: one spring per photo ---- */
  var P = figs.map(function (f, i) {
    return { el: f, r: parseFloat(f.style.getPropertyValue('--r')) || 0, a: 0, v: 0, ph: i * 1.7, row: f.parentNode, on: false };
  });
  var running = false, last = 0, seen = 0, lastY = window.scrollY;
  function kick(p, dv) { p.v += dv; wake(); }
  function frame(t) {
    var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t; var moving = false;
    P.forEach(function (p) {
      p.v += (-30 * p.a - 3.4 * p.v) * dt; p.a += p.v * dt;   /* a spring, a little under-damped: it swings back and forth and settles */
      if (Math.abs(p.a) > 0.02 || Math.abs(p.v) > 0.05) moving = true;
      var idle = p.on ? 0.9 * Math.sin(t / 1000 * 1.6 + p.ph) : 0;
      p.el.style.rotate = (p.r + idle + p.a).toFixed(2) + 'deg';
    });
    if (seen > 0 || moving) requestAnimationFrame(frame); else { running = false; last = 0; }
  }
  function wake() { if (still || running) return; running = true; requestAnimationFrame(frame); }

  if (!still) {
    sec.classList.add('is-armed');
    if ('IntersectionObserver' in window) {
      /* a row comes into view: its photos drop onto the cord, one after another, and swing */
      var rows = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return; rows.unobserve(e.target); e.target.classList.add('is-shown');
          P.forEach(function (p) { if (p.row !== e.target) return; var k = [].indexOf.call(e.target.querySelectorAll('.moment'), p.el); setTimeout(function () { kick(p, (k % 2 ? -1 : 1) * 46); }, 260 + k * 170); });
        });
      }, { rootMargin: '0px 0px -14% 0px' });
      [].forEach.call(sec.querySelectorAll('.mala-row'), function (r) { rows.observe(r); });
      /* the loop runs only while some photo is on screen */
      var vis = new IntersectionObserver(function (es) {
        es.forEach(function (e) { var p = P.filter(function (x) { return x.el === e.target; })[0]; if (!p || p.on === e.isIntersecting) return; p.on = e.isIntersecting; seen += p.on ? 1 : -1; });
        if (seen > 0) wake();
      });
      figs.forEach(function (f) { vis.observe(f); });
    } else sec.classList.add('is-shown-all');
    /* the breeze of a scroll */
    window.addEventListener('scroll', function () {
      var y = window.scrollY, dy = y - lastY; lastY = y; if (!seen) return;
      var push = Math.max(-9, Math.min(9, dy * 0.22));
      P.forEach(function (p, i) { if (p.on) kick(p, push * (0.75 + (i % 3) * 0.2)); });
    }, { passive: true });
  }

  /* ---- a tap: lift, swing, petals, then the photo full screen ---- */
  function petals(f) {
    var b = f.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height * 0.42;
    for (var i = 0; i < 12; i++) {
      var im = document.createElement('img'); im.src = 'media/rose_petal-' + (i % 6) + '.webp?v=2026-10-24a'; im.alt = ''; im.className = 'mala-petal';
      im.style.left = cx + 'px'; im.style.top = cy + 'px'; document.body.appendChild(im);
      var ang = (i / 12) * Math.PI * 2 + Math.random() * 0.5, d = 70 + Math.random() * 70, rot = (Math.random() * 2 - 1) * 260;
      var an = im.animate([
        { transform: 'translate(-50%,-50%) scale(.4) rotate(0deg)', opacity: 0 },
        { transform: 'translate(calc(-50% + ' + (Math.cos(ang) * d * 0.55).toFixed(1) + 'px), calc(-50% + ' + (Math.sin(ang) * d * 0.55).toFixed(1) + 'px)) scale(1) rotate(' + (rot / 2).toFixed(0) + 'deg)', opacity: 1, offset: 0.35 },
        { transform: 'translate(calc(-50% + ' + (Math.cos(ang) * d).toFixed(1) + 'px), calc(-50% + ' + (Math.sin(ang) * d + 60).toFixed(1) + 'px)) scale(.9) rotate(' + rot.toFixed(0) + 'deg)', opacity: 0 }
      ], { duration: 1000 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
      an.onfinish = (function (x) { return function () { x.remove(); }; })(im);
    }
  }
  var srcs = figs.map(function (f) { return f.querySelector('img').src; }), at = 0, view = null, img = null, x0 = null, busy = false;
  function mk(cls, label, ch) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.setAttribute('aria-label', label); b.textContent = ch; return b; }
  function show(i) { at = (i + srcs.length) % srcs.length; img.src = srcs[at]; }
  function close() { if (!view) return; var v = view; view = null; v.classList.remove('is-on'); setTimeout(function () { v.remove(); }, 260); document.removeEventListener('keydown', key); }
  function key(e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') show(at + 1); else if (e.key === 'ArrowLeft') show(at - 1); }
  function open(i) {
    view = document.createElement('div'); view.className = 'moment-view'; view.setAttribute('role', 'dialog'); view.setAttribute('aria-label', 'Photo');
    img = document.createElement('img'); img.alt = ''; view.appendChild(img);
    var c = mk('moment-view__close', 'Close', '×'); c.onclick = close; view.appendChild(c);
    if (srcs.length > 1) {
      var p = mk('moment-view__prev', 'Previous photo', '‹'), n = mk('moment-view__next', 'Next photo', '›');
      p.onclick = function (e) { e.stopPropagation(); show(at - 1); }; n.onclick = function (e) { e.stopPropagation(); show(at + 1); };
      view.appendChild(p); view.appendChild(n);
    }
    view.addEventListener('click', function (e) { if (e.target === view) close(); });
    view.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    view.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50 && srcs.length > 1) show(at + (dx < 0 ? 1 : -1)); });
    document.body.appendChild(view); show(i); document.addEventListener('keydown', key);
    requestAnimationFrame(function () { if (view) view.classList.add('is-on'); });
  }
  figs.forEach(function (f, i) {
    f.querySelector('.moment__open').addEventListener('click', function () {
      if (still) { open(i); return; }
      if (busy) return; busy = true;
      var p = P[i], dir = i % 2 ? -1 : 1;
      kick(p, dir * 70); P.forEach(function (q) { if (q !== p && q.row === p.row) kick(q, -dir * 26); });   /* the cord shakes its neighbours */
      f.classList.add('is-lift'); petals(f);
      setTimeout(function () { f.classList.remove('is-lift'); open(i); busy = false; }, 700);
    });
  });
})();
