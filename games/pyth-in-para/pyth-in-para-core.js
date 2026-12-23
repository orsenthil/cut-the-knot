"use strict";

/*
 * PythInPara — Hazard's equal-areas theorem inside a parallelogram, from
 * Alexander Bogomolny's Java applet PythInPara
 * (cut-the-knot.org/pythagoras/PythInPara.shtml; the live page still embeds
 * the applet).  A parallelogram ABCD sits inside MNPQ, with A on MQ and B on
 * MN; C and D are forced by C = P + M - A and D = P + M - B.  Drawing BK
 * parallel to MQ and AS parallel to MN, their crossing Y splits ABCD into two
 * pieces whose areas equal those of QAYK and BNSY.
 *
 * The key idea in this file is that every other labelled point comes from
 * four straight lines (GeoSDoub.GetParallelTo + Intersect): E, K, V and L are
 * parallels meeting the sides or the diagonals; F, H, W, X, Y, S, T and U
 * follow in the applet's exact order.  All the equalities in the page's proof
 * are then just equal base and altitude, which the logic test verifies by
 * shoelace area over thousands of configurations.  Two faithful quirks are
 * kept: AdjustABFromCoef uses CoefA, not CoefB, for the N handle after moving
 * an outer corner, and clicking/dragging on the canvas resets the step buttons.
 *
 * No document, no window, one global; a position is plain data so the page
 * and the tutor can share it.
 */

const PythInParaCore = (() => {
  // The live page embeds the applet at 450 by 400; init() uses integer
  // division for W/5 and H/4 when it plants the four corner handles.
  const WIDTH = 450;
  const HEIGHT = 400;
  const DX = Math.floor(WIDTH / 5);   // 90
  const DY = Math.floor(HEIGHT / 4);  // 100
  const EDGE = 2;                     // keep a handle on the board
  const PARALLEL_EPS = 1;             // GeoSDoub.Intersect's pixel cut-off

  const HANDLES = ["Mm", "Nm", "Pm", "Qm", "A", "B"];
  const CORNERS = ["Mm", "Nm", "Pm", "Qm"];
  const STEPS = [0, 1, 2, 3, 4];
  const POINT_NAMES = ["M", "N", "P", "Q", "A", "B", "C", "D",
    "E", "F", "H", "K", "L", "S", "T", "U", "V", "W", "X", "Y"];

  const START = {
    Mm: { x: DX, y: HEIGHT - DY },                       // (90, 300)
    Nm: { x: 3 * DX, y: HEIGHT - DY },                   // (270, 300)
    Pm: { x: WIDTH - DX, y: DY },                        // (360, 100)
    Qm: { x: WIDTH - DX - 2 * DX, y: DY },               // (180, 100)
  };
  const COEF_A = 0.6;   // A is 0.6 of the way from M to Q
  const COEF_B = 0.3;   // B is 0.3 of the way from M to N

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => {
    const d = sub(p, q);
    return dot(d, d);
  };
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const visible = (p) => finite(p) && p.x >= 0 && p.x <= WIDTH && p.y >= 0 && p.y <= HEIGHT;

  /** DoubLine.CreateMidPoint(t) = t*first + (1-t)*second. */
  const mid = (p, q, t) => ({ x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y });

  /** GeoSDoub.Intersect: |det| < 1 gives a point of NaNs. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.GetParallelTo(p, a, b) = p + 100*(a-b). */
  const parallel = (p, a, b) => ({ x: p.x + 100 * (a.x - b.x), y: p.y + 100 * (a.y - b.y) });

  /** PythInParaCanvas.GetPoint: through p parallel to (first-second), meeting last two. */
  function getPoint(p, first, second, lineA, lineB) {
    const along = parallel(p, first, second);
    return intersect(p, along, lineA, lineB);
  }

  /** InsideTest.IsInside(p, a, b) = (p-a)·(p-b) <= 0. */
  const inside = (p, a, b) => dot(sub(p, a), sub(p, b)) <= 0;

  /** Unsigned shoelace area of a polygon; NaN when any corner is not finite. */
  function area(pts) {
    if (!pts.every(finite)) return NaN;
    let sum = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      sum += p.x * q.y - p.y * q.x;
    }
    return Math.abs(sum) / 2;
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => ({ x: clamp(p.x, EDGE, WIDTH - EDGE), y: p.y });

  /** The whole construction, in board units and in the applet's point order. */
  function compute(state) {
    const raw = state.points || {};
    let M, N, P, Q;
    if ((raw.Mm?.x ?? 0) < (raw.Nm?.x ?? 0)) {
      M = { ...raw.Mm }; N = { ...raw.Nm }; P = { ...raw.Pm }; Q = { ...raw.Qm };
    } else {
      M = { ...raw.Nm }; N = { ...raw.Mm }; P = { ...raw.Qm }; Q = { ...raw.Pm };
    }
    const A = mid(M, Q, 1 - state.coefA);
    const B = mid(M, N, 1 - state.coefB);
    const C = add(sub(P, A), M);   // P - (A - M)
    const D = add(sub(P, B), M);   // P - (B - M)
    const noDraw = !(inside(A, M, Q) && inside(B, M, N));

    const E = getPoint(D, M, Q, M, N);
    const K = getPoint(B, Q, M, Q, P);
    const V = getPoint(A, N, M, M, P);
    const L = getPoint(C, M, N, N, Q);
    const F = intersect(C, D, M, N);
    const dirF = parallel(F, M, Q);
    const H = intersect(P, Q, F, dirF);
    const W = intersect(A, V, F, dirF);
    const X = intersect(D, F, A, W);
    const Y = intersect(A, W, B, K);
    const S = intersect(A, W, N, P);
    const T = intersect(A, W, D, E);
    const U = intersect(L, C, D, E);

    const g = { M, N, P, Q, A, B, C, D, E, F, H, K, L, S, T, U, V, W, X, Y, noDraw };
    g.polygons = {
      MNQP: [M, N, P, Q],
      ABCD: [A, B, C, D],
      QAYK: [Q, A, Y, K],
      BNSY: [B, N, S, Y],
      ABFX: [A, B, F, X],
      YBFW: [Y, B, F, W],
      SNFW: [S, N, F, W],
      DTSP: [D, T, S, P],
      DUCP: [D, U, C, P],
      TENS: [T, E, N, S],
    };
    g.areas = {};
    for (const name in g.polygons) g.areas[name] = area(g.polygons[name]);
    return g;
  }

  /** The position a new picture starts from; options override the handles. */
  function start(options) {
    const o = options || {};
    const state = {
      points: {},
      coefA: COEF_A,
      coefB: COEF_B,
      names: false,
      step: 0,
      moves: 0,
      explored: false,
    };
    for (const name of CORNERS) {
      state.points[name] = finite(o[name]) ? clampPoint(o[name]) : { ...START[name] };
    }
    if (Number.isFinite(o.coefA)) state.coefA = o.coefA;
    if (Number.isFinite(o.coefB)) state.coefB = o.coefB;
    if (typeof o.names === "boolean") state.names = o.names;
    if (STEPS.includes(o.step)) state.step = o.step;
    return state;
  }

  /** PythInParaCanvas.AdjustABFromCoef: note CoefA used twice (applet quirk). */
  function adjustAB(s) {
    const m = s.points.Mm, n = s.points.Nm, q = s.points.Qm;
    const A = {
      x: (1 - s.coefA) * m.x + s.coefA * q.x,
      y: (1 - s.coefA) * m.y + s.coefA * q.y,
    };
    const B = {
      x: (1 - s.coefB) * m.x + s.coefA * n.x,
      y: (1 - s.coefB) * m.y + s.coefA * n.y,
    };
    return { ...s, points: { ...s.points, A, B } };
  }

  /** UpgradePoints for one of the four outer handles: keep the sides parallel. */
  function moveCorner(s, name, target) {
    const p = clampPoint(target);
    const pts = { ...s.points };
    if (name === "Mm") pts.Mm = { x: p.x, y: pts.Mm.y }, pts.Qm = { x: pts.Pm.x - (pts.Nm.x - p.x), y: pts.Qm.y };
    else if (name === "Nm") pts.Nm = { x: p.x, y: pts.Nm.y }, pts.Pm = { x: pts.Qm.x + (p.x - pts.Mm.x), y: pts.Pm.y };
    else if (name === "Pm") pts.Pm = { x: p.x, y: pts.Pm.y }, pts.Qm = { x: p.x - (pts.Nm.x - pts.Mm.x), y: pts.Qm.y };
    else pts.Qm = { x: p.x, y: pts.Qm.y }, pts.Pm = { x: p.x + (pts.Nm.x - pts.Mm.x), y: pts.Pm.y };
    return adjustAB({ ...s, points: pts });
  }

  /** UpgradePoints for A or B: project onto its side, then recover the coefficient. */
  function moveRider(s, name, target) {
    const g = compute(s);
    const first = name === "A" ? g.M : g.M;
    const second = name === "A" ? g.Q : g.N;
    const len2 = sqDist(first, second);
    if (!Number.isFinite(len2) || len2 === 0) return null;
    const t = dot(sub(first, target), sub(first, second)) / len2;
    if (!Number.isFinite(t)) return null;
    return { ...s, [name === "A" ? "coefA" : "coefB"]: t };
  }

  /** The moves the applet offers: six handles, Show names, Step 0..4, Reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name })),
      { type: "names" },
      { type: "step", step: state.step + 1 },
      { type: "reset" },
    ];
  }

  /** Apply one move; an impossible move leaves the picture alone. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const target = clampPoint(m.point);
      if (CORNERS.includes(m.name)) next = moveCorner(state, m.name, target);
      else next = moveRider(state, m.name, target);
      // mousePressed() calls Reset() before every drag: the proof restarts.
      if (next) next = { ...next, step: 0 };
    } else if (m.type === "names") {
      next = { ...state, names: m.value === undefined ? !state.names : !!m.value };
    } else if (m.type === "step") {
      if (!Number.isInteger(m.step) || m.step < 1 || m.step > 5 || m.step !== state.step + 1) return null;
      next = { ...state, step: m.step };
    } else if (m.type === "reset") {
      next = { ...state, step: 0 };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** Which parallelogram each Step button slides, straight from the bytecode. */
  function slide(state) {
    const g = compute(state);
    if (state.step < 2 || state.step > 5) return null;
    const slides = {
      2: { from: g.polygons.ABCD, to: g.polygons.ABFX, name: "ABCD → ABFX" },
      3: { from: g.polygons.ABFX, to: g.polygons.YBFW, name: "ABFX → YBFW" },
      4: { from: g.polygons.SNFW, to: g.polygons.DTSP, name: "SNFW → DTSP", fixed: g.polygons.BNSY },
      5: { from: g.polygons.DTSP, to: g.polygons.QAYK, name: "DTSP → QAYK" },
    };
    return slides[state.step] || null;
  }

  /** A short spoken description of the current picture and its areas. */
  function describe(state) {
    const g = compute(state);
    const a = g.areas;
    const fmt = (n) => Number.isFinite(n) ? Math.round(n).toLocaleString("en-US") : "unavailable";
    if (![g.A, g.B, g.C, g.D, g.Y, g.K, g.S].every(finite)) {
      return "That drag put a crossing outside the picture. Move a point back to see the equal areas again.";
    }
    let text;
    switch (state.step) {
      case 0: text = `Parallelogram ABCD has area ${fmt(a.ABCD)}; QAYK and BNSY have areas ${fmt(a.QAYK)} and ${fmt(a.BNSY)}.`; break;
      case 1: text = `Step 0: the helper lines are drawn. ABCD has area ${fmt(a.ABCD)}.`; break;
      case 2: text = `Step 1: ABCD and ABFX both have area ${fmt(a.ABFX)} — same base, same height.`; break;
      case 3: text = `Step 2: ABFX and YBFW both have area ${fmt(a.YBFW)}.`; break;
      case 4: text = `Step 3: SNFW and DTSP both have area ${fmt(a.DTSP)}; BNSY is the other piece.`; break;
      default: text = `Step 4: DTSP and QAYK both have area ${fmt(a.QAYK)}, so the two pieces add to ABCD.`;
    }
    if (g.noDraw) text += " A and B are off their sides, so the helper lines are hidden.";
    if (state.names) text += " Point names are on.";
    return text;
  }

  /** An illustration has nothing to win: the first change counts as explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, DX, DY, EDGE, PARALLEL_EPS, HANDLES, CORNERS, STEPS,
    POINT_NAMES, START, COEF_A, COEF_B,
    start, compute, move, legalMoves, slide, describe, result,
    adjustAB, moveCorner, moveRider, area, intersect, parallel, getPoint,
    inside, mid, add, sub, mul, dot, cross, sqDist, dist, finite, visible, clampPoint,
  };
})();
