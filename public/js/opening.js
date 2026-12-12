// The opening ("opening" in index.html and styles.css): a hanging of red
// silk, drawn in CSS, over the courtyard hero and behind its arch, with a
// gold cord and tassel down its right side. Draw the tassel down (drag it,
// or tap it - Enter or Space too), or tap anywhere, scroll, or press a key
// that would scroll, and .is-open plays it in styles.css: the cloth bounces
// down a little, then is jerked straight up out of sight. That uncovers the hero, and the
// couple's names fade softly into it, one line after another (riseNames).
// A short drag that is let go springs back. With reduced motion, the cloth
// simply fades. The page is held still, at its top, until then.
(function () {
  const root = document.documentElement;
  const opening = document.querySelector('.opening');
  if (!opening) {
    root.classList.remove('has-opening');
    return;
  }
  const cover = opening.querySelector('.opening__cover');
  const tassel = opening.querySelector('.opening__tassel');
  // The crest, then the names' lines, in reading order: the bride's name
  // and family, the ampersand, the groom's name and family.
  const nameLines = document.querySelectorAll('.hero__crest, .hero__first, .hero__family, .hero__amp');

  // Each line comes in softly - fading up from a faint blur, drifting the
  // last few pixels up into its place and settling there, never past it -
  // a moment after the one before. Only the lines move: the names' block
  // itself is the scroll's to fade (scroll-effects.js).
  const riseNames = (delay, reduced) => {
    nameLines.forEach((line, i) => {
      const frames = reduced
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
          { opacity: 0, transform: 'translateY(12px)', filter: 'blur(4px)' },
          { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' },
        ];
      line.animate(frames, {
        duration: reduced ? 600 : 1800,
        delay: delay + i * (reduced ? 0 : 220),
        easing: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
        fill: 'both',
      });
    });
  };

  // --- tuning ------------------------------------------------------------
  const HOIST_MS = 1800; // the whole sequence - the hoist, then the cord drawn up (styles.css)
  const NAMES_DELAY_MS = 600; // the names begin as the cloth's hem clears them
  const PULL_MAX = 110; // how far the tassel can be dragged down (px)
  const PULL_OPENS = 30; // dragged past this and let go, it opens

  // "Scroll down" at the screen's foot, once the invitation is there - a
  // moment after, as the names come in - and gone, for good, at the
  // guest's first scroll.
  const cue = document.querySelector('.scroll-cue');
  const showScrollCue = () => {
    if (!cue) return;
    const hide = () => {
      if (window.scrollY < 40) return;
      cue.classList.remove('is-shown');
      window.removeEventListener('scroll', hide);
    };
    window.setTimeout(() => {
      if (window.scrollY >= 40) return;
      cue.classList.add('is-shown');
      window.addEventListener('scroll', hide, { passive: true });
    }, 600);
  };

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  let opened = false;
  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    window.scrollTo(0, 0);
    opening.remove();
    root.classList.remove('has-opening');
    window.dispatchEvent(new Event('resize')); // let the page measure itself afresh
    showScrollCue();
  };

  const SCROLL_KEYS = [' ', 'Spacebar', 'PageDown', 'ArrowDown', 'End'];
  const openOnKey = (e) => {
    if (SCROLL_KEYS.includes(e.key) && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      open();
    }
  };
  // A drag on the tassel is a pull, not a scroll.
  const openOnTouch = (e) => {
    if (!e.target.closest('.opening__tassel')) open();
  };

  function open() {
    if (opened) return;
    opened = true;
    window.removeEventListener('wheel', open);
    window.removeEventListener('touchmove', openOnTouch);
    window.removeEventListener('keydown', openOnKey);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    opening.classList.add('is-open');
    riseNames(reduced ? 300 : NAMES_DELAY_MS, reduced);
    if (reduced) {
      opening.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }).onfinish = done;
    } else {
      // Done once the cloth has gone and the cord has been drawn up after it.
      rope.addEventListener('animationend', (e) => {
        if (e.animationName === 'opening-rope-up') done();
      });
    }
    // In case the end never reports back (a backgrounded tab).
    window.setTimeout(done, HOIST_MS + 1500);
  }

  // --- the cord: a string, hung from above the screen ---------------------
  // Drawn each frame as one quadratic curve from its hook (above the screen,
  // behind the arch, over the cloth's right side) to the tassel, half the
  // card's height down. The tassel's offset from where it hangs is a damped
  // spring: at rest it is drawn down a little and let back up, to show the
  // pull; held, it follows the finger - down
  // (harder the further), and a little aside; let go, it swings back. The
  // curve bows against the way the tassel moves, so the string lags behind
  // it and bends, as string does.
  const rope = opening.querySelector('.opening__rope');
  const cloth = opening.querySelector('.opening__cloth');
  const strands = rope.querySelectorAll('.opening__string path');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hook = [0, -30];
  let len = 0;
  const measure = () => {
    const b = cloth.getBoundingClientRect();
    // How far in from the curtain's right edge it hangs (styles.css).
    const inset = parseFloat(getComputedStyle(opening).getPropertyValue('--cord-in')) || 0.07;
    hook[0] = b.right - b.width * inset;
    // Long enough that the tassel hangs level with "Tap to open" (or, with
    // no such line, to halfway down the curtain's foot).
    const tap = cloth.querySelector('.opening__tap');
    const t = tap && tap.getBoundingClientRect();
    len = t && t.height
      ? t.top + t.height / 2 + 6 - tassel.offsetHeight / 2 - hook[1]
      : b.bottom * 0.5 - hook[1];
  };
  measure();
  window.addEventListener('resize', measure);

  const off = { x: 0, y: 0 };
  const vel = { x: 0, y: 0 };
  let drag = null;
  let pulled = 0;

  // 0 to 1 and back over 1.7s: drawn down slowly, held, let go.
  const nudge = (t) => {
    const p = (t % 1.7) / 1.7;
    const ease = (x) => x * x * (3 - 2 * x);
    const k = p < 0.55 ? ease(p / 0.55) : p < 0.75 ? 1 : 1 - ease((p - 0.75) / 0.25);
    return 14 * k;
  };

  const frame = (now) => {
    if (finished) return;
    const t = now / 1000;
    // At rest it shows the pull, as the puppets' cord does: drawn down a
    // little, held, and let back up, over and over.
    let tx = 0;
    let ty = still ? 0 : nudge(t);
    // Softer springs, damped more, so it follows the finger smoothly rather
    // than snapping after it and bouncing.
    let k = 0.1;
    if (drag) {
      const dy = Math.max(0, drag.dy);
      pulled = PULL_MAX * (1 - Math.exp(-dy / PULL_MAX));
      tx = Math.max(-40, Math.min(40, drag.dx * 0.5));
      ty = pulled;
      k = 0.16;
    }
    vel.x = vel.x * 0.74 + (tx - off.x) * k;
    vel.y = vel.y * 0.72 + (ty - off.y) * k;
    off.x += vel.x;
    off.y += vel.y;
    const ex = hook[0] + off.x;
    const ey = hook[1] + len + off.y;
    // The bow against the swing, gentler, and capped.
    const cx = hook[0] + off.x * 0.35 - Math.max(-24, Math.min(24, vel.x * 4));
    const cy = hook[1] + (len + off.y) * 0.55;
    const d = `M${hook[0].toFixed(1)} ${hook[1]} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    strands.forEach((p) => p.setAttribute('d', d));
    // The tassel hangs on along the string's last stretch.
    const tilt = (Math.atan2(ex - cx, ey - cy) * 180) / Math.PI;
    tassel.style.transform = `translate(${(ex - 26).toFixed(1)}px, ${(ey - 6).toFixed(1)}px) rotate(${(-tilt).toFixed(2)}deg)`;
    requestAnimationFrame(frame);
  };
  tassel.style.transformOrigin = '26px 6px';
  requestAnimationFrame(frame);

  tassel.addEventListener('pointerdown', (e) => {
    if (opened || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    pulled = 0;
    if (tassel.setPointerCapture) tassel.setPointerCapture(e.pointerId);
    opening.classList.add('is-pulling');
  });
  tassel.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x;
    drag.dy = e.clientY - drag.y;
  });
  const letGo = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    opening.classList.remove('is-pulling');
    // A tap, or a pull far enough: open. A little pull: it swings back.
    if (pulled < 4 || pulled >= PULL_OPENS) {
      open();
    } else {
      // ...and the click that follows the let-go must not open it either.
      skipClick = true;
    }
  };
  let skipClick = false;
  // A tap on the tassel (Enter or Space on it too) opens it - unless it
  // follows a short pull let go.
  tassel.addEventListener('click', () => {
    if (skipClick) {
      skipClick = false;
      return;
    }
    open();
  });
  tassel.addEventListener('pointerup', letGo);
  tassel.addEventListener('pointercancel', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    opening.classList.remove('is-pulling');
  });
  // A tap anywhere: the cover is the full screen. A scroll, caught as the
  // gesture, since nothing can scroll yet; and the keys that would.
  cover.addEventListener('click', open);
  window.addEventListener('wheel', open, { passive: true });
  window.addEventListener('touchmove', openOnTouch, { passive: true });
  window.addEventListener('keydown', openOnKey);
})();
