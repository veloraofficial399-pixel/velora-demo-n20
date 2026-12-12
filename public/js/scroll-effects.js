// Scroll effects across the invitation (GSAP's ScrollTrigger, self-hosted
// with GSAP in js/vendor - the two_states invitation's, as it does there):
//
//   - the couple's names, in the hero painting's sky, lift and fade a
//     little faster than the page as it scrolls away;
//   - each family's jharokhas slide in from their sides, and its words
//     glide up, as it comes onto the screen;
//   - the lakeside painting at the page's foot, its easel with it, settles
//     from a slight zoom as it rises into view;
//   - "Save the Date" and the puppet stage glide up into place, once, as
//     each scrolls into view;
//   - the whirling dancers behind the ceremonies turn about themselves as
//     the page scrolls past them, those on the right the other way from
//     those on the left.
//
// Only what nothing else moves is moved here: the joined hands, the
// ceremony scrolls, the petals and the puppets keep their own motion.
// Without GSAP, or with less motion asked for, the page is simply there.
(function () {
  'use strict';

  if (!window.gsap || !window.ScrollTrigger) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  // --- the hero ------------------------------------------------------------
  // The painting scrolls with the page, plain; the names, in its sky, rise
  // and fade over the hero's first screen.
  const hero = document.querySelector('.hero');
  const names = hero && hero.querySelector('.hero__names');
  if (names) {
    gsap.to(names, {
      y: () => -window.innerHeight * 0.18,
      autoAlpha: 0,
      ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: () => '+=' + window.innerHeight * 0.8, scrub: true, invalidateOnRefresh: true },
    });
  }

  // --- the families ------------------------------------------------------------
  // As a family comes onto the screen, its jharokhas slide in from their
  // sides and its words glide up after them, one line after another - the
  // jharokhas in place before half the family shows, when the parents
  // begin their petal shower (js/petals.js), which is thrown from where
  // the hands then are.
  gsap.utils.toArray('.family').forEach((family) => {
    // A family shown without its parents' jharokhas has none to slide in.
    const jharokhas = Array.from(family.querySelectorAll('.family__jharokha'));
    const [left, right] = jharokhas;
    const lines = family.querySelectorAll('.family__text > *');
    if (left) gsap.set(left, { x: -70, autoAlpha: 0 });
    if (right) gsap.set(right, { x: 70, autoAlpha: 0 });
    gsap.set(lines, { y: 24, autoAlpha: 0 });
    ScrollTrigger.create({
      trigger: family,
      start: 'top 96%',
      once: true,
      onEnter: () => {
        if (jharokhas.length) gsap.to(jharokhas, { x: 0, autoAlpha: 1, duration: 0.8, ease: 'power3.out' });
        gsap.to(lines, { y: 0, autoAlpha: 1, duration: 0.9, delay: 0.15, stagger: 0.18, ease: 'power3.out' });
      },
    });
  });

  // --- the celebration ------------------------------------------------------------
  // The lakeside painting after the ceremonies settles from a slight zoom
  // as it rises into view - scaled, never moved, so its edges stay out of
  // sight (its frame clips it). The easel standing on it is scaled with it,
  // so it keeps its footing on the floor.
  const celebration = document.querySelector('.celebration__scene');
  if (celebration) {
    gsap.fromTo(
      celebration,
      { scale: 1.14 },
      {
        scale: 1,
        ease: 'none',
        scrollTrigger: { trigger: celebration, start: 'top bottom', end: 'bottom 80%', scrub: true },
      }
    );
  }

  // --- glides ----------------------------------------------------------------------
  // Gliding up into place, once, as each comes a little way onto the screen;
  // those that come in together follow one another. Clamped, so one near the
  // foot of the page glides in even where the page ends before its top could
  // reach the mark.
  const reveals = gsap.utils.toArray(['.save-date__title', '.kathputli__stage'].join(','));
  gsap.set(reveals, { autoAlpha: 0, y: 46 });
  ScrollTrigger.batch(reveals, {
    start: 'clamp(top 88%)',
    once: true,
    onEnter: (batch) =>
      gsap.to(batch, {
        autoAlpha: 1,
        y: 0,
        duration: 1.1,
        ease: 'power3.out',
        stagger: 0.15,
        overwrite: true,
      }),
  });

  // --- the whirling dancers ------------------------------------------------------
  // Each turns a half and more about its own centre (styles.css) while it
  // crosses the screen, following the scroll both ways; those on the right
  // the other way from those on the left. (Those not shown, at this shape
  // of screen, turn unseen.)
  gsap.utils.toArray('.ghoomar').forEach((dancer) => {
    const dir = dancer.matches('.ghoomar--right, .ghoomar--wide-right') ? -1 : 1;
    gsap.fromTo(
      dancer,
      { rotation: -100 * dir },
      {
        rotation: 140 * dir,
        ease: 'none',
        scrollTrigger: { trigger: dancer, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
      }
    );
  });

  // The page's length changes after it loads - pictures arriving, the
  // scrolls unrolling - so the triggers are measured again whenever it does.
  if ('ResizeObserver' in window) {
    let timer = 0;
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => ScrollTrigger.refresh(), 200);
    }).observe(document.body);
  }
})();
