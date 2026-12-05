"use strict";

/*
 * Sixty Ninety — the geometry behind Alexander Bogomolny's applet SixtyNinety,
 * on the cut-the-knot page "60° Breeds 90°: What is this about?".
 *
 * The problem it suggests: in a triangle ABC with a 120° angle at A, let AF,
 * BG and CH be the angle bisectors. Then the angle GFH is a right angle.
 *
 * The applet builds the premise instead of testing for it. A is free, F slides
 * on a fixed base line, and the lines AB and AC are drawn at 60° to AF, one on
 * each side; B and C are where they cut the base line. While F stays between B
 * and C that makes angle BAC = 120° with AF its bisector. If F is dragged too
 * far to one side (further from the foot of A than height/√3), one of the two
 * lines cuts the base on the far side of A: the angle at A is then 60° and AF
 * is its external bisector.
 *
 * The one idea the code relies on: G and H are not found as feet of the
 * bisectors from B and C. SixtyNinetyCanvas.Compute takes G on the line CA
 * along the bisector from F of angle AFC, and H on BA along that of AFB
 * (GeoSDoub.FindAngleBisector). That G and H are also the feet of the
 * bisectors from B and C is the theorem the picture suggests.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, SixtyNinetyCore. Positions are plain data, and
 * functions return a new position without changing what they were given.
 */
const SixtyNinetyCore = (() => {
  // The page's applet was 550x350; the canvas is that less the checkbox row
  // and the imprint line, taken here as 550x300.
  const VIEW = { width: 550, height: 300 };
  const BASE_Y = Math.floor((VIEW.height * 5) / 6); // Java integer division
  const BASE = [{ x: 10, y: BASE_Y }, { x: VIEW.width - 10, y: BASE_Y }];
  const START_A = { x: Math.floor(VIEW.width / 2) - 5, y: Math.floor(VIEW.height / 2) };
  const START_F = { x: Math.floor(VIEW.width / 2), y: BASE_Y };
  const SIXTY = 1.0471975511965976;
  const FOOT_SNAP = 0.1; // GeoSDoub.NearestPoint: SqDist(m1, P) < 0.1 returns P
  const NAMES = ["A", "F"];
  const OPTION_KEYS = ["showNames", "showPremise", "showStatement"];
  const EDGE = 8; // keep a dragged handle inside the viewBox

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const orNull = (p) => (finite(p) ? p : null);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sqDist(p, q));

  /** GeoSDoub.Rotate: q turned about c by `angle`, in the direction `sense`. */
  function rotate(c, q, angle, sense) {
    const co = Math.cos(angle), si = sense * Math.sin(angle);
    const dx = q.x - c.x, dy = q.y - c.y;
    return { x: c.x + co * dx - si * dy, y: c.y + si * dx + co * dy };
  }

  /** GeoSDoub.Intersect: lines p-q and r-s; |det| < 1 counts as parallel. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.ComputeAngle: the angle at v by the law of cosines. */
  function computeAngle(v, p, q) {
    return Math.acos((sqDist(v, p) + sqDist(v, q) - sqDist(p, q)) / 2 / dist(v, p) / dist(v, q));
  }

  /** GeoSDoub.FindOrientation: which way p must turn about v to reach q. */
  function orientation(v, p, q) {
    return q.x * (v.y - p.y) + q.y * (p.x - v.x) + (v.x * p.y - p.x * v.y) > 0 ? 1 : -1;
  }

  /** GeoSDoub.FindAngleBisector: where the bisector of angle PVQ meets PQ. */
  function bisectorFoot(v, p, q) {
    const half = computeAngle(v, p, q) / 2;
    return intersect(v, rotate(v, p, half, orientation(v, p, q)), p, q);
  }

  /** GeoSDoub.NearestPoint(P, m1, m2): how the applet holds F on the base. */
  function onBase(p) {
    const [m1, m2] = BASE;
    if (sqDist(m1, p) < FOOT_SNAP) return copy(p);
    const dx = m2.x - m1.x, dy = m2.y - m1.y;
    const t = (dx * (p.x - m1.x) + dy * (p.y - m1.y)) / (dx * dx + dy * dy);
    return { x: m1.x + dx * t, y: m1.y + dy * t };
  }

  /** The unsigned angle pvq in degrees, or null if it has no meaning. */
  function degrees(v, p, q) {
    if (!finite(v) || !finite(p) || !finite(q)) return null;
    const ax = p.x - v.x, ay = p.y - v.y, bx = q.x - v.x, by = q.y - v.y;
    if (Math.hypot(ax, ay) < 1e-9 || Math.hypot(bx, by) < 1e-9) return null;
    return (Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180) / Math.PI;
  }

  const inView = (p) => finite(p) && p.x >= 0 && p.x <= VIEW.width && p.y >= 0 && p.y <= VIEW.height;

  /**
   * SixtyNinetyCanvas.Compute, plus what the picture amounts to:
   *   "premise"  F between B and C: angle BAC is 120°
   *   "outside"  one of B, C is behind A: angle BAC is 60°
   *   "flat"     A is on the base line, so there is no triangle
   *   "parallel" one of the lines AB, AC does not meet the base
   */
  function compute(state) {
    const A = state.A, F = state.F;
    const B = intersect(A, rotate(A, F, SIXTY, 1), BASE[0], BASE[1]);
    const C = intersect(A, rotate(A, F, SIXTY, -1), BASE[0], BASE[1]);
    const X = { x: 2 * A.x - B.x, y: 2 * A.y - B.y };
    const G = bisectorFoot(F, C, A);
    const H = bisectorFoot(F, B, A);
    let kind;
    if (Math.abs(A.y - BASE_Y) < 1e-6) kind = "flat";
    else if (!finite(B) || !finite(C)) kind = "parallel";
    else kind = (B.x - F.x) * (C.x - F.x) < 0 ? "premise" : "outside";
    const flat = kind === "flat";
    const angleA = flat ? null : degrees(A, B, C);
    const angleF = flat ? null : degrees(F, G, H);
    const right = kind === "premise" && angleF !== null && Math.abs(angleF - 90) < 0.01;
    const offBoard = ["B", "C"].filter((k) => !inView(k === "B" ? B : C));
    return {
      B: orNull(B), C: orNull(C), X: orNull(X),
      G: flat ? null : orNull(G), H: flat ? null : orNull(H),
      kind, angleA, angleF, right, offBoard,
    };
  }

  /** The opening picture; names start off, as in the applet that posed it. */
  function start(options) {
    const o = options || {};
    const state = {
      A: copy(START_A), F: copy(START_F),
      showNames: false, showPremise: false, showStatement: false,
      moves: 0, explored: false,
    };
    for (const name of NAMES) {
      if (finite(o[name])) state[name] = place(name, o[name]);
    }
    for (const key of OPTION_KEYS) {
      if (typeof o[key] === "boolean") state[key] = o[key];
    }
    return state;
  }

  /** Where a drag to p leaves the point: A anywhere on the board, F on the base. */
  function place(name, p) {
    const q = {
      x: clamp(p.x, EDGE, VIEW.width - EDGE),
      y: clamp(p.y, EDGE, VIEW.height - EDGE),
    };
    return name === "F" ? onBase({ x: q.x, y: p.y }) : q;
  }

  function afterAction(state) {
    return { ...state, moves: state.moves + 1, explored: true };
  }

  function withPoint(state, name, p) {
    if (!NAMES.includes(name) || !finite(p)) return state;
    return afterAction({ ...state, [name]: place(name, p) });
  }

  function withOption(state, name, value) {
    if (!OPTION_KEYS.includes(name)) return state;
    return afterAction({ ...state, [name]: Boolean(value) });
  }

  /** An illustration has no win and no loss; exploring finishes it. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    VIEW, BASE, BASE_Y, START_A, START_F, SIXTY, EDGE, NAMES, OPTION_KEYS,
    start, compute, place, onBase, withPoint, withOption, afterAction, result,
    rotate, intersect, computeAngle, orientation, bisectorFoot, degrees, finite, inView,
  };
})();
