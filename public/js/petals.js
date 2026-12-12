// The blessing (index.html, "blessing" and "save-date" in styles.css): as
// each family comes into view, its parents shower rose petals from their
// jharokhas, and the petals fall down the page onto the pile already
// covering the wedding date - the date is never seen before it. It shows
// through as the guest brushes the pile aside; then the rest blow away.
//
// The pile and the brushing are the two_states invitation's
// (two_states/js/kids-petals.js, itself the Rose invitation's date
// reveal), with this invitation's date under them in place of the
// childhood photos. New here: each falling petal comes down exactly on one
// of the pile's - the same petal, the same size, at the same turn - so it
// joins the heap without a seam.
//
// With reduced motion, or no IntersectionObserver, none of this: the date
// simply shows (index.html).
(function () {
  const blessing = document.querySelector('.blessing');
  const section = blessing && blessing.querySelector('.save-date');
  if (!section) return;
  const sky = blessing.querySelector('.blessing__sky');
  const stage = section.querySelector('.save-date__stage');
  const layer = section.querySelector('.save-date__layer');
  const card = section.querySelector('.save-date__date');
  const hint = section.querySelector('.save-date__hint');
  if (!sky || !stage || !layer || !card) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window)) return;

  // --- tuning ------------------------------------------------------------
  const PETAL_SRC = [0, 1, 2, 3, 4, 5].map((i) => `media/rose_petal-${i}.webp?v=2026-10-24a`);
  const REVEAL_TARGET = 0.25; // uncover this much of the date to blow the rest away
  const KEPT = 14; // petals left lying round the date once it shows
  const KEPT_PHONE = 10; // ...on a narrow screen
  const GRID_CELL = 32; // coverage sampling resolution (px)
  const PETAL_SCALE = 0.9; // the two_states petals' size
  const PETAL_SCALE_PHONE = 0.6; // ...and on a narrow screen, two-thirds of it
  const FLIGHTS_PER_HAND = 15; // petals each hand throws
  const FLIGHTS_PER_HAND_PHONE = 8; // ...on a narrow screen
  const SHOWER_SCALE_PHONE = 0.6; // falling petals' size on a narrow screen, against the pile's
  const SHOWER_MS = 2400; // how long each hand keeps throwing
  const LAND_SPREAD_MS = 260; // a landing petal's neighbours settle over this long
  // Where the parents' hands are in each jharokha picture, as shares of its
  // width and height: one parent in each, the mother on the left, the
  // father on the right, both hands held out with petals in them. The left
  // jharokhas' parents face right, the right's left.
  const HANDS = {
    ammi: [[0.87, 0.67], [0.93, 0.665]], // 517 x 1015 (bride side, left)
    abbu: [[0.06, 0.67], [0.13, 0.665]], // 510 x 1017 (bride side, right)
    groom_mother: [[0.83, 0.6], [0.93, 0.645]], // 519 x 1016
    groom_father: [[0.13, 0.635], [0.27, 0.625]], // 513 x 1024
  };

  const rand = (a, b) => a + Math.random() * (b - a);
  const phone = () => window.matchMedia('(max-width: 639px)').matches;
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  // --- the pile -------------------------------------------------------------
  let W = 0;
  let H = 0;
  const surface = { x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0, a: 1, b: 1 };
  let BRUSH_R = 62;
  let petalScale = PETAL_SCALE;
  let petals = [];
  let unassigned = []; // pile petals no falling petal is yet bound for
  let waiting = 0; // pile petals not yet shown
  let grid = null;
  let triggered = false;
  let showered = 0; // families that have showered
  let pending = false;
  let enabled = false;

  const place = (p) => {
    p.el.style.transform = `translate(${p.x - p.size / 2}px, ${p.y - p.size / 2}px) rotate(${p.rot}deg)`;
  };

  const addPetal = (x, y, size) => {
    const img = document.createElement('img');
    img.className = 'petal is-waiting';
    img.src = pick(PETAL_SRC);
    img.alt = '';
    img.draggable = false;
    size *= petalScale;
    img.style.width = size + 'px';
    const p = { el: img, x, y, size, rot: rand(0, 360), r: size * 0.46, shown: false };
    place(p);
    layer.appendChild(img);
    petals.push(p);
    return p;
  };

  // A pile petal shows: at once, when a falling petal lands on it; or
  // fading in, round it.
  const show = (p, fade) => {
    if (p.shown || triggered) return;
    p.shown = true;
    waiting--;
    if (!fade) p.el.style.transition = 'none';
    p.el.classList.remove('is-waiting');
    if (!fade) {
      p.el.getBoundingClientRect();
      p.el.style.transition = '';
    }
    // The whole pile down: the date can be there under it.
    if (!waiting) {
      section.classList.add('is-covered');
      scheduleEnable();
    }
  };

  // The pile over the date: a jittered grid clipped to a feathered ellipse
  // round it - a dense core, thinning to a ragged edge - small petals
  // plugging the gaps, and a few loose round it (two_states, as it is; on a
  // narrow screen its petals smaller, and closer, to cover it as well).
  const build = () => {
    petalScale = phone() ? PETAL_SCALE_PHONE : PETAL_SCALE;
    const k = petalScale / PETAL_SCALE;
    W = stage.clientWidth;
    H = stage.clientHeight;
    surface.w = card.offsetWidth;
    surface.h = card.offsetHeight;
    surface.x = card.offsetLeft;
    surface.y = card.offsetTop;
    BRUSH_R = 62 * Math.min(1, surface.w / 460);
    surface.cx = surface.x + surface.w / 2;
    surface.cy = surface.y + surface.h / 2;
    surface.a = surface.w / 2;
    surface.b = surface.h / 2;

    petals.forEach((p) => p.el.remove());
    petals = [];

    const { cx, cy, a, b } = surface;
    const et = (x, y) => Math.hypot((x - cx) / a, (y - cy) / b);
    const step = 28 * k;
    for (let gy = cy - b - step; gy <= cy + b + step; gy += step) {
      for (let gx = cx - a - step; gx <= cx + a + step; gx += step) {
        const x = gx + rand(-step * 0.5, step * 0.5);
        const y = gy + rand(-step * 0.5, step * 0.5);
        const t = et(x, y);
        if (t > 1.18) continue;
        if (t > 0.92 && Math.random() < (t - 0.92) / 0.3) continue;
        addPetal(x, y, t < 0.72 ? rand(50, 66) : rand(34, 54));
      }
    }
    const fillCount = Math.round((surface.w * surface.h) / (1500 * k * k));
    for (let i = 0; i < fillCount; i++) {
      let x;
      let y;
      let tries = 0;
      do {
        x = rand(cx - a, cx + a);
        y = rand(cy - b, cy + b);
        tries++;
      } while (tries < 12 && et(x, y) > 0.92);
      addPetal(x, y, rand(26, 44));
    }
    for (let i = 0; i < 20; i++) {
      const ang = rand(0, Math.PI * 2);
      const spread = rand(1.2, 1.9);
      addPetal(cx + Math.cos(ang) * a * spread, cy + Math.sin(ang) * b * spread, rand(28, 50));
    }

    unassigned = petals.slice();
    for (let i = unassigned.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [unassigned[i], unassigned[j]] = [unassigned[j], unassigned[i]];
    }
    waiting = petals.length;
    buildGrid();
    // The whole pile, over the date from the start.
    petals.forEach((p) => show(p, false));
  };

  const buildGrid = () => {
    const cols = Math.max(1, Math.round(surface.w / GRID_CELL));
    const rows = Math.max(1, Math.round(surface.h / GRID_CELL));
    const cw = surface.w / cols;
    const ch = surface.h / rows;
    const cells = [];
    for (let r = 0; r < rows; r++) {
      const y = surface.y + (r + 0.5) * ch;
      for (let c = 0; c < cols; c++) {
        const x = surface.x + (c + 0.5) * cw;
        if (Math.hypot((x - surface.cx) / surface.a, (y - surface.cy) / surface.b) <= 1) cells.push({ x, y });
      }
    }
    grid = { cells, total: cells.length || 1 };
  };

  const updateCoverage = () => {
    if (!grid || triggered) return;
    let covered = 0;
    grid.cells.forEach((cell) => {
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        if (!p.shown) continue;
        const dx = cell.x - p.x;
        const dy = cell.y - p.y;
        if (dx * dx + dy * dy < p.r * p.r) {
          covered++;
          break;
        }
      }
    });
    if (1 - covered / grid.total >= REVEAL_TARGET) blowAway();
  };

  const scheduleCoverage = () => {
    if (pending || triggered) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      updateCoverage();
    });
  };

  // --- the showers -----------------------------------------------------------
  // A batch for a landing: the petal it lands on, and those of its nearest
  // still unclaimed, size in all.
  const claim = (size) => {
    if (!unassigned.length || size < 1) return [];
    const first = unassigned.shift();
    const rest = unassigned
      .map((p) => [p, (p.x - first.x) ** 2 + (p.y - first.y) ** 2])
      .sort((m, n) => m[1] - n[1])
      .slice(0, size - 1)
      .map(([p]) => p);
    unassigned = unassigned.filter((p) => !rest.includes(p));
    return [first, ...rest];
  };

  // One petal, thrown from a hand at (sx, sy) in the sky - out toward the
  // page's middle (dir), up a little - then falling, swaying, turning, to
  // land on the pile petal it is bound for, as that petal, where it shows
  // with its neighbours. Without one to land on, it fades as it lands.
  const fly = (sx, sy, dir, batch, delay) => {
    const target = batch[0];
    const img = document.createElement('img');
    img.className = 'petal';
    img.alt = '';
    img.draggable = false;
    // On a phone, smaller than the pile's, fading into it as they land.
    const small = phone();
    const size = (target ? target.size : rand(28, 50) * petalScale) * (small ? SHOWER_SCALE_PHONE : 1);
    img.src = target ? target.el.src : pick(PETAL_SRC);
    img.style.width = size + 'px';

    // Where it lands, in the sky: the pile petal's place on the stage.
    const skyBox = sky.getBoundingClientRect();
    const stageBox = stage.getBoundingClientRect();
    const tx = target ? stageBox.left - skyBox.left + target.x : sx + rand(-80, 80);
    const ty = target ? stageBox.top - skyBox.top + target.y : stageBox.top - skyBox.top + surface.cy;
    const endRot = target ? target.rot : rand(0, 360);
    const spin = rand(240, 720) * (Math.random() < 0.5 ? -1 : 1);
    const toss = dir * rand(40, 140);
    const lift = rand(12, 40);
    const swayAmp = rand(14, 34);
    const swayN = rand(1.2, 2.4);
    const swayPhase = rand(0, Math.PI * 2);
    const dist = Math.hypot(tx - sx, ty - sy);
    const ms = Math.min(6500, 2400 + dist * 1.1);

    const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
    const frames = [];
    const N = 16;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const sway = swayAmp * Math.sin(swayPhase + t * swayN * Math.PI * 2) * (1 - t);
      const x = sx + (tx - sx) * ease(t) + toss * Math.sin(Math.PI * t) + sway - (swayAmp * Math.sin(swayPhase)) * (1 - t);
      const y = sy + (ty - sy) * ease(t) - lift * Math.sin(Math.PI * Math.min(1, t / 0.35));
      const s = 0.55 + 0.45 * Math.min(1, t / 0.3);
      frames.push({
        transform: `translate(${x - size / 2}px, ${y - size / 2}px) rotate(${endRot - spin * (1 - t)}deg) scale(${s})`,
        opacity: target && !small ? (t === 0 ? 0 : 1) : Math.min(1, t * 8, (1 - t) * 6),
      });
    }
    img.style.opacity = '0';
    sky.appendChild(img);
    const run = img.animate(frames, { duration: ms, delay, easing: 'linear', fill: 'both' });
    run.onfinish = () => {
      img.remove();
      if (!target || triggered) return;
      show(target, false);
      batch.slice(1).forEach((p, i) => {
        window.setTimeout(() => show(p, true), (LAND_SPREAD_MS * (i + 1)) / batch.length);
      });
    };
  };

  // A family's shower: from each parent's hand in its two jharokhas, a
  // stream of petals over SHOWER_MS. It brings down its share of the pile -
  // half while the other family is still to shower, the rest after.
  const shower = (family) => {
    if (triggered) return;
    const skyBox = sky.getBoundingClientRect();
    const hands = [];
    family.querySelectorAll('.family__jharokha').forEach((img, i) => {
      const box = img.getBoundingClientRect();
      const name = img.getAttribute('src').match(/([\w-]+)\.webp/)[1];
      const side = i === 0 ? 'left' : 'right';
      (HANDS[name] || []).forEach(([fx, fy]) => {
        hands.push({
          x: box.left - skyBox.left + box.width * fx,
          y: box.top - skyBox.top + box.height * fy,
          dir: side === 'left' ? 1 : -1,
        });
      });
    });
    if (!hands.length) return;
    const perHand = phone() ? FLIGHTS_PER_HAND_PHONE : FLIGHTS_PER_HAND;
    const flights = hands.length * perHand;
    const families = blessing.querySelectorAll('.family').length;
    const share = Math.ceil(unassigned.length / Math.max(1, families - showered));
    showered++;
    for (let k = 0; k < flights; k++) {
      const hand = hands[k % hands.length];
      const size = Math.floor(share / flights) + (k < share % flights ? 1 : 0);
      const delay = (Math.floor(k / hands.length) / perHand) * SHOWER_MS + rand(0, 160);
      fly(hand.x + rand(-6, 6), hand.y + rand(-4, 4), hand.dir, claim(size), delay);
    }
  };

  // --- brushing (two_states) -------------------------------------------------
  let down = false;

  const brush = (e) => {
    if (triggered) return;
    const rect = stage.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    petals.forEach((p) => {
      if (!p.shown) return;
      let dx = p.x - x;
      let dy = p.y - y;
      let d = Math.hypot(dx, dy);
      if (d >= BRUSH_R) return;
      if (d < 0.01) {
        const a = rand(0, Math.PI * 2);
        dx = Math.cos(a);
        dy = Math.sin(a);
        d = 1;
      }
      const push = BRUSH_R + 12;
      p.x = Math.max(-30, Math.min(W + 30, x + (dx / d) * push));
      p.y = Math.max(-30, Math.min(H + 30, y + (dy / d) * push));
      p.rot += rand(-40, 40);
      place(p);
    });
    scheduleCoverage();
  };

  stage.addEventListener('pointerdown', (e) => {
    if (!enabled) return;
    down = true;
    brush(e);
  });
  window.addEventListener('pointermove', (e) => {
    if (down && enabled) brush(e);
  }, { passive: true });
  window.addEventListener('pointerup', () => {
    down = false;
  });
  window.addEventListener('pointercancel', () => {
    down = false;
  });

  // --- the reveal (two_states) ------------------------------------------------
  // A few petals are blown only a little way, out to just past the date's
  // edges, and stay lying round it, spread evenly about it; every other
  // petal flies off radially, past the nearest edge of the stage, and
  // fades; a few more keep drifting past the date.
  const blowAway = () => {
    if (triggered) return;
    triggered = true;
    down = false;
    const cx = W / 2;
    const cy = H / 2;
    const shown = petals.filter((p) => p.shown);
    const kept = new Set();
    const keep = phone() ? KEPT_PHONE : KEPT;
    for (let i = 0; i < keep && shown.length; i++) {
      // One for each slice of the way round, the pile petal nearest it.
      const ang = ((i + rand(0.2, 0.8)) / keep) * Math.PI * 2;
      let best = null;
      let bestD = Infinity;
      shown.forEach((p) => {
        if (kept.has(p)) return;
        const off = Math.atan2(p.y - surface.cy, p.x - surface.cx) - ang;
        const d = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
        if (d < bestD) [best, bestD] = [p, d];
      });
      if (!best) break;
      kept.add(best);
      const spread = rand(1.04, 1.28);
      const x = Math.min(W - best.size * 0.4, Math.max(best.size * 0.4, surface.cx + Math.cos(ang) * surface.a * spread));
      const y = surface.cy + Math.sin(ang) * surface.b * spread;
      const spin = rand(60, 220) * (Math.random() < 0.5 ? -1 : 1);
      best.el.classList.add('is-kept');
      best.el.style.transitionDelay = rand(0, 0.18) + 's';
      requestAnimationFrame(() => {
        best.el.style.transform = `translate(${x - best.size / 2}px, ${y - best.size / 2}px) rotate(${best.rot + spin}deg)`;
      });
    }
    petals.forEach((p) => {
      if (kept.has(p)) return;
      let ang = Math.atan2(p.y - cy, p.x - cx);
      if (Math.hypot(p.x - cx, p.y - cy) < 0.01) ang = rand(0, Math.PI * 2);
      ang += rand(-0.25, 0.25);
      const tx = Math.cos(ang);
      const ty = Math.sin(ang);
      const edgeX = tx > 0 ? (W - cx) / tx : tx < 0 ? -cx / tx : Infinity;
      const edgeY = ty > 0 ? (H - cy) / ty : ty < 0 ? -cy / ty : Infinity;
      const target = Math.min(edgeX, edgeY) + p.size + rand(60, 220);
      const spin = rand(180, 640) * (Math.random() < 0.5 ? -1 : 1);
      p.el.classList.add('is-gone');
      p.el.style.transitionDelay = rand(0, 0.22) + 's';
      requestAnimationFrame(() => {
        p.el.style.transform =
          `translate(${cx + tx * target - p.size / 2}px, ${cy + ty * target - p.size / 2}px) rotate(${p.rot + spin}deg)`;
      });
    });
    // Petals still falling from the jharokhas just fade where they are.
    sky.querySelectorAll('.petal').forEach((el) => {
      el.getAnimations().forEach((a) => a.pause());
      el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: 400, fill: 'forwards' })
        .onfinish = () => el.remove();
    });

    const hadFocus = document.activeElement === hint;
    section.classList.add('is-revealed');
    if (hadFocus) card.focus({ preventScroll: true });
    stage.style.touchAction = 'auto';
    layer.style.pointerEvents = 'none';
    window.setTimeout(spawnDrift, 700);
  };

  const spawnDrift = () => {
    const n = Math.round(rand(4, 5));
    for (let i = 0; i < n; i++) {
      const img = document.createElement('img');
      img.className = 'petal petal--drift';
      img.src = pick(PETAL_SRC);
      img.alt = '';
      img.draggable = false;
      img.style.width = rand(30, 54) * petalScale + 'px';
      img.style.left = rand(0.06, 0.94) * W + 'px';
      img.style.setProperty('--fall', H + 160 + 'px');
      img.style.setProperty('--sway', rand(-80, 80) + 'px');
      img.style.setProperty('--spin', rand(160, 520) * (Math.random() < 0.5 ? -1 : 1) + 'deg');
      img.style.animationDuration = rand(11, 19) + 's';
      img.style.animationDelay = rand(0, 6) + 's';
      layer.appendChild(img);
    }
  };

  // --- brushing turns on --------------------------------------------------------
  // Only once the whole pile has settled, the date is (almost) all on
  // screen, and the page has stopped scrolling - so a swipe scrolling into
  // the section is never taken for a brush. Until then the stage scrolls
  // like the rest of the page.
  let inView = false;
  let settleTimer = 0;
  const enableBrush = () => {
    if (enabled || triggered || waiting) return;
    enabled = true;
    stage.style.touchAction = 'none';
  };
  const disableBrush = () => {
    enabled = false;
    down = false;
    stage.style.touchAction = 'auto';
  };
  function scheduleEnable() {
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      if (inView) enableBrush();
    }, 400);
  }

  // --- set up -------------------------------------------------------------------
  section.classList.add('is-live');
  if (hint) hint.addEventListener('click', blowAway);
  stage.style.touchAction = 'auto';
  build();

  // Each family showers the first time half of it is on screen.
  const familyWatch = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      familyWatch.unobserve(entry.target);
      shower(entry.target);
    });
  }, { threshold: 0.5 });
  blessing.querySelectorAll('.family').forEach((family) => familyWatch.observe(family));

  // The date: all on screen, brushing can begin.
  new IntersectionObserver((entries) => {
    const entry = entries[entries.length - 1];
    inView = entry.intersectionRatio >= 0.9;
    if (!inView) disableBrush();
    else scheduleEnable();
  }, { threshold: [0, 0.3, 0.6, 0.9, 1] }).observe(card);

  window.addEventListener('scroll', () => {
    if (enabled || triggered || !inView) return;
    scheduleEnable();
  }, { passive: true });

  // The pile follows the date. Whenever the date moves or changes size -
  // the screen resized or turned, the fonts arriving, the page above it
  // settling - every petal is carried to the same place over it, scaled
  // with it: its offset from the date's centre stretched as the date's
  // half-width and half-height are. So the pile never drifts off the date,
  // before the showers, during them or after, brushed or not.
  const measure = () => {
    const x = card.offsetLeft;
    const y = card.offsetTop;
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    return { x, y, w, h, cx: x + w / 2, cy: y + h / 2, a: w / 2, b: h / 2 };
  };
  const refit = () => {
    if (triggered) return;
    const now = measure();
    if (!now.w || !now.h) return;
    const moved = Math.abs(now.cx - surface.cx) > 0.5 || Math.abs(now.cy - surface.cy) > 0.5
      || Math.abs(now.a - surface.a) > 0.5 || Math.abs(now.b - surface.b) > 0.5;
    W = stage.clientWidth;
    H = stage.clientHeight;
    if (!moved) return;
    const sx = now.a / surface.a;
    const sy = now.b / surface.b;
    petals.forEach((p) => {
      p.x = now.cx + (p.x - surface.cx) * sx;
      p.y = now.cy + (p.y - surface.cy) * sy;
      // Moved at once, not glided there.
      p.el.style.transition = 'none';
      place(p);
      p.el.getBoundingClientRect();
      p.el.style.transition = '';
    });
    Object.assign(surface, now);
    BRUSH_R = 62 * Math.min(1, surface.w / 460);
    buildGrid();
  };
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(refit);
    ro.observe(stage);
    ro.observe(card);
  }
  window.addEventListener('resize', refit);
  if (document.fonts) document.fonts.ready.then(refit);
  window.addEventListener('load', refit);
})();
