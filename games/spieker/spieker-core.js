"use strict";

/*
 * SpiekerCore — Bogomolny's applet Spieker, "The Cleavance Center".
 *
 * A cleaver of triangle ABC starts at the midpoint of a side, runs parallel
 * to the bisector of the opposite angle, and ends on the longer of the other
 * two sides; it cuts the perimeter in half. The three cleavers meet at one
 * point, the incenter of the medial triangle (the triangle of the three
 * midpoints): the Spieker center.
 *
 * The code follows SpiekerCanvas.Compute from the bytecode, including its
 * names: LA is where the bisector at A meets BC, MA is the midpoint of BC,
 * DA is the far end of the cleaver from MA, and S is the average of the three
 * pairwise intersections of the cleavers. Intersect, FindAngleBisector and
 * FindIncenter are the applet's GeoSDoub routines; like them, Intersect gives
 * NaN when its determinant is below 1, so a collapsed triangle has no
 * cleavers. compute() reports such points as null.
 *
 * No document, no window, no storage: one global, plain data in and out.
 */
const SpiekerCore = (() => {
  /* The page's applet is 600 x 450; the checkbox panel (22) and the imprint
     strip (10) leave a 600 x 418 canvas. */
  const WIDTH = 600, HEIGHT = 418;
  const EDGE = 12;                       // corners are kept this far inside
  const CORNERS = ["A", "B", "C"];
  const OPTIONS = ["names", "premise", "statement", "circle"];
  const FOOT_NAME_GAP = 10;              // K, L, M are named only this far off a midpoint

  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const distance = (p, q) => Math.sqrt(sqDist(p, q));
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.FindOrientation: +1 or -1. */
  function orientation(p, q, r) {
    const s = r.x * (p.y - q.y) + r.y * (q.x - p.x) + (p.x * q.y - q.x * p.y);
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate: turn q about p by angle, in the sense given. */
  function rotate(p, q, angle, sense) {
    const cs = Math.cos(angle), sn = Math.sin(angle);
    return {
      x: p.x + cs * (q.x - p.x) - sense * sn * (q.y - p.y),
      y: p.y + sense * sn * (q.x - p.x) + cs * (q.y - p.y),
    };
  }

  /** GeoSDoub.Intersect: two infinite lines; NaN when |determinant| < 1. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.ComputeAngle: the angle at p, by the law of cosines. */
  function angleAt(p, q, r) {
    return Math.acos((sqDist(p, q) + sqDist(p, r) - sqDist(q, r)) / 2 / distance(p, q) / distance(p, r));
  }

  /** GeoSDoub.FindAngleBisector(p, q, r): where the bisector at p meets qr. */
  function findAngleBisector(p, q, r) {
    const ray = rotate(p, q, angleAt(p, q, r) / 2, orientation(p, q, r));
    return intersect(p, ray, q, r);
  }

  /** GeoSDoub.FindIncenter: where the bisectors at p and q cross. */
  function findIncenter(p, q, r) {
    const sense = orientation(p, q, r);
    const one = rotate(p, q, angleAt(p, q, r) / 2, sense);
    const two = rotate(q, r, angleAt(q, r, p) / 2, sense);
    return intersect(p, one, q, two);
  }

  /** GeoSDoub.NearestPoint(p, a, b): the foot of p on ab (p itself near a). */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return p;
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /**
   * SpiekerCanvas.GetD(p, q, apex, mid, foot): the line through `mid` parallel
   * to the bisector apex-foot, cut with the longer of the sides apex-p, apex-q.
   */
  function cleaverEnd(p, q, apex, mid, foot) {
    const far = { x: mid.x + 100 * (foot.x - apex.x), y: mid.y + 100 * (foot.y - apex.y) };
    return distance(p, apex) > distance(q, apex)
      ? intersect(mid, far, p, apex)
      : intersect(mid, far, q, apex);
  }

  /** SpiekerCanvas.init(): the opening picture. */
  function start() {
    const w8 = Math.floor(WIDTH / 8), h8 = Math.floor(HEIGHT / 8);
    const A = { x: w8, y: HEIGHT - h8 };
    return {
      A,
      B: { x: WIDTH - w8, y: A.y },
      C: { x: (WIDTH * 3) / 5, y: h8 },
      names: false, premise: false, statement: false, circle: false,
      moves: 0, explored: false,
    };
  }

  /* "Explored": the triangle has been changed and the meeting point marked. */
  function settle(s) {
    return { ...s, explored: s.explored || (s.statement && s.moves > 0) };
  }

  const inside = (p) => ({ x: clamp(p.x, EDGE, WIDTH - EDGE), y: clamp(p.y, EDGE, HEIGHT - EDGE) });

  /** A new position with one corner moved; the old one is untouched. */
  function withPoint(s, name, p) {
    if (!CORNERS.includes(name) || !finite(p)) return s;
    return settle({ ...s, [name]: inside(p), moves: s.moves + 1 });
  }

  /** The whole triangle moved by (dx, dy), as far as the board allows. */
  function shift(s, dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return s;
    const xs = CORNERS.map((n) => s[n].x), ys = CORNERS.map((n) => s[n].y);
    const mx = clamp(dx, Math.min(0, EDGE - Math.min(...xs)), Math.max(0, WIDTH - EDGE - Math.max(...xs)));
    const my = clamp(dy, Math.min(0, EDGE - Math.min(...ys)), Math.max(0, HEIGHT - EDGE - Math.max(...ys)));
    if (!mx && !my) return s;
    const next = { ...s, moves: s.moves + 1 };
    for (const n of CORNERS) next[n] = { x: s[n].x + mx, y: s[n].y + my };
    return settle(next);
  }

  /** One of the applet's four checkboxes. */
  function withOption(s, name, on) {
    if (!OPTIONS.includes(name)) return s;
    return settle({ ...s, [name]: Boolean(on) });
  }

  /** Collinear or coincident corners: there is no triangle. */
  function isDegenerate(s) {
    return !(Math.abs(cross(s.A, s.B, s.C)) >= 1e-7);
  }

  const orNull = (p) => (finite(p) ? p : null);

  /** SpiekerCanvas.Compute and GetCircle: every point the applet draws. */
  function compute(s) {
    const { A, B, C } = s;
    const LA = findAngleBisector(A, B, C), MA = midpoint(B, C);
    const LB = findAngleBisector(B, C, A), MB = midpoint(C, A);
    const LC = findAngleBisector(C, A, B), MC = midpoint(A, B);
    const DA = cleaverEnd(B, C, A, MA, LA);
    const DB = cleaverEnd(C, A, B, MB, LB);
    const DC = cleaverEnd(A, B, C, MC, LC);
    const meets = [
      intersect(MB, DB, MC, DC),
      intersect(MC, DC, MA, DA),
      intersect(MA, DA, MB, DB),
    ];
    const S = {
      x: (meets[0].x + meets[1].x + meets[2].x) / 3,
      y: (meets[0].y + meets[1].y + meets[2].y) / 3,
    };
    const I = findIncenter(MA, MB, MC);
    const r = (distance(I, nearestPoint(I, MB, MC)) +
      distance(I, nearestPoint(I, MC, MA)) +
      distance(I, nearestPoint(I, MA, MB))) / 3;
    const degenerate = isDegenerate(s);
    const keep = (p) => (degenerate ? null : orNull(p));
    return {
      degenerate,
      LA: keep(LA), LB: keep(LB), LC: keep(LC),
      MA, MB, MC,
      DA: keep(DA), DB: keep(DB), DC: keep(DC),
      S: keep(S),
      circle: !degenerate && finite(I) && Number.isFinite(r) ? { x: I.x, y: I.y, r } : null,
      /* How far apart the three pairwise intersections are. */
      spread: !degenerate && meets.every(finite)
        ? Math.max(distance(meets[0], meets[1]), distance(meets[1], meets[2]), distance(meets[2], meets[0]))
        : null,
    };
  }

  /** The applet names the bisector foot (K, L, M) only when clear of the midpoint. */
  function footNamed(foot, mid) {
    return Boolean(foot) && distance(foot, mid) > FOOT_NAME_GAP;
  }

  const sideLengths = (s) => ({ a: distance(s.B, s.C), b: distance(s.C, s.A), c: distance(s.A, s.B) });
  const perimeter = (s) => { const t = sideLengths(s); return t.a + t.b + t.c; };

  /** Closed form of the Spieker center: ((b+c)A + (c+a)B + (a+b)C) / 2(a+b+c). */
  function spiekerPoint(s) {
    const { a, b, c } = sideLengths(s);
    const wa = b + c, wb = c + a, wc = a + b, sum = wa + wb + wc;
    if (!sum) return null;
    return {
      x: (wa * s.A.x + wb * s.B.x + wc * s.C.x) / sum,
      y: (wa * s.A.y + wb * s.B.y + wc * s.C.y) / sum,
    };
  }

  /** The corners opposite a pair of equal sides (to within `tol` units). */
  function equalSidesAt(s, tol) {
    const { a, b, c } = sideLengths(s);
    const out = [];
    if (Math.abs(b - c) <= tol) out.push("A");
    if (Math.abs(c - a) <= tol) out.push("B");
    if (Math.abs(a - b) <= tol) out.push("C");
    return out;
  }

  /** An illustration cannot be won or lost. */
  function result(/* state */) {
    return null;
  }

  return {
    WIDTH, HEIGHT, EDGE, CORNERS, OPTIONS, FOOT_NAME_GAP,
    start, withPoint, shift, withOption, isDegenerate, compute, footNamed,
    distance, midpoint, cross, finite, orientation, rotate, intersect, angleAt,
    findAngleBisector, findIncenter, nearestPoint, cleaverEnd,
    sideLengths, perimeter, spiekerPoint, equalSidesAt, result,
  };
})();
