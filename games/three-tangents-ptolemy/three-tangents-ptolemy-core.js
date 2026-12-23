"use strict";

/*
 * Three Tangents Ptolemy (Three Points Casey's Theorem), from Alexander
 * Bogomolny's applet ThreeTangentsPtolemy (citing Shklyarsky, Chentsov &
 * Yaglom, Selected Problems and Theorems of Elementary Mathematics, v. 2,
 * Moscow, 1952, #123(a)).
 *
 * Given three points A, B, C and their circumcircle (ABC) of center O and
 * radius r, pick any fourth point S != O and let (S) be the circle centered
 * at S with radius rho = |OS - r|. Then (S) is tangent to (ABC) at the point
 * M on ray OS at distance r from O: externally when OS > r, internally (with
 * (S) inside (ABC)) when 0 < OS < r, and degenerating to the single point M
 * when OS = r.
 *
 * Because every point on (ABC) lies outside (or on) (S), real tangents ATa,
 * BTb, CTc to (S) exist from A, B, and C. If A', B', C' are the second
 * intersections of lines AM, BM, CM with (S), then M is the center of
 * homothety taking (ABC) to (S):
 *   A'M / AM = B'M / BM = C'M / CM = rho / r,
 *   AA' / AM = BB' / BM = CC' / CM = (r +- rho) / r   (+ external, - internal),
 * and by Power of a Point (AM * AA' = ATa^2, etc.):
 *   AM / ATa = BM / BTb = CM / CTc = sqrt(r / (r +- rho)).
 * Dividing Ptolemy's theorem for the cyclic quadrilateral A, B, C, M by this
 * common ratio gives the three-point Casey identity:
 *   - M on arc AB (opposite C): BC * ATa + AC * BTb = AB * CTc
 *   - M on arc BC (opposite A): AB * CTc + AC * BTb = BC * ATa
 *   - M on arc CA (opposite B): AB * CTc + BC * ATa = AC * BTb
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, ThreeTangentsPtolemyCore, so the page loads it with a
 * plain <script> and porting/check-three-tangents-ptolemy.mjs loads it in Node.
 */
const ThreeTangentsPtolemyCore = (() => {
  // From the cut-the-knot page <APPLET WIDTH=560 HEIGHT=500>.
  const APPLET = { width: 560, height: 500, hitRadius: 5, margin: 12 };
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Twice the signed area of triangle (a, b, c). */
  function signedArea2(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  /** Orientation sign of (a, b, c): +1, -1, or 0. */
  function orient(a, b, c) {
    const s = signedArea2(a, b, c);
    return s > EPS ? 1 : (s < -EPS ? -1 : 0);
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

  /** ThreeTangentsPtolemyCanvas.GetCircumcircle: circumcenter and average radius. */
  function getCircumcircle(a, b, c) {
    const center = circumcenter(a, b, c);
    if (!center) return null;
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    if (!(radius > EPS && radius < 1e6)) return null;
    return { center, radius };
  }

  /** CTKGeometryPlus.Prorate(p, q, dist): point on ray p -> q at distance dist from p. */
  function prorate(p, q, dist) {
    const d = distance(p, q);
    if (!(d >= EPS)) return null;
    const t = dist / d;
    return pt(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t);
  }

  /**
   * Exact tangent point from P to circle (S, rho), picking the one on the same
   * side of line PS as ref (matching Tangents.SelectTangent in ComputeTangent).
   */
  function tangentPoint(p, circle, ref) {
    const { center: s, radius: rho } = circle;
    if (rho <= EPS) return pt(s.x, s.y);
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy);
    if (d <= rho + EPS) {
      if (d <= EPS) return pt(s.x, s.y);
      return pt(s.x + (dx / d) * rho, s.y + (dy / d) * rho);
    }
    const ux = dx / d;
    const uy = dy / d;
    const vx = -uy;
    const vy = ux;
    const along = (rho * rho) / d;
    const perp = (rho / d) * Math.sqrt(Math.max(0, d * d - rho * rho));
    const t1 = pt(s.x + along * ux + perp * vx, s.y + along * uy + perp * vy);
    const t2 = pt(s.x + along * ux - perp * vx, s.y + along * uy - perp * vy);
    const oRef = orient(p, s, ref);
    const o1 = orient(p, s, t1);
    return o1 * oRef > 0 ? t1 : t2;
  }

  /**
   * Which arc of circumcircle (ABC) contains M: returns the opposite vertex
   * ("A", "B", or "C") and the arc name ("BC", "CA", or "AB").
   */
  function classifyArc(center, A, B, C, M) {
    const norm = (a) => (a < 0 ? a + 2 * Math.PI : a);
    const items = [
      { key: "A", ang: norm(Math.atan2(A.y - center.y, A.x - center.x)) },
      { key: "B", ang: norm(Math.atan2(B.y - center.y, B.x - center.x)) },
      { key: "C", ang: norm(Math.atan2(C.y - center.y, C.x - center.x)) },
      { key: "M", ang: norm(Math.atan2(M.y - center.y, M.x - center.x)) },
    ];
    items.sort((u, v) => u.ang - v.ang);
    const mIdx = items.findIndex((it) => it.key === "M");
    const opposite = items[(mIdx + 2) % 4].key;
    const arc = opposite === "C" ? "AB" : (opposite === "A" ? "BC" : "CA");
    return { opposite, arc };
  }

  /**
   * The initial layout from ThreeTangentsPtolemyCanvas.Reset() at 560x500:
   *   r0 = floor(min(w, h) / 4) = 125, center = (280, 250),
   *   A at pi/6, B at 5*pi/6 (+0.1 on x), C at 3.765191430678208 rad,
   *   S at 5*pi/3 at distance r0 + 20 = 145 from center.
   * showNames starts true so labels are legible immediately; showExtra starts
   * false to match the applet's uncluttered opening view.
   */
  function start() {
    const r0 = Math.floor(Math.min(APPLET.width, APPLET.height) / 4);
    const cx = Math.floor(APPLET.width / 2);
    const cy = Math.floor(APPLET.height / 2);
    const offset = 20;
    return {
      A: pt(cx + r0 * Math.cos(0.5235987755982988), cy + r0 * Math.sin(0.5235987755982988)),
      B: pt(cx + 0.1 + r0 * Math.cos(2.6179938779914944), cy + r0 * Math.sin(2.6179938779914944)),
      C: pt(cx + r0 * Math.cos(3.765191430678208), cy + r0 * Math.sin(3.765191430678208)),
      S: pt(cx + (r0 + offset) * Math.cos(5.235987755982989), cy + (r0 + offset) * Math.sin(5.235987755982989)),
      showNames: true,
      showExtra: false,
    };
  }

  /** Drag one of the four movable points A, B, C, S inside the board. */
  function withPoint(state, name, p) {
    if (!/^[ABCS]$/.test(name)) return state;
    const q = pt(
      clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin),
      clamp(p.y, APPLET.margin, APPLET.height - APPLET.margin)
    );
    return { ...state, [name]: q };
  }

  /** The two checkboxes of ThreeTangentsPtolemyPanel: names and extra. */
  function withFlag(state, flag, on) {
    if (flag !== "showNames" && flag !== "showExtra") return state;
    return { ...state, [flag]: Boolean(on) };
  }

  /** Compute circles, tangency point M, tangent points Ta/Tb/Tc, extra points A'/B'/C', and identities. */
  function compute(state) {
    const { A, B, C, S } = state;
    const abcCircle = getCircumcircle(A, B, C);
    if (!abcCircle) {
      return {
        A, B, C, S, valid: false, reason: "collinear",
        abcCircle: null, sCircle: null, tangency: null,
        M: null, Ta: null, Tb: null, Tc: null, Ap: null, Bp: null, Cp: null,
        arc: null, opposite: null, lengths: null, ratios: null,
        casey: null, ptolemy: null,
      };
    }

    const O = abcCircle.center;
    const r = abcCircle.radius;
    const dOS = distance(O, S);
    if (dOS < 1e-6) {
      return {
        A, B, C, S, valid: false, reason: "concentric",
        abcCircle, sCircle: { center: S, radius: r }, tangency: "concentric",
        M: null, Ta: null, Tb: null, Tc: null, Ap: null, Bp: null, Cp: null,
        arc: null, opposite: null, lengths: null, ratios: null,
        casey: null, ptolemy: null,
      };
    }

    const rho = Math.abs(dOS - r);
    const sCircle = { center: S, radius: rho };
    const tangency = dOS > r + 1e-7 ? "external" : (dOS < r - 1e-7 ? "internal" : "point");
    const M = prorate(O, S, r);

    const Ta = tangentPoint(A, sCircle, B);
    const Tb = tangentPoint(B, sCircle, C);
    const Tc = tangentPoint(C, sCircle, A);

    // Homothety centered at M mapping (ABC) -> (S) has scale factor k = -rho/r (external) or +rho/r (internal).
    const sign = dOS >= r ? -1 : 1;
    const k = sign * (rho / r);
    const Ap = pt(M.x + k * (A.x - M.x), M.y + k * (A.y - M.y));
    const Bp = pt(M.x + k * (B.x - M.x), M.y + k * (B.y - M.y));
    const Cp = pt(M.x + k * (C.x - M.x), M.y + k * (C.y - M.y));

    const { opposite, arc } = classifyArc(O, A, B, C, M);

    const AB = distance(A, B);
    const BC = distance(B, C);
    const AC = distance(A, C);
    const AM = distance(A, M);
    const BM = distance(B, M);
    const CM = distance(C, M);
    const ATa = distance(A, Ta);
    const BTb = distance(B, Tb);
    const CTc = distance(C, Tc);
    const ApM = distance(Ap, M);
    const BpM = distance(Bp, M);
    const CpM = distance(Cp, M);
    const AAp = distance(A, Ap);
    const BBp = distance(B, Bp);
    const CCp = distance(C, Cp);

    const lengths = {
      r, rho, dOS,
      AB, BC, AC,
      AM, BM, CM,
      ATa, BTb, CTc,
      ApM, BpM, CpM,
      AAp, BBp, CCp,
    };

    const signedSum = dOS >= r ? r + rho : r - rho;
    const ratios = {
      similitude: rho / r,
      secant: signedSum / r,
      tangent: Math.sqrt(r / signedSum),
    };

    let caseyLhs, caseyRhs, ptolemyLhs, ptolemyRhs, caseyFormula, ptolemyFormula;
    if (opposite === "C") {
      caseyLhs = BC * ATa + AC * BTb;
      caseyRhs = AB * CTc;
      ptolemyLhs = BC * AM + AC * BM;
      ptolemyRhs = AB * CM;
      caseyFormula = "BC·ATa + AC·BTb = AB·CTc";
      ptolemyFormula = "BC·AM + AC·BM = AB·CM";
    } else if (opposite === "A") {
      caseyLhs = AB * CTc + AC * BTb;
      caseyRhs = BC * ATa;
      ptolemyLhs = AB * CM + AC * BM;
      ptolemyRhs = BC * AM;
      caseyFormula = "AB·CTc + AC·BTb = BC·ATa";
      ptolemyFormula = "AB·CM + AC·BM = BC·AM";
    } else {
      caseyLhs = AB * CTc + BC * ATa;
      caseyRhs = AC * BTb;
      ptolemyLhs = AB * CM + BC * AM;
      ptolemyRhs = AC * BM;
      caseyFormula = "AB·CTc + BC·ATa = AC·BTb";
      ptolemyFormula = "AB·CM + BC·AM = AC·BM";
    }

    const casey = {
      lhs: caseyLhs,
      rhs: caseyRhs,
      error: Math.abs(caseyLhs - caseyRhs),
      formula: caseyFormula,
    };
    const ptolemy = {
      lhs: ptolemyLhs,
      rhs: ptolemyRhs,
      error: Math.abs(ptolemyLhs - ptolemyRhs),
      formula: ptolemyFormula,
    };

    return {
      A, B, C, S, valid: true, reason: null,
      abcCircle, sCircle, tangency,
      M, Ta, Tb, Tc, Ap, Bp, Cp,
      arc, opposite, lengths, ratios,
      casey, ptolemy,
    };
  }

  return {
    APPLET, start, withPoint, withFlag, compute,
    circumcenter, getCircumcircle, prorate, tangentPoint,
    classifyArc, distance, signedArea2, orient,
  };
})();
