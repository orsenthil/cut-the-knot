"use strict";

/*
 * Three Parallels in a Triangle, from Alexander Bogomolny's applet
 * ThreeParallelsInTriangle.
 *
 * On the side lines of triangle ABC (with BC = a, AC = b, AB = c), six points
 * D, E, K, L, M, N are constructed along the six side rays:
 *   D on ray BC with BD = AB = c,   E on ray AC with AE = AB = c,
 *   K on ray AB with AK = AC = b,   L on ray CB with CL = AC = b,
 *   M on ray CA with CM = BC = a,   N on ray BA with BN = BC = a.
 * Whenever ABC is not equilateral, the three lines DE, KL, and MN are parallel.
 * In vector form (Michel Cabart),
 *   ab * ED = ac * LK = bc * NM = ab * AB + bc * BC + ca * CA,
 * which is symmetric in A, B, C and vanishes only when a = b = c.
 *
 * The three lines are also parallel to the line through the intersections of
 * the external angle bisectors with the opposite sides, and perpendicular to
 * the line OI joining the incenter and circumcenter. Furthermore, the pairs
 * (D, L) on BC, (E, M) on AC, and (K, N) on AB each have the incircle's point
 * of tangency on that side as their exact midpoint.
 *
 * This file is pure logic: no document, no window, no storage. It defines one
 * global, ThreeParallelsInTriangleCore, so the page loads it with a plain
 * <script> and the logic test loads it in Node.
 */
const ThreeParallelsInTriangleCore = (() => {
  // From ThreeParallelsInTriangle.getParameterInfo(): "(400 seems optimal)", "(250 seems optimal)".
  const APPLET = { width: 400, height: 250, hitRadius: 5, margin: 4 };
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Twice the signed area of triangle (a, b, c). */
  function signedArea2(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  /**
   * ThreeParallelsInTriangleCanvas.PlacePoint(p1, p2, p3):
   * Point on ray p1 -> p3 at distance |p1 p2| from p1.
   */
  function placePoint(p1, p2, p3) {
    const d12 = distance(p1, p2);
    const d13 = distance(p1, p3);
    if (d13 < EPS) return null;
    const dx = ((p3.x - p1.x) * d12) / d13;
    const dy = ((p3.y - p1.y) * d12) / d13;
    return pt(p1.x + dx, p1.y + dy);
  }

  /** GeoSDoub.NearestPoint: foot of perpendicular from p to line qr. */
  function foot(p, q, r) {
    const dx = r.x - q.x;
    const dy = r.y - q.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return null;
    const t = ((p.x - q.x) * dx + (p.y - q.y) * dy) / len2;
    return pt(q.x + dx * t, q.y + dy * t);
  }

  /** GeoSDoub.FindIncenter: side-length-weighted average of A, B, C. */
  function incenter(a, b, c) {
    if (Math.abs(signedArea2(a, b, c)) < EPS) return null;
    const bc = distance(b, c);
    const ac = distance(a, c);
    const ab = distance(a, b);
    const perim = bc + ac + ab;
    if (perim < EPS) return null;
    return pt(
      (bc * a.x + ac * b.x + ab * c.x) / perim,
      (bc * a.y + ac * b.y + ab * c.y) / perim
    );
  }

  /**
   * ThreeParallelsInTriangleCanvas.GetIncircle: incenter I, touchpoints
   * Ta (on BC), Tb (on AC), Tc (on AB), and the average of the three distances.
   */
  function getIncircle(a, b, c) {
    const I = incenter(a, b, c);
    if (!I) return null;
    const Tc = foot(I, a, b);
    const Ta = foot(I, b, c);
    const Tb = foot(I, c, a);
    if (!Ta || !Tb || !Tc) return null;
    const radius = (distance(I, Tc) + distance(I, Ta) + distance(I, Tb)) / 3;
    if (!(radius > 1e-6)) return null;
    return { center: I, radius, touch: [Ta, Tb, Tc] };
  }

  /** Circumcenter of triangle ABC in determinant form. */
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

  /**
   * ThreeParallelsInTriangleCanvas.DrawExtraLine(p, q, r):
   * When p lies on line qr outside segment qr, return the extension segment
   * connecting p to the nearer endpoint (q or r); otherwise null.
   */
  function extraSegment(p, q, r) {
    if (!p) return null;
    const dx = r.x - q.x;
    const dy = r.y - q.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return null;
    const t = ((p.x - q.x) * dx + (p.y - q.y) * dy) / len2;
    if (t < -1e-6) return [p, q];
    if (t > 1 + 1e-6) return [p, r];
    return null;
  }

  /** Direction angle of line (p, q) in degrees in [0, 180), or null if p == q. */
  function lineAngleDeg(p, q) {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    if (Math.hypot(dx, dy) < 1e-6) return null;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    deg = ((deg % 180) + 180) % 180;
    if (deg >= 180 - 1e-9) deg = 0;
    return deg;
  }

  /**
   * Initial triangle from ThreeParallelsInTriangleCanvas.init() for
   * WIDTH=400, HEIGHT=250:
   *   A = (W / 2.5, floor(2*H / 3)) = (160, 166)
   *   B = (floor(2*W / 3), floor(2*H / 3)) = (266, 166)
   *   C = (floor(W / 3), floor(H / 4)) = (133, 62)
   * ShowNames starts on so labels match the diagram immediately;
   * construction circles and incircle start off just like the applet.
   */
  function start() {
    return {
      V: [
        pt(APPLET.width / 2.5, Math.floor((APPLET.height * 2) / 3)),
        pt(Math.floor((APPLET.width * 2) / 3), Math.floor((APPLET.height * 2) / 3)),
        pt(Math.floor(APPLET.width / 3), Math.floor(APPLET.height / 4)),
      ],
      showNames: true,
      showConstruction: false,
      showIncircle: false,
    };
  }

  /** Drag a corner inside the canvas. */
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

  /** The three checkboxes of ThreeParallelsInTrianglePanel. */
  function withFlag(state, flag, on) {
    if (!(flag in state) || !/^show/.test(flag)) return state;
    return { ...state, [flag]: Boolean(on) };
  }

  /** Compute all geometric objects for the current triangle. */
  function compute(state) {
    const [A, B, C] = state.V;
    const a = distance(B, C);
    const b = distance(A, C);
    const c = distance(A, B);
    const area2 = Math.abs(signedArea2(A, B, C));
    const maxSide = Math.max(a, b, c);
    const valid = maxSide > 1e-4 && a > 1e-4 && b > 1e-4 && c > 1e-4 && area2 > 0.5 * maxSide;

    if (!valid) {
      return {
        A, B, C,
        sides: { a, b, c },
        valid: false,
        equilateral: false,
        points: null,
        pairs: [],
        circles: [],
        extensions: [],
        incircle: null,
        circumcenter: null,
        commonAngleDeg: null,
      };
    }

    // Exact order from ThreeParallelsInTriangleCanvas.Compute():
    const D = placePoint(B, A, C); // D[0]: on ray BC, BD = AB = c
    const E = placePoint(A, B, C); // E[0]: on ray AC, AE = AB = c
    const K = placePoint(A, C, B); // D[1]: on ray AB, AK = AC = b
    const L = placePoint(C, A, B); // E[1]: on ray CB, CL = AC = b
    const M = placePoint(C, B, A); // D[2]: on ray CA, CM = BC = a
    const N = placePoint(B, C, A); // E[2]: on ray BA, BN = BC = a

    const rawPairs = [
      { a: D, b: E, names: ["D", "E"], side: "c" },
      { a: K, b: L, names: ["K", "L"], side: "b" },
      { a: M, b: N, names: ["M", "N"], side: "a" },
    ];
    const pairs = rawPairs.map((pair) => {
      const len = distance(pair.a, pair.b);
      const validLine = len > 1e-4;
      return {
        ...pair,
        len,
        validLine,
        angleDeg: validLine ? lineAngleDeg(pair.a, pair.b) : null,
      };
    });

    const equilateral = pairs.every((p) => !p.validLine);
    const firstValid = pairs.find((p) => p.validLine);
    const commonAngleDeg = firstValid ? firstValid.angleDeg : null;

    // Six construction circles matching ThreeParallelsInTriangleCanvas.Compute():
    const circles = [
      { center: A, radius: c, pairIndex: 0 }, // CircleAB
      { center: B, radius: c, pairIndex: 0 }, // CircleBA
      { center: A, radius: b, pairIndex: 1 }, // CircleAC
      { center: C, radius: b, pairIndex: 1 }, // CircleCA
      { center: B, radius: a, pairIndex: 2 }, // CircleBC
      { center: C, radius: a, pairIndex: 2 }, // CircleCB
    ];

    // Six side-line extensions matching ThreeParallelsInTriangleCanvas.Draw():
    const extensions = [
      extraSegment(E, A, C),
      extraSegment(D, B, C),
      extraSegment(L, C, B),
      extraSegment(K, A, B),
      extraSegment(N, B, A),
      extraSegment(M, C, A),
    ].filter(Boolean);

    const incircle = getIncircle(A, B, C);
    const O = circumcenter(A, B, C);

    return {
      A, B, C,
      sides: { a, b, c },
      valid: true,
      equilateral,
      points: { D, E, K, L, M, N },
      pairs,
      circles,
      extensions,
      incircle,
      circumcenter: O,
      commonAngleDeg,
    };
  }

  return {
    APPLET,
    start,
    withPoint,
    withFlag,
    compute,
    placePoint,
    foot,
    incenter,
    getIncircle,
    circumcenter,
    extraSegment,
    lineAngleDeg,
    distance,
    midpoint,
    signedArea2,
  };
})();
