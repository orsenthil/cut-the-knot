#!/usr/bin/env node
"use strict";

/*
 * Logic test for segment-trisection/segment-trisection-core.js.
 *
 *   node porting/check-segment-trisection.mjs
 *
 * The applet's init, DoubLine.CreateMidPoint / UpdateMidPoint,
 * GeoSDoub.GetParallelTo / Intersect and DrawParallels are written a second
 * time below, straight from the bytecode, and compared with the core over a
 * grid of triangles with whole-number corners (every slant, both
 * orientations, flat ones included) and every position of T in steps of 1/48.
 * The page's claims are then tried on the same grid.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("segment-trisection/segment-trisection-core.js", "SegmentTrisectionCore");

/* ----------------------------------------------- the applet, a second time */

const P = (x, y) => ({ x, y });
const idiv = (a, b) => Math.trunc(a / b);

function appletInit(w, h) {
  const pts = [
    P(idiv(w * 5, 6), idiv(h * 6, 7)), // "B"
    P(idiv(w, 5), idiv(h * 9, 10)),    // "A"
    P(idiv(w * 2, 5), idiv(h, 6)),     // "C"
  ];
  const t = 0.3; // CreateMidPoint(0.3): m1 * t + m2 * (1 - t)
  const T = P(pts[0].x * t + pts[1].x * (1 - t), pts[0].y * t + pts[1].y * (1 - t));
  return { pts, T };
}

const scalar = (a, b, c, d) => a * c + b * d;

/** DoubLine.UpdateMidPoint on the line (m1, m2), restricted to the segment. */
function updateMidPoint(m1, m2, p) {
  const d2 = scalar(m1.x - m2.x, m1.y - m2.y, m1.x - m2.x, m1.y - m2.y);
  const d = scalar(m1.x - m2.x, m1.y - m2.y, m2.x - p.x, m2.y - p.y);
  let t = -d / d2;
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  return P(m1.x * t + m2.x * (1 - t), m1.y * t + m2.y * (1 - t));
}

function intersect(a, b, c, d) {
  const l4 = a.y - b.y, l6 = b.x - a.x, l8 = a.x * b.y - a.y * b.x;
  const l10 = c.y - d.y, l12 = d.x - c.x, l14 = c.x * d.y - c.y * d.x;
  const l16 = l6 * l14 - l12 * l8;
  const l18 = l8 * l10 - l14 * l4;
  const l20 = l4 * l12 - l10 * l6;
  if (Math.abs(l20) < 1) return P(NaN, NaN);
  return P(l16 / l20, l18 / l20);
}

const parallelTo = (p, a, b) => P(p.x + 100 * (a.x - b.x), p.y + 100 * (a.y - b.y));
const midpoint = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2);

function drawParallels(pts, T) {
  const L3 = midpoint(pts[2], pts[0]);
  const L4 = midpoint(pts[2], pts[1]);
  const L5 = parallelTo(T, L3, pts[1]);
  const L6 = intersect(T, L5, pts[0], pts[2]);
  const L7 = parallelTo(T, L4, pts[0]);
  const L8 = intersect(T, L7, pts[2], pts[1]);
  return {
    Ma: L3, Mb: L4, H: L6, D: L8,
    F: intersect(pts[0], L4, L8, L6),
    E: intersect(pts[1], L3, L8, L6),
    G: intersect(pts[1], L3, pts[0], L4),
    K: intersect(T, L8, pts[1], L3),
    L: intersect(T, L6, pts[0], L4),
  };
}

/* ------------------------------------------------------------- the grid */

const NODES = [];
for (const x of [30, 110, 200, 330]) for (const y of [20, 130, 230]) NODES.push(P(x, y));
const triangles = [];
const flats = [];
for (const A of NODES) for (const B of NODES) for (const Cn of NODES) {
  if (A === B || B === Cn || A === Cn) continue;
  const area2 = (B.x - A.x) * (Cn.y - A.y) - (B.y - A.y) * (Cn.x - A.x);
  (area2 === 0 ? flats : triangles).push({ A, B, C: Cn, area2 });
}
const STEPS = 48;
const at = (tri, k) => {
  const s = k / STEPS;
  return {
    A: tri.A, B: tri.B, C: tri.C, names: false, hint: false,
    T: P(tri.A.x * (1 - s) + tri.B.x * s, tri.A.y * (1 - s) + tri.B.y * s),
  };
};

const near = (p, q, eps = 1e-6) => !!p && !!q && Math.hypot(p.x - q.x, p.y - q.y) < eps;
const close = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
const lerp = (p, q, t) => P(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const offLine = (p, a, b) => Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / dist(a, b);
const angle = (v, p, q) => {
  const u = P(p.x - v.x, p.y - v.y), w = P(q.x - v.x, q.y - v.y);
  return Math.atan2(Math.abs(u.x * w.y - u.y * w.x), u.x * w.x + u.y * w.y);
};

/** Counts the cases that fail a predicate, and reports the first. */
function sweep(label, from, to, test) {
  let bad = 0, n = 0, first = "";
  for (const tri of triangles) {
    for (let k = from; k <= to; k++) {
      const state = at(tri, k);
      n++;
      if (!test(C.figure(state), state, k / STEPS)) {
        if (!bad) first = JSON.stringify({ tri, k });
        bad++;
      }
    }
  }
  check(label, bad === 0 && n > 0, `${bad} of ${n} fail, first ${first}`);
}

/* ------------------------------------------------- 1. the opening picture */

{
  const a = appletInit(400, 250);
  const s = C.start();
  equal("the corners are the applet's", [s.B, s.A, s.C], a.pts);
  check("T starts 30% of the way from A to B", near(s.T, a.T) && close(C.figure(s).s, 0.3));
  check("both checkboxes start off", s.names === false && s.hint === false);
  check("the grid has triangles of both orientations and flat ones",
    triangles.some((t) => t.area2 > 0) && triangles.some((t) => t.area2 < 0) && flats.length > 0);
}

/* -------------------------------- 2. the core against the applet's methods */

for (const name of ["Ma", "Mb", "D", "H", "G", "E", "F", "K", "L"]) {
  sweep(`${name} is where the applet draws it, wherever the applet can`, 0, STEPS, (f, st) => {
    const q = drawParallels([st.B, st.A, st.C], st.T)[name];
    // E at T = A and F at T = B: parallel lines, which rounding may or may not
    // push past the applet's cut-off. The core leaves them out (checked below).
    if ((f.s === 0 && (name === "E" || name === "K")) || (f.s === 1 && (name === "F" || name === "L"))) {
      return f[name] === null;
    }
    return Number.isNaN(q.x) ? f[name] === null : near(f[name], q);
  });
}

{
  // Dragging: any pointer position slides T exactly as the applet's drag does,
  // and a corner drag re-places T from where it was.
  const rand = rng(7);
  let bad = 0;
  let state = C.start();
  let model = appletInit(400, 250);
  for (let i = 0; i < 20000; i++) {
    const p = P(6 + Math.floor(rand() * 389), 6 + Math.floor(rand() * 239));
    const which = Math.floor(rand() * 4);
    if (which === 3) {
      state = C.moveT(state, p);
      model.T = updateMidPoint(model.pts[0], model.pts[1], p);
    } else {
      const index = { B: 0, A: 1, C: 2 }[C.CORNERS[which]];
      const pts = model.pts.slice();
      pts[index] = p;
      if (pts[0].x === pts[1].x && pts[0].y === pts[1].y) continue;
      model.pts = pts;
      state = C.moveCorner(state, C.CORNERS[which], p);
      model.T = updateMidPoint(pts[0], pts[1], model.T);
    }
    if (!near(state.T, model.T, 1e-6)) bad++;
  }
  check("20000 drags leave T where the applet leaves it", bad === 0, `${bad} differ`);

  const s = C.start();
  const onto = C.moveCorner(s, "B", s.A);
  check("B dropped on A puts T there too (the applet's T becomes NaN)", near(onto.T, s.A));
  check("and that triangle is flat", C.figure(onto).flat && C.pieces(onto) === null);
  check("T recovers when B leaves A again", Number.isFinite(C.moveCorner(onto, "B", s.B).T.x));
}

/* -------------------------------------------------- 3. the page's claims */

sweep("claim: DE = DH/3", 1, STEPS, (f) => near(f.E, lerp(f.D, f.H, 1 / 3)));
sweep("claim: FH = DH/3", 0, STEPS - 1, (f) => near(f.F, lerp(f.D, f.H, 2 / 3)));
sweep("claim: DE = EF = FH for every T strictly between A and B", 1, STEPS - 1, (f, st) => {
  const p = C.pieces(st);
  return close(p.DE, p.DH / 3) && close(p.EF, p.DH / 3) && close(p.FH, p.DH / 3) && p.DH > 1;
});
sweep("claim (1): GM_b = BM_b / 3", 0, 0, (f, st) => close(dist(f.G, f.Mb), dist(st.B, f.Mb) / 3));
sweep("claim (2): DK = DT / 3, with K on AM_a", 1, STEPS, (f, st, s) =>
  near(f.K, lerp(f.D, st.T, 1 / 3)) && offLine(f.K, st.A, f.Ma) < 1e-6 && s > 0);
sweep("claim: ADT is ABM_b shrunk about A", 0, STEPS, (f, st, s) =>
  near(st.T, lerp(st.A, st.B, s)) && near(f.D, lerp(st.A, f.Mb, s)));
sweep("the same from B: HL = HT / 3, with L on BM_b", 0, STEPS - 1, (f, st) =>
  near(f.L, lerp(f.H, st.T, 1 / 3)) && offLine(f.L, st.B, f.Mb) < 1e-6);
sweep("claim (3): KE is parallel to TH", 1, STEPS - 1, (f, st) => {
  const u = P(f.E.x - f.K.x, f.E.y - f.K.y), v = P(f.H.x - st.T.x, f.H.y - st.T.y);
  return Math.abs(u.x * v.y - u.y * v.x) < 1e-6 * (1 + Math.hypot(v.x, v.y));
});
sweep("D runs along AM_b and H along M_aB, never leaving the sides", 0, STEPS, (f, st, s) =>
  near(f.D, lerp(st.A, f.Mb, s)) && near(f.H, lerp(f.Ma, st.B, s)));

{
  // Read in the page's order ("lines parallel to AM_a and BM_b ... D and H on
  // AC and BC, respectively") the pairing is the wrong way round.
  let thirds = 0, outside = 0, n = 0;
  for (const tri of triangles) {
    for (let k = 1; k < STEPS; k++) {
      const { A, B, C: c, T } = at(tri, k);
      const Ma = midpoint(B, c), Mb = midpoint(A, c);
      const D = C.meet(T, P(T.x + Ma.x - A.x, T.y + Ma.y - A.y), A, c);
      const H = C.meet(T, P(T.x + Mb.x - B.x, T.y + Mb.y - B.y), B, c);
      n++;
      const sD = C.along(D, A, c);
      if (offLine(D, A, c) < 1e-6 && (sD === 0 || sD === 1)) outside++;
      const E = C.meet(A, Ma, D, H), F = C.meet(B, Mb, D, H);
      if (E && F && near(E, lerp(D, H, 1 / 3)) && near(F, lerp(D, H, 2 / 3))) thirds++;
    }
  }
  check("the page's literal pairing never trisects", thirds === 0, `${thirds} of ${n}`);
  check("and puts D off the side AC every time", outside === n, `${outside} of ${n}`);
}

/* ------------------------------------------------------ 4. the end cases */

sweep("T at A: D = A, H = M_a, DH is the median from A", 0, 0, (f, st) =>
  f.end === "A" && near(f.D, st.A) && near(f.H, f.Ma) && f.E === null && f.K === null);
sweep("T at A: the other median still passes through G, 2/3 along", 0, 0, (f) =>
  near(f.F, f.G) && near(f.F, lerp(f.D, f.H, 2 / 3)));
sweep("T at B: D = M_b, H = B, DH is the median from B", STEPS, STEPS, (f, st) =>
  f.end === "B" && near(f.D, f.Mb) && near(f.H, st.B) && f.F === null && f.L === null);
sweep("T at B: the other median still passes through G, 1/3 along", STEPS, STEPS, (f) =>
  near(f.E, f.G) && near(f.E, lerp(f.D, f.H, 1 / 3)));
sweep("at an end only two of the three lengths are cut by a median", 0, 0, (f, st) => {
  const p = C.pieces(st);
  return p.DE === null && p.EF === null && close(p.FH, p.DH / 3);
});

{
  let ok = true;
  for (const tri of flats) {
    for (let k = 0; k <= STEPS; k += 8) {
      const f = C.figure(at(tri, k));
      const q = drawParallels([tri.B, tri.A, tri.C], at(tri, k).T);
      ok = ok && f.flat && f.D === null && f.E === null && f.F === null && f.H === null &&
        Number.isNaN(q.D.x) && Number.isNaN(q.H.x) && C.pieces(at(tri, k)) === null;
    }
  }
  check("every flat triangle: no D or H, in the core and in the applet", ok);
}

{
  // Slivers with T a hair from an end, where a median runs almost along DH:
  // away from the very ends, both points and all three pieces must exist.
  const A = { x: 6, y: 100 }, B = { x: 394, y: 101 }, Cn = { x: 393, y: 101 };
  let n = 0, bad = 0;
  for (let e = -8.5; e <= -2; e += 0.05) {
    for (const t of [10 ** e, 1 - 10 ** e]) {
      for (const dy of [0, -1]) {
        const a = { x: A.x, y: A.y + dy };
        const state = { A: a, B, C: Cn, T: { x: a.x + (B.x - a.x) * t, y: a.y + (B.y - a.y) * t }, names: false, hint: false };
        const f = C.figure(state), p = C.pieces(state);
        if (f.flat || f.end) continue;
        n++;
        if (!f.E || !f.F || [p.DE, p.EF, p.FH].some((v) => !Number.isFinite(v))) bad++;
      }
    }
  }
  check("slivers with T near an end still have E, F and three lengths", n > 100 && bad === 0, `${bad} of ${n}`);
}

/* --------------------------------------------- 5. what the maths section adds */

sweep("E slides on AM_a from half of AG to G", 1, STEPS, (f, st, s) =>
  near(f.E, lerp(lerp(st.A, f.G, 0.5), f.G, s)));
sweep("F slides on BM_b from G to half of BG", 0, STEPS - 1, (f, st, s) =>
  near(f.F, lerp(f.G, lerp(st.B, f.G, 0.5), s)));
sweep("TKGL is a parallelogram", 1, STEPS - 1, (f, st) =>
  near(P(st.T.x + f.G.x, st.T.y + f.G.y), P(f.K.x + f.L.x, f.K.y + f.L.y)));
sweep("T halfway: DH is parallel to AB, 3/4 as long, and EF = AB/4", STEPS / 2, STEPS / 2, (f, st) =>
  near(P(f.H.x - f.D.x, f.H.y - f.D.y), P(0.75 * (st.B.x - st.A.x), 0.75 * (st.B.y - st.A.y))) &&
  close(dist(f.E, f.F), dist(st.A, st.B) / 4));
sweep("DH passes through G only with T at an end", 1, STEPS - 1, (f) => offLine(f.G, f.D, f.H) > 1e-6);
sweep("E comes before F going from D to H", 1, STEPS - 1, (f) => dist(f.D, f.E) < dist(f.D, f.F));

/* ------------------------------------------------------ 6. the hint's marks */

sweep("hint ticks: the midpoints halve their sides", 0, 0, (f, st) =>
  close(dist(st.A, f.Mb), dist(f.Mb, st.C)) && close(dist(st.B, f.Ma), dist(f.Ma, st.C)));
sweep("hint arcs: angle ATD = angle ABM_b and angle BTH = angle BAM_a", 1, STEPS - 1, (f, st) =>
  close(angle(st.T, st.A, f.D), angle(st.B, st.A, f.Mb)) &&
  close(angle(st.T, st.B, f.H), angle(st.A, st.B, f.Ma)));

/* ------------------------------------------------------- 7. the position */

{
  const s = C.start();
  const copy = JSON.stringify(s);
  C.moveCorner(s, "C", P(1000, -1000));
  C.moveT(s, P(0, 0));
  C.setOption(s, "names", true);
  equal("moves do not change what they are given", JSON.stringify(s), copy);
  equal("a corner is held inside the picture", C.moveCorner(s, "C", P(1000, -1000)).C,
    P(C.WIDTH - C.MARGIN, C.MARGIN));
  check("bad moves are refused", C.moveCorner(s, "T", P(1, 1)) === null &&
    C.moveT(s, P(NaN, 1)) === null && C.setOption(s, "zoom", true) === null);
  const r = C.reset(C.setOption(C.moveCorner(s, "C", P(10, 10)), "hint", true));
  check("reset restores the corners and keeps the boxes", r.hint === true && r.C.x === s.C.x && r.C.y === s.C.y);
  const saved = JSON.stringify(C.position(s));
  check("the saved position is small and plain", saved.length < 1000, `${saved.length} characters`);
  const L = C.position(s).lengths;
  check("the saved lengths show three equal pieces", L.DE === L.EF && L.EF === L.FH);
}

console.log(`     ${triangles.length} triangles, ${flats.length} flat, ${STEPS + 1} places for T`);
done("segment-trisection");
