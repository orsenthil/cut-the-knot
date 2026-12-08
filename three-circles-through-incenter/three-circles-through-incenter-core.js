"use strict";

/*
 * Three Circles through the Incenter, from Alexander Bogomolny's applet
 * ThreeCirclesThroughIncenter (illustrating problem 7 of the 2009 Australian
 * Mathematical Olympiad, via Douglas Rogers's symmetry proof).
 *
 * Let I be the incenter of triangle ABC. The circle CircleC through A, B, I
 * meets the line AC again at X and the line BC again at Y. The puzzle asks to
 * show that AX = BY (when AC != BC; when AC = BC the circle is tangent to both
 * lines so X = A, Y = B and AX = BY = 0).
 *
 * The key idea: the internal bisector CI and the external bisectors at A and B
 * meet at the excenter Ic. Because internal and external bisectors are
 * perpendicular, angles IAIc and IBIc are right angles, so IIc is a diameter
 * of CircleC. Its center C' therefore lies on CI, making CircleC and the pair
 * of lines AC, BC symmetric in CI. Reflection in CI swaps A <-> Y and B <-> X,
 * so AX = BY.
 *
 * The construction is a transcription of ThreeCirclesThroughIncenterCanvas.Compute():
 * FindIncenter for I, GetCircle (circumcenter with average radius) for CircleA,
 * CircleB, CircleC, circle-line intersections for X, Y and the three excenters
 * Ia, Ib, Ic, and perpendiculars at A, B, C to AI, BI, CI for the external
 * angle bisectors.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, ThreeCirclesThroughIncenterCore, so the page loads it
 * with a plain <script> and the logic test loads it in Node. The position is
 * plain data, so it can be saved and handed to the tutor as it is.
 */
const ThreeCirclesThroughIncenterCore = (() => {
  // The applet's <APPLET WIDTH=400 HEIGHT=300>, and the 5-point hit radius
  // passed to MoveablePoint.SetDrawingParams in init().
  const APPLET = { width: 400, height: 300, hitRadius: 5, margin: 4 };
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.FindIncenter: vertex average weighted by opposite side lengths. */
  function incenter(a, b, c) {
    const la = distance(b, c);
    const lb = distance(c, a);
    const lc = distance(a, b);
    const perim = la + lb + lc;
    if (!(perim >= EPS)) return null;
    return pt(
      (la * a.x + lb * b.x + lc * c.x) / perim,
      (la * a.y + lb * b.y + lc * c.y) / perim
    );
  }

  /** GeoSDoub.FindCircumcenter, in the applet's determinant form. */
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

  /** ThreeCirclesThroughIncenterCanvas.GetCircle: circumcenter and average radius. */
  function circle(a, b, c) {
    const center = circumcenter(a, b, c);
    if (!center) return null;
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    return { center, radius };
  }

  /** GeoSDoub.Intersect(DoubCircle, DoubLine): 0, 1, or 2 intersection points. */
  function intersectCircleLine(circ, p, q) {
    if (!circ) return [];
    const dx = q.x - p.x, dy = q.y - p.y;
    const len2 = dx * dx + dy * dy;
    if (!(len2 >= EPS)) return [];
    const fx = p.x - circ.center.x, fy = p.y - circ.center.y;
    const b = fx * dx + fy * dy;
    const c = fx * fx + fy * fy - circ.radius * circ.radius;
    let disc = b * b - len2 * c;
    if (disc < -1e-6 * len2 * Math.max(1, circ.radius * circ.radius)) return [];
    if (disc < 0) disc = 0;
    const s = Math.sqrt(disc);
    const t1 = (-b - s) / len2;
    const t2 = (-b + s) / len2;
    return [pt(p.x + dx * t1, p.y + dy * t1), pt(p.x + dx * t2, p.y + dy * t2)];
  }

  /**
   * The applet's Other(pts, known), picking the intersection farther from
   * `known` so tiny chords (near AC = BC) still resolve to the true second
   * intersection instead of hitting the applet's 1-pixel cutoff.
   */
  function other(pts, known) {
    if (!pts || pts.length === 0) return null;
    if (pts.length === 1) return pts[0];
    return distance(pts[0], known) >= distance(pts[1], known) ? pts[0] : pts[1];
  }

  /** CTKGeometryPlus.Perp(v, I, v): a second point on the perpendicular to vI at v. */
  function perpPoint(v, toward) {
    return pt(v.x - (toward.y - v.y), v.y + (toward.x - v.x));
  }

  /** Reflect point p across the line through a and b. */
  function reflect(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (!(len2 >= EPS)) return null;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    const fx = a.x + dx * t, fy = a.y + dy * t;
    return pt(2 * fx - p.x, 2 * fy - p.y);
  }

  /** The triangle the applet builds in init() for WIDTH=400, HEIGHT=300. */
  function start() {
    const { width: w, height: h } = APPLET;
    const cx = w / 2, cy = h / 2;
    const r = Math.min(w, h) / 4.5;
    const at = (ang) => pt(cx + r * Math.cos(ang), cy + r * Math.sin(ang));
    return {
      V: [at(-1.6), at(-4.0), at(-0.4)],
      showStatement: false,
      showPremises: false,
      showHint: false,
      showNames: false,
    };
  }

  /** Drag a corner inside the canvas. The applet itself has no drag clamp. */
  function withPoint(state, name, p) {
    if (!/^[ABC]$/.test(name)) return state;
    const q = pt(
      clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin),
      clamp(p.y, APPLET.margin, APPLET.height - APPLET.margin)
    );
    const V = state.V.slice();
    V[["A", "B", "C"].indexOf(name)] = q;
    return { ...state, V };
  }

  /** The four checkboxes of ThreeCirclesThroughIncenterPanel. */
  function withFlag(state, flag, on) {
    if (!(flag in state) || !/^show/.test(flag)) return state;
    return { ...state, [flag]: Boolean(on) };
  }

  /**
   * Compute(), transcribed. Returns degenerate: true with null derived points
   * when the three vertices are collinear or coincide.
   */
  function compute(state) {
    const [A, B, C] = state.V;
    const scale = Math.max(1, Math.abs(A.x), Math.abs(A.y), Math.abs(B.x), Math.abs(B.y), Math.abs(C.x), Math.abs(C.y));
    const area = Math.abs(cross(sub(B, A), sub(C, A))) / 2;
    if (!(area >= 1e-4 * scale)) {
      return {
        degenerate: true, A, B, C, I: null,
        circles: [null, null, null],
        X: null, Y: null,
        excenters: [null, null, null],
        intLines: [null, null, null],
        extLines: [null, null, null],
        ax: null, by: null, ac: distance(A, C), bc: distance(B, C),
        equalAXBY: null, isosceles: null, scale,
      };
    }

    const I = incenter(A, B, C);
    const circleA = circle(B, C, I);
    const circleB = circle(C, A, I);
    const circleC = circle(A, B, I);
    const circles = [circleA, circleB, circleC];

    const X = other(intersectCircleLine(circleC, A, C), A);
    const Y = other(intersectCircleLine(circleC, B, C), B);

    const Ia = other(intersectCircleLine(circleA, A, I), I);
    const Ib = other(intersectCircleLine(circleB, B, I), I);
    const Ic = other(intersectCircleLine(circleC, C, I), I);
    const excenters = [Ia, Ib, Ic];

    const intLines = [A, B, C].map((v) => ({ p: v, q: I }));
    const extLines = [A, B, C].map((v) => ({ p: v, q: perpPoint(v, I) }));

    const ax = X ? distance(A, X) : null;
    const by = Y ? distance(B, Y) : null;
    const ac = distance(A, C);
    const bc = distance(B, C);
    const equalAXBY = ax !== null && by !== null ? Math.abs(ax - by) < 1e-5 * scale : null;
    const isosceles = Math.abs(ac - bc) < 1e-3 * scale;

    return {
      degenerate: false, A, B, C, I, circles, X, Y, excenters,
      intLines, extLines, ax, by, ac, bc, equalAXBY, isosceles, scale,
    };
  }

  return {
    APPLET, start, withPoint, withFlag, compute,
    incenter, circumcenter, circle, intersectCircleLine, other, perpPoint, reflect, distance,
  };
})();
