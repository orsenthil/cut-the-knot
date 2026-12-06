"use strict";

/*
 * Steiner's Porism, from Alexander Bogomolny's applet SteinerPorism.
 *
 * Two circles with a common centre C bound a ring that is filled by a closed
 * chain of N equal circles, each touching both rims and its two neighbours.
 * A second circle, centred at O and passing through R, is a mirror for
 * inversion: the ring and the chain are reflected in it, and the reflection is
 * a closed chain between two circles that no longer share a centre.
 *
 * The one idea: inversion sends circles to circles (or to straight lines, when
 * they pass through O) and keeps them touching. So the chain in the picture
 * stays closed, however the turning angle is chosen.
 *
 * With s = sin(pi/N) and outer radius a = |CA|, a chain circle has radius
 * a*s/(1+s) and the inner rim has radius a - twice that.
 *
 * The applet drags all four points O, R, C, A along one horizontal line.
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, SteinerPorismCore. The position is plain
 * data; functions take a position and return a new one.
 */
const SteinerPorismCore = (() => {
  const VIEW = { width: 600, height: 450 };   // the applet's size on its page
  const AXIS = VIEW.height / 2;
  const EDGE = 12;                             // handles stay this far inside
  const MIN_N = 3, MAX_N = 40, START_N = 5;    // CTKNumberCanvas range, param N
  const FRAMES = 60;                           // one full turn of the chain
  const FRAME_MS = 100;
  const NAMES = ["O", "R", "C", "A"];

  // An image circle bigger than this is drawn as a straight line: across the
  // board the two differ by less than half a unit.
  const LINE_RADIUS = 1e6;
  const TOUCH = 1e-6;                          // "exactly on", in board units
  const NEARLY = 3000;                         // an arc that looks straight

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  function start() {
    const w2 = VIEW.width / 2;
    const at = (x) => ({ x, y: AXIS });
    return {
      O: at(w2 / 5), R: at((6 * w2) / 5),
      C: at((23 * w2) / 24), A: at((9 * w2) / 8),
      n: START_N, frame: 0, angle: 0, animate: false,
      explored: false, moves: 0,
    };
  }

  const touched = (s, changes) =>
    Object.assign({}, s, changes, { explored: true, moves: s.moves + 1 });

  /** Move one of the four points. Only the horizontal coordinate can change. */
  function withPoint(s, name, p) {
    if (NAMES.indexOf(name) < 0 || !p || !Number.isFinite(p.x)) return s;
    const x = clamp(p.x, EDGE, VIEW.width - EDGE);
    if (x === s[name].x) return s;
    return touched(s, { [name]: { x, y: AXIS } });
  }

  /** Choose the number of circles in the chain, 3 to 40. */
  function withCount(s, n) {
    if (!Number.isFinite(n)) return s;
    const m = clamp(Math.round(n), MIN_N, MAX_N);
    if (m === s.n) return s;
    return touched(s, { n: m });
  }

  function withAnimate(s, on) {
    if (!!on === s.animate) return s;
    return touched(s, { animate: !!on });
  }

  /** One frame of the applet's thread: a sixtieth of a turn. */
  function tick(s) {
    if (!s.animate) return s;
    const frame = (s.frame + 1) % FRAMES;
    return Object.assign({}, s, { frame, angle: (2 * Math.PI * frame) / FRAMES });
  }

  /** The radius of each of the n chain circles in a ring of outer radius a. */
  function chainRadius(a, n) {
    const q = Math.sin(Math.PI / n);
    return (a * q) / (1 + q);
  }

  /** The concentric picture: outer rim, inner rim and the chain. */
  function ring(s) {
    const a = dist(s.C, s.A);
    const rn = chainRadius(a, s.n);
    const chain = [];
    for (let i = 0; i < s.n; i++) {
      const t = (2 * Math.PI * i) / s.n + s.angle;
      chain.push({
        x: s.C.x + (a - rn) * Math.cos(t),
        y: s.C.y + (a - rn) * Math.sin(t),
        r: rn,
      });
    }
    return {
      outer: { x: s.C.x, y: s.C.y, r: a },
      inner: { x: s.C.x, y: s.C.y, r: a - 2 * rn },
      chain,
    };
  }

  /**
   * The inverse of circle c = {x, y, r} in the circle m = {x, y, r}:
   * {kind: "circle", x, y, r}, or {kind: "line", x, y, nx, ny} (a point on the
   * line and its unit normal) when c passes through the mirror's centre, or
   * null when the mirror has no size.
   */
  function invert(m, c) {
    if (!(m.r > TOUCH)) return null;
    const dx = c.x - m.x, dy = c.y - m.y, d = Math.hypot(dx, dy);
    const power = d * d - c.r * c.r;
    const k = (m.r * m.r) / power;
    const radius = c.r * Math.abs(k);
    const through = c.r > TOUCH && Math.abs(d - c.r) <= TOUCH;
    if (through || radius > LINE_RADIUS) {
      const ux = d > 0 ? dx / d : 1, uy = d > 0 ? dy / d : 0;
      // The point of c farthest from the centre goes to the nearest one.
      const near = (m.r * m.r) / (d + c.r);
      return { kind: "line", x: m.x + ux * near, y: m.y + uy * near, nx: ux, ny: uy };
    }
    if (power === 0) return null;              // a point sitting on the centre
    return { kind: "circle", x: m.x + dx * k, y: m.y + dy * k, r: radius };
  }

  /** Where the centre O sits relative to the two rims. */
  function place(s, a, inner) {
    if (!(a > TOUCH)) return "flat";
    if (!(dist(s.O, s.R) > TOUCH)) return "nomirror";
    const d = dist(s.O, s.C);
    if (Math.abs(d - a) <= TOUCH) return "onOuter";
    if (Math.abs(d - inner) <= TOUCH) return "onInner";
    if (d <= TOUCH) return "centred";
    if (d < inner) return "inside";
    if (d < a) return "ring";
    return "outside";
  }

  /** Everything the page draws and says. */
  function compute(s) {
    const g = ring(s);
    const mirror = { x: s.O.x, y: s.O.y, r: dist(s.O, s.R) };
    const flat = !(g.outer.r > TOUCH);
    const image = (c) => (flat ? null : invert(mirror, c));
    const images = {
      outer: image(g.outer),
      inner: image(g.inner),
      chain: g.chain.map(image),
    };
    const holds = [], on = [];
    if (!flat && mirror.r > TOUCH) {
      g.chain.forEach((c, i) => {
        const gap = dist(s.O, c) - c.r;
        if (Math.abs(gap) <= TOUCH) on.push(i);
        else if (gap < 0) holds.push(i);
      });
    }
    const huge = (v) => !!v && v.kind === "circle" && v.r > NEARLY;
    return {
      mirror, outer: g.outer, inner: g.inner, chain: g.chain, images,
      place: place(s, g.outer.r, g.inner.r),
      holds, on,
      nearly: huge(images.outer) || huge(images.inner),
    };
  }

  /** The status line, in words. */
  function describe(s, d) {
    if (d.place === "flat") {
      return "A sits on C, so the ring has shrunk to a point and there is no chain. Drag A away from C.";
    }
    if (d.place === "nomirror") {
      return "R sits on O, so the dashed circle has no size and nothing can be reflected in it. Drag R away from O.";
    }
    const n = s.n;
    const chain = `A closed chain of ${n} circles`;
    let text;
    if (d.place === "centred") {
      text = `O is at C: the reflected rims still share a centre. ${chain} fits between them.`;
    } else if (d.place === "onOuter" || d.place === "onInner") {
      text = `O is on the ${d.place === "onOuter" ? "outer" : "inner"} rim, so that rim reflects into a straight line. ${chain} still runs between the line and the other rim.`;
    } else if (d.place === "ring") {
      text = `O is inside the ring: the two reflected rims lie side by side, each outside the other. ${chain} touches both.`;
    } else {
      text = `O is ${d.place === "inside" ? "inside the inner rim" : "outside the ring"}: one reflected rim is inside the other, with different centres. ${chain} fits between them.`;
    }
    if (d.nearly) text += " O is very close to a rim, so one reflection is a huge arc that only looks straight.";
    if (s.animate) return text + " The chain is turning.";
    if (d.on.length > 1) text += " O is where two chain circles touch, so both reflect into straight lines.";
    else if (d.on.length) text += " O is on a chain circle, so that circle reflects into a straight line.";
    else if (d.holds.length) text += " One chain circle surrounds O, so its reflection is turned inside out and surrounds the others.";
    return text;
  }

  const countWord = (n) => (n === 1 ? "circle" : "circles");

  return {
    VIEW, AXIS, EDGE, MIN_N, MAX_N, START_N, FRAMES, FRAME_MS, NAMES,
    LINE_RADIUS, TOUCH, NEARLY,
    clamp, dist, start, withPoint, withCount, withAnimate, tick,
    chainRadius, ring, invert, compute, describe, countWord,
  };
})();
