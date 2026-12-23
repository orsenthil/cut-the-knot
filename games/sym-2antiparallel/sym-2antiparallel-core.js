"use strict";

/*
 * Sym2antiparallelCore: Bogomolny's "Symmedian and 2 Antiparallels".
 *
 * Triangle ABC. The symmedian from C is the mirror image of the median in the
 * bisector of the angle at C. It meets AB in S, where AS : SB = CA^2 : CB^2.
 * T is a point of the line CS. Through T the applet draws the three
 * antiparallels, one for each corner: a line is antiparallel to the opposite
 * side when it cuts the other two sides so that the little triangle it
 * makes is similar to ABC the other way round. Written as the applet does it,
 * the antiparallel at corner V is the line through T parallel to the tangent
 * to the circumcircle at V.
 *
 *   at C:  U on CA and V on CB   (antiparallel to AB)
 *   at A:  R on AB and M on AC   (antiparallel to BC)
 *   at B:  L on BC and N on BA   (antiparallel to CA)
 *
 * The idea behind the page's claim: the symmedian CS bisects every
 * antiparallel to AB, so TU = TV. The triangles T R N and so on are isosceles,
 * which gives TR = TN, TL = TV, TM = TU, and then MR = TM + TR = TL + TN = LN.
 *
 * The position is plain data: the corners A, B, C, the place of T on CS as a
 * fraction t (T = C + t (S - C); the applet starts at 0.4 and keeps the
 * fraction when a corner is dragged) and the two display options. No
 * document, no window, no storage; functions return new positions.
 */
const Sym2antiparallelCore = (() => {
  const WIDTH = 400, HEIGHT = 300;   // the applet's suggested size
  const T_START = 0.4;               // Symmedian.CreateMidPoint(0.4)

  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const distance = (p, q) => Math.sqrt(sqDist(p, q));
  const pt = (p) => ({ x: p.x, y: p.y });
  const area2 = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  /** The applet's starting triangle (Reset): size = min(W, H) / 3 = 100. */
  function start() {
    const r = Math.floor(Math.min(WIDTH, HEIGHT) / 3), cx = WIDTH / 2, cy = HEIGHT / 2;
    return {
      A: { x: cx - r, y: cy + 70 },
      B: { x: cx + r, y: cy + 80 },
      C: { x: cx + r * Math.cos(Math.PI / 3), y: cy - r * Math.sin(Math.PI / 3) },
      t: T_START,
      names: true,
      hint: true,
    };
  }

  /** GetSymmedian(C, A, B): the foot of the symmedian from C on AB. */
  function symmedianFoot(C, A, B) {
    let p = sqDist(C, A), q = sqDist(C, B);
    const sum = p + q;
    p /= sum; q /= sum;
    return { x: q * A.x + p * B.x, y: q * A.y + p * B.y };
  }

  /** Circumcentre of a triangle, or null when the points are in a line. */
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < 1e-9) return null;
    const a2 = a.x * a.x + a.y * a.y, b2 = b.x * b.x + b.y * b.y, c2 = c.x * c.x + c.y * c.y;
    return {
      x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
    };
  }

  /** Intersection of line(p1,p2) with line(p3,p4); null when parallel. */
  function intersect(p1, p2, p3, p4) {
    const rx = p2.x - p1.x, ry = p2.y - p1.y, sx = p4.x - p3.x, sy = p4.y - p3.y;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-12) return null;
    const u = ((p3.x - p1.x) * sy - (p3.y - p1.y) * sx) / den;
    return { x: p1.x + rx * u, y: p1.y + ry * u };
  }

  /**
   * GetAntiparallel(P, Q, R, X): through X, parallel to the tangent at P of the
   * circle PQR, cutting line PQ (first point) and line PR (second point).
   */
  function antiparallel(P, Q, R, X) {
    const O = circumcenter(P, Q, R);
    if (!O) return null;
    // The tangent at P is perpendicular to PO.
    const tangent = { x: -(O.y - P.y), y: O.x - P.x };
    const X2 = { x: X.x + tangent.x, y: X.y + tangent.y };
    const first = intersect(X, X2, P, Q), second = intersect(X, X2, P, R);
    if (!first || !second) return null;
    return [first, second];
  }

  /** T on the symmedian, from the stored fraction. */
  function tPoint(state) {
    const S = symmedianFoot(state.C, state.A, state.B);
    return { x: state.C.x + state.t * (S.x - state.C.x), y: state.C.y + state.t * (S.y - state.C.y) };
  }

  /**
   * Everything the page draws and reports. `degenerate` is true when A, B, C
   * are (almost) in a line: no circle, no antiparallels.
   */
  function measurements(state) {
    const { A, B, C } = state;
    if (Math.abs(area2(A, B, C)) < 1) return { degenerate: true };
    const S = symmedianFoot(C, A, B);
    const T = tPoint(state);
    const cu = antiparallel(C, A, B, T), ra = antiparallel(A, B, C, T), bl = antiparallel(B, C, A, T);
    if (!cu || !ra || !bl) return { degenerate: true };
    const [U, V] = cu, [R, M] = ra, [L, N] = bl;
    const len = {
      MR: distance(M, R), LN: distance(L, N), UV: distance(U, V),
      TR: distance(T, R), TN: distance(T, N), TL: distance(T, L),
      TV: distance(T, V), TM: distance(T, M), TU: distance(T, U),
    };
    // T sits on all three antiparallels; between the ends when it is inside.
    const equalMRLN = Math.abs(len.MR - len.LN) < 1e-6 * Math.max(1, len.MR);
    const allEqual = equalMRLN && Math.abs(len.MR - len.UV) < 0.05;
    return { degenerate: false, S, T, U, V, R, M, L, N, len, equalMRLN, allEqual };
  }

  /** The position with corner A, B or C moved to p; T keeps its fraction. */
  function withPoint(state, name, p) {
    if (name === "T") {
      const S = symmedianFoot(state.C, state.A, state.B);
      const dx = S.x - state.C.x, dy = S.y - state.C.y, d2 = dx * dx + dy * dy;
      if (!d2) return state;
      const t = ((p.x - state.C.x) * dx + (p.y - state.C.y) * dy) / d2;
      return Object.assign({}, state, { t });
    }
    return Object.assign({}, state, { [name]: pt(p) });
  }

  function withOptions(state, o) {
    return Object.assign({}, state, o);
  }

  /** The symmedian point K: where the symmedians from C and from A cross. */
  function symmedianPoint(state) {
    const { A, B, C } = state;
    const S = symmedianFoot(C, A, B), S2 = symmedianFoot(A, B, C);
    return intersect(C, S, A, S2);
  }

  /** The fraction t that puts T on the symmedian point K. */
  function tOfSymmedianPoint(state) {
    const K = symmedianPoint(state);
    if (!K) return null;
    const S = symmedianFoot(state.C, state.A, state.B);
    const dx = S.x - state.C.x, dy = S.y - state.C.y;
    return ((K.x - state.C.x) * dx + (K.y - state.C.y) * dy) / (dx * dx + dy * dy);
  }

  return {
    WIDTH, HEIGHT, T_START,
    start, symmedianFoot, circumcenter, antiparallel, tPoint, measurements,
    withPoint, withOptions, symmedianPoint, tOfSymmedianPoint, distance,
  };
})();
