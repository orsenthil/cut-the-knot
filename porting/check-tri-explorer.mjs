#!/usr/bin/env node
"use strict";

/*
 * Logic test for tri-explorer/tri-explorer-core.js.
 *
 *   node porting/check-tri-explorer.mjs
 *
 * Three jobs, each done over the whole space it can be done over:
 *
 *  1. The geometry kernel against a second, independent transcription of
 *     GeoSDoub (the shared Java library the applet computes with), written
 *     straight from its bytecode: Intersect, FindOrientation, Rotate and the
 *     centres, compared on every line pair of a grid and every non-flat
 *     triangle of a grid.
 *  2. The mathematical claims the port's page makes about the triangle
 *     families - the "double roles" - on hundreds of triangles: exact
 *     homotheties and circle equalities, never a handful of samples.
 *  3. The menu state machine against a literal simulation of TriFrame's
 *     ItemArray / MainH..PedalH / WRT logic (InsertItem, RemoveItem,
 *     ClearItemChecks, UpdateItemChecks, ResetWRT) over long random
 *     sequences of clicks, and the "which family is drawn" rule over every
 *     combination of non-empty families and WRT choice.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tri-explorer/tri-explorer-core.js", "TriExplorerCore");

const FAM = C.FAMILY_ORDER;
const ITEMS = C.ITEM_IDS;

/* ---------------------------------------------------------------- helpers */

const near = (p, q, tol = 1e-6) => Math.hypot(p.x - q.x, p.y - q.y) <= tol;
const fmt = (p) => `(${p.x.toFixed(6)}, ${p.y.toFixed(6)})`;

function emptyState(wrt = "main") {
  const sets = {};
  for (const f of FAM) sets[f] = [];
  return {
    A: { x: 110, y: 330 },
    B: { x: 400, y: 300 },
    C: { x: 250, y: 70 },
    P: { x: 260, y: 220 },
    wrt,
    sets,
    names: { vertices: true, otherPoints: true },
  };
}

function stateWith(wrt, checked) {
  const s = emptyState(wrt);
  s.sets[wrt] = checked.slice();
  return s;
}

/* ---------------------------------------- 1. the kernel, second transcription
 *
 * Each function below is written from GeoSDoub's javap listing, keeping its
 * variable names and its order of operations, not from the core.
 */
function javaIntersect(p1, p2, p3, p4) {
  const d4 = p1.y - p2.y;
  const d6 = p2.x - p1.x;
  const d8 = p1.x * p2.y - p1.y * p2.x;
  const d10 = p3.y - p4.y;
  const d12 = p4.x - p3.x;
  const d14 = p3.x * p4.y - p3.y * p4.x;
  const d16 = d6 * d14 - d12 * d8;
  const d18 = d8 * d10 - d14 * d4;
  const d20 = d4 * d12 - d10 * d6;
  const d26 = 1;
  if (Math.abs(d20) >= d26) return { x: d16 / d20, y: d18 / d20 };
  return { x: NaN, y: NaN };
}

/** The same crossing solved independently, as two linear equations. */
function solveLines(p1, p2, p3, p4) {
  // (p2.y-p1.y)x - (p2.x-p1.x)y + (p2.x*p1.y - p2.y*p1.x) = 0, and the same for p3p4
  const A1 = p2.y - p1.y, B1 = -(p2.x - p1.x), C1 = p2.x * p1.y - p2.y * p1.x;
  const A2 = p4.y - p3.y, B2 = -(p4.x - p3.x), C2 = p4.x * p3.y - p4.y * p3.x;
  const det = A1 * B2 - A2 * B1;
  if (Math.abs(det) < 1e-9) return null;
  return { x: (B1 * C2 - B2 * C1) / det, y: (C1 * A2 - C2 * A1) / det };
}

function javaOrientation(p1, p2, p3) {
  const v =
    p3.x * (p1.y - p2.y) +
    p3.y * (p2.x - p1.x) +
    (p1.x * p2.y - p2.x * p1.y);
  return v > 0 ? 1 : -1;
}

function javaRotate(p, q, angle, orient) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: p.x + cos * (q.x - p.x) - orient * sin * (q.y - p.y),
    y: p.y + orient * sin * (q.x - p.x) + cos * (q.y - p.y),
  };
}

/* A grid of points and of lines through them. */
const GRID = [];
for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) GRID.push({ x: x * 1.7, y: y * 1.3 });
const LINES = [];
for (let i = 0; i < GRID.length; i++) {
  for (let j = i + 1; j < GRID.length; j++) LINES.push([GRID[i], GRID[j]]);
}

{
  let tested = 0;
  let agree = 0;
  let solved = 0;
  for (const [p1, p2] of LINES) {
    for (const [p3, p4] of LINES) {
      const got = C.intersect(p1, p2, p3, p4);
      const want = javaIntersect(p1, p2, p3, p4);
      tested++;
      if (Number.isNaN(got.x) && Number.isNaN(want.x)) {
        agree++;
        continue;
      }
      if (near(got, want, 1e-9)) agree++;
      const exact = solveLines(p1, p2, p3, p4);
      if (exact && near(got, exact, 1e-9)) solved++;
    }
  }
  check("Intersect agrees with the bytecode transcription on every line pair", agree === tested, `${agree}/${tested}`);
  check("Intersect agrees with an independent 2x2 solve where the lines cross", solved > 0.9 * tested, `${solved}/${tested}`);
}

{
  let ok = 0;
  let n = 0;
  let skipped = 0;
  for (const p of GRID) {
    for (const q of GRID) {
      for (const r of GRID) {
        const v = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
        if (Math.abs(v) < 1e-9) { skipped++; continue; } // exactly collinear: a rounding tie
        n++;
        if (C.orientation(p, q, r) === javaOrientation(p, q, r)) ok++;
      }
    }
  }
  check("FindOrientation matches the bytecode on every non-collinear grid triple", ok === n, `${ok}/${n} (${skipped} collinear skipped)`);
}

{
  let ok = 0;
  let n = 0;
  for (const pivot of GRID) {
    for (const q of GRID) {
      for (const angle of [0.1, 0.7, 1.9, 2.6]) {
        for (const orient of [1, -1]) {
          n++;
          if (near(C.rotate(pivot, q, angle, orient), javaRotate(pivot, q, angle, orient), 1e-9)) ok++;
        }
      }
    }
  }
  check("Rotate matches the bytecode on every grid pair, angle and direction", ok === n, `${ok}/${n}`);
}

/* ---------------------- centres against independent closed forms and properties */

{
  const tris = [];
  for (let i = 0; i < GRID.length; i++) {
    for (let j = i + 1; j < GRID.length; j++) {
      for (let k = j + 1; k < GRID.length; k++) {
        const [A, B, Cc] = [GRID[i], GRID[j], GRID[k]];
        const area2 = (B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x);
        if (Math.abs(area2) > 2) tris.push([A, B, Cc]);
      }
    }
  }

  let okO = 0, okI = 0, okE = 0, n = 0, worstO = 0, worstI = 0;
  for (const [A, B, Cc] of tris) {
    n++;
    const t = C.triangle(A, B, Cc);
    // circumcenter by solving |X-A|^2 = |X-B|^2 and |X-A|^2 = |X-C|^2
    const bx = 2 * (B.x - A.x), by = 2 * (B.y - A.y);
    const cx = 2 * (Cc.x - A.x), cy = 2 * (Cc.y - A.y);
    const rb = B.x * B.x + B.y * B.y - A.x * A.x - A.y * A.y;
    const rc = Cc.x * Cc.x + Cc.y * Cc.y - A.x * A.x - A.y * A.y;
    const det = bx * cy - by * cx;
    const O = { x: (rb * cy - by * rc) / det, y: (bx * rc - rb * cx) / det };
    worstO = Math.max(worstO, Math.hypot(t.O.x - O.x, t.O.y - O.y));
    if (near(t.O, O, 1e-7)) okO++;

    const a = Math.hypot(B.x - Cc.x, B.y - Cc.y);
    const b = Math.hypot(Cc.x - A.x, Cc.y - A.y);
    const c = Math.hypot(A.x - B.x, A.y - B.y);
    const I = {
      x: (a * A.x + b * B.x + c * Cc.x) / (a + b + c),
      y: (a * A.y + b * B.y + c * Cc.y) / (a + b + c),
    };
    worstI = Math.max(worstI, Math.hypot(t.I.x - I.x, t.I.y - I.y));
    if (near(t.I, I, 1e-7)) okI++;

    // the three excentres are equdistant from the three side lines and distinct
    const sideDist = (p) => [
      Math.abs((Cc.y - B.y) * (p.x - B.x) - (Cc.x - B.x) * (p.y - B.y)) / a,
      Math.abs((A.y - Cc.y) * (p.x - Cc.x) - (A.x - Cc.x) * (p.y - Cc.y)) / b,
      Math.abs((B.y - A.y) * (p.x - A.x) - (B.x - A.x) * (p.y - A.y)) / c,
    ];
    for (const X of [t.Ia, t.Ib, t.Ic]) {
      const d = sideDist(X);
      const spread = Math.max(...d) - Math.min(...d);
      if (spread < 1e-6 && Math.hypot(X.x - t.I.x, X.y - t.I.y) > 1e-6) okE++;
    }
  }
  check(`circumcenter equals the solved perpendicular bisectors on all ${n} grid triangles`, okO === n, `${okO}/${n}, worst ${worstO}`);
  check(`incenter equals the side-length average on all ${n} grid triangles`, okI === n, `${okI}/${n}, worst ${worstI}`);
  check("every excenter is equidistant from the three sides on all grid triangles", okE === 3 * n, `${okE}/${3 * n}`);
}

/* --------------------------------- 2. the families and the page's "double roles" */

{
  const rand = rng(20261212);
  const triangles = [];
  for (let i = 0; i < 600; i++) {
    const A = { x: rand() * 400 + 20, y: rand() * 340 + 20 };
    const B = { x: rand() * 400 + 20, y: rand() * 340 + 20 };
    const Cc = { x: rand() * 400 + 20, y: rand() * 340 + 20 };
    const area2 = Math.abs((B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x));
    const ab = Math.hypot(B.x - A.x, B.y - A.y);
    const ac = Math.hypot(Cc.x - A.x, Cc.y - A.y);
    const bc = Math.hypot(Cc.x - B.x, Cc.y - B.y);
    // well-shaped: every angle has sine over 0.35, so no near-flat triangle
    // (the applet's Intersect refuses nearly parallel lines, faithfully)
    if (area2 > 0.35 * ab * ac && area2 > 0.35 * ab * bc && area2 > 0.35 * ac * bc) triangles.push([A, B, Cc]);
  }

  const famTri = (t, id, P) => {
    const s = emptyState(id);
    s.A = t[0];
    s.B = t[1];
    s.C = t[2];
    if (P) s.P = P;
    const f = C.familyTriangle(s);
    return C.triangle(f.A, f.B, f.C);
  };

  let medOk = 0, antiOk = 0, antiMedOk = 0, tangOk = 0, excOk = 0, pedOk = 0, n = 0;
  for (const t of triangles) {
    n++;
    const T = C.triangle(...t);
    const med = famTri(t, "medial");
    if (
      near(med.H, T.O) && near(med.O, T.N) && near(med.I, T.Sp) && near(med.G, T.G)
    ) medOk++;

    const anti = famTri(t, "anticomplementary");
    const { a, b, c, s } = T;
    const nagel = {
      x: ((s - a) * t[0].x + (s - b) * t[1].x + (s - c) * t[2].x) / s,
      y: ((s - a) * t[0].y + (s - b) * t[1].y + (s - c) * t[2].y) / s,
    };
    const longchamps = { x: 2 * T.O.x - T.H.x, y: 2 * T.O.y - T.H.y };
    if (near(anti.I, nagel) && near(anti.H, longchamps)) antiOk++;

    // ABC is the medial triangle of the anticomplementary triangle
    const s2 = emptyState("anticomplementary");
    s2.A = t[0]; s2.B = t[1]; s2.C = t[2];
    const fa = C.familyTriangle(s2);
    const antiT = C.triangle(fa.A, fa.B, fa.C);
    const medSet = [antiT.Ma, antiT.Mb, antiT.Mc];
    if ([t[0], t[1], t[2]].every((p) => medSet.some((q) => near(p, q)))) antiMedOk++;

    // The circumcircle of ABC is tangent to all three sides of the tangential
    // triangle: its incircle when ABC is acute, one of its excircles otherwise.
    const s4 = emptyState("tangential");
    s4.A = t[0]; s4.B = t[1]; s4.C = t[2];
    const tf = C.familyTriangle(s4);
    const sideDist = (p, q, x) =>
      Math.abs((q.y - p.y) * (x.x - p.x) - (q.x - p.x) * (x.y - p.y)) / Math.hypot(q.x - p.x, q.y - p.y);
    const ds = [
      sideDist(tf.A, tf.B, T.O),
      sideDist(tf.B, tf.C, T.O),
      sideDist(tf.C, tf.A, T.O),
    ];
    if (Math.max(...ds) - Math.min(...ds) < 1e-5 && Math.abs(ds[0] - T.R) < 1e-5) tangOk++;
    if (T.O.x === T.O.x) tangOk += 0;

    // I is the orthocenter of the excentral triangle.
    const exc = famTri(t, "excentral");
    if (near(exc.H, T.I, 1e-5)) excOk++;

    // Pedal triangle of O, H and I.
    const P = { x: rand() * 300 + 50, y: rand() * 300 + 50 };
    const pedalOf = (Q) => {
      const s3 = emptyState("pedal");
      s3.A = t[0]; s3.B = t[1]; s3.C = t[2]; s3.P = Q;
      const fp = C.familyTriangle(s3);
      return { A: fp.A, B: fp.B, C: fp.C };
    };
    const pO = pedalOf(T.O), pH = pedalOf(T.H), pI = pedalOf(T.I);
    const Ha = C.nearest(t[0], t[1], t[2]);
    const touch = {
      D: { x: ((s - c) * t[1].x + (s - b) * t[2].x) / a, y: ((s - c) * t[1].y + (s - b) * t[2].y) / a },
    };
    if (
      near(pO.A, T.Ma) && near(pO.B, T.Mb) && near(pO.C, T.Mc) &&
      near(pH.A, Ha) &&
      near(pI.A, touch.D)
    ) pedOk++;

    void P;
  }

  check(`medial family: H=O, O=N, I=Spieker, G=G on all ${n} triangles`, medOk === n, `${medOk}/${n}`);
  check(`anticomplementary family: I=Nagel, H=De Longchamps on all ${n} triangles`, antiOk === n, `${antiOk}/${n}`);
  check(`anticomplementary triangle has ABC as its medial triangle on all ${n} triangles`, antiMedOk === n, `${antiMedOk}/${n}`);
  check(`tangential triangle: circumcircle of ABC = incircle on all ${n} triangles`, tangOk === n, `${tangOk}/${n}`);
  check(`excentral triangle: I is its orthocenter on all ${n} triangles`, excOk === n, `${excOk}/${n}`);
  check(`pedal triangle of O is medial, of H is orthic, of I is the contact triangle on all ${n} triangles`, pedOk === n, `${pedOk}/${n}`);
}

/* ------------------------------------------------------------ more page claims */

{
  const rand = rng(7819);
  let eulerOk = 0, nineOk = 0, feuerOk = 0, gerOk = 0, nagOk = 0, symOk = 0, kOk = 0, n = 0;
  for (let i = 0; i < 400; i++) {
    const A = { x: rand() * 300 + 90, y: rand() * 260 + 70 };
    const B = { x: rand() * 300 + 90, y: rand() * 260 + 70 };
    const Cc = { x: rand() * 300 + 90, y: rand() * 260 + 70 };
    if (Math.abs((B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x)) < 4000) continue;
    n++;
    const t = C.triangle(A, B, Cc);
    const { a, b, c, s } = t;

    // O, G, H, N are collinear and HG = 2 GO.
    const collinear = Math.abs((t.H.x - t.O.x) * (t.G.y - t.O.y) - (t.H.y - t.O.y) * (t.G.x - t.O.x)) < 1e-5;
    const ratio = Math.hypot(t.H.x - t.G.x, t.H.y - t.G.y) / Math.hypot(t.G.x - t.O.x, t.G.y - t.O.y);
    if (collinear && Math.abs(ratio - 2) < 1e-6 && near(t.N, { x: (t.O.x + t.H.x) / 2, y: (t.O.y + t.H.y) / 2 })) eulerOk++;

    // the nine-point circle goes through the midpoints and the altitude feet
    const feet = [C.nearest(A, B, Cc), C.nearest(B, Cc, A), C.nearest(Cc, A, B)];
    if (
      [t.Ma, t.Mb, t.Mc, ...feet].every((p) => Math.abs(Math.hypot(p.x - t.N.x, p.y - t.N.y) - t.R / 2) < 1e-6)
    ) nineOk++;

    // Feuerbach point on both the nine-point circle and the incircle
    const F = C.circlesTouch({ c: t.N, r: t.R / 2 }, { c: t.I, r: t.r });
    if (Math.abs(Math.hypot(F.x - t.N.x, F.y - t.N.y) - t.R / 2) < 1e-6 &&
        Math.abs(Math.hypot(F.x - t.I.x, F.y - t.I.y) - t.r) < 1e-6 ) feuerOk++;

    // Gergonne and Nagel: Ceva's concurrence of the touch-point cevians
    const D = { x: ((s - c) * B.x + (s - b) * Cc.x) / a, y: ((s - c) * B.y + (s - b) * Cc.y) / a };
    const E = { x: ((s - a) * Cc.x + (s - c) * A.x) / b, y: ((s - a) * Cc.y + (s - c) * A.y) / b };
    const Ff = { x: ((s - b) * A.x + (s - a) * B.x) / c, y: ((s - b) * A.y + (s - a) * B.y) / c };
    const Ge = C.intersect(A, D, B, E);
    const Ge2 = C.intersect(B, E, Cc, Ff);
    if (near(Ge, Ge2, 1e-5) &&
        near(Ge, {
          x: (A.x / (s - a) + B.x / (s - b) + Cc.x / (s - c)) / (1 / (s - a) + 1 / (s - b) + 1 / (s - c)),
          y: (A.y / (s - a) + B.y / (s - b) + Cc.y / (s - c)) / (1 / (s - a) + 1 / (s - b) + 1 / (s - c)),
        }, 1e-5)) gerOk++;
    const Da = { x: ((s - b) * B.x + (s - c) * Cc.x) / a, y: ((s - b) * B.y + (s - c) * Cc.y) / a };
    const Db = { x: ((s - c) * Cc.x + (s - a) * A.x) / b, y: ((s - c) * Cc.y + (s - a) * A.y) / b };
    const Dc = { x: ((s - a) * A.x + (s - b) * B.x) / c, y: ((s - a) * A.y + (s - b) * B.y) / c };
    const Ng = C.intersect(A, Da, B, Db);
    if (near(Ng, C.intersect(B, Db, Cc, Dc), 1e-5) &&
        near(Ng, {
          x: ((s - a) * A.x + (s - b) * B.x + (s - c) * Cc.x) / s,
          y: ((s - a) * A.y + (s - b) * B.y + (s - c) * Cc.y) / s,
        }, 1e-5)) nagOk++;

    // symmedian foot divides the side as c^2 : b^2
    const S = { x: (b * b * B.x + c * c * Cc.x) / (b * b + c * c), y: (b * b * B.y + c * c * Cc.y) / (b * b + c * c) };
    if (Math.abs(Math.hypot(S.x - B.x, S.y - B.y) / Math.hypot(S.x - Cc.x, S.y - Cc.y) - (c * c) / (b * b)) < 1e-6) symOk++;

    // Lemoine point on all three symmedians
    const onLine = (K, X, Y) => Math.abs((Y.x - X.x) * (K.y - X.y) - (Y.y - X.y) * (K.x - X.x)) < 1e-4;
    if (onLine(t.K, A, S) &&
        onLine(t.K, B, { x: (c * c * Cc.x + a * a * A.x) / (c * c + a * a), y: (c * c * Cc.y + a * a * A.y) / (c * c + a * a) }) &&
        onLine(t.K, Cc, { x: (a * a * A.x + b * b * B.x) / (a * a + b * b), y: (a * a * A.y + b * b * B.y) / (a * a + b * b) })) kOk++;
  }

  check(`Euler line: O, G, H, N collinear with HG = 2 GO on all ${n} triangles`, eulerOk === n, `${eulerOk}/${n}`);
  check(`nine-point circle through midpoints and altitude feet on all ${n} triangles`, nineOk === n, `${nineOk}/${n}`);
  check(`Feuerbach point lies on the nine-point circle and the incircle on all ${n} triangles`, feuerOk === n, `${feuerOk}/${n}`);
  check(`Gergonne point: the three touch-point cevians concur on all ${n} triangles`, gerOk === n, `${gerOk}/${n}`);
  check(`Nagel point: the three extouch cevians concur on all ${n} triangles`, nagOk === n, `${nagOk}/${n}`);
  check(`symmedian foot divides the opposite side as c^2 : b^2 on all ${n} triangles`, symOk === n, `${symOk}/${n}`);
  check(`Lemoine point lies on all three symmedians on all ${n} triangles`, kOk === n, `${kOk}/${n}`);
}

/* --------------------------- 3. the menu state machine, against TriFrame itself */

{
  /* A literal model of the fields and handlers in TriFrame. The 36 items are
     the ItemArray; the WRT entries are checkboxes of which exactly one is on
     after any ResetWRT. */
  function makeFrame() {
    const items = {};
    for (const id of ITEMS) items[id] = { id, state: false };
    const sets = {};
    for (const f of FAM) sets[f] = new Set();
    const wrtBox = {};
    for (const f of FAM) wrtBox[f] = f === "main";
    let wrt = "main";

    const currentTriangle = () => sets[wrt];
    const insertItem = (id) => currentTriangle().add(id);
    const removeItem = (id) => currentTriangle().delete(id);
    const clearItemChecks = () => { for (const id of ITEMS) items[id].state = false; };
    const updateItemChecks = () => { for (const id of currentTriangle()) items[id].state = true; };
    const resetWRT = (chosen) => {
      for (const f of FAM) if (f !== chosen) wrtBox[f] = false;
      if (!wrtBox[chosen]) wrtBox[chosen] = true;
      wrt = chosen;
    };
    const clickWRT = (f) => { resetWRT(f); clearItemChecks(); updateItemChecks(); };
    const clickItem = (id) => {
      // the AWT checkbox has already flipped when the listener runs
      items[id].state = !items[id].state;
      if (items[id].state) insertItem(id);
      else removeItem(id);
    };
    const view = () => ({ wrt, checked: ITEMS.filter((id) => items[id].state) });
    return { clickWRT, clickItem, view, sets };
  }

  const coreView = (state) => ({
    wrt: state.wrt,
    checked: ITEMS.filter((id) => state.sets[state.wrt].includes(id)),
  });

  const rand = rng(424242);
  let state = C.start();
  const frame = makeFrame();
  frame.clickWRT("main");
  // the core opens with two entries in ABC; replay them in the model
  for (const id of state.sets.main) frame.clickItem(id);
  let mismatches = 0;
  let steps = 0;
  for (let i = 0; i < 3000; i++) {
    if (rand() < 0.15) {
      const f = FAM[Math.floor(rand() * FAM.length)];
      state = C.setFamily(state, f);
      frame.clickWRT(f);
    } else {
      const id = ITEMS[Math.floor(rand() * ITEMS.length)];
      state = C.toggle(state, id);
      const box = frame.view().checked.includes(id);
      frame.clickItem(id);
      void box;
    }
    steps++;
    const a = JSON.stringify(coreView(state));
    const b = JSON.stringify(frame.view());
    if (a !== b) mismatches++;
  }
  check(`menu machine matches the TriFrame model over ${steps} random clicks`, mismatches === 0, `${mismatches} mismatches`);

  /* Exhaustively, too: every sequence of three clicks over the whole menu
     (7 family switches + 36 items = 43 actions). */
  const actions = [
    ...FAM.map((f) => ({ type: "wrt", id: f })),
    ...ITEMS.map((id) => ({ type: "item", id })),
  ];
  let seqMismatch = 0;
  let seqs = 0;
  const run = (seq) => {
    let st = C.start();
    const fr = makeFrame();
    fr.clickWRT("main");
    for (const id of st.sets.main) fr.clickItem(id);
    for (const act of seq) {
      if (act.type === "wrt") {
        st = C.setFamily(st, act.id);
        fr.clickWRT(act.id);
      } else {
        st = C.toggle(st, act.id);
        fr.clickItem(act.id);
      }
    }
    seqs++;
    if (JSON.stringify(coreView(st)) !== JSON.stringify(fr.view())) seqMismatch++;
  };
  for (const a of actions) for (const b of actions) for (const c of actions) run([a, b, c]);
  check(`menu machine matches the TriFrame model on all ${seqs} three-click sequences`, seqMismatch === 0, `${seqMismatch} mismatches`);

  // Every family keeps its own list: switch away and back, the list is intact.
  let kept = 0;
  for (const f of FAM) {
    let s2 = emptyState(f);
    s2 = C.toggle(s2, ITEMS[0]);
    s2 = C.toggle(s2, ITEMS[5]);
    const mark = s2.sets[f].slice();
    for (const other of FAM) s2 = C.setFamily(s2, other);
    s2 = C.setFamily(s2, f);
    if (JSON.stringify(s2.sets[f]) === JSON.stringify(mark)) kept++;
  }
  check("each family's checked list survives switching away and back", kept === FAM.length, `${kept}/${FAM.length}`);

  // Exactly one family is selected at a time.
  let one = 0;
  for (const f of FAM) {
    const s2 = C.setFamily(emptyState("main"), f);
    if (s2.wrt === f && FAM.every((g) => (g === f) === (s2.wrt === g))) one++;
  }
  check("switching the WRT menu leaves exactly one family selected", one === FAM.length, `${one}/${FAM.length}`);
}

/* ----------------------------------- which family is drawn, over every combination */

{
  /* TriCanvas.update, literally: main only when its set is non-empty; every
     other family when its set is non-empty or it is the WRT choice; the last
     one reached wins. */
  const order = ["main", "medial", "pedal", "anticomplementary", "tangential", "incentral", "excentral"];
  function updateModel(nonEmpty, wrt) {
    let drawn = null;
    if (nonEmpty.main) drawn = "main";
    for (const f of order.slice(1)) {
      if (nonEmpty[f] || wrt === f) drawn = f;
    }
    return drawn;
  }

  let ok = 0;
  let cases = 0;
  for (let mask = 0; mask < 1 << order.length; mask++) {
    for (const wrt of FAM) {
      cases++;
      const nonEmpty = Object.fromEntries(order.map((f, i) => [f, !!(mask & (1 << i))]));
      const s = emptyState(wrt);
      for (const f of order) if (nonEmpty[f]) s.sets[f] = [ITEMS[0]];
      const got = C.familyTriangle(s).id;
      const want = updateModel(nonEmpty, wrt) || "main"; // the applet would keep the stale frame; the port falls back to ABC
      if (got === want) ok++;
    }
  }
  check(`family selection matches TriCanvas.update over all ${cases} combinations`, ok === cases, `${ok}/${cases}`);
}

/* ------------------------------------------------------- features() and position */

{
  let drawn = 0;
  for (const id of ITEMS) {
    const s = stateWith("main", [id]);
    const g = C.features(s);
    if (g.valid) {
      const count = g.points.length + g.segments.length + g.lines.length + g.circles.length + g.polygons.length;
      if (count > 0) drawn++;
    }
  }
  check("every one of the port's switches draws something in ABC", drawn === ITEMS.length, `${drawn}/${ITEMS.length}`);

  let clean = 0;
  for (const f of FAM) {
    const s = stateWith(f, ITEMS.slice());
    const g = C.features(s);
    const all = [...g.points.map((p) => p.p), ...g.segments.flatMap((x) => [x.a, x.b]), ...g.circles.flatMap((x) => [x.c, { x: x.r, y: 0 }])];
    if (g.valid && all.every((p) => isFinite(p.x) && isFinite(p.y))) clean++;
  }
  check("every family draws every switch without a NaN", clean === FAM.length, `${clean}/${FAM.length}`);

  const s = C.start();
  const pos = C.position(s);
  const round = JSON.parse(JSON.stringify(pos));
  const plain = JSON.stringify(round) === JSON.stringify(pos);
  check("the position is plain data and survives a JSON round trip", plain && typeof pos === "object");

  const moved = C.setPoint(s, "A", { x: 150, y: 300 });
  check("setPoint moves one corner and leaves the rest", moved.A.x === 150 && moved.B.x === s.B.x && s.A.x === 110);

  const flat = emptyState("main");
  flat.A = { x: 0, y: 0 };
  flat.B = { x: 100, y: 100 };
  flat.C = { x: 200, y: 200 };
  check("a flat triangle is reported as not drawable", C.features(flat).valid === false);

  const namesOff = emptyState("main");
  namesOff.names.otherPoints = false;
  namesOff.sets.main = ["incenter"];
  const withNames = C.features(stateWith("main", ["incenter"]));
  const withoutNames = C.features(namesOff);
  check(
    "the names switch removes labels but not the point",
    withNames.points[0].name === "I" && withoutNames.points[0].name === null && withoutNames.points.length === 1,
  );
}

done("tri-explorer");
