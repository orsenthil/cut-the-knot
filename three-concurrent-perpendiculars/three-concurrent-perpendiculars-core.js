"use strict";

/*
 * Three Concurrent Perpendiculars ("Simson Line in Disguise"), from
 * Alexander Bogomolny's applet ThreeConcurrentPerpendiculars.
 *
 * Given a triangle ABC and a point D, erect three perpendiculars at D:
 *   DE perpendicular to DA, meeting line BC at E;
 *   DF perpendicular to DB, meeting line CA at F;
 *   DG perpendicular to DC, meeting line AB at G.
 * (The original page text cyclically permutes the letters E, F, G; the
 * applet itself pairs A with E, B with F and C with G.)
 *
 * The three points E, F, G are always collinear. To see why, draw the three
 * circumcircles C(DFG), C(DGE), C(DEF) with centers A', B', C'. Their
 * radical axes (center lines) B'C', C'A', A'B' are the perpendicular
 * bisectors of DE, DF, DG, so they pass through the midpoints Em, Fm, Gm
 * and are parallel to DA, DB, DC. Moreover D lies on the circumcircle of
 * A'B'C', making Em, Fm, Gm the Simson line of D for triangle A'B'C', and
 * E, F, G its image under scaling by 2 from D. By Maxwell's theorem, the
 * cevians of A'B'C' parallel to the sides of ABC meet at a point D', and
 * D' lies on the line EFG as well.
 *
 * This file is DOM-free logic only: no document, no window, no storage.
 * It defines one global, ThreeConcurrentPerpendicularsCore, so the page
 * loads it with a plain <script> and the logic test loads it in Node.
 */
const ThreeConcurrentPerpendicularsCore = (() => {
  // From <APPLET WIDTH=600 HEIGHT=550> and SetDrawingParams(5, Color.blue).
  const APPLET = { width: 600, height: 550, hitRadius: 5, margin: 6 };
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.Rotate(center, p, PI/2, 1): rotate p around center by +90 deg. */
  function rotate90(center, p) {
    return pt(center.x - (p.y - center.y), center.y + (p.x - center.x));
  }

  /** GeoSDoub.Intersect for two lines given by pairs of points. */
  function intersect(p, q, r, s) {
    const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
    const d = r.y - s.y, e = s.x - r.x, f = r.x * s.y - r.y * s.x;
    const det = a * e - b * d;
    if (!(Math.abs(det) >= EPS)) return null;
    const x = (b * f - c * e) / det;
    const y = (c * d - a * f) / det;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return pt(x, y);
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
    const x = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
    const y = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return pt(x, y);
  }

  /** ThreeConcurrentPerpendicularsCanvas.GetCircle: circumcenter and average radius. */
  function circle(a, b, c) {
    const center = circumcenter(a, b, c);
    if (!center) return null;
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    if (!Number.isFinite(radius)) return null;
    return { center, radius };
  }

  /** Perpendicular distance from point p to the line through a and b. */
  function pointLineDistance(p, a, b) {
    const ab = distance(a, b);
    if (ab < EPS) return null;
    return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / ab;
  }

  /**
   * CTKGeometryPlus.DrawLine(g, p, q, r): for three (nearly) collinear points,
   * return the two extreme endpoints whose segment covers all three.
   */
  function segmentSpan(p, q, r) {
    const pts = [p, q, r].filter(Boolean);
    if (pts.length < 2) return null;
    let best = [pts[0], pts[1]];
    let bestD = -1;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = distance(pts[i], pts[j]);
        if (d > bestD) { bestD = d; best = [pts[i], pts[j]]; }
      }
    }
    return bestD > EPS ? best : null;
  }

  /** Initial configuration from init() at WIDTH=600, HEIGHT=550. */
  function start() {
    const { width: w, height: h } = APPLET;
    const dx = Math.floor(w / 5);
    const dy = Math.floor(h / 5);
    const A = pt(2 * dx, dy);
    const B = pt(Math.floor(w / 4), Math.floor((3 * h) / 4));
    const C = pt(Math.floor(w / 2), Math.floor((11 * h) / 16));
    const D = pt((A.x + B.x + C.x) / 3, (A.y + B.y + C.y) / 3);
    return {
      A, B, C, D,
      showNames: false,
      showPremise: false,
      showStatement: false,
      showHint: false,
    };
  }

  /** Move one of the four draggable points A, B, C, D within the board. */
  function withPoint(state, name, p) {
    if (!/^[ABCD]$/.test(name)) return state;
    const q = pt(
      clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin),
      clamp(p.y, APPLET.margin, APPLET.height - APPLET.margin)
    );
    return { ...state, [name]: q };
  }

  /** Toggle one of the four checkboxes from ThreeConcurrentPerpendicularsPanel. */
  function withFlag(state, flag, on) {
    if (!(flag in state) || !/^show/.test(flag)) return state;
    return { ...state, [flag]: Boolean(on) };
  }

  /**
   * Transcription of ThreeConcurrentPerpendicularsCanvas.Compute().
   * Unlike the applet's leftover coordinate guard (|A.y-B.y|<1 etc.), we
   * compute whenever the underlying lines/circles are geometrically defined
   * and return null for any individual degenerate element.
   */
  function compute(state) {
    const { A, B, C, D } = state;
    const triArea2 = Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x));
    const degenerate = triArea2 < 1e-4;

    const E = !degenerate && distance(D, A) > EPS ? intersect(D, rotate90(D, A), B, C) : null;
    const F = !degenerate && distance(D, B) > EPS ? intersect(D, rotate90(D, B), C, A) : null;
    const G = !degenerate && distance(D, C) > EPS ? intersect(D, rotate90(D, C), A, B) : null;

    const Em = E ? midpoint(D, E) : null;
    const Fm = F ? midpoint(D, F) : null;
    const Gm = G ? midpoint(D, G) : null;

    const circleA = F && G ? circle(D, F, G) : null;
    const circleB = G && E ? circle(D, G, E) : null;
    const circleC = E && F ? circle(D, E, F) : null;

    const Ap = circleA ? circleA.center : null;
    const Bp = circleB ? circleB.center : null;
    const Cp = circleC ? circleC.center : null;

    const AA = Bp && Cp ? intersect(Bp, Cp, B, C) : null;
    const BB = Cp && Ap ? intersect(Cp, Ap, C, A) : null;
    const CC = Ap && Bp ? intersect(Ap, Bp, A, B) : null;

    const outerCircle = Ap && Bp && Cp ? circle(Ap, Bp, Cp) : null;

    let Dp = null;
    if (Ap && Cp && !degenerate) {
      const p4 = pt(Cp.x + (B.x - A.x), Cp.y + (B.y - A.y));
      const p5 = pt(Ap.x + (C.x - B.x), Ap.y + (C.y - B.y));
      Dp = intersect(Cp, p4, Ap, p5);
    }

    const efgSpan = segmentSpan(E, F, G);
    const midLine = segmentSpan(Em, Fm, Gm);

    return {
      A, B, C, D,
      E, F, G,
      Em, Fm, Gm,
      circleA, circleB, circleC,
      Ap, Bp, Cp,
      AA, BB, CC,
      outerCircle,
      Dp,
      efgSpan,
      midLine,
      degenerate,
    };
  }

  return {
    APPLET,
    start,
    withPoint,
    withFlag,
    compute,
    rotate90,
    intersect,
    foot,
    midpoint,
    circumcenter,
    circle,
    pointLineDistance,
    segmentSpan,
    distance,
  };
})();
