// Kathputli: the bride and groom string puppets at the invitation's end
// ("kathputli" in index.html and styles.css), joined by one string - a
// bridle between their bars' inner ends, running on along the groom's bar
// to a short tasselled cord hanging at the puppets' right.
// Pull the cord down far enough and the two dance, for as long as it is
// held there; let go (or ease it back up) and they drop back to rest. After
// the first dance, the closing line appears. A button over the tassel
// (index.html) takes the pull - and the keyboard's Enter or Space, held.
//
// Each puppet is drawn in parts, every part turned here about its own
// joint with SVG's rotate(angle, x, y) - explicit pivots, the same in every
// browser. The threads run to the head and hands wherever those are, so
// they are redrawn with the parts on each frame - which is why the dance is
// played from here rather than by CSS keyframes. Frames run only while
// something moves; the idle sway is plain CSS.
//
// States, on the scene's data-state: idle (at rest, never yet danced),
// dragging (the cord held, not far enough to dance), dancing, dropping
// (let go, falling back to rest), resting (at rest, having danced).
(function () {
  const scene = document.querySelector('.kathputli');
  if (!scene) return;
  const svg = scene.querySelector('.kathputli__scene');
  const closing = scene.querySelector('.kathputli__closing');
  const handle = scene.querySelector('.kathputli__pull');
  const $ = (id) => document.getElementById(id);

  // --- tuning ------------------------------------------------------------
  // Distances are in the scene's own units: its viewBox is 360 x 380.
  const PULL_THRESHOLD = 55; // how far down the cord must come to start the dance
  const PULL_RELEASE = 35; // eased back up past this, the dance stops
  const PULL_MAX = 85; // how far down it can be drawn
  const PULL_SIDEWAYS = 14; // how far aside it can be swung
  const TASSEL_DROP = 90; // how far below the knot the tassel hangs
  const TASSEL_SCALE = 0.75; // the tassel's size, against its drawing
  const KNOT_SAG = 18; // how far the knot hangs below the groom's bar's outer end
  const KNOT_OUT = 6; // ...and out past it, to the right
  const BAR_DIP = 8; // degrees the bars tip inward at a full pull
  const DANCE_MS = 4400; // one round of the dance, played over while held
  const PARTNER_DELAY_MS = 90; // the bride follows the groom's lead by this much
  const BLEND_MS = 280; // the step from the pulled pose into the dance
  const SWING = 1; // scales every turn and lift of the dance
  const REDUCED_SWING = 0.3; // ...when the guest prefers reduced motion
  const DROP_STIFFNESS = 0.11; // how hard a let-go puppet falls back to rest
  const DROP_DAMPING = 0.74; // how quickly its bouncing dies
  const TASSEL_SPRING = 0.14; // how hard a let-go tassel is drawn back
  const TASSEL_DAMPING = 0.78; // how quickly its bouncing dies
  const KEY_PULL_MS = 320; // a held key draws the cord down over this long

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const swing = reduced ? REDUCED_SWING : SWING;

  // --- the skeleton (index.html draws the parts about these) -------------
  const PIVOT = {
    neck: [0, 118],
    waist: [0, 170],
    skirt: [0, 168],
    shoulderL: [-26, 130],
    elbowL: [-30, 162],
    shoulderR: [26, 130],
    elbowR: [30, 162],
  };
  const ANCHOR = {
    handL: [-31, 201],
    handR: [31, 201],
    barHead: [0, 4],
    barL: [-56, 3],
    barR: [56, 3],
  };
  const FINIAL_X = 62;
  const BAR_Y = 62;

  // --- the dance ---------------------------------------------------------
  // For each joint, [time, value] steps - time as a share of one round, 0
  // to 1; angles in degrees, clockwise. A left arm (the viewer's left)
  // rises at plus, a right one at minus; a forearm folds toward the chest
  // at minus on the left, plus on the right. body swings the whole puppet
  // from its bar; bx, by move it. In turn: a hop into the dance; the
  // groom's arms alternating, high and low, as he sways, and the bride's in
  // softer waves, her head tilting; the two leaning to each other, arms
  // raised; hands together in a namaste and a dip for a bow; and back to
  // where the round began, so the next follows on. The skirt and the bar
  // follow on from these (dancePose).
  const GROOM = {
    by: [[0, 0], [0.06, -9], [0.12, 2], [0.17, 0], [0.3, -3], [0.36, 0], [0.5, -3], [0.56, 0], [0.7, -4], [0.78, 6], [0.88, 6], [0.95, -1], [1, 0]],
    bx: [[0, 0], [0.6, 0], [0.7, -3], [0.88, -3], [1, 0]],
    body: [[0, 0], [0.17, 0], [0.27, 5], [0.38, -5], [0.49, 5], [0.6, -2], [0.7, 4], [0.88, 3], [1, 0]],
    torso: [[0, 0], [0.2, 0], [0.3, -4], [0.41, 4], [0.52, -4], [0.6, 0], [0.7, -3], [0.78, 0], [1, 0]],
    head: [[0, 0], [0.25, 4], [0.36, -4], [0.47, 4], [0.58, -3], [0.7, -6], [0.82, -4], [1, 0]],
    armL: [[0, 0], [0.08, 30], [0.17, 20], [0.27, 120], [0.38, 25], [0.49, 120], [0.6, 40], [0.7, 150], [0.8, 15], [0.9, 15], [1, 0]],
    foreL: [[0, 0], [0.08, -10], [0.27, -25], [0.38, -60], [0.49, -25], [0.6, -40], [0.7, -10], [0.8, -127], [0.9, -127], [1, 0]],
    armR: [[0, 0], [0.08, -30], [0.17, -20], [0.27, -25], [0.38, -120], [0.49, -25], [0.6, -120], [0.7, -150], [0.8, -15], [0.9, -15], [1, 0]],
    foreR: [[0, 0], [0.08, 10], [0.27, 60], [0.38, 25], [0.49, 60], [0.6, 25], [0.7, 10], [0.8, 127], [0.9, 127], [1, 0]],
  };
  const BRIDE = {
    by: [[0, 0], [0.07, -7], [0.13, 2], [0.18, 0], [0.32, -2], [0.38, 0], [0.52, -2], [0.58, 0], [0.72, -3], [0.8, 6], [0.9, 6], [0.96, -1], [1, 0]],
    bx: [[0, 0], [0.6, 0], [0.7, 3], [0.88, 3], [1, 0]],
    body: [[0, 0], [0.18, 0], [0.29, -4], [0.4, 4], [0.51, -4], [0.62, 1], [0.72, -4], [0.88, -3], [1, 0]],
    torso: [[0, 0], [0.22, 0], [0.32, 3.5], [0.43, -3.5], [0.54, 3.5], [0.62, 0], [0.72, 3], [0.8, 0], [1, 0]],
    head: [[0, 0], [0.24, -5], [0.35, 6], [0.46, -6], [0.57, 6], [0.66, 0], [0.72, 7], [0.84, 5], [1, 0]],
    armL: [[0, 0], [0.09, 25], [0.18, 35], [0.29, 95], [0.4, 30], [0.51, 95], [0.62, 45], [0.72, 140], [0.82, 15], [0.92, 15], [1, 0]],
    foreL: [[0, 0], [0.09, -15], [0.29, -70], [0.4, -30], [0.51, -70], [0.62, -20], [0.72, -20], [0.82, -127], [0.92, -127], [1, 0]],
    armR: [[0, 0], [0.09, -25], [0.18, -35], [0.29, -30], [0.4, -95], [0.51, -30], [0.62, -95], [0.72, -140], [0.82, -15], [0.92, -15], [1, 0]],
    foreR: [[0, 0], [0.09, 15], [0.29, 30], [0.4, 70], [0.51, 30], [0.62, 70], [0.72, 20], [0.82, 127], [0.92, 127], [1, 0]],
  };

  // A track's value at a time: eased in and out between its steps, as a
  // hand on a string would move it - deliberate, settling on each step.
  const sample = (track, u) => {
    if (u <= track[0][0]) return track[0][1];
    for (let i = 1; i < track.length; i++) {
      const [t1, v1] = track[i];
      if (u <= t1) {
        const [t0, v0] = track[i - 1];
        const k = (u - t0) / (t1 - t0);
        return v0 + (v1 - v0) * (1 - Math.cos(Math.PI * k)) / 2;
      }
    }
    return track[track.length - 1][1];
  };

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const wrap = (u) => u - Math.floor(u);

  const KEYS = ['bx', 'by', 'body', 'bar', 'torso', 'head', 'armL', 'foreL', 'armR', 'foreR', 'skirt'];
  const rest = () => Object.fromEntries(KEYS.map((key) => [key, 0]));

  // A puppet's pose at u, 0 to 1, of a round. The skirt follows the torso
  // and the swing a beat late, the other way, as cloth does; the bar tips
  // with the swing, as the hand above it would.
  const dancePose = (track, u) => {
    const at = (key, du = 0) => swing * sample(track[key], wrap(u - du));
    const pose = rest();
    Object.keys(track).forEach((key) => {
      pose[key] = at(key);
    });
    pose.skirt = -0.6 * at('torso', 0.035) - 0.35 * at('body', 0.05);
    pose.bar = 0.45 * pose.body;
    return pose;
  };

  // --- transforms ---------------------------------------------------------
  // 2D matrices as SVG writes them, [a, b, c, d, e, f], to find where the
  // hands and head have gone.
  const mul = (m, n) => [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
  const rot = (deg, [cx, cy] = [0, 0]) => {
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
  };
  const shift = (x, y) => [1, 0, 0, 1, x, y];
  const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const n2 = (v) => Math.round(v * 100) / 100;
  const rotate = (deg, [x, y]) => `rotate(${n2(deg)} ${x} ${y})`;
  const path = (el, points) => el.setAttribute('d', points.map(([x, y], i) => `${i ? 'L' : 'M'}${n2(x)} ${n2(y)}`).join(''));

  // --- the puppets ---------------------------------------------------------
  // x: where the bar's centre hangs across the scene; inner: which end of
  // the bar the bridle ties to (1 its right, -1 its left); headTop: where
  // the head thread ties on.
  const puppet = (name, x, inner, headTop, track, delay) => {
    const part = (id) => $(`kp-${name}-${id}`);
    return {
      x,
      inner,
      headTop,
      track,
      delay,
      el: {
        bar: part('bar'),
        body: part('body'),
        skirt: part('skirt'),
        torso: part('torso'),
        head: part('head'),
        armL: part('arm-left'),
        armLFront: part('arm-left-front'),
        foreL: part('forearm-left'),
        armR: part('arm-right'),
        armRFront: part('arm-right-front'),
        foreR: part('forearm-right'),
        threadHead: part('thread-head'),
        threadL: part('thread-left'),
        threadR: part('thread-right'),
      },
      pose: rest(),
      vel: rest(),
      from: rest(), // the pose the dance began from
    };
  };
  const puppets = [puppet('bride', 96, 1, 55, BRIDE, PARTNER_DELAY_MS), puppet('groom', 264, -1, 52, GROOM, 0)];

  const drawPuppet = (p) => {
    const q = p.pose;
    const e = p.el;
    e.bar.setAttribute('transform', `rotate(${n2(q.bar)})`);
    e.body.setAttribute('transform', `translate(${n2(q.bx)} ${n2(q.by)}) rotate(${n2(q.body)})`);
    e.skirt.setAttribute('transform', rotate(q.skirt, PIVOT.skirt));
    e.torso.setAttribute('transform', rotate(q.torso, PIVOT.waist));
    e.head.setAttribute('transform', rotate(q.head, PIVOT.neck));
    // Each upper arm, and the forearm drawn in front of the body, turned
    // together about the shoulder.
    e.armL.setAttribute('transform', rotate(q.armL, PIVOT.shoulderL));
    e.armLFront.setAttribute('transform', rotate(q.armL, PIVOT.shoulderL));
    e.foreL.setAttribute('transform', rotate(q.foreL, PIVOT.elbowL));
    e.armR.setAttribute('transform', rotate(q.armR, PIVOT.shoulderR));
    e.armRFront.setAttribute('transform', rotate(q.armR, PIVOT.shoulderR));
    e.foreR.setAttribute('transform', rotate(q.foreR, PIVOT.elbowR));

    // The threads, from the bar to where the head and hands now are.
    const body = mul(shift(q.bx, q.by), rot(q.body));
    const torso = mul(body, rot(q.torso, PIVOT.waist));
    const foreL = mul(mul(torso, rot(q.armL, PIVOT.shoulderL)), rot(q.foreL, PIVOT.elbowL));
    const foreR = mul(mul(torso, rot(q.armR, PIVOT.shoulderR)), rot(q.foreR, PIVOT.elbowR));
    const head = mul(torso, rot(q.head, PIVOT.neck));
    const bar = rot(q.bar);
    path(e.threadHead, [apply(bar, ANCHOR.barHead), apply(head, [0, p.headTop])]);
    path(e.threadL, [apply(bar, ANCHOR.barL), apply(foreL, ANCHOR.handL)]);
    path(e.threadR, [apply(bar, ANCHOR.barR), apply(foreR, ANCHOR.handR)]);
  };

  // Where a bar's inner end is, in the scene.
  const innerEnd = (p) => {
    const [x, y] = apply(rot(p.pose.bar), [p.inner * FINIAL_X, 0]);
    return [p.x + x, BAR_Y + y];
  };

  // --- the string ------------------------------------------------------------
  const string = {
    bridle: $('kp-bridle'),
    cord: $('kp-cord'),
    knot: $('kp-knot'),
    tassel: $('kp-tassel'),
    rig: $('kp-tassel').parentNode,
    pull: [0, 0], // the tassel drawn from its hang
    held: null, // the pointer holding it, and where it took hold
    keyHeld: 0, // when a key began holding it
    at: null, // where the tassel is
    vel: [0, 0],
  };

  // Where a bar's outer end is (the groom's: its right end).
  const outerEnd = (p) => {
    const [x, y] = apply(rot(p.pose.bar), [-p.inner * FINIAL_X, 0]);
    return [p.x + x, BAR_Y + y];
  };

  // The knot hangs just out past the groom's bar's right end, so the cord
  // and tassel hang at the puppets' right, clear of them.
  const knotAt = () => {
    const c = outerEnd(puppets[1]);
    return [c[0] + KNOT_OUT, c[1] + KNOT_SAG];
  };

  // The bridle: between the bars' inner ends, sagging a little, then along
  // the groom's bar and down to the knot.
  const drawString = () => {
    const [a, b] = puppets.map(innerEnd);
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + KNOT_SAG * 0.6];
    const knot = knotAt();
    path(string.bridle, [a, mid, b, outerEnd(puppets[1]), knot]);
    path(string.cord, [knot, string.at]);
    string.knot.setAttribute('transform', `translate(${n2(knot[0])} ${n2(knot[1])})`);
    string.tassel.setAttribute(
      'transform',
      `translate(${n2(string.at[0])} ${n2(string.at[1])}) scale(${TASSEL_SCALE})`
    );
  };

  // --- state ---------------------------------------------------------------
  let state = 'idle';
  let danceStart = 0;
  let danced = false;
  let frame = 0;
  // The closing line, if the page has one (index.html no longer does).
  const closingText = closing ? closing.textContent : '';

  const setState = (next) => {
    state = next;
    scene.dataset.state = next;
  };

  const isHeld = () => Boolean(string.held || string.keyHeld);

  const startDance = (now) => {
    setState('dancing');
    danceStart = now;
    puppets.forEach((p) => {
      p.from = { ...p.pose };
    });
  };

  // Let go of a dance (or the cord eased back up): each part falls back
  // from where it is, going on as it was going.
  const stopDance = () => {
    setState(isHeld() ? 'dragging' : 'dropping');
  };

  const settled = () => {
    if (danced && !scene.classList.contains('is-done')) {
      if (closing) closing.textContent = closingText;
      scene.classList.add('is-done');
    }
    setState(danced ? 'resting' : 'idle');
  };

  // --- frames ----------------------------------------------------------------
  const tick = (now) => {
    frame = 0;
    let busy = false;

    // A held key draws the cord down, and keeps it there.
    if (string.keyHeld) {
      const k = clamp((now - string.keyHeld) / KEY_PULL_MS, 0, 1);
      string.pull = [0, PULL_MAX * 0.9 * (1 - (1 - k) * (1 - k))];
      if (k < 1) busy = true;
    }

    // The dance runs while the cord is held far enough down.
    const down = string.pull[1];
    if (state !== 'dancing' && isHeld() && down >= PULL_THRESHOLD) {
      startDance(now);
      danced = true;
    } else if (state === 'dancing' && (!isHeld() || down < PULL_RELEASE)) {
      stopDance();
    }

    const r = down / PULL_MAX;
    puppets.forEach((p) => {
      // The pull tips the bar's inner end down, and the puppet reaches
      // toward its partner with the arm on that side.
      const reach = rest();
      reach.bar = BAR_DIP * r * p.inner;
      reach.by = -4 * r;
      if (p.inner > 0) {
        reach.armR = -22 * r;
        reach.foreR = 10 * r;
      } else {
        reach.armL = 22 * r;
        reach.foreL = -10 * r;
      }

      if (state === 'dancing') {
        const t = now - danceStart;
        const target = dancePose(p.track, Math.max(0, t - p.delay) / DANCE_MS);
        target.bar += reach.bar;
        const k = clamp(t / BLEND_MS, 0, 1);
        KEYS.forEach((key) => {
          const next = p.from[key] + (target[key] - p.from[key]) * k;
          p.vel[key] = next - p.pose[key];
          p.pose[key] = next;
        });
        busy = true;
      } else {
        // Toward the pulled pose, or, let go, rest - a spring, so a falling
        // puppet overshoots a little and settles, as one on strings does.
        KEYS.forEach((key) => {
          p.vel[key] = p.vel[key] * DROP_DAMPING + (reach[key] - p.pose[key]) * DROP_STIFFNESS;
          p.pose[key] += p.vel[key];
          if (Math.abs(reach[key] - p.pose[key]) > 0.02 || Math.abs(p.vel[key]) > 0.02) busy = true;
        });
      }
      drawPuppet(p);
    });

    // The tassel: under the finger while held; otherwise drawn back to its
    // hang on its cord, bouncing a little and settling.
    const knot = knotAt();
    const home = [knot[0] + string.pull[0], knot[1] + TASSEL_DROP + string.pull[1]];
    if (!string.at || string.held) {
      string.at = home;
      string.vel = [0, 0];
      if (string.held) busy = true;
    } else {
      string.vel = string.vel.map((v, i) => v * TASSEL_DAMPING + (home[i] - string.at[i]) * TASSEL_SPRING);
      string.at = string.at.map((v, i) => v + string.vel[i]);
      if (Math.hypot(home[0] - string.at[0], home[1] - string.at[1]) > 0.05 || Math.hypot(...string.vel) > 0.05) {
        busy = true;
      }
    }
    drawString();

    if (busy) {
      frame = window.requestAnimationFrame(tick);
    } else if (!isHeld() && state !== 'idle' && state !== 'resting') {
      settled();
    }
  };

  const wake = () => {
    if (!frame) frame = window.requestAnimationFrame(tick);
  };

  // --- pulling -----------------------------------------------------------------
  // A pointer's position in the scene's own coordinates, the rig's sway and all.
  const local = (e) => {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = string.rig.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  };

  const letGo = () => {
    string.held = null;
    string.keyHeld = 0;
    string.pull = [0, 0];
    handle.classList.remove('is-held');
    wake();
  };

  handle.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    const at = local(e);
    string.held = { id: e.pointerId, x: at.x, y: at.y };
    string.keyHeld = 0;
    if (handle.setPointerCapture) handle.setPointerCapture(e.pointerId);
    handle.classList.add('is-held');
    if (state !== 'dancing') setState('dragging');
    wake();
  });

  handle.addEventListener('pointermove', (e) => {
    if (!string.held || e.pointerId !== string.held.id) return;
    const at = local(e);
    string.pull = [
      clamp((at.x - string.held.x) * 0.5, -PULL_SIDEWAYS, PULL_SIDEWAYS),
      clamp(at.y - string.held.y, 0, PULL_MAX),
    ];
    wake();
  });

  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => {
    handle.addEventListener(type, (e) => {
      if (string.held && e.pointerId === string.held.id) letGo();
    });
  });

  // The keyboard: Enter or Space, held, holds the cord down; let up, lets
  // it go. (Their default - a click - is stopped; there is nothing to click.)
  const isPullKey = (e) => e.key === 'Enter' || e.key === ' ';
  handle.addEventListener('keydown', (e) => {
    if (!isPullKey(e)) return;
    e.preventDefault();
    if (e.repeat || string.held || string.keyHeld) return;
    string.keyHeld = performance.now();
    if (state !== 'dancing') setState('dragging');
    wake();
  });
  handle.addEventListener('keyup', (e) => {
    if (!isPullKey(e)) return;
    e.preventDefault();
    if (string.keyHeld) letGo();
  });
  handle.addEventListener('blur', () => {
    if (string.keyHeld) letGo();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && isHeld()) letGo();
  });

  // --- the stage, the page's width -------------------------------------------
  // The scene is drawn 408 x 400 from (-24, -10); its box is as wide as the
  // page and as tall as the drawing at most 620px wide (styles.css). The
  // view box widens by ext either side to match, so the puppets keep their
  // size, in the middle; what runs from side to side is widened with it
  // (.kp-stretch: a rect's x and width; a path's data-d, L(n) n - ext and
  // R(n) n + ext), the pillars and the curtain's tails go out to the sides,
  // and swags and rosettes are hung all the way across.
  const NS = 'http://www.w3.org/2000/svg';
  const stretch = Array.from(svg.querySelectorAll('.kp-stretch')).map((el) => ({
    el,
    x: Number(el.getAttribute('x')),
    w: Number(el.getAttribute('width')),
    d: el.getAttribute('data-d'),
  }));
  const sides = Array.from(svg.querySelectorAll('.kp-side-left, .kp-side-right'));
  const swags = $('kp-swags');
  const rosettes = $('kp-rosettes');
  let ext = -1;
  const fitStage = () => {
    const box = svg.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const e = Math.max(0, Math.round((400 * box.width / box.height - 408) / 2));
    if (e === ext) return;
    ext = e;
    svg.setAttribute('viewBox', `${-24 - e} -10 ${408 + 2 * e} 400`);
    svg.style.setProperty('--kp-ext', e + 'px');
    // The handle over the tassel, where it hangs at rest - across the
    // widened view box.
    const tasselX = knotAt()[0];
    handle.style.left = `${((tasselX + 24 + e) / (408 + 2 * e)) * 100}%`;
    stretch.forEach((s) => {
      if (s.d) {
        s.el.setAttribute('d', s.d.replace(/L\((-?[\d.]+)\)/g, (_, n) => +n - e).replace(/R\((-?[\d.]+)\)/g, (_, n) => +n + e));
      } else {
        s.el.setAttribute('x', s.x - e);
        s.el.setAttribute('width', s.w + 2 * e);
      }
    });
    sides.forEach((el) => {
      el.setAttribute('transform', el.classList.contains('kp-side-left') ? `translate(${-e} 0)` : `matrix(-1 0 0 1 ${360 + e} 0)`);
    });
    // Swags 102 wide, meeting at 78 + 102k, hung from the left edge to
    // the right; a rosette where each two meet.
    const from = Math.floor((-24 - e - -24) / 102);
    const to = Math.ceil((384 + e - -24) / 102);
    swags.replaceChildren();
    rosettes.replaceChildren();
    for (let k = from; k < to; k++) {
      const use = document.createElementNS(NS, 'use');
      use.setAttribute('href', '#kp-swag');
      use.setAttribute('transform', `translate(${-24 + 102 * k} 3)`);
      swags.appendChild(use);
      if (k > from) {
        const r = document.createElementNS(NS, 'use');
        r.setAttribute('href', '#kp-rosette');
        r.setAttribute('transform', `translate(${-24 + 102 * k} 4)`);
        rosettes.appendChild(r);
      }
    }
  };
  fitStage();
  if ('ResizeObserver' in window) new ResizeObserver(fitStage).observe(svg);
  else window.addEventListener('resize', fitStage);

  // --- set up -----------------------------------------------------------------
  // Armed: the hint shows, and the closing line waits for the first dance
  // (it is emptied so that, refilled, it is read out).
  if (closing) closing.textContent = '';
  scene.classList.add('is-armed');
  // The looping hints run only while the stage is near the screen.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => scene.classList.toggle('is-near', en.isIntersecting), {
      rootMargin: '200px 0px',
    }).observe(scene);
  } else scene.classList.add('is-near');
  setState('idle');
  puppets.forEach(drawPuppet);
  string.at = [knotAt()[0], knotAt()[1] + TASSEL_DROP];
  drawString();
})();
