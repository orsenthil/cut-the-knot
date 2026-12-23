"use strict";

/*
 * MMParallel — Alexander Bogomolny's applet MMParallel ("A Versatile Theorem").
 *
 * E slides along the line AD and F along the line BC.  With
 *   K = AF ∩ CE  and  H = BE ∩ DF,
 * the page claims HK || AB when ABCD is a rectangle, and still when ABCD is
 * any parallelogram.  In general H, K and AB ∩ CD are collinear (Pappus),
 * so AB, CD and HK meet in one point, or are all parallel.
 *
 * The applet has two checkboxes (Show names, Keep ABCD parallelogram) and six
 * draggable points.  In "Keep" mode, dragging one corner moves the opposite
 * one so that ABCD stays a parallelogram; ticking the box on a shape that is
 * not a parallelogram runs init() and restores the original picture.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage.  It defines one global, MmParallelCore, so the page loads it with a
 * plain <script> and porting/check-mm-parallel.mjs loads it in Node.  All
 * positions are plain data in the SVG viewBox units.
 */
const MmParallelCore = (() => {
  /* The applet asks for a 400x300 canvas; the page uses a 400x320 viewBox so
   * the bottom handle has room.  The formulas below are the applet's, with
   * the viewBox taken as its rectangle. */
  const VIEW = { x: 0, y: 0, width: 400, height: 320 };
  const PAD = 14;
  const HANDLES = ["A", "B", "C", "D", "E", "F"];

  const point = (x, y) => ({ x: x, y: y });
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** Keep a dragged corner inside the board, with room for its label. */
  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /* GeoSDoub.Intersect(P1,P2,P3,P4): line coefficients a=y1-y2, b=x2-x1,
   * c=x1*y2-y1*x2; x=(b1*c2-b2*c1)/det, y=(c1*a2-c2*a1)/det.  The applet
   * returns NaN for |det| < 1 (not merely 0) — kept literally. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y;
    const b1 = p2.x - p1.x;
    const c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y;
    const b2 = p4.x - p3.x;
    const c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return point(NaN, NaN);
    return point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /* GeoSDoub.NearestPoint(p,a,b), used by RestrictToLine and Project: the
   * perpendicular foot on the whole line, with a 0.1 squared-distance guard
   * when p is already essentially at a. */
  function nearest(p, a, b) {
    if (sqDist(a, p) < 0.1) return point(p.x, p.y);
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const vx = p.x - a.x;
    const vy = p.y - a.y;
    const t = (ux * vx + uy * vy) / (ux * ux + uy * uy);
    return point(a.x + t * ux, a.y + t * uy);
  }

  /* GeoSDoub.GetParallelTo(k,a,b): a second point 100 units along A-B from K. */
  function parallelThrough(k, a, b) {
    return point(k.x + 100 * (a.x - b.x), k.y + 100 * (a.y - b.y));
  }

  /* MMParallelCanvas.AdjustPoint(L1,L2,L3,L4) writes into L1:
   * L1.x = L2.x + L3.x - L4.x, L1.y = L2.y.  Returned as a new point. */
  function adjustPoint(p2, p3, p4) {
    return point(p2.x + p3.x - p4.x, p2.y);
  }

  /* MMParallelCanvas.init() on the applet's rectangle.  Note the quirk:
   * C.y = width - D.y, not height - D.y.  E and F start beyond D and C. */
  function initialPoints(width, height) {
    const w = width === undefined ? VIEW.width : width;
    const h = height === undefined ? VIEW.height : height;
    const A = point(w / 6, h / 3);
    const D = point(w / 3, A.y);
    const C = point(D.x, w - D.y);
    const B = point(A.x, C.y);
    const E = point(2 * D.x - A.x, A.y);
    const F = point(2.5 * C.x - B.x, B.y);
    return { A: A, B: B, C: C, D: D, E: E, F: F };
  }

  /** The position a new picture starts from. */
  function start(options) {
    const o = options || {};
    const s = initialPoints(VIEW.width, VIEW.height);
    s.options = {
      showNames: !!o.showNames,
      keepParallel: o.keepParallel === undefined ? true : !!o.keepParallel,
    };
    s.explored = false;
    return s;
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = state.explored;
    return s;
  }

  /* MMParallelCanvas.AdjustPoints(): only A, B, C and D move their partners;
   * E and F are kept on their lines by RestrictToLine in the applet. */
  function move(state, name, p) {
    if (HANDLES.indexOf(name) < 0 || !finite(p)) return state;
    const q = clamp(p);
    const next = Object.assign({}, state, { explored: true });

    if (name === "E") {
      next.E = nearest(q, state.A, state.D);
      return next;
    }
    if (name === "F") {
      next.F = nearest(q, state.B, state.C);
      return next;
    }

    next[name] = q;
    if (state.options.keepParallel) {
      if (name === "A") {
        next.D = adjustPoint(next.A, state.C, state.B);
        next.E = point(state.E.x, next.A.y);
      } else if (name === "D") {
        next.A = adjustPoint(next.D, state.B, state.C);
        next.E = point(state.E.x, next.A.y);
      } else if (name === "B") {
        next.C = adjustPoint(next.B, state.D, state.A);
        next.F = point(state.F.x, next.B.y);
      } else if (name === "C") {
        next.B = adjustPoint(next.C, state.A, state.D);
        next.F = point(state.F.x, next.B.y); // B has already been adjusted
      }
    } else {
      if (name === "A" || name === "D") next.E = nearest(next.E, next.A, next.D);
      else next.F = nearest(next.F, next.B, next.C);
    }
    return next;
  }

  /* MMParallelCanvas.KeepParallel(): ticking the box on a quadrilateral whose
   * sides AD and BC are not parallel runs init() and restores the picture. */
  function setOption(state, name, on) {
    if (name !== "showNames" && name !== "keepParallel") return state;
    const value = !!on;
    if (name === "keepParallel" && value && !state.options.keepParallel) {
      const aD = sub(state.A, state.D);
      const cB = sub(state.C, state.B);
      if (Math.abs(aD.x * cB.y - aD.y * cB.x) >= 1) {
        const withFlag = Object.assign({}, state, {
          options: Object.assign({}, state.options, { keepParallel: true }),
        });
        return reset(withFlag);
      }
    }
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: value }),
      explored: true,
    });
  }

  /* MMParallelCanvas.Compute(): H, K and the line through them.  When K and H
   * are less than a pixel apart the applet draws a parallel through K (Keep
   * mode) or the line from K to AB ∩ CD (free mode) instead. */
  function compute(s) {
    const points = [s.A, s.B, s.C, s.D, s.E, s.F];
    if (!points.every(finite)) return null;

    const H = intersect(s.B, s.E, s.D, s.F);
    const K = intersect(s.A, s.F, s.C, s.E);
    let KH;
    if (dist(K, H) > 1) {
      KH = [K, H];
    } else if (s.options.keepParallel) {
      KH = [K, parallelThrough(K, s.A, s.B)];
    } else {
      KH = [K, intersect(s.A, s.B, s.C, s.D)];
    }

    const ab = sub(s.B, s.A);
    const abLen = Math.max(1, dist(s.A, s.B));
    const scale = Math.max(1, abLen, dist(s.C, s.D), dist(s.A, s.D), dist(s.B, s.C));
    const tol = 1e-8 * scale;
    const wellDefined = finite(H) && finite(K);

    /* The applet's own test for "already parallel", from KeepParallel(). */
    const aD = sub(s.A, s.D);
    const cB = sub(s.C, s.B);
    const skew = aD.x * cB.y - aD.y * cB.x;
    const parallelogram = Math.abs(skew) < 1;

    /* The page's claims.  parallelError is how far H lies from the line
     * through K in the direction AB; concurrencyError is how far AB ∩ CD
     * lies from line HK. */
    const parallelError = wellDefined
      ? Math.abs(cross(sub(H, K), ab)) / abLen
      : Infinity;
    const P = intersect(s.A, s.B, s.C, s.D);
    const concurrencyError = wellDefined && finite(P) && finite(KH[1])
      ? Math.abs(cross(sub(P, K), sub(KH[1], K))) / Math.max(1, dist(K, KH[1]))
      : Infinity;
    const onAD = sqDist(s.A, s.E) < 0.1
      ? 0
      : Math.abs(cross(sub(s.E, s.A), sub(s.D, s.A))) / Math.max(1, dist(s.A, s.D));
    const onBC = sqDist(s.B, s.F) < 0.1
      ? 0
      : Math.abs(cross(sub(s.F, s.B), sub(s.C, s.B))) / Math.max(1, dist(s.B, s.C));

    return {
      A: s.A, B: s.B, C: s.C, D: s.D, E: s.E, F: s.F, H: H, K: K,
      KH: KH,
      lines: { AD: [s.A, s.D], BC: [s.B, s.C], AB: [s.A, s.B], CD: [s.C, s.D] },
      segments: { BE: [s.B, s.E], AF: [s.A, s.F], CE: [s.C, s.E], DF: [s.D, s.F] },
      measures: {
        skew: skew, parallelError: parallelError, concurrencyError: concurrencyError,
        onAD: onAD, onBC: onBC,
      },
      claims: {
        wellDefined: wellDefined,
        parallelogram: parallelogram,
        hkParallelAB: parallelError <= tol,
        concurrent: concurrencyError <= tol,
        eOnAD: onAD <= tol,
        fOnBC: onBC <= tol,
      },
      tol: tol,
    };
  }

  function geometry(state) {
    return compute(state);
  }

  /* An illustration has no win, loss or finish. */
  function result(state) {
    return null;
  }

  function describe(state) {
    const g = compute(state);
    if (!g) return "Drag a point to build the picture.";
    if (!g.claims.wellDefined) {
      return "Two crossing lines coincide: move E or F away from a corner to see HK.";
    }
    let text;
    if (g.claims.parallelogram) {
      text = "ABCD is a parallelogram, so HK keeps the same direction as AB.";
    } else if (finite(intersect(state.A, state.B, state.C, state.D))) {
      text = "ABCD is not a parallelogram now: AB, CD and HK pass through one point.";
    } else {
      text = "AB and CD are parallel, and HK is parallel to them too.";
    }
    if (state.options.showNames) text += " All eight points are labelled.";
    return text;
  }

  return {
    VIEW: VIEW, PAD: PAD, HANDLES: HANDLES,
    point: point, clamp: clamp, finite: finite,
    sqDist: sqDist, dist: dist, cross: cross, sub: sub,
    intersect: intersect, nearest: nearest, parallelThrough: parallelThrough,
    adjustPoint: adjustPoint, initialPoints: initialPoints,
    start: start, reset: reset, move: move, setOption: setOption,
    compute: compute, geometry: geometry, result: result, describe: describe,
  };
})();
