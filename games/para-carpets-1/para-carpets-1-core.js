"use strict";

/*
 * Triangle Areas in a Parallelogram II, from Alexander Bogomolny's applet
 * ParaCarpets1. The page puts a point M anywhere inside a parallelogram ABCD
 * and joins it to the four corners. The two triangles on AB and CD (drawn red)
 * always add up to half the parallelogram; the other two (drawn blue) add up
 * to the other half. When M lies on a diagonal, each pair splits into two
 * equal triangles.
 *
 * This is a DOM-free transcription of the applet: MoveablePoint.Fix(2) (the
 * four corners slide horizontally only), UpgradePoints (which moves the
 * companion corner so opposite sides stay parallel), the x-order swap in
 * Compute(), GeoSDoub.NearestPoint for the altitude feet E and F, the
 * FindOrientation test for IsInside, and Draw()'s four filled triangles. It
 * also builds the four little parallelograms behind the page's second proof.
 * No document, no window: it defines only the global ParaCarpets1Core.
 */
const ParaCarpets1Core = (() => {
  /* The applet's canvas is WIDTH x HEIGHT; its page embeds it at 450x400 but
     the coordinates inside the class are these. u = WIDTH/5, v = HEIGHT/5. */
  const WIDTH = 400;
  const HEIGHT = 300;
  const EDGE = 5;                // keep a dragged handle on the board
  const MIN_BASE = 1;            // refuse a collapsed parallelogram
  /* The handles are named after the applet's MoveablePoint fields; the four
     corners they drive are A, B, C and D. */
  const HANDLES = ["Am", "Bm", "Cm", "Dm", "M"];
  const LABELS = { Am: "A", Bm: "B", Cm: "C", Dm: "D", M: "M" };
  const OPTIONS = ["showNames", "showHint"];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copy = (p) => ({ x: p.x, y: p.y });
  const clampPoint = (p) => ({ x: clamp(p.x, EDGE, WIDTH - EDGE), y: clamp(p.y, EDGE, HEIGHT - EDGE) });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);

  /* Twice the signed area, and the plain (positive) area, of a polygon. */
  function signed(pts) {
    let sum = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      sum += cross(p, q);
    }
    return sum / 2;
  }
  const polygonArea = (pts) => Math.abs(signed(pts));
  const triangleArea = (p, q, r) => Math.abs(cross(sub(q, p), sub(r, p))) / 2;

  /* GeoSDoub.FindOrientation(a,b,p): +1 for a positive cross product, -1
     otherwise (even on the boundary, where the cross product is zero). */
  function orientation(a, b, p) {
    return cross(sub(b, a), sub(p, a)) > 0 ? 1 : -1;
  }

  /* InsideTest.IsInside(p,a,b): the dot product of the two vectors from p. */
  const insideSegment = (p, a, b) =>
    (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;

  /* IsInside(): the point must see the four sides in the same orientation.
     The applet calls the sides in the order AB, CD, BC, DA. */
  function insideQuad(p, A, B, C, D) {
    return orientation(p, A, B) === orientation(p, C, D) &&
           orientation(p, B, C) === orientation(p, D, A);
  }

  /* GeoSDoub.NearestPoint(P,A,B): the perpendicular foot on the *line* AB,
     not clamped to the segment. The < 0.1 early return is in the bytecode. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return copy(p);
    const d = sub(b, a);
    const len2 = sqDist(a, b);
    if (!len2) return { x: NaN, y: NaN };
    const t = (d.x * (p.x - a.x) + d.y * (p.y - a.y)) / len2;
    return { x: a.x + d.x * t, y: a.y + d.y * t };
  }

  /** ParaCarpets1Canvas.init(): the five handles at 400x300. */
  function start(options) {
    const o = options || {};
    const u = WIDTH / 5, v = HEIGHT / 5;
    const Am = { x: u, y: HEIGHT - v };
    const Bm = { x: 3 * u, y: Am.y };
    const Cm = { x: WIDTH - u, y: v };
    const Dm = { x: Cm.x - (Bm.x - Am.x), y: v };
    /* DoubLine(Bm,Dm).CreateMidPoint(0.4) = 0.4*Bm + 0.6*Dm. */
    const M = { x: 0.4 * Bm.x + 0.6 * Dm.x, y: 0.4 * Bm.y + 0.6 * Dm.y };
    const s = {
      Am, Bm, Cm, Dm, M,
      showNames: o.showNames === undefined ? false : !!o.showNames,
      showHint: o.showHint === undefined ? false : !!o.showHint,
      noDraw: o.noDraw === undefined ? false : !!o.noDraw,
      explored: false,
      moves: 0,
    };
    for (const name of HANDLES) {
      if (o[name]) s[name] = clampPoint(copy(o[name]));
    }
    return s;
  }

  /** Restore the opening picture, keeping the two checkboxes. */
  function reset(s) {
    return start({ showNames: s.showNames, showHint: s.showHint, moves: s.moves + 1 });
  }

  /** Move a handle the way BetterMover and UpgradePoints do. */
  function movePoint(s, name, target) {
    if (!name || !HANDLES.includes(name) || !target || !finite(target)) return null;
    const p = clampPoint(target);
    const next = Object.assign({}, s);
    const width = s.Bm.x - s.Am.x;

    if (name === "M") {
      next.M = p;
    } else {
      /* CTKMoveableDoub.Fix(2): the four corners keep their y coordinate. */
      const q = { x: p.x, y: s[name].y };
      next[name] = q;
      const w = name === "Am" || name === "Bm" ? width : s.Cm.x - s.Dm.x;
      /* UpgradePoints(): keep the horizontal side lengths equal. */
      if (name === "Am") next.Dm = { x: s.Cm.x - (s.Bm.x - q.x), y: s.Dm.y };
      else if (name === "Bm") next.Cm = { x: s.Dm.x + (q.x - s.Am.x), y: s.Cm.y };
      else if (name === "Cm") next.Dm = { x: q.x - w, y: s.Dm.y };
      else next.Cm = { x: q.x + w, y: s.Cm.y };
      if (Math.abs(next.Bm.x - next.Am.x) < MIN_BASE ||
          Math.abs(next.Cm.x - next.Dm.x) < MIN_BASE) return null;
    }

    const g = compute(next);
    /* mouseDragged/mouseReleased: NoDraw follows whether the *pointer* is
       inside the parallelogram, not whether M is. */
    next.noDraw = !insideQuad(p, g.A, g.B, g.C, g.D);
    next.explored = true;
    next.moves = s.moves + 1;
    return next;
  }

  /** The whole picture: corners, altitude feet, areas and the page's claims. */
  function compute(s) {
    const { Am, Bm, Cm, Dm, M } = s;
    /* Compute(): when the bottom handles cross, the x coordinates swap on
       both horizontal sides. This is a faithful quirk of the applet. */
    const swapped = Am.x >= Bm.x;
    const A = { x: (swapped ? Bm : Am).x, y: Am.y };
    const B = { x: (swapped ? Am : Bm).x, y: Bm.y };
    const C = { x: (swapped ? Dm : Cm).x, y: Cm.y };
    const D = { x: (swapped ? Cm : Dm).x, y: Dm.y };
    const E = nearestPoint(M, A, B);
    const F = nearestPoint(M, C, D);

    const amb = triangleArea(A, M, B);
    const bmc = triangleArea(B, M, C);
    const cmd = triangleArea(C, M, D);
    const dma = triangleArea(D, M, A);
    const red = amb + cmd;
    const blue = bmc + dma;
    const para = polygonArea([A, B, C, D]);
    const half = para / 2;

    /* The page's words: AB = CD, and ME + MF = EF for a point in the strip. */
    const me = finite(E) ? dist(M, E) : NaN;
    const mf = finite(F) ? dist(M, F) : NaN;
    const ef = finite(E) && finite(F) ? dist(E, F) : NaN;

    /* ShowHint(): pink ME and MF, then one end of each base. */
    const hint = finite(E) && finite(F) ? [
      [M, E], [M, F],
      [E, insideSegment(E, A, B) ? A : B],
      [F, insideSegment(F, C, D) ? C : D],
    ] : [];

    return {
      Am, Bm, Cm, Dm, M, A, B, C, D, E, F, swapped,
      inside: insideQuad(M, A, B, C, D),
      inStrip: M.y >= Math.min(A.y, C.y) - 1e-9 && M.y <= Math.max(A.y, C.y) + 1e-9,
      eOnBase: insideSegment(E, A, B),
      fOnBase: insideSegment(F, C, D),
      me, mf, ef, ab: dist(A, B), cd: dist(C, D),
      amb, bmc, cmd, dma, red, blue, para, half,
      onAC: Math.abs(cross(sub(C, A), sub(M, A))) < 1e-9,
      onBD: Math.abs(cross(sub(D, B), sub(M, B))) < 1e-9,
      hint,
    };
  }

  /** Matt Henderson's four small parallelograms, each cut by an M-corner
      diagonal. M = A + u*(B-A) + v*(D-A); inside means 0 <= u,v <= 1. */
  function fourParallelograms(s) {
    const g = compute(s);
    const e = sub(g.B, g.A), f = sub(g.D, g.A), w = sub(g.M, g.A);
    const det = cross(e, f);
    if (Math.abs(det) < 1e-12) return null;
    const u = cross(w, f) / det;
    const v = cross(e, w) / det;
    const P = (a, b) => ({ x: g.A.x + a * e.x + b * f.x, y: g.A.y + a * e.y + b * f.y });
    const cells = [
      { corner: g.A, pts: [g.A, P(u, 0), g.M, P(0, v)] },
      { corner: g.B, pts: [P(u, 0), g.B, P(1, v), g.M] },
      { corner: g.C, pts: [g.M, P(1, v), g.C, P(u, 1)] },
      { corner: g.D, pts: [P(0, v), g.M, P(u, 1), g.D] },
    ];
    return {
      u, v,
      cells: cells.map((c) => {
        const i = c.pts.indexOf(c.corner);
        const j = c.pts.indexOf(g.M);
        const other = c.pts.filter((p) => p !== c.corner && p !== g.M);
        return {
          pts: c.pts,
          area: polygonArea(c.pts),
          halves: [triangleArea(c.pts[j], other[0], c.corner),
                   triangleArea(c.pts[j], other[1], c.corner)],
          /* i and j are opposite corners of the small parallelogram. */
          diagonal: i >= 0 && j >= 0 && Math.abs(i - j) === 2,
        };
      }),
    };
  }

  /** The line under the picture: an illustration has no winner. */
  function describe(s) {
    const g = compute(s);
    const r = (n) => Math.round(n);
    if (g.noDraw) {
      return "The colours are hidden while a point sits outside the parallelogram; drag it back inside to see them.";
    }
    if (!g.inside) {
      return "M is outside the parallelogram now. The two red triangles no longer have to add up to half of it.";
    }
    const parts = [
      `Red: ${r(g.amb)} + ${r(g.cmd)} = ${r(g.red)}.`,
      `Blue: ${r(g.bmc)} + ${r(g.dma)} = ${r(g.blue)}.`,
      `Half the parallelogram is ${r(g.half)}.`,
    ];
    if (g.onAC) parts.push("On diagonal AC the pairs are equal: red triangles match blue ones across the diagonal.");
    else if (g.onBD) parts.push("On diagonal BD the pairs are equal: red triangles match blue ones across the diagonal.");
    if (s.showHint) parts.push(`The pink altitudes are ${r(g.me)} and ${r(g.mf)}, and their sum is the height ${r(g.ef)}.`);
    return parts.join(" ");
  }

  /** No win, loss or finish: this is an illustration to explore. */
  function result() {
    return null;
  }

  /** The moves the UI offers, in the order the applet's panel lists them. */
  function legalMoves(s) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name })),
      ...OPTIONS.map((key) => ({ type: "option", key, value: !s[key] })),
      { type: "reset" },
    ];
  }

  /** Apply one move, returning a new state or null for an unknown move. */
  function move(s, m) {
    if (!m) return null;
    if (m.type === "point") return movePoint(s, m.name, m.point);
    if (m.type === "option") {
      if (!OPTIONS.includes(m.key)) return null;
      return Object.assign({}, s, { [m.key]: !!m.value, explored: true, moves: s.moves + 1 });
    }
    if (m.type === "reset") return reset(s);
    return null;
  }

  return {
    WIDTH, HEIGHT, EDGE, MIN_BASE, HANDLES, LABELS, OPTIONS,
    clamp, clampPoint, copy, sub, cross, dist, sqDist, finite,
    signed, polygonArea, triangleArea, orientation, insideSegment, insideQuad, nearestPoint,
    start, reset, compute, fourParallelograms, describe, result, legalMoves, move,
  };
})();
