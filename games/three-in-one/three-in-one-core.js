"use strict";

/*
 * Three in One — the geometry behind Bogomolny's applet ThreeInOne
 * ("Ceva + Menelaus + vanObel").
 *
 * A triangle ABC and a point K. The lines AK, BK, CK meet the opposite sides
 * at D, E, F. The picture is one diagram for three classical theorems:
 *
 *   Ceva      (AF/FB)(BD/DC)(CE/EA) = 1 exactly when AD, BE, CF meet.
 *   Menelaus  a line crossing the sides of a triangle gives the same product
 *             with the opposite sign; here it is the line F-C-K in triangle
 *             ABD: (AF/FB)(BC/CD)(DK/KA) = -1.
 *   van Obel  AK/KD = AE/EC + AF/FB.
 *
 * The applet's two proof modes draw the two standard auxiliary lines:
 *   Proof #1: through A parallel to BC, meeting BE at G and CF at H.
 *   Proof #2: through C parallel to BK, meeting AK at D'.
 * The one idea the code relies on is that all of these are ratios of segments
 * on the same lines, so they are the same for every position of A, B, C, K:
 * they follow from similar triangles, not from where the dots happen to be.
 *
 * All points are plain {x, y} objects in board units. This file is the logic
 * and nothing else: no document, no window, no storage. It defines one global,
 * ThreeInOneCore, so the page loads it with a plain <script> and
 * porting/check-three-in-one.mjs loads it in Node. Functions take a position
 * and return new data; nothing passed in is changed.
 */
const ThreeInOneCore = (() => {
  // GeoSDoub.GetParallelTo walks this far along the direction it is given.
  const PARALLEL = 100;
  // GeoSDoub.Intersect calls a determinant smaller than this "parallel".
  const PARALLEL_EPS = 1;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** The position the applet's Reset builds, from ThreeInOneCanvas.GetPoint. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 400 : o.width;
    const height = o.height === undefined ? 300 : o.height;
    const r = Math.trunc(Math.min(width, height) / 5);
    const cx = Math.trunc(width / 2);
    const cy = Math.trunc(height / 2);
    // GetPoint(i) is at angle 2*PI*(i-1)/3, truncated to whole pixels.
    const fromCircle = (i) => {
      const angle = (2 * Math.PI * (i - 1)) / 3;
      return {
        x: cx + Math.trunc(r * Math.cos(angle)),
        y: cy + Math.trunc(r * Math.sin(angle)),
      };
    };
    const A = fromCircle(0);
    const B = fromCircle(1);
    const C = fromCircle(2);
    const K = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
    return { A, B, C, K };
  }

  function clone(s) {
    return { A: { ...s.A }, B: { ...s.B }, C: { ...s.C }, K: { ...s.K } };
  }

  /**
   * GeoSDoub.Intersect: the intersection of the lines p1p2 and p3p4, or null
   * when the applet's determinant test calls them parallel (|det| < 1).
   */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return null;
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.GetParallelTo(p,q,r): a point on the line through p parallel to qr. */
  function parallelTo(p, q, r) {
    return { x: p.x + PARALLEL * (q.x - r.x), y: p.y + PARALLEL * (q.y - r.y) };
  }

  /** D = AK ∩ BC, E = BK ∩ CA, F = CK ∩ AB. */
  function feet(s) {
    return {
      D: intersect(s.A, s.K, s.B, s.C),
      E: intersect(s.B, s.K, s.A, s.C),
      F: intersect(s.C, s.K, s.A, s.B),
    };
  }

  /** Proof #1: the point P on the parallel through A, and G = AP ∩ BE, H = AP ∩ CF. */
  function proof1(s) {
    const P = parallelTo(s.A, s.B, s.C);
    const { E, F } = feet(s);
    return {
      P,
      G: E ? intersect(s.A, P, s.B, E) : null,
      H: F ? intersect(s.A, P, s.C, F) : null,
    };
  }

  /** Proof #2: the point P on the parallel through C to BK, and D' = CP ∩ AK. */
  function proof2(s) {
    const { D, E } = feet(s);
    if (!D || !E) return { P: null, Dp: null };
    const P = parallelTo(s.C, s.B, E);
    return { P, Dp: intersect(s.C, P, s.A, D) };
  }

  /**
   * The signed ratio PQ/QR along the line P-Q-R. It is positive when Q lies
   * between P and R, negative when it lies on an extension, exactly the
   * convention the cut-the-knot page uses for Menelaus.
   */
  function signedRatio(P, Q, R) {
    const dx = R.x - P.x, dy = R.y - P.y;
    const len = Math.hypot(dx, dy);
    if (!len) return NaN;
    const ux = dx / len, uy = dy / len;
    const pq = (Q.x - P.x) * ux + (Q.y - P.y) * uy;
    const qr = (R.x - Q.x) * ux + (R.y - Q.y) * uy;
    return pq / qr;
  }

  /** Is K strictly inside the triangle (all three barycentric weights positive)? */
  function insideTriangle(s) {
    const side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    const area = side(s.A, s.B, s.C);
    if (area === 0) return false;
    const wA = side(s.B, s.C, s.K), wB = side(s.C, s.A, s.K), wC = side(s.A, s.B, s.K);
    // A point on a side has one weight of 0 up to rounding; it is not inside.
    const eps = 1e-9 * Math.abs(area);
    if (Math.abs(wA) <= eps || Math.abs(wB) <= eps || Math.abs(wC) <= eps) return false;
    return (wA > 0 && wB > 0 && wC > 0) || (wA < 0 && wB < 0 && wC < 0);
  }

  /**
   * All the quantities the page talks about at this position. The signed
   * ratios follow the page's convention; the plain ones are the same numbers
   * with K inside the triangle, where every ratio is positive.
   */
  function ratios(s) {
    const { D, E, F } = feet(s);
    if (!D || !E || !F) {
      return { finite: false, inside: insideTriangle(s), ceva: NaN, cevaLengths: NaN,
        vanObelLeft: NaN, vanObelRight: NaN, menelaus: NaN };
    }
    const ceva = signedRatio(s.A, F, s.B) * signedRatio(s.B, D, s.C) * signedRatio(s.C, E, s.A);
    const cevaLengths =
      (dist(s.A, F) / dist(F, s.B)) * (dist(s.B, D) / dist(D, s.C)) * (dist(s.C, E) / dist(E, s.A));
    const vanObelLeft = signedRatio(s.A, s.K, D);
    const vanObelRight = signedRatio(s.A, E, s.C) + signedRatio(s.A, F, s.B);
    const menelaus = signedRatio(s.A, F, s.B) * signedRatio(s.B, s.C, D) * signedRatio(D, s.K, s.A);
    const all = [ceva, cevaLengths, vanObelLeft, vanObelRight, menelaus];
    return {
      finite: all.every((v) => Number.isFinite(v)), inside: insideTriangle(s),
      ceva, cevaLengths, vanObelLeft, vanObelRight, menelaus,
    };
  }

  /**
   * The page's claims at this position, as true/false. Tolerances are relative
   * to the size of the diagram; a claim that needs a point the applet could not
   * build (parallel lines) is false rather than silently skipped.
   */
  function claims(s) {
    const p = feet(s);
    const r = ratios(s);
    const close = (a, b) => Number.isFinite(a) && Number.isFinite(b) &&
      Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
    const onLine = (q, a, b) => Boolean(q) &&
      Math.abs((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) <=
        1e-9 * Math.hypot(b.x - a.x, b.y - a.y) * Math.max(1, Math.hypot(q.x - a.x, q.y - a.y));
    const out = {
      feetFinite: Boolean(p.D && p.E && p.F),
      feetOnCevians: onLine(p.D, s.A, s.K) && onLine(p.E, s.B, s.K) && onLine(p.F, s.C, s.K),
      feetOnSides: onLine(p.D, s.B, s.C) && onLine(p.E, s.A, s.C) && onLine(p.F, s.A, s.B),
      ceva: close(r.ceva, 1),
      vanObel: close(r.vanObelLeft, r.vanObelRight),
      menelaus: close(r.menelaus, -1),
      proof1: false,
      proof2: false,
    };
    if (out.feetFinite) {
      const q1 = proof1(s);
      const parallel = (u, v, w, z) =>
        close(
          ((v.x - u.x) * (z.y - w.y) - (v.y - u.y) * (z.x - w.x)) /
            (Math.hypot(v.x - u.x, v.y - u.y) * Math.hypot(z.x - w.x, z.y - w.y)),
          0,
        );
      out.proof1 = Boolean(q1.G && q1.H) &&
        onLine(q1.G, s.A, q1.P) && onLine(q1.G, s.B, p.E) &&
        onLine(q1.H, s.A, q1.P) && onLine(q1.H, s.C, p.F) &&
        parallel(q1.G, q1.H, s.B, s.C) &&
        close(dist(s.A, p.F) / dist(p.F, s.B), dist(s.A, q1.H) / dist(s.B, s.C)) &&
        close(dist(s.C, p.E) / dist(p.E, s.A), dist(s.B, s.C) / dist(s.A, q1.G)) &&
        close(dist(s.A, q1.G) / dist(s.B, p.D), dist(s.A, s.K) / dist(s.K, p.D)) &&
        close(dist(s.A, q1.H) / dist(p.D, s.C), dist(s.A, s.K) / dist(s.K, p.D)) &&
        close(dist(s.B, p.D) / dist(p.D, s.C), dist(s.A, q1.G) / dist(s.A, q1.H));
      const q2 = proof2(s);
      out.proof2 = Boolean(q2.Dp) &&
        onLine(q2.Dp, s.A, s.K) &&
        parallel(s.C, q2.Dp, s.B, s.K) &&
        close(signedRatio(s.A, p.E, s.C), signedRatio(s.A, s.K, q2.Dp));
    }
    return out;
  }

  const legalMoves = () => ["A", "B", "C", "K"];

  /** Move one point. The position is not changed; a new one is returned. */
  function movePoint(s, name, p) {
    if (!legalMoves().includes(name) || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return clone(s);
    const next = clone(s);
    next[name] = { x: p.x, y: p.y };
    return next;
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(s, m) {
    if (!m || !m.name || !m.point || !legalMoves().includes(m.name) ||
      !Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
    return movePoint(s, m.name, m.point);
  }

  return {
    start, clone, feet, proof1, proof2, ratios, claims,
    intersect, parallelTo, signedRatio, insideTriangle,
    legalMoves, movePoint, move, dist,
    PARALLEL, PARALLEL_EPS,
  };
})();
