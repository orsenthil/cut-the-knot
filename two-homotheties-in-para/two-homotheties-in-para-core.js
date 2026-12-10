"use strict";

/*
 * Two Homotheties in a Parallelogram, from Alexander Bogomolny's applet
 * TwoHomothetiesInPara.
 *
 * In a parallelogram ABCD, M lies on the diagonal BD. Through M draw the
 * parallels to the sides: the one parallel to AB meets AD at N, and the one
 * parallel to BC (that is, to AD) meets CD at P. The little parallelogram
 * NMPD in the D corner is homothetic to ABCD at D. Sliding it by the vector
 * A - N puts it at A as ATUS; that copy is homothetic to ABCD at A, so its
 * far corner U lies on the other diagonal AC. (Euclid VI.24 and VI.26.)
 *
 * This core is that construction only: no document, no window, no storage.
 * It defines one global, TwoHomothetiesInParaCore, so the page loads it with
 * a plain script and porting/check-two-homotheties-in-para.mjs loads it in
 * Node. Positions are plain data.
 *
 * Faithful details kept from the applet:
 *   - the opening picture on a 450 by 400 board: A(90,320), B(270,320),
 *     C(360,80), D(180,80), and M at 0.6 of the way from B to D;
 *   - corners slide only sideways (their y never changes) and the opposite
 *     corner follows so the top and bottom sides stay equal;
 *   - M is projected onto the line BD, so it can be dragged past B or D;
 *     then the little parallelogram is hidden and cannot slide;
 *   - intersections use GeoSDoub.Intersect, which answers NaN when the
 *     lines are (nearly) parallel, and GetParallelTo, p + 100*(a - b);
 *   - the slide advances in |A.y - N.y|/2 equal steps, as the applet's
 *     animation thread does. When that count is 0 (M at B) the slide lands
 *     at once instead of dividing by zero.
 */

const TwoHomothetiesInParaCore = (() => {
  const WIDTH = 450;
  const HEIGHT = 400;
  const EDGE = 12;      // keep draggable points inside the frame
  const MIN_SIDE = 40;  // shortest allowed bottom side

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copy = (p) => ({ x: p.x, y: p.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const scale = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const cross2 = (a, b) => a.x * b.y - a.y * b.x;
  const at = (a, b, t) => ({ x: (1 - t) * a.x + t * b.x, y: (1 - t) * a.y + t * b.y });

  /* GeoSDoub.GetParallelTo(p, a, b): a point 100 steps from p towards a
     away from b, so the line p->result runs parallel to a-b. */
  const parallelPoint = (p, a, b) => add(p, scale(sub(a, b), 100));

  /* GeoSDoub.Intersect, with its |determinant| < 1 guard returning NaN. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const d = a1 * b2 - a2 * b1;
    if (Math.abs(d) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / d, y: (c1 * a2 - c2 * a1) / d };
  }

  /* InsideTest.IsInside(p, a, b): true when p lies between a and b. */
  function inside(p, a, b) {
    return (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
  }

  /* The fraction of the way from a to b where p projects onto line ab.
     Not clamped: 0 at a, 1 at b, outside [0, 1] past either end. */
  function coefOnLine(p, a, b) {
    const len2 = sqDist(a, b);
    if (!(len2 > 0)) return NaN;
    return (((p.x - a.x) * (b.x - a.x)) + ((p.y - a.y) * (b.y - a.y))) / len2;
  }

  function signedArea(pts) {
    let sum = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      sum += p.x * q.y - q.x * p.y;
    }
    return sum / 2;
  }
  const areaOf = (pts) => Math.abs(signedArea(pts));

  const finitePt = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** The opening picture. `coef` is the fraction from B to D along BD. */
  function start(options) {
    const o = options || {};
    return {
      A: { x: 90, y: 320 },
      B: { x: 270, y: 320 },
      C: { x: 360, y: 80 },
      D: { x: 180, y: 80 },
      coef: Number.isFinite(Number(o.coef)) && o.coef !== undefined && o.coef !== null && o.coef !== ""
        ? Number(o.coef) : 0.6,
      showNames: o.showNames === undefined ? false : !!o.showNames,
      slide: null,
      explored: false,
    };
  }

  /** Back to the opening picture; the Names choice is kept. */
  function reset(s) {
    return start({ showNames: s ? s.showNames : false });
  }

  function setOption(s, key, value) {
    if (key !== "showNames") return s;
    return Object.assign({}, s, { showNames: !!value, explored: true });
  }

  /* Dragging one corner sideways keeps the parallelogram: the corner
     opposite the dragged edge follows in x (UpgradePoints). The dragged x
     is clamped so every corner stays on the board and the bottom side
     stays at least MIN_SIDE long. Any drag clears a slide, as pressing
     the canvas does in the applet. */
  function movePoint(s, name, p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return s;
    const width = s.B.x - s.A.x;
    if (name === "M") {
      const coef = coefOnLine(p, s.B, s.D);
      if (!Number.isFinite(coef)) return s;
      return Object.assign({}, s, { coef, slide: null, explored: true });
    }
    if (name !== "A" && name !== "B" && name !== "C" && name !== "D") return s;
    if (!(width > 0)) return s;
    const lo = EDGE, hi = WIDTH - EDGE;
    let xLo, xHi;
    if (name === "A") {
      /* D.x = C.x - (B.x - A.x) must stay on the board; A.x before B.x. */
      xLo = Math.max(lo, lo - s.C.x + s.B.x);
      xHi = Math.min(hi, s.B.x - MIN_SIDE, hi - s.C.x + s.B.x);
    } else if (name === "B") {
      /* C.x = D.x + (B.x - A.x) must stay on the board; A.x before B.x. */
      xLo = Math.max(lo, s.A.x + MIN_SIDE, lo - s.D.x + s.A.x);
      xHi = Math.min(hi, hi - s.D.x + s.A.x);
    } else if (name === "C") {
      /* D.x = C.x - (B.x - A.x). */
      xLo = Math.max(lo, lo + width);
      xHi = Math.min(hi, hi + width);
    } else {
      /* C.x = D.x + (B.x - A.x). */
      xLo = Math.max(lo, lo - width);
      xHi = Math.min(hi, hi - width);
    }
    if (!(xLo <= xHi)) return s;
    const x = clamp(p.x, xLo, xHi);
    let A = s.A, B = s.B, C = s.C, D = s.D;
    if (name === "A") {
      A = { x, y: s.A.y };
      D = { x: s.C.x - (s.B.x - x), y: s.D.y };
    } else if (name === "B") {
      B = { x, y: s.B.y };
      C = { x: s.D.x + (x - s.A.x), y: s.C.y };
    } else if (name === "C") {
      C = { x, y: s.C.y };
      D = { x: x - width, y: s.D.y };
    } else {
      D = { x, y: s.D.y };
      C = { x: x + width, y: s.C.y };
    }
    return Object.assign({}, s, { A, B, C, D, slide: null, explored: true });
  }

  /* Everything the picture needs, from the applet's Compute() and Draw(). */
  function compute(s) {
    const { A, B, C, D } = s;
    /* DoubLine(B, D).CreateMidPoint(1 - coef): B*(1-coef) + D*coef. */
    const M = Number.isFinite(s.coef) ? at(B, D, s.coef) : { x: NaN, y: NaN };
    const P = intersect(M, parallelPoint(M, B, C), C, D);
    const N = intersect(M, parallelPoint(M, A, B), A, D);
    const finiteM = finitePt(M), finiteN = finitePt(N), finiteP = finitePt(P);
    const finite = finiteM && finiteN && finiteP;
    const insideM = finiteM && inside(M, B, D);
    /* NoDraw in the applet is exactly "M is not between B and D". */
    const noDraw = !insideM;
    const slideEnabled = !noDraw && finite;

    /* Where the slide would land: translate [D, N, M, P] by A - N.
       The landed corners are S (from D), T (from M) and U (from P),
       in the order A-T-U-S around the landed parallelogram. */
    let landed = null;
    if (finite) {
      const w = sub(A, N);
      const S = add(D, w), T = add(M, w), U = add(P, w);
      const len2 = sqDist(A, C);
      landed = {
        S, T, U,
        points: [copy(A), T, U, S],
        uParam: len2 > 0 ? coefOnLine(U, A, C) : NaN,
        crossAUC: cross2(sub(C, A), sub(U, A)),
      };
    }

    /* The sliding copy, while a slide is running or finished. */
    let slid = null;
    if (s.slide && finitePt(s.slide.from[1])) {
      const w = scale(sub(A, s.slide.from[1]), s.slide.t);
      const pts = s.slide.from.map((p) => add(p, w));
      slid = {
        points: pts,
        S: pts[0], T: pts[2], U: pts[3],
        t: s.slide.t, step: s.slide.step, steps: s.slide.steps,
        done: !!s.slide.done,
      };
    }

    return {
      A, B, C, D, M, N, P,
      coef: s.coef,
      /* Homothety factor at D (and at A after the slide): 1 - coef. */
      k: 1 - s.coef,
      finite, finiteM, finiteN, finiteP,
      insideM, noDraw, slideEnabled,
      landed, slid,
      bigArea: areaOf([A, B, C, D]),
      smallArea: finite ? areaOf([N, M, P, D]) : NaN,
      showNames: !!s.showNames,
      explored: !!s.explored,
    };
  }

  /* The applet's animation step count: trunc(|A.y - N.y| / 2). */
  function slideSteps(s) {
    const g = compute(s);
    if (!g.finiteN) return 0;
    return Math.trunc(Math.abs(s.A.y - g.N.y) / 2);
  }

  /** Begin sliding NMPD so N lands on A. Refused when M is off BD. */
  function startSlide(s) {
    const g = compute(s);
    if (!g.slideEnabled) return s;
    return Object.assign({}, s, {
      explored: true,
      slide: {
        from: [copy(g.D), copy(g.N), copy(g.M), copy(g.P)],
        steps: slideSteps(s),
        step: 0,
        t: 0,
        done: false,
      },
    });
  }

  /* One animation tick: W = (A - N) * step/steps, then step grows by one.
     With no steps (M at B, so N is A) the slide lands at once. */
  function slideStep(s) {
    if (!s.slide || s.slide.done) return s;
    const steps = s.slide.steps;
    if (!(steps > 0)) {
      return Object.assign({}, s, {
        slide: Object.assign({}, s.slide, { step: 1, t: 1, done: true }),
      });
    }
    const step = s.slide.step;
    const t = step / steps;
    const next = step + 1;
    return Object.assign({}, s, {
      slide: Object.assign({}, s.slide, { step: next, t, done: next > steps }),
    });
  }

  /** Jump straight to the landed position (used for reduced motion). */
  function slideFinish(s) {
    if (!s.slide) return s;
    return Object.assign({}, s, {
      slide: Object.assign({}, s.slide, { step: s.slide.steps + 1, t: 1, done: true }),
    });
  }

  /** The line under the picture. An illustration has no winner. */
  function describe(s) {
    const g = compute(s);
    if (g.noDraw) {
      return "M has moved off the diagonal segment BD, so the small parallelogram is hidden and cannot slide. Drag M back between B and D.";
    }
    if (!g.finite) {
      return "The parallels through M do not meet the sides here, so the small parallelogram is not drawn.";
    }
    if (g.slid && g.slid.done) {
      return "The small parallelogram has slid to ATUS. Its far corner U lies on the diagonal AC.";
    }
    if (g.slid) {
      return "Sliding NMPD so that N lands on A — watch its far corner U.";
    }
    const pct = Math.round(s.coef * 100);
    return `M is ${pct}% of the way from B to D along the diagonal. The lines through M parallel to the sides meet AD at N and CD at P. Press “Slide parallelogram” to move NMPD so N lands on A.`;
  }

  /** Nothing can be won or lost here: it is a demonstration. */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, EDGE, MIN_SIDE,
    clamp, copy, sub, add, scale, dot, sqDist, dist, cross2, at,
    parallelPoint, intersect, inside, coefOnLine, signedArea, areaOf, finitePt,
    start, reset, setOption, movePoint,
    compute, slideSteps, startSlide, slideStep, slideFinish,
    describe, result,
  };
})();
