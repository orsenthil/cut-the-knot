"use strict";

/*
 * Seven Circles Theorem, from Alexander Bogomolny's applet SevenCirclesTheorem.
 *
 * A circle C has centre O and passes through B. Six more points are the centres
 * of circles 1 to 6. The radius of each is |R - d|, where R is the radius of C
 * and d the distance from O, so every one of them always touches C: from inside
 * if its centre is inside C, from outside if not. Its touching point A is on the
 * ray from O through its centre. Two neighbours "touch" when the distance of
 * their centres is within 2 units of the sum of their radii; when all six pairs
 * (6 and 1 included) touch, the applet calls the picture finished. The three
 * lines join opposite touching points: A1A4, A2A5, A3A6.
 *
 * Key idea: if circles of radii p and q, on the same side of C, touch each
 * other, then |ApAq|^2 = 4 R^2 f(p) f(q) with f(x) = x / (R - x) inside and
 * x / (R + x) outside. So in a closed loop the alternate chords always have
 * equal products. That gives concurrency only for the right cyclic order: count
 * the anticlockwise steps from each A to the next; their sum is m full turns,
 * and the three lines meet exactly when m is odd.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, SevenCirclesTheoremCore.
 */
const SevenCirclesTheoremCore = (() => {
  const WIDTH = 500;
  const HEIGHT = 470;
  /** The applet's starting radius of C: a third of the shorter side. */
  const BASE_R = Math.min(Math.floor(WIDTH / 3), Math.floor(HEIGHT / 3));
  const OUTSIDE_R = 70;
  /** CheckFinished: neighbours touch when |distance - (r1 + r2)| < 2. */
  const TOUCH = 2;
  /** The drawn mark through a touching point runs from this share of each radius. */
  const TICK = 0.75;
  /** The lines "meet" for the status line when their little triangle is this small. */
  const MEET = 6;
  const TAU = 2 * Math.PI;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mod = (a) => ((a % TAU) + TAU) % TAU;
  const copy = (p) => ({ x: p.x, y: p.y });

  /** The applet's PointIsEligible rectangle; the page clamps instead of ignoring. */
  function clampPoint(p) {
    return { x: clamp(p.x, 3, WIDTH - 1), y: clamp(p.y, 1, HEIGHT - 3) };
  }

  /** The point at distance d from a towards b, or null when a and b coincide. */
  function extend(a, b, d) {
    const len = dist(a, b);
    if (len === 0) return null;
    const k = d / len;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }

  /**
   * Where the lines ab and cd cross. As in the applet's GeoSDoub.Intersect,
   * there is no answer when the cross product of the two directions is below 1.
   */
  function intersect(a, b, c, d) {
    if (!a || !b || !c || !d) return null;
    const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - c.x, vy = d.y - c.y;
    const cross = ux * vy - uy * vx;
    if (Math.abs(cross) < 1) return null;
    const t = ((c.x - a.x) * vy - (c.y - a.y) * vx) / cross;
    return { x: a.x + ux * t, y: a.y + uy * t };
  }

  /** The applet's init: C in the middle, six random centres inside it. */
  function start(random) {
    const rnd = random || Math.random;
    const o = { x: WIDTH / 2, y: HEIGHT / 2 };
    const c = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i + (Math.PI / 20) * rnd();
      const d = BASE_R / 2 + (BASE_R / 3) * rnd();
      c.push({ x: o.x + d * Math.cos(angle), y: o.y + d * Math.sin(angle) });
    }
    return { o, b: { x: o.x - BASE_R, y: o.y }, c };
  }

  /** Everything the applet computes from the eight points. */
  function geometry(state) {
    const o = state.o;
    const R = dist(o, state.b);
    const circles = state.c.map((p) => {
      const d = dist(p, o);
      return { center: p, radius: Math.abs(R - d), inside: d < R, a: extend(o, p, R) };
    });
    const pairs = circles.map((one, i) => {
      const two = circles[(i + 1) % 6];
      const gap = dist(one.center, two.center) - (one.radius + two.radius);
      if (!(Math.abs(gap) < TOUCH)) return { gap, touch: false, point: null, mark: null };
      const point = extend(one.center, two.center, one.radius) || copy(one.center);
      const from = extend(one.center, two.center, one.radius * TICK) || copy(one.center);
      const to = extend(two.center, one.center, two.radius * TICK) || copy(two.center);
      return { gap, touch: true, point, mark: [from, to] };
    });
    const a = circles.map((k) => k.a);
    const x = [
      intersect(a[0], a[3], a[1], a[4]),
      intersect(a[0], a[3], a[2], a[5]),
      intersect(a[1], a[4], a[2], a[5]),
    ];
    let q = null;
    let spread = null;
    if (x[0] && x[1] && x[2]) {
      q = { x: (x[0].x + x[1].x + x[2].x) / 3, y: (x[0].y + x[1].y + x[2].y) / 3 };
      spread = Math.max(dist(x[0], x[1]), dist(x[1], x[2]), dist(x[2], x[0]));
    }
    const touching = pairs.filter((p) => p.touch).length;
    return { R, circles, pairs, a, q, spread, touching, finished: touching === 6 };
  }

  /** 1 when all six circles are inside C, -1 when all are outside, 0 when mixed. */
  function side(g) {
    const n = g.circles.filter((k) => k.inside).length;
    return n === 6 ? 1 : n === 0 ? -1 : 0;
  }

  /** Full turns made by going anticlockwise (on screen: one fixed way) from each A to the next. */
  function turns(g, o) {
    if (g.a.some((p) => !p)) return null;
    const angle = g.a.map((p) => Math.atan2(p.y - o.y, p.x - o.x));
    let sum = 0;
    for (let i = 0; i < 6; i++) sum += mod(angle[(i + 1) % 6] - angle[i]);
    return Math.round(sum / TAU);
  }

  /* ------------------------------------------------ building closed loops */

  const f = (r, R, inside) => r / (inside ? R - r : R + r);

  /** The angle at O between the centres of two touching circles on one side of C. */
  function step(p, q, R, inside) {
    return 2 * Math.asin(Math.sqrt(Math.min(1, f(p, R, inside) * f(q, R, inside))));
  }

  /**
   * Six circles with radii in the proportions `ratios`, each touching the next,
   * going `m` times round C. Null when circles of those proportions cannot.
   */
  function loop(o, R, ratios, angle0, inside, m) {
    let top = 1;
    if (inside) {
      // Two touching circles inside C have radii adding up to at most R.
      let widest = 0;
      for (let i = 0; i < 6; i++) widest = Math.max(widest, ratios[i] + ratios[(i + 1) % 6]);
      top = R / widest;
    }
    const total = (k) => {
      let sum = 0;
      for (let i = 0; i < 6; i++) sum += step(k * ratios[i], k * ratios[(i + 1) % 6], R, inside);
      return sum;
    };
    if (!inside) while (total(top) < m * TAU && top < 1e7) top *= 2;
    if (total(top) < m * TAU) return null;
    let lo = 0, hi = top;
    for (let n = 0; n < 100; n++) {
      const mid = (lo + hi) / 2;
      if (total(mid) < m * TAU) lo = mid; else hi = mid;
    }
    const centres = [];
    let angle = angle0;
    for (let i = 0; i < 6; i++) {
      const r = lo * ratios[i];
      const d = inside ? R - r : R + r;
      centres.push({ x: o.x + d * Math.cos(angle), y: o.y + d * Math.sin(angle) });
      angle += step(r, lo * ratios[(i + 1) % 6], R, inside);
    }
    return centres;
  }

  const onBoard = (p) => {
    const q = clampPoint(p);
    return q.x === p.x && q.y === p.y;
  };

  const fitsBoard = (p, r) => p.x - r >= 0 && p.x + r <= WIDTH && p.y - r >= 0 && p.y + r <= HEIGHT;

  /** A tidy closed loop made from the sizes now on the board (a site addition). */
  function close(state, kind) {
    const g = geometry(state);
    const mean = g.circles.reduce((s, k) => s + k.radius, 0) / 6 || 1;
    const ratios = g.circles.map((k) => clamp(k.radius / mean, 0.6, 1.5));
    const first = state.c[0];
    const angle0 = Math.atan2(first.y - state.o.y, first.x - state.o.x);
    const middle = { x: WIDTH / 2, y: HEIGHT / 2 };
    if (kind === "outside") {
      for (let R = OUTSIDE_R; R > 5; R *= 0.9) {
        const c = loop(middle, R, ratios, angle0, false, 1);
        if (c && c.every((p) => fitsBoard(p, dist(p, middle) - R))) return { o: middle, b: { x: middle.x - R, y: middle.y }, c };
      }
      return null;
    }
    const o = state.o, R = g.R;
    const fits = R >= 60 && fitsBoard(o, R);
    const centre = fits ? copy(o) : middle;
    const radius = fits ? R : BASE_R;
    const c = loop(centre, radius, ratios, angle0, true, 1);
    return c && { o: centre, b: fits ? copy(state.b) : { x: middle.x - BASE_R, y: middle.y }, c };
  }

  /**
   * The two circles that touch C, circle 5 and circle 1, on the same side of C
   * as those two. Each is {center, radius}, or null when that touching point on
   * C belongs to no circle on that side (outside C: a line, or a circle round C).
   * The whole answer is null when circles 1 and 5 are on different sides, one of
   * them has no size, or they touch C at the same point.
   */
  function sixth(state) {
    const g = geometry(state);
    const one = g.circles[0], five = g.circles[4], o = state.o, R = g.R;
    if (!one.a || !five.a || one.inside !== five.inside) return null;
    if (!(one.radius > 1e-9) || !(five.radius > 1e-9)) return null;
    if (dist(one.a, five.a) < 1e-6) return null;
    const inside = one.inside;
    const f1 = f(one.radius, R, inside), f5 = f(five.radius, R, inside);
    const a = Math.atan2(one.a.y - o.y, one.a.x - o.x) / 2;
    const b = Math.atan2(five.a.y - o.y, five.a.x - o.x) / 2;
    const k = Math.sqrt(f1 / f5);
    // |A6 A1| / |A6 A5| = k: two points of C, one on each arc between A5 and A1.
    return [1, -1].map((s) => {
      const t = 2 * Math.atan2(Math.sin(a) - s * k * Math.sin(b), Math.cos(a) - s * k * Math.cos(b));
      const half = Math.sin(t / 2 - a);
      const f6 = (half * half) / f1;
      if (!inside && !(f6 < 1 - 1e-9)) return null;
      const r = inside ? (R * f6) / (1 + f6) : (R * f6) / (1 - f6);
      const d = inside ? R - r : R + r;
      return { center: { x: o.x + d * Math.cos(t), y: o.y + d * Math.sin(t) }, radius: r };
    });
  }

  /** Do circles 1 to 5 form a chain, each touching the one before? */
  function chainOfFive(g) {
    return g.pairs.slice(0, 4).every((p) => p.touch);
  }

  /**
   * Moves circle 6 to a circle that touches circles 5 and 1: the other one if it
   * is already on one, otherwise the one whose lines meet. {state} or {error}.
   */
  function swap(state) {
    const g = geometry(state);
    if (!chainOfFive(g)) return { error: "First make circles 1 to 5 a chain, each touching the next. A Close button does that." };
    const sols = sixth(state);
    if (!sols) return { error: "Circles 1 and 5 must be on the same side of C and touch it at different points." };
    const withSix = (s) => ({ o: copy(state.o), b: copy(state.b), c: state.c.map((p, i) => copy(i === 5 ? s.center : p)) });
    const here = sols.findIndex((s) => s && dist(s.center, state.c[5]) < 3);
    let pick;
    if (here >= 0) pick = sols[1 - here];
    else {
      pick = sols.find((s) => {
        if (!s) return false;
        const next = withSix(s);
        const m = turns(geometry(next), next.o);
        return m !== null && m % 2 === 1;
      }) || null;
    }
    if (!pick) return { error: "There is no second circle outside C here: the other answer is a straight line or a circle around C." };
    if (!onBoard(pick.center)) return { error: "The other circle 6 is too big: its centre would be off the board." };
    return { state: withSix(pick) };
  }

  /**
   * The position after a move, or null if it changes nothing or cannot be made.
   * m: {type: "point", name: "O" | "B" | 0..5, point}, {type: "close", kind:
   * "inside" | "outside"} or {type: "swap"}.
   */
  function move(state, m) {
    if (!m) return null;
    if (m.type === "point") {
      if (!m.point || !Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
      const p = clampPoint(m.point);
      const next = { o: copy(state.o), b: copy(state.b), c: state.c.map(copy) };
      if (m.name === "O") next.o = p;
      else if (m.name === "B") next.b = p;
      else if (Number.isInteger(m.name) && m.name >= 0 && m.name < 6) next.c[m.name] = p;
      else return null;
      return next;
    }
    if (m.type === "close") {
      return m.kind === "inside" || m.kind === "outside" ? close(state, m.kind) : null;
    }
    if (m.type === "swap") return swap(state).state || null;
    return null;
  }

  /** "done" once all six neighbouring pairs touch. */
  function result(state) {
    return geometry(state).finished ? "done" : null;
  }

  /** What the picture shows, in words. The applet shows no text of its own. */
  function describe(state) {
    const g = geometry(state);
    if (g.R < 1) return "Circle C has shrunk to nothing. Drag B away from O.";
    const lost = g.a.findIndex((p) => !p);
    if (lost >= 0) return "The centre of circle " + (lost + 1) + " is on O, so it has no single touching point on C.";
    if (!g.finished) {
      const open = g.pairs.map((p, i) => (p.touch ? null : (i + 1) + " and " + ((i + 1) % 6 + 1))).filter(Boolean);
      return g.touching + " of 6 neighbouring pairs touch. Still apart or overlapping: " + open.join(", ") + ".";
    }
    const head = "The loop is closed: all 6 neighbouring pairs touch. ";
    const s = side(g);
    const m = turns(g, state.o);
    const where = s === 1 ? "All six circles are inside C." : s === -1 ? "All six circles are outside C."
      : "Some circles are inside C and some outside.";
    if (g.spread === null) return head + where + " Two of the three lines are parallel or too short to cross.";
    if (g.spread <= MEET) return head + where + " The three lines meet in one point.";
    const miss = " The three lines do NOT meet in one point: " + (g.spread > WIDTH
      ? "they cross in pairs far apart, partly off the drawing."
      : "they leave a triangle " + Math.round(g.spread) + " units wide.");
    if (s !== 0 && m % 2 === 0) {
      return head + where + miss + " The touching points take " + m + " turns round C, an even number" +
        (chainOfFive(g) ? "; try the other circle 6." : ".");
    }
    if (s !== 0) return head + where + miss + " The circles only nearly touch; a Close button makes them exact.";
    return head + where + miss;
  }

  return {
    WIDTH, HEIGHT, BASE_R, OUTSIDE_R, TOUCH, TICK, MEET,
    start, clampPoint, extend, intersect, geometry, side, turns, loop, sixth,
    chainOfFive, swap, move, result, describe,
  };
})();
