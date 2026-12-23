"use strict";

/*
 * Three Concurrent Circles, from Alexander Bogomolny's applet ThreeConcurrentCircles.
 *
 * Three circles meet at a common point A, and their three other pairwise
 * intersections B, C, D lie on a straight line (horizontal in the applet).
 * Their centers O1 (circumcenter of ABC), O2 (of ABD) and O3 (of ACD) form a
 * triangle whose circumcircle always passes through A.
 *
 * The key idea (and Nathan Bowler's observation on the source page) is that
 * the lines of centers O1O2, O1O3, O2O3 are the perpendicular bisectors of
 * chords AB, AC, AD. Thus the midpoints Mb, Mc, Md are the feet of the
 * perpendiculars from A to the sides of triangle O1O2O3, and they lie on a
 * line parallel to BCD — the Simson-Wallace line of A, so A, O1, O2, O3 are
 * concyclic by the converse of the Simson-Wallace theorem.
 *
 * This file is the geometry and state logic only: no document, no window, no
 * storage. It defines one global, ThreeConcurrentCirclesCore, so the page
 * loads it with a plain <script> and porting/check-three-concurrent-circles.mjs
 * loads it in Node. The position is plain data for the player's record and tutor.
 */
const ThreeConcurrentCirclesCore = (() => {
  // The applet's <APPLET WIDTH=400 HEIGHT=300> and 5-pixel hit radius.
  const APPLET = { width: 400, height: 300, hitRadius: 5, margin: 4 };
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Unsigned angle at vertex v between rays v->p and v->q, in radians [0, PI]. */
  function angle(v, p, q) {
    const ax = p.x - v.x, ay = p.y - v.y;
    const bx = q.x - v.x, by = q.y - v.y;
    const na = Math.hypot(ax, ay), nb = Math.hypot(bx, by);
    if (na < EPS || nb < EPS) return null;
    return Math.acos(clamp((ax * bx + ay * by) / (na * nb), -1, 1));
  }

  /** Foot of the perpendicular from p to the line through q and r. */
  function foot(p, q, r) {
    const dx = r.x - q.x, dy = r.y - q.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return null;
    const t = ((p.x - q.x) * dx + (p.y - q.y) * dy) / len2;
    return pt(q.x + dx * t, q.y + dy * t);
  }

  /** GeoSDoub.FindCircumcenter in determinant form. */
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!(Math.abs(d) >= EPS)) return null;
    const a2 = a.x * a.x + a.y * a.y;
    const b2 = b.x * b.x + b.y * b.y;
    const c2 = c.x * c.x + c.y * c.y;
    return pt(
      (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d
    );
  }

  /** ThreeConcurrentCirclesCanvas.GetCircle: circumcenter and averaged radius. */
  function circle(a, b, c) {
    const center = circumcenter(a, b, c);
    if (!center) return null;
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    return { center, radius };
  }

  /**
   * ThreeConcurrentCirclesCanvas.DrawLine(p, q, r): given three collinear
   * points, return the two outermost endpoints so one segment covers all three.
   */
  function collinearSpan(p, q, r) {
    const dpq = distance(p, q);
    const dqr = distance(q, r);
    const drp = distance(r, p);
    if (dpq >= dqr && dpq >= drp) return { p, q };
    if (dqr >= dpq && dqr >= drp) return { p: q, q: r };
    return { p: r, q: p };
  }

  /** Starting configuration from ThreeConcurrentCirclesCanvas.init() at 400x300. */
  function start() {
    const dx = Math.floor(APPLET.width / 5);
    const yA = Math.floor(APPLET.height / 5);
    const yLine = Math.floor((4 * APPLET.height) / 5);
    return {
      A: pt(2 * dx, yA),
      B: pt(dx, yLine),
      C: pt(2.5 * dx, yLine),
      D: pt(4 * dx, yLine),
      showNames: false,
      showHint: false,
      showMidpoints: false,
    };
  }

  /**
   * Drag one of A, B, C, D. Matching UpgradePoints() in the applet, moving
   * B, C or D vertically moves the whole horizontal line BCD with it.
   */
  function withPoint(state, name, p) {
    if (!/^[ABCD]$/.test(name)) return state;
    const q = pt(
      clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin),
      clamp(p.y, APPLET.margin, APPLET.height - APPLET.margin)
    );
    if (name === "A") return { ...state, A: q };
    return {
      ...state,
      B: name === "B" ? q : pt(state.B.x, q.y),
      C: name === "C" ? q : pt(state.C.x, q.y),
      D: name === "D" ? q : pt(state.D.x, q.y),
    };
  }

  /**
   * The three checkboxes of ThreeConcurrentCirclesPanel: names, hint, midpoints.
   * Midpoints is enabled only while hint is on; turning hint off clears midpoints.
   */
  function withFlag(state, flag, on) {
    const val = Boolean(on);
    if (flag === "showNames") return { ...state, showNames: val };
    if (flag === "showHint") {
      return { ...state, showHint: val, showMidpoints: val ? state.showMidpoints : false };
    }
    if (flag === "showMidpoints") {
      if (!state.showHint) return { ...state, showMidpoints: false };
      return { ...state, showMidpoints: val };
    }
    return state;
  }

  /**
   * ThreeConcurrentCirclesCanvas.Compute(), transcribed.
   * NoDraw is true when A is within 1 unit of line BCD or any two of B, C, D
   * are within 1 unit of each other horizontally.
   */
  function compute(state) {
    const { A, B, C, D } = state;
    const lineY = B.y;
    const noDraw =
      Math.abs(A.y - B.y) < 1 ||
      Math.abs(B.x - C.x) < 1 ||
      Math.abs(C.x - D.x) < 1 ||
      Math.abs(D.x - B.x) < 1;

    if (noDraw) {
      return {
        noDraw: true,
        A, B, C, D, lineY,
        circleABC: null, circleABD: null, circleACD: null, circleO: null,
        O1: null, O2: null, O3: null,
        Mb: null, Mc: null, Md: null,
        hintSpans: null, angles: null, concyclicError: null,
      };
    }

    const circleABC = circle(A, B, C);
    const circleACD = circle(A, D, C);
    const circleABD = circle(A, B, D);
    if (!circleABC || !circleACD || !circleABD) {
      return {
        noDraw: true,
        A, B, C, D, lineY,
        circleABC: null, circleABD: null, circleACD: null, circleO: null,
        O1: null, O2: null, O3: null,
        Mb: null, Mc: null, Md: null,
        hintSpans: null, angles: null, concyclicError: null,
      };
    }

    const O1 = circleABC.center;
    const O2 = circleABD.center;
    const O3 = circleACD.center;
    const circleO = circle(O1, O3, O2);
    if (!circleO) {
      return {
        noDraw: true,
        A, B, C, D, lineY,
        circleABC, circleABD, circleACD, circleO: null,
        O1, O2, O3,
        Mb: null, Mc: null, Md: null,
        hintSpans: null, angles: null, concyclicError: null,
      };
    }

    const Mb = midpoint(A, B);
    const Mc = midpoint(A, C);
    const Md = midpoint(A, D);

    const hintSpans = {
      ab: collinearSpan(Mb, O1, O2),
      ac: collinearSpan(Mc, O1, O3),
      ad: collinearSpan(Md, O3, O2),
    };

    const angles = {
      ADB: angle(D, A, B),
      AO2O1: angle(O2, A, O1),
      AO3O1: angle(O3, A, O1),
    };

    const concyclicError = Math.abs(distance(A, circleO.center) - circleO.radius);

    return {
      noDraw: false,
      A, B, C, D, lineY,
      circleABC, circleABD, circleACD, circleO,
      O1, O2, O3,
      Mb, Mc, Md,
      hintSpans, angles, concyclicError,
    };
  }

  return {
    APPLET, start, withPoint, withFlag, compute,
    distance, midpoint, angle, foot, circumcenter, circle, collinearSpan,
  };
})();
