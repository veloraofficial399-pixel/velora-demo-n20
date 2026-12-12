// The rose button, top right (index.html, "petal shower" in styles.css):
// pressed, a shower of rose petals falls from the top of the screen to its
// foot, wherever on the page the guest is - each petal swaying and turning
// as it falls, fading out at the end. Pressed again while one falls, another
// joins it. On a narrow screen fewer, smaller petals; with reduced motion,
// a few, falling straight and slowly.
(function () {
  const button = document.querySelector('.petal-button');
  const sky = document.querySelector('.petal-shower');
  if (!button || !sky || !sky.animate) return;

  // --- tuning ------------------------------------------------------------
  const PETAL_SRC = [0, 1, 2, 3, 4, 5].map((i) => `media/rose_petal-${i}.webp?v=2026-10-24a`);
  const COUNT = 70; // petals in a shower
  const COUNT_PHONE = 36; // ...on a narrow screen
  const COUNT_REDUCED = 12; // ...with reduced motion
  const SIZE = [26, 46]; // a petal's width (px)
  const SIZE_PHONE = [18, 32];
  const FALL_MS = [3600, 6400]; // how long one takes to fall the screen
  const SPREAD_MS = 1400; // the shower's petals set off over this long
  const MAX_FALLING = 180; // no more than this many at once

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  const shower = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const phone = window.matchMedia('(max-width: 639px)').matches;
    const W = window.innerWidth;
    const H = window.innerHeight;
    let n = reduced ? COUNT_REDUCED : phone ? COUNT_PHONE : COUNT;
    n = Math.min(n, MAX_FALLING - sky.childElementCount);
    const [lo, hi] = phone ? SIZE_PHONE : SIZE;

    for (let i = 0; i < n; i++) {
      const img = document.createElement('img');
      img.className = 'petal-shower__petal';
      img.src = pick(PETAL_SRC);
      img.alt = '';
      img.draggable = false;
      const size = rand(lo, hi);
      img.style.width = size + 'px';
      sky.appendChild(img);

      const x0 = rand(-0.05, 1.05) * W;
      const drift = reduced ? 0 : rand(-0.18, 0.18) * W;
      const sway = reduced ? 0 : rand(14, 38);
      const turns = reduced ? 0 : rand(1, 2.6);
      const phase = rand(0, Math.PI * 2);
      const spin = reduced ? rand(-40, 40) : rand(240, 760) * (Math.random() < 0.5 ? -1 : 1);
      const rot0 = rand(0, 360);
      const ms = rand(...FALL_MS) * (reduced ? 1.4 : 1);

      // Down from just above the screen to just below it, drifting aside,
      // swaying from side to side and turning.
      const frames = [];
      const N = 12;
      for (let k = 0; k <= N; k++) {
        const t = k / N;
        const x = x0 + drift * t + sway * Math.sin(phase + t * turns * Math.PI * 2);
        const y = -size - 20 + (H + size * 2 + 40) * t;
        frames.push({
          transform: `translate(${x - size / 2}px, ${y}px) rotate(${rot0 + spin * t}deg)`,
          opacity: Math.min(1, t * 10, (1 - t) * 5),
        });
      }
      const run = img.animate(frames, {
        duration: ms,
        delay: rand(0, SPREAD_MS),
        easing: 'linear',
        fill: 'both',
      });
      run.onfinish = () => img.remove();
    }

    // The button gives a little bounce.
    button.classList.remove('is-pressed');
    void button.offsetWidth;
    button.classList.add('is-pressed');
  };

  button.hidden = false;
  button.addEventListener('click', shower);
})();
