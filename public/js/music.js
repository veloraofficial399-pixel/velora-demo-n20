// Music: dhuso_baje.mp3, looped, softly, under the invitation. Browsers let
// sound start only from a guest's own gesture, so it begins on the first
// tap, pull or key - the one that opens the invitation. The button at the
// top left turns it off and on, and says which it is (aria-pressed).
(function () {
  const audio = document.querySelector('.music');
  const button = document.querySelector('.music-button');
  if (!audio || !button) return;
  audio.volume = 0.5;

  const show = () => {
    const playing = !audio.paused;
    button.setAttribute('aria-pressed', String(playing));
    button.classList.toggle('is-playing', playing);
  };
  audio.addEventListener('play', show);
  audio.addEventListener('pause', show);

  let wanted = true; // until the guest turns it off
  const start = () => {
    if (wanted && audio.paused) audio.play().catch(() => {});
  };
  const first = () => {
    start();
    ['pointerup', 'keydown'].forEach((t) => window.removeEventListener(t, first, true));
  };
  ['pointerup', 'keydown'].forEach((t) => window.addEventListener(t, first, true));

  // Off while the guest is away - another tab or app, the screen locked, the
  // page left - and back on when they return, unless they had turned it off.
  let away = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      away = !audio.paused;
      audio.pause();
    } else if (away) {
      away = false;
      start();
    }
  });
  window.addEventListener('pagehide', () => audio.pause());

  button.addEventListener('click', (e) => {
    e.stopPropagation();
    if (audio.paused) {
      wanted = true;
      audio.play().catch(() => {});
    } else {
      wanted = false;
      audio.pause();
    }
  });
})();
