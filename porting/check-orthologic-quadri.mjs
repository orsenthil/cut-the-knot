#!/usr/bin/env node
"use strict";

/*
 * Logic test for orthologic-quadri/orthologic-quadri-core.js.
 *
 *   node porting/check-orthologic-quadri.mjs
 *
 * Checks (1) the applet's decoded reset quadrilateral, its three checkboxes
 * and its four corner moves; (2) a second, literal transcription of the
 * applet's GeoSDoub.FindAltitude / GetParallelTo / Intersect and
 * OrthologicQuadriCanvas.Compute over a full small grid and thousands of
 * random quadrilaterals, including the degenerate ones where the applet
 * returns NaN; and (3) the page's exact claim, SH perpendicular to PQ, plus
 * the Maxwell concurrence the proof uses, independently recomputed from
 * circumcentres and exact line intersections on thousands of convex shapes.
 *
 * The page's claim is confirmed, not corrected: the largest cosine between
 * SH and PQ over the sample is about 3e-11, and zero means a right angle.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("orthologic-quadri/orthologic-quadri-core.js", "OrthologicQuadriCore");

const P = (x, y) => ({ x, y });
const add = (p, q) => P(p.x + q.x, p.y + q.y);
const sub = (p, q) => P(p.x - q.x, p.y - q.y);
const mul = (p, k) => P(p.x * k, p.y * k);
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, t) =>
  Number.isNaN(a) && Number.isNaN(b) ? true :
    Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= t;
const closePoint = (p, q, t) =>
  !!p && !!q && close(p.x, q.x, t) && close(p.y, q.y, t);
const scaleOf = (a, b, c, d) => Math.max(1,
  dist(a, b), dist(b, c), dist(c, d), dist(d, a), dist(a, c), dist(b, d));

/* ------------------------------------------- the applet's arithmetic, again */

/* GeoSDoub.Dist / SqDist, then Intersect: the applet's `if (abs(det) < 1)
 * -> NaN` rule is essential; drawing H and S relies on it. */
function appletSqDist(p, q) {
  return (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
}
function appletDist(p, q) {
  return Math.sqrt(appletSqDist(p, q));
}
function appletIntersect(p, q, r, s) {
  const a1 = p.y - q.y;
  const b1 = q.x - p.x;
  const c1 = p.x * q.y - p.y * q.x;
  const a2 = r.y - s.y;
  const b2 = s.x - r.x;
  const c2 = r.x * s.y - r.y * s.x;
  const det = a1 * b2 - a2 * b1;
  let x = NaN, y = NaN;
  if (!(Math.abs(det) < 1)) {
    x = (b1 * c2 - b2 * c1) / det;
    y = (c1 * a2 - c2 * a1) / det;
  }
  return P(x, y);
}

/* GeoSDoub.FindAltitude(p,q,r) from the helper archive's bytecode. */
function appletAltitude(p, q, r) {
  const second = P(p.x + r.y - q.y, p.y - (r.x - q.x));
  return appletIntersect(p, second, q, r);
}

/* GeoSDoub.GetParallelTo(p,q,r) = p + 100*(q-r). */
function appletParallel(p, q, r) {
  return P(p.x + 100 * (q.x - r.x), p.y + 100 * (q.y - r.y));
}

/* OrthologicQuadriCanvas.init() on the page's 600x450 applet.  The canvas
 * actually receives the panel's centre area, but its own Compute uses the
 * 400x300 fallback rectangle; the corner radii come from min(W,H)/3. */
function appletReset(W = 400, H = 300) {
  const r = Math.min(W, H) / 3;
  const cx = W / 2, cy = H / 2;
  return [
    P(cx + r * Math.cos(0), cy + r * Math.sin(0)),
    P(cx + r * Math.cos(-1.6), cy + r * Math.sin(-1.6)),
    P(cx + r * Math.cos(2.5), cy + r * Math.sin(2.4)), // 2.5 in x, 2.4 in y
    P(cx + r * Math.cos(0.4), cy + r * Math.sin(0.4)),
  ];
}

/* OrthologicQuadriCanvas.Compute(), line for line from the bytecode. */
function appletCompute(A, B, Cc, D) {
  const pairDist = [
    [A, B], [A, Cc], [A, D], [B, Cc], [B, D], [Cc, D],
  ].map(([p, q]) => appletDist(p, q));
  let NoDraw = pairDist.some((d) => d < 1);
  if (NoDraw) return { NoDraw: true };

  const Ah = appletAltitude(A, B, Cc);
  const Bh = appletAltitude(B, Cc, A);
  const Ch = appletAltitude(Cc, A, B);
  const H = appletIntersect(A, Ah, Cc, Ch);
  const As = appletAltitude(A, Cc, D);
  const Cs = appletAltitude(Cc, D, A);
  const Ds = appletAltitude(D, A, Cc);
  const S = appletIntersect(A, As, Cc, Cs);

  const LineADp = [A, D];
  const LineCDp = [Cc, D];
  const LineAD = [H, appletParallel(H, A, D)];
  const LineCD = [H, appletParallel(H, Cc, D)];
  const LineHS = [H, S];
  const Pp = appletIntersect(LineCD[0], LineCD[1], B, Cc);
  const Q = appletIntersect(LineAD[0], LineAD[1], B, A);
  const T = appletIntersect(H, S, Pp, Q);

  NoDraw = NoDraw || Number.isNaN(H.x) || Number.isNaN(H.y)
    || Number.isNaN(S.x) || Number.isNaN(S.y);
  return {
    NoDraw: NoDraw, Ah: Ah, Bh: Bh, Ch: Ch, H: H,
    As: As, Cs: Cs, Ds: Ds, S: S,
    LineADp: LineADp, LineCDp: LineCDp,
    LineAD: LineAD, LineCD: LineCD, LineHS: LineHS,
    P: Pp, Q: Q, T: T,
  };
}

/* ------------------------------------- the page's claim, from other formulas */

function circumcenter(p, q, r) {
  const d = 2 * (p.x * (q.y - r.y) + q.x * (r.y - p.y) + r.x * (p.y - q.y));
  if (Math.abs(d) < 1e-9) return null;
  const p2 = p.x * p.x + p.y * p.y;
  const q2 = q.x * q.x + q.y * q.y;
  const r2 = r.x * r.x + r.y * r.y;
  return P(
    (p2 * (q.y - r.y) + q2 * (r.y - p.y) + r2 * (p.y - q.y)) / d,
    (p2 * (r.x - q.x) + q2 * (p.x - r.x) + r2 * (q.x - p.x)) / d,
  );
}
/* H = A+B+C-2O (the Euler relation) — independent of FindAltitude. */
function orthocenter(p, q, r) {
  const o = circumcenter(p, q, r);
  return o ? P(p.x + q.x + r.x - 2 * o.x, p.y + q.y + r.y - 2 * o.y) : null;
}
/* Exact two-line solve, with no one-unit cut-off. */
function meet(p, q, r, s) {
  const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
  const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
  const det = a1 * b2 - a2 * b1;
  if (det === 0) return null;
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}
function unitCos(u, v) {
  const n = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
  return n > 0 ? Math.abs(dot(u, v) / n) : NaN;
}
function isConvex(a, b, c, d) {
  const cs = [a, b, c, d].map((p, i, all) => {
    const q = all[(i + 1) % 4], r = all[(i + 2) % 4];
    return cross(sub(q, p), sub(r, q));
  });
  return cs.every((v) => v > 1e-6) || cs.every((v) => v < -1e-6);
}
/* The theorem on the page, recomputed without using either the core or the
 * applet's helper arithmetic. */
function pageClaim(a, b, c, d) {
  const H = orthocenter(a, b, c);
  const S = orthocenter(a, c, d);
  if (!H || !S) return null;
  const lineAD = [H, add(H, mul(sub(a, d), 100))];
  const lineCD = [H, add(H, mul(sub(c, d), 100))];
  const p = meet(lineCD[0], lineCD[1], b, c);
  const q = meet(lineAD[0], lineAD[1], b, a);
  const t = meet(H, S, p, q);
  if (!p || !q || !t) return null;
  const scale = scaleOf(a, b, c, d);
  const cos = unitCos(sub(S, H), sub(q, p));
  if (!Number.isFinite(cos) || !Number.isFinite(t.x)) return null;
  return {
    cos: cos,
    perpendicular: cos <= 1e-7,
    tOnHS: Math.abs(cross(sub(t, H), sub(S, H))) / (scale * dist(H, S)) <= 1e-7,
    tOnPQ: Math.abs(cross(sub(t, p), sub(q, p))) / (scale * dist(p, q)) <= 1e-7,
    /* Maxwell's converse, with the pairing A->BP, C->BQ, S->PQ. */
    maxwell: Math.max(
      unitCos(sub(H, a), sub(p, b)),
      unitCos(sub(H, c), sub(q, b)),
      unitCos(sub(H, S), sub(q, p)),
    ) <= 1e-7,
  };
}

/* -------------------------------------------------------- 1. start and rules */

{
  const s = C.start({});
  const reset = appletReset();
  equal("Reset puts corner A at the applet's (300,150)", s.A, reset[0]);
  closePoint("Reset puts corner B at the applet's cos/sin -1.6 point", s.B, reset[1], 1e-12);
  closePoint("Reset puts corner C at the applet's 2.5/2.4 quirk", s.C, reset[2], 1e-12);
  closePoint("Reset puts corner D at the applet's cos/sin 0.4 point", s.D, reset[3], 1e-12);
  check("names are on in the second applet on the page", s.options.names);
  check("hint starts unchecked", !s.options.hint);
  check("statement starts unchecked", !s.options.statement);
  check("an illustration has no win, loss or finish", C.result(s) === null);
  check("a fresh diagram is not marked explored", !s.explored);
  check("the start quadrilateral is convex", isConvex(s.A, s.B, s.C, s.D));
  const g = C.geometry(s);
  check("the start diagram is drawn", !!g && !g.noDraw);
  check("the start diagram satisfies the page's claim", g.claims.perpendicular && g.claims.maxwell);
  check("status explains the right angle", /right angle/.test(C.describe(s)));
  check("options can be off as in the first applet", !C.start({ names: false }).options.names);
}

/* --------------------------------------------------- 2. moves and immutability */

{
  const s = C.start({});
  const a = C.move(s, "A", P(100, 100));
  check("a move marks the picture explored", a.explored && !s.explored);
  check("a move changes only the named corner", C.dist(a.B, s.B) === 0 && C.dist(a.C, s.C) === 0);
  equal("a move places the corner exactly where asked", a.A, P(100, 100));
  check("the old position is untouched", C.dist(s.A, appletReset()[0]) === 0);
  equal("a corner outside the board is clamped", C.move(s, "B", P(-5, 999)).B, C.clamp(P(-5, 999)));
  check("an unknown corner is refused", C.move(s, "E", P(1, 1)) === s);
  check("a non-finite corner is refused", C.move(s, "D", P(NaN, 1)) === s);
  const h = C.setOption(s, "hint", true);
  check("the hint toggle is stored and marks it explored", h.options.hint && h.explored);
  check("the statement toggle is stored", C.setOption(h, "statement", true).options.statement);
  check("an unknown option is refused", C.setOption(s, "colour", true) === s);
  const back = C.reset(h);
  check("reset keeps the options and the explored mark", back.explored && back.options.hint);
  check("reset restores all four corners", [back.A, back.B, back.C, back.D]
    .every((p, i) => C.dist(p, appletReset()[i]) === 0));
  check("degenerate status asks for a move",
    /Move a corner/.test(C.describe(C.move(s, "B", s.A))));
}

/* ------------------------------- 3. the core against the applet's own method */

function compareWithApplet(a, b, c, d, label) {
  const mine = C.compute(a, b, c, d);
  const theirs = appletCompute(a, b, c, d);
  const appletEarlyStop = Object.keys(theirs).length === 1;
  if (!mine || appletEarlyStop) {
    check(`${label}: both stop at the one-unit rule`, !mine && appletEarlyStop,
      `core ${mine ? "computed" : "null"}, applet ${appletEarlyStop ? "stopped" : "computed"}`);
    return;
  }
  if (theirs.NoDraw) {
    check(`${label}: both refuse to draw`, mine.noDraw && theirs.NoDraw);
    return;
  }
  const tol = 1e-8 * scaleOf(a, b, c, d);
  const fields = [
    "Ah", "Bh", "Ch", "H", "As", "Cs", "Ds", "S", "P", "Q", "T",
  ];
  const bad = fields.filter((k) => !closePoint(mine[k], theirs[k], tol));
  check(`${label}: all eleven constructed points match the bytecode`, bad.length === 0,
    bad.join(","));
  const lines = [
    ["LineADp", mine.A, mine.D, theirs.LineADp],
    ["LineCDp", mine.C, mine.D, theirs.LineCDp],
    ["LineAD", mine.lineAD[0], mine.lineAD[1], theirs.LineAD],
    ["LineCD", mine.lineCD[0], mine.lineCD[1], theirs.LineCD],
    ["LineHS", mine.lineHS[0], mine.lineHS[1], theirs.LineHS],
  ];
  const badLines = lines.filter(([, p, q, want]) =>
    !closePoint(p, want[0], tol) || !closePoint(q, want[1], tol)).map(([n]) => n);
  check(`${label}: all five lines match the bytecode`, badLines.length === 0, badLines.join(","));
}

{
  const reset = appletReset();
  compareWithApplet(...reset, "applet reset");
  /* Every ordered quadruple on a small board grid, including coincident
   * corners, right angles, near-parallel altitudes and crossed shapes. */
  const xs = [20, 100, 200, 300, 380];
  const ys = [20, 90, 150, 210, 280];
  const grid = [];
  for (const x of xs) for (const y of ys) grid.push(P(x, y));
  let n = 0;
  for (const a of grid) for (const b of grid) for (const c of grid) for (const d of grid) {
    compareWithApplet(a, b, c, d, `grid ${n++}`);
  }
  const rand = rng(7022);
  for (let i = 0; i < 1200; i++) {
    const pt = () => P(14 + rand() * 372, 14 + rand() * 272);
    compareWithApplet(pt(), pt(), pt(), pt(), `random ${i}`);
  }
}

/* ------------------------------------------ 4. the page's claim, exhaustively */

{
  const fixed = [
    [P(100, 60), P(320, 90), P(280, 250), P(60, 200)],                // skew quad
    [P(70, 220), P(200, 50), P(330, 220), P(200, 270)],               // kite
    [P(50, 240), P(160, 70), P(350, 110), P(240, 260)],               // parallelogram
    [P(40, 240), P(150, 60), P(360, 60), P(280, 250)],                // trapezoid
    [P(80, 60), P(320, 60), P(320, 240), P(80, 240)],                 // rectangle: see below
  ];
  /* A rectangle is the special case where H=B and S=D: the two parallels
   * through H meet the sides at B as well, so PQ collapses and the applet's
   * intersection of HS with PQ is NaN.  This is the honest limit of the
   * claim, not a counterexample: the right-angle marks cannot be drawn. */
  {
    const g = C.compute(fixed[4][0], fixed[4][1], fixed[4][2], fixed[4][3]);
    check("a rectangle collapses P and Q to B", !!g && C.dist(g.P, fixed[4][1]) === 0
      && C.dist(g.Q, fixed[4][1]) === 0);
    check("a rectangle has no finite intersection T", !!g && Number.isNaN(g.T.x));
    check("a rectangle's status asks for another shape",
      /Move a corner/.test(C.describe({ A: fixed[4][0], B: fixed[4][1], C: fixed[4][2],
        D: fixed[4][3], options: C.start({}).options, explored: true })));
  }
  for (let i = 0; i < fixed.length - 1; i++) {
    const [a, b, c, d] = fixed[i];
    const claim = pageClaim(a, b, c, d);
    check(`fixed convex shape ${i}: the page's SH ⟂ PQ claim`, !!claim && claim.perpendicular,
      claim ? String(claim.cos) : "degenerate");
    const g = C.compute(a, b, c, d);
    check(`fixed convex shape ${i}: core agrees with the claim`,
      !!g && !g.noDraw && g.claims.perpendicular && g.claims.maxwell && g.claims.onLines);
  }

  const rand = rng(240902);
  let tried = 0, tested = 0, worst = 0, worstMaxwell = 0;
  for (let i = 0; i < 6000; i++) {
    const angles = [rand() * 2 * Math.PI, rand() * 2 * Math.PI,
      rand() * 2 * Math.PI, rand() * 2 * Math.PI].sort((p, q) => p - q);
    const pts = angles.map((t) => {
      const r = 30 + rand() * 110;
      return P(200 + r * Math.cos(t), 150 + r * Math.sin(t));
    });
    const [a, b, c, d] = pts;
    if (!isConvex(a, b, c, d)) continue;
    tried++;
    const claim = pageClaim(a, b, c, d);
    const g = C.compute(a, b, c, d);
    if (!claim || !g || g.noDraw || !g.claims.onLines) continue; // applet's det rule
    tested++;
    worst = Math.max(worst, claim.cos);
    worstMaxwell = Math.max(worstMaxwell, g.measures.maxwellError);
    check(`convex sample ${i}: SH ⟂ PQ (independent)`, claim.perpendicular && claim.tOnHS && claim.tOnPQ,
      String(claim.cos));
    check(`convex sample ${i}: core reports the same`, g.claims.perpendicular && g.claims.maxwell
      && g.claims.altitudes && g.claims.parallels && close(claim.cos, g.measures.perpendicularError, 1e-7),
      JSON.stringify(g.measures));
  }
  check("at least 1500 convex quadrilaterals were tested", tested >= 1500, `${tested} of ${tried} convex`);
  check("the largest measured cosine is tiny, so the claim holds", worst < 1e-7, String(worst));
  check("Maxwell's concurrence holds on every sample", worstMaxwell < 1e-7, String(worstMaxwell));
}

/* --------------------------------------- 5. the applet's degenerate behaviour */

{
  const s = C.start({});
  const coincident = C.move(s, "B", s.A);
  check("two corners less than a unit apart give no picture", C.geometry(coincident) === null);
  const almost = C.move(s, "B", P(s.A.x + 0.5, s.A.y));
  check("the one-unit rule uses distance, not equality", C.geometry(almost) === null);
  /* Collinear A,B,C make the A- and C-altitudes parallel: H is NaN and the
   * applet hides the whole construction (NoDraw), just as it does for the
   * rectangle's collapsed PQ. */
  const right = {
    A: P(20, 20), B: P(20, 90), C: P(20, 150), D: P(100, 20),
    options: s.options, explored: true,
  };
  const rg = C.geometry(right);
  check("three collinear corners make H NaN, as in the applet", !!rg && rg.noDraw
    && Number.isNaN(rg.H.x) && Number.isFinite(rg.S.x), JSON.stringify(rg && rg.H));
  check("the status explains that case", /Move a corner/.test(C.describe(right)));
  const nearRight = C.move(s, "B", P(s.A.x - 20, s.A.y + 0.01));
  check("a near-right angle still reports the perpendicularity",
    /right angle/.test(C.describe(nearRight)) || /special case/.test(C.describe(nearRight)));
}

done("orthologic-quadri");
