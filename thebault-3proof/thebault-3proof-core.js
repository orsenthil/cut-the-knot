"use strict";

/*
 * Thebault 3 Proof, from Alexander Bogomolny's applet Thebault3Proof.
 *
 * A, B and C are a triangle and D slides along BC. Two small circles are fitted
 * into the angles ADC and ADB: each touches the ray DA, the base line BC and
 * the circumcircle of ABC from inside. Their centres are P and Q; E, F and G, H
 * are the four touch points on BC and DA. The page proves that the two lines EF
 * and GH pass through the incenter I, and that P, I, Q are collinear.
 *
 * The applet's GetTouchyCircle puts the centre at D + t*u, where u is the
 * internal angle-bisector direction at D and the radius is t*sin(half angle).
 * Internal tangency to the circumcircle gives
 *   cos^2(h)*t^2 + 2*t*[(D-O).u + R*sin(h)] + (|D-O|^2 - R^2) = 0,
 * and the applet takes the larger root. This file is that whole construction
 * in plain data: no document, no window, no storage. porting/check-thebault-3proof.mjs
 * also transcribes the applet's bisector construction independently and checks
 * every claim the page makes over a grid of figures.
 */
const Thebault3ProofCore = (() => {
  // init() used a canvas of 400 x 300 and min(400,300)/3 = 100:
  // B = (100, 200), C = (320, 200), D = (266, 200), A = (133, 40).
  const WIDTH = 400;
  const HEIGHT = 300;
  const BASE_Y = 200;
  const MARGIN = 8;
  const BASE_MARGIN = 20;
  const HANDLES = ["A", "B", "C", "D"];
  const OPTIONS = ["showNames", "showStatement"];
  const EPS = 1e-9;

  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const sqDist = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Foot of the perpendicular from p to the infinite line through a and b. */
  function foot(p, a, b) {
    const d = sub(b, a), n = dot(d, d);
    if (n <= EPS) return { x: a.x, y: a.y };
    return add(a, mul(d, dot(sub(p, a), d) / n));
  }

  const lineDist = (p, a, b) => dist(p, foot(p, a, b));

  /** A unit vector from a to b; null when the two points coincide. */
  function unit(a, b) {
    const v = sub(b, a), n = Math.hypot(v.x, v.y);
    return n > EPS ? { x: v.x / n, y: v.y / n } : null;
  }

  /** GeoSDoub.ComputeAngle: the angle at v between the rays to p and q. */
  function angleAt(v, p, q) {
    const a = dist(v, p), b = dist(v, q);
    if (a <= EPS || b <= EPS) return NaN;
    const c = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
    const cosine = clamp((a * a + b * b - c) / (2 * a * b), -1, 1);
    return Math.acos(cosine);
  }

  /**
   * The internal bisector direction at v. Summing the two unit rays gives the
   * same point as GeoSDoub.FindAngleBisector (rotate one ray by half the angle,
   * then intersect it with the opposite side), without needing that side.
   */
  function bisectorUnit(v, p, q) {
    const a = dist(v, p), b = dist(v, q);
    if (a <= EPS || b <= EPS) return null;
    const u = add(mul(sub(p, v), 1 / a), mul(sub(q, v), 1 / b));
    return unit(v, add(v, u));
  }

  /** Circumcentre and the applet's radius (the mean of the three distances). */
  function circumcircle(A, B, C) {
    const m1 = mul(add(A, B), 0.5), m2 = mul(add(B, C), 0.5);
    const d1 = { x: B.y - A.y, y: A.x - B.x };
    const d2 = { x: C.y - B.y, y: B.x - C.x };
    const den = cross(d1, d2);
    if (!Number.isFinite(den) || Math.abs(den) <= EPS) return null;
    const t = cross(sub(m2, m1), d2) / den;
    const center = add(m1, mul(d1, t));
    if (!Number.isFinite(center.x) || !Number.isFinite(center.y)) return null;
    const r = (dist(center, A) + dist(center, B) + dist(center, C)) / 3;
    return { center, r };
  }

  /** Incenter by side-length weights; the applet averages three distances for r. */
  function incircle(A, B, C) {
    const a = dist(B, C), b = dist(C, A), c = dist(A, B), sum = a + b + c;
    if (!(sum > EPS)) return null;
    const center = {
      x: (a * A.x + b * B.x + c * C.x) / sum,
      y: (a * A.y + b * B.y + c * C.y) / sum,
    };
    if (!Number.isFinite(center.x) || !Number.isFinite(center.y)) return null;
    const r = (lineDist(center, A, B) + lineDist(center, B, C) + lineDist(center, C, A)) / 3;
    return Number.isFinite(r) ? { center, r } : null;
  }

  /** GetTouchyCircle(D, P, Q, circumcircle): the circle in angle PDQ. */
  function touch(D, P, Q, circum) {
    if (!circum) return null;
    const u = bisectorUnit(D, P, Q);
    const angle = angleAt(D, P, Q);
    if (!u || !Number.isFinite(angle)) return null;
    const half = angle / 2;
    const cos2 = Math.cos(half) ** 2;
    if (cos2 <= EPS) return null;
    const sin = Math.sin(half);
    const power = sqDist(D, circum.center) - circum.r * circum.r;
    const b = dot(sub(D, circum.center), u) + circum.r * sin;
    const disc = b * b - cos2 * power;
    if (disc < 0) return null; // the applet returns null here too
    const t = (-b + Math.sqrt(disc)) / cos2;
    const center = add(D, mul(u, t));
    const r = lineDist(center, D, P);
    if (!Number.isFinite(center.x) || !Number.isFinite(center.y) || !Number.isFinite(r)) return null;
    return { center, r, t, half, u };
  }

  /** The opening figure, straight from Thebault3ProofCanvas.init(). */
  function start(options) {
    const o = options || {};
    return {
      A: { x: Math.floor(WIDTH / 3), y: 40 },
      B: { x: Math.floor(WIDTH / 4), y: BASE_Y },
      C: { x: Math.floor(4 * WIDTH / 5), y: BASE_Y },
      D: { x: Math.floor(2 * WIDTH / 3), y: BASE_Y },
      showNames: o.showNames !== false,
      showStatement: !!o.showStatement,
    };
  }

  /** B, C and D slide only along the base; A is free. */
  function clampPoint(state, name, q) {
    if (!q) return state[name];
    if (name === "A") {
      return {
        x: clamp(q.x, MARGIN, WIDTH - MARGIN),
        y: clamp(q.y, MARGIN, BASE_Y - MARGIN),
      };
    }
    return { x: clamp(q.x, BASE_MARGIN, WIDTH - BASE_MARGIN), y: BASE_Y };
  }

  function legalMoves() {
    return HANDLES.slice();
  }

  /** Move one handle; never mutate the position passed in. */
  function move(state, name, q) {
    if (!HANDLES.includes(name)) return state;
    return Object.assign({}, state, { [name]: clampPoint(state, name, q) });
  }

  /** The two checkboxes of the applet's south panel. */
  function option(state, name, value) {
    if (!OPTIONS.includes(name)) return state;
    return Object.assign({}, state, { [name]: !!value });
  }

  /**
   * Everything the applet's Compute() draws. P fits angle ADC (its touch point
   * on BC is E and on AD is F); Q fits angle ADB (G and H).
   */
  function compute(state) {
    const { A, B, C, D } = state;
    const circum = circumcircle(A, B, C);
    const inc = incircle(A, B, C);
    const P = touch(D, A, C, circum);
    const Q = touch(D, A, B, circum);
    const f = {
      A, B, C, D, circum, inc, P, Q,
      E: null, F: null, G: null, H: null,
      valid: !!circum && !!inc && !!P && !!Q,
      dInside: D.x > Math.min(B.x, C.x) && D.x < Math.max(B.x, C.x),
    };
    if (f.valid) {
      f.E = foot(P.center, B, C);
      f.F = foot(P.center, A, D);
      f.G = foot(Q.center, B, C);
      f.H = foot(Q.center, A, D);
    }
    return f;
  }

  /** Scale-free residuals of every claim on the page; 0 means the claim holds. */
  function measure(f) {
    if (!f.valid) return null;
    const { A, B, C, D, circum, inc, P, Q, E, F, G, H } = f;
    const I = inc.center, O = circum.center;
    const lineResidual = (p, a, b) => lineDist(p, a, b) / Math.max(dist(a, b), EPS);
    const scale = Math.max(dist(A, D), dist(C, D), 1);
    const phi = angleAt(D, P.center, E); // angle of DP with respect to DE
    const m = {
      // The two circles really touch all three things they should touch.
      Pbc: Math.abs(lineDist(P.center, B, C) - P.r) / scale,
      Pad: Math.abs(lineDist(P.center, A, D) - P.r) / scale,
      Pcirc: Math.abs(dist(P.center, O) - (circum.r - P.r)) / scale,
      Qbc: Math.abs(lineDist(Q.center, B, C) - Q.r) / scale,
      Qad: Math.abs(lineDist(Q.center, A, D) - Q.r) / scale,
      Qcirc: Math.abs(dist(Q.center, O) - (circum.r - Q.r)) / scale,
      // The page's first sentence: PE and QG are perpendicular to BC, so PE || QG.
      PEperpBC: Math.abs(dot(unit(P.center, E), unit(B, C))) ,
      QGperpBC: Math.abs(dot(unit(Q.center, G), unit(B, C))),
      PEparallelQG: Math.abs(cross(unit(P.center, E), unit(Q.center, G))),
      // Sawayama's lemma: E, I, F and G, I, H are collinear.
      EFthroughI: lineResidual(I, E, F),
      GHthroughI: lineResidual(I, G, H),
      // DQ and DP are the perpendicular bisectors of GH and EF.
      DGequalsDH: Math.abs(dist(D, G) - dist(D, H)) / scale,
      QGequalsQH: Math.abs(dist(Q.center, G) - dist(Q.center, H)) / scale,
      DEequalsDF: Math.abs(dist(D, E) - dist(D, F)) / scale,
      PEequalsPF: Math.abs(dist(P.center, E) - dist(P.center, F)) / scale,
      // Bisectors of supplementary angles, and the parallel sides of the hexagon.
      DPperpDQ: Math.abs(dot(unit(D, P.center), unit(D, Q.center))),
      GHparallelDP: Math.abs(cross(unit(G, H), unit(D, P.center))),
      EFparallelDQ: Math.abs(cross(unit(E, F), unit(D, Q.center))),
      // The conclusion: P, I, Q lie on one line.
      PIQcollinear: Math.abs(cross(sub(I, P.center), sub(Q.center, P.center))) / (dist(P.center, Q.center) * scale),
      // Cabart's ending: the vector identity and the sin^2/cos^2 barycenter.
      barycentric: (() => {
        const w1 = dist(D, G) / dist(E, G), w2 = dist(D, E) / dist(E, G);
        const lhs = sub(D, I);
        const rhs = add(mul(sub(E, I), w1), mul(sub(G, I), w2));
        return dist(lhs, rhs) / scale;
      })(),
      IEequalsGEsin: Math.abs(dist(I, E) - dist(E, G) * Math.sin(P.half)) / scale,
      IGequalsGEcos: Math.abs(dist(I, G) - dist(E, G) * Math.cos(P.half)) / scale,
      IEperpIG: Math.abs(dot(unit(I, E), unit(I, G))),
      IOnPQ: dist(I, add(mul(P.center, Math.cos(P.half) ** 2),
        mul(Q.center, Math.sin(P.half) ** 2))) / scale,
      phiEqualsHalf: Math.abs(phi - P.half),
    };
    m.theta = P.half;
    m.phi = phi;
    return m;
  }

  /** The status line: what the figure shows, or why it cannot be read. */
  function describe(f, state) {
    if (!f.valid) {
      return "These points make a flat or tangled triangle: move A, B, C or D to bring the two circles back.";
    }
    if (!f.dInside) {
      return "D is outside BC now, so the two circles no longer sit in the theorem's angles. Slide D between B and C.";
    }
    const m = measure(f);
    if (state && state.showStatement) {
      return "P, I and Q lie on one straight line. The angle at D is split into halves of " +
        (m.theta * 180 / Math.PI).toFixed(1) + "° and " +
        (f.P ? (angleAt(f.D, f.A, f.B) / 2 * 180 / Math.PI).toFixed(1) : "0") + "°.";
    }
    return "The two small circles touch the big circle and the lines through D. Lines EF and GH both pass through I, the incenter. Tick Show statement to reveal P, I, Q.";
  }

  /** A demo has no win or loss; the revealed statement counts as explored. */
  function result(state) {
    return state.showStatement ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, BASE_Y, MARGIN, BASE_MARGIN, HANDLES, OPTIONS,
    start, legalMoves, move, option, result, clampPoint,
    compute, measure, describe, angleAt, bisectorUnit,
    sub, add, mul, dot, cross, dist, unit, foot, lineDist,
    circumcircle, incircle, touch,
  };
})();
