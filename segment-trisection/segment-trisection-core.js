"use strict";

/*
 * Segment Trisection, from Alexander Bogomolny's applet SegmentTrisection.
 *
 * A point T slides on the base AB of a triangle ABC. Through T run two lines,
 * each parallel to a median: the one parallel to BM_b meets AC at D, the one
 * parallel to AM_a meets BC at H (M_a and M_b are the midpoints of BC and AC).
 * The medians AM_a and BM_b cut the segment DH at E and F, and
 * DE = EF = FH wherever T is: shrinking triangle ABM_b about A until B lands
 * on T carries the centroid G to the point K where AM_a crosses TD, so
 * DK = DT / 3, and KE is parallel to TH.
 *
 * This file is the figure and nothing else: no document, no window, no
 * storage. It defines one global, SegmentTrisectionCore.
 *
 * The position is plain data: {A, B, C, T: {x, y}, names, hint}. T is stored
 * as a point, as in the applet: when a corner moves, T goes to the point of
 * the new base nearest to where it was. Functions take a position and return
 * a new one; they do not change what they are given.
 */
const SegmentTrisectionCore = (() => {
  // The applet's canvas, at the size its parameters call optimal.
  const WIDTH = 400;
  const HEIGHT = 250;
  const MARGIN = 6;
  // Twice the triangle's area below which the corners count as in one line.
  const FLAT = 1;
  const CORNERS = ["A", "B", "C"];
  const OPTIONS = ["names", "hint"];

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (u, v) => u.x * v.y - u.y * v.x;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copy = (p) => ({ x: p.x, y: p.y });

  /** Where line ab meets line cd; null if they are parallel, coincide or one is a point. */
  function meet(a, b, c, d) {
    const u = sub(b, a), v = sub(d, c);
    const den = cross(u, v);
    const size = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
    if (size < 1e-9 || Math.abs(den) <= 1e-9 * size) return null;
    const t = cross(sub(c, a), v) / den;
    return { x: a.x + u.x * t, y: a.y + u.y * t };
  }

  /** How far along AB the foot of the perpendicular from p lies, held to 0..1. */
  function along(p, A, B) {
    const u = sub(B, A);
    const len2 = u.x * u.x + u.y * u.y;
    if (!len2) return 0;
    return clamp(((p.x - A.x) * u.x + (p.y - A.y) * u.y) / len2, 0, 1);
  }

  /** The point of segment AB nearest to p. */
  function onBase(p, A, B) {
    const s = along(p, A, B);
    return { x: A.x * (1 - s) + B.x * s, y: A.y * (1 - s) + B.y * s };
  }

  const inside = (p) => ({
    x: clamp(p.x, MARGIN, WIDTH - MARGIN),
    y: clamp(p.y, MARGIN, HEIGHT - MARGIN),
  });

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** The applet's opening picture: its whole-number corners, T 30% from A to B. */
  function start() {
    const B = { x: Math.floor((WIDTH * 5) / 6), y: Math.floor((HEIGHT * 6) / 7) };
    const A = { x: Math.floor(WIDTH / 5), y: Math.floor((HEIGHT * 9) / 10) };
    const C = { x: Math.floor((WIDTH * 2) / 5), y: Math.floor(HEIGHT / 6) };
    const T = { x: B.x * 0.3 + A.x * (1 - 0.3), y: B.y * 0.3 + A.y * (1 - 0.3) };
    return { A, B, C, T, names: false, hint: false };
  }

  /** Move corner "A", "B" or "C"; T follows onto the new base. */
  function moveCorner(state, name, p) {
    if (!CORNERS.includes(name) || !finite(p)) return null;
    const next = Object.assign({}, state, { [name]: inside(p) });
    next.T = onBase(state.T, next.A, next.B);
    return next;
  }

  /** Slide T towards p: it stays on the segment AB. */
  function moveT(state, p) {
    if (!finite(p)) return null;
    return Object.assign({}, state, { T: onBase(p, state.A, state.B) });
  }

  /** The applet's two checkboxes, "Show names" and "Show hint". */
  function setOption(state, name, on) {
    if (!OPTIONS.includes(name)) return null;
    return Object.assign({}, state, { [name]: !!on });
  }

  /** Back to the opening corners, keeping the checkboxes. */
  function reset(state) {
    return Object.assign(start(), { names: state.names, hint: state.hint });
  }

  const isFlat = (state) => Math.abs(cross(sub(state.B, state.A), sub(state.C, state.A))) < FLAT;

  /**
   * Every point of the picture. For a flat triangle D to L are null (K and L
   * can also be, in a sliver with T a hair from an end). With T
   * at A the segment DH lies along the median from A, so E and K are null;
   * with T at B it lies along the median from B, so F and L are null.
   */
  function figure(state) {
    const { A, B, C, T } = state;
    const Ma = mid(C, B);
    const Mb = mid(C, A);
    const f = { Ma, Mb, G: null, D: null, H: null, E: null, F: null, K: null, L: null,
      flat: isFlat(state), s: along(T, A, B), end: null };
    if (f.flat) return f;
    f.G = meet(A, Ma, B, Mb);
    f.D = meet(T, add(T, sub(Mb, B)), C, A); // parallel to BM_b, on AC
    f.H = meet(T, add(T, sub(Ma, A)), C, B); // parallel to AM_a, on BC
    if (f.s < 1e-9) f.end = "A";
    else if (f.s > 1 - 1e-9) f.end = "B";
    // In a sliver with T a hair from an end, a median runs so nearly along DH
    // that the crossing cannot be computed. It is still the third of DH.
    const third = (k) => ({ x: f.D.x + (f.H.x - f.D.x) * k / 3, y: f.D.y + (f.H.y - f.D.y) * k / 3 });
    if (f.end !== "A") {
      f.E = meet(A, Ma, f.D, f.H) || third(1);
      f.K = meet(T, f.D, A, Ma);
    }
    if (f.end !== "B") {
      f.F = meet(B, Mb, f.D, f.H) || third(2);
      f.L = meet(T, f.H, B, Mb);
    }
    return f;
  }

  /**
   * The length of DH and of its three pieces, counted from D. A piece is null
   * when the median that should end it lies along DH. Null for a flat triangle.
   */
  function pieces(state) {
    const f = figure(state);
    if (f.flat) return null;
    return {
      DH: dist(f.D, f.H),
      DE: f.E ? dist(f.D, f.E) : null,
      EF: f.E && f.F ? dist(f.E, f.F) : null,
      FH: f.F ? dist(f.F, f.H) : null,
    };
  }

  /** The applet's centre for pushing names outwards: just above the middle of the base. */
  function nameCentre(state) {
    const m = mid(state.B, state.A);
    return { x: m.x * 0.95 + state.C.x * 0.05, y: m.y * 0.95 + state.C.y * 0.05 };
  }

  /** The position as it is saved and shown to the tutor: rounded, with what it measures. */
  function position(state) {
    const round = (v) => (v === null ? null : Math.round(v * 100) / 100);
    const point = (p) => (p ? { x: round(p.x), y: round(p.y) } : null);
    const f = figure(state);
    const p = pieces(state);
    return {
      A: point(state.A), B: point(state.B), C: point(state.C), T: point(copy(state.T)),
      atAB: round(f.s), names: state.names, hint: state.hint, flat: f.flat,
      D: point(f.D), E: point(f.E), F: point(f.F), H: point(f.H),
      lengths: p && { DH: round(p.DH), DE: round(p.DE), EF: round(p.EF), FH: round(p.FH) },
    };
  }

  return {
    WIDTH, HEIGHT, MARGIN, FLAT, CORNERS, OPTIONS,
    dist, mid, meet, along, onBase, inside,
    start, moveCorner, moveT, setOption, reset, isFlat, figure, pieces, nameCentre, position,
  };
})();
