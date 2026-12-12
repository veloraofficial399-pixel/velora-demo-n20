// The finale's maroon wash ("finale" in styles.css): arms it - which hides
// it and the ceremonies - and, the moment the joined hands below say they
// have come together (a 'joined' event on the finale), shows it, once.
// Once it is there it says so ('washed', and data-washed on the finale),
// and the ceremonies may appear. With no script, no observer or reduced
// motion, the wash is simply there.
(function () {
  const finale = document.querySelector('.finale');
  const wash = finale && finale.querySelector('.finale__wash');
  if (!wash) return;
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  finale.classList.add('is-armed');

  finale.addEventListener(
    'joined',
    () => {
      finale.classList.add('is-washed');
      const dur = parseFloat(getComputedStyle(finale).getPropertyValue('--wash-dur')) || 200;
      window.setTimeout(() => {
        finale.dataset.washed = '';
        finale.dispatchEvent(new Event('washed'));
      }, dur);
    },
    { once: true }
  );
})();

// Joined hands: the bride's and the groom's hands draw together as the page
// scrolls, hers coming to rest on his as the pair reaches the middle of
// the screen, and part again scrolling back up. Joined is how styles.css
// draws them; this sets how far each still has to come - --hx across, --hy
// up or down, --hr turned, each 1 (apart) to 0 (joined). The first time
// they are joined it tells the finale ('joined'), for the wash. With
// no script or reduced motion they are simply joined.
(function () {
  const stage = document.querySelector('.joined-hands__stage');
  if (!stage) return;
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const finale = stage.closest('.finale');

  const clamp = (t) => Math.min(1, Math.max(0, t));
  // Slow to start, while they are only just coming on screen, and slowing
  // again as they meet, so the hands settle rather than collide.
  const ease = (t) => t * t * (3 - 2 * t);

  // How far along the meeting is, 0 to 1: 0 as the stage's top comes up
  // over the screen's foot, 1 once its middle is at the screen's middle.
  const progress = () => {
    const r = stage.getBoundingClientRect();
    const vh = window.innerHeight;
    const end = vh / 2 - r.height / 2;
    return clamp((vh - r.top) / (vh - end));
  };

  // The hands follow the scroll a little behind it, gliding to where it
  // puts them rather than jumping with each step of a wheel. Across they
  // come all the way; down and round only from a fifth and two fifths of
  // the way in, so hers is still on its way down onto his hand, turning to
  // lie on it, once they are close.
  let target = progress();
  let shown = target;
  let frame = 0;
  let joined = false;
  const draw = () => {
    stage.style.setProperty('--hx', (1 - ease(shown)).toFixed(4));
    stage.style.setProperty('--hy', (1 - ease(clamp((shown - 0.2) / 0.8))).toFixed(4));
    stage.style.setProperty('--hr', (1 - ease(clamp((shown - 0.4) / 0.6))).toFixed(4));
    // As good as joined - what is left is too small to see, and a scroll
    // brought to rest with the pair in the middle can stop a hair short.
    if (shown >= 0.98 && !joined) {
      joined = true;
      if (finale) finale.dispatchEvent(new Event('joined'));
    }
  };
  const step = () => {
    shown += (target - shown) * 0.14;
    if (Math.abs(target - shown) < 0.0005) shown = target;
    draw();
    frame = shown === target ? 0 : requestAnimationFrame(step);
  };
  const update = () => {
    target = progress();
    if (!frame) frame = requestAnimationFrame(step);
  };
  draw();

  // The scroll is only followed while the hands are on screen (or about to
  // be).
  new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          update();
          window.addEventListener('scroll', update, { passive: true });
          window.addEventListener('resize', update);
        } else {
          window.removeEventListener('scroll', update);
          window.removeEventListener('resize', update);
          update();
        }
      });
    },
    { rootMargin: '50% 0px' }
  ).observe(stage);

  // A jump straight past the hands (the editor's preview going to a photo
  // added further down, or any link to a part below) never brings them on
  // screen, so they would never join and everything after them would stay
  // hidden. So as soon as a part after the hands comes on screen, the hands
  // catch up with the scroll, and join.
  if (finale) {
    const later = finale.querySelectorAll('.ceremonies, .celebration, .lake, .band-divider, .sunset, .kathputli');
    if (later.length) {
      const past = new IntersectionObserver((entries) => {
        if (joined) { past.disconnect(); return; }
        if (entries.some((entry) => entry.isIntersecting)) update();
      });
      later.forEach((el) => past.observe(el));
    }
  }
})();

// The ceremonies: their heading rises into view, and each scroll (two_states'
// family scrolls, made small) unrolls, the first time enough of it is on
// screen - but only once the finale's wash has come, if it is waiting for
// one. Arming each scroll closes it - see "ceremony scrolls unrolling" in
// styles.css; closing them from here rather than in CSS means that with no
// script, no observer or reduced motion, the scrolls simply show open.
// Several seen at once unroll in reading order, one a moment after another
// (--order).
(function () {
  const scrolls = document.querySelectorAll('.ceremony-scroll');
  const title = document.querySelector('.ceremonies__title');
  if (!scrolls.length) return;
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const finale = document.querySelector('.finale');

  scrolls.forEach((scroll) => scroll.classList.add('is-armed'));

  // Half a scroll on screen: the closed rolls sit at the top of the space
  // it keeps, so by then they are well in view before they drop.
  const io = new IntersectionObserver(
    (entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top
          || a.boundingClientRect.left - b.boundingClientRect.left)
        .forEach((entry, order) => {
          const el = entry.target;
          io.unobserve(el); // once, then stop watching
          if (el === title) {
            el.classList.add('is-shown');
            return;
          }
          el.style.setProperty('--order', order);
          el.classList.add('is-unrolled');
        });
    },
    { threshold: 0.5 }
  );

  const begin = () => {
    if (title) io.observe(title);
    scrolls.forEach((scroll) => io.observe(scroll));
  };
  if (finale && finale.classList.contains('is-armed') && !('washed' in finale.dataset)) {
    finale.addEventListener('washed', begin, { once: true });
  } else {
    begin();
  }
})();

// The vines down the families' sides (styles.css): one long vine each,
// from the top of the first family's jharokhas to the foot of the last's.
// Measured from layout (offsetTop ignores the jharokhas' slide-in), again
// on every resize, since the jharokhas' size follows the screen's.
(function () {
  const families = document.querySelector('.families');
  if (!families) return;
  // An element's box against the families' own top (not the screen's),
  // from layout offsets - not its drawn box, which the scroll reveal
  // (scroll-effects.js) still has shifted down when this measures.
  const rel = (el) => {
    let top = 0;
    for (let n = el; n && n !== families; n = n.offsetParent) top += n.offsetTop;
    return { top, bottom: top + el.offsetHeight };
  };
  const fit = () => {
    // "weds" out of the flow first, so everything is measured where it
    // will stay (placed below).
    const wedsEl = families.querySelector('.families__weds');
    if (wedsEl) wedsEl.classList.add('is-placed');
    const jharokhas = families.querySelectorAll('.family__jharokha');
    if (!jharokhas.length) return;
    const first = jharokhas[0];
    const last = jharokhas[jharokhas.length - 1];
    // From the first jharokha's projecting cornice, under its dome.
    const top = first.offsetTop + first.offsetHeight * 0.22;
    families.style.setProperty('--vine-top', top + 'px');
    families.style.setProperty('--vine-h', last.offsetTop + last.offsetHeight - top + 'px');
    // "weds": midway between the bride's words and the groom's.
    const weds = families.querySelector('.families__weds');
    const texts = families.querySelectorAll('.family__text');
    if (weds && texts.length === 2) {
      // From the bride's last line to the groom's first - not their boxes,
      // whose padding runs up the jharokhas.
      // On a phone the groom's jharokhas come before his words, so there it
      // goes above them, in the gap between the two families.
      const portrait = window.matchMedia('(orientation: portrait)').matches;
      // (Unless the groom's family has no jharokhas: then from his first line.)
      const second = texts[1].closest('.family');
      // A line left empty (the city, say) is hidden and measures nothing,
      // so it is the first and last lines shown that count.
      const shown = (box) => Array.prototype.filter.call(box.children, (c) => c.offsetHeight > 0);
      const firstShown = (box) => shown(box)[0] || box.firstElementChild;
      const lastShown = (box) => shown(box).pop() || box.lastElementChild;
      const below =
        portrait && second.querySelector('.family__jharokha')
          ? rel(second).top
          : rel(firstShown(texts[1])).top;
      const y = (rel(lastShown(texts[0])).bottom + below) / 2;
      families.style.setProperty('--weds-y', y + 'px');
    }
  };
  fit();
  window.addEventListener('resize', fit);
  // The words between set in their own fonts once those arrive, which can
  // move the groom's family down.
  window.addEventListener('load', fit);
  if (document.fonts) document.fonts.ready.then(fit);
})();

// The couple's line under the venue (styles.css): its words wait unseen
// and come in one after another the first time it is well into view.
(function () {
  const line = document.querySelector('.forever');
  if (!line || !('IntersectionObserver' in window)) return;
  line.classList.add('is-armed');
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        line.classList.add('is-shown');
        io.disconnect();
      });
    },
    { threshold: 0.6 }
  );
  io.observe(line);
})();
