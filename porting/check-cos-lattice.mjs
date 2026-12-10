#!/usr/bin/env node
"use strict";

/*
 * Logic test for cos-lattice/cos-lattice-core.js.
 *
 *   node porting/check-cos-lattice.mjs
 *
 * The second transcriptions below rewrite the applet's own arithmetic
 * (Reset's integer proportions, the rounded AB step, the range counts with
 * Java truncating division, and the three pieces per lattice cell with
 * their per-point rounding) in the most literal form, then compare with
 * the core over grids of board sizes, AB steps, cell indices and triangles.
 *
 * The page's claims are tested exhaustively on integer grids:
 *   - the law of cosines c^2 = a^2 + b^2 - 2ab*cos(C);
 *   - the middle parallelogram piece carries the correction term:
 *     its signed area is ab*cos(C), so c^2 = a^2 + b^2 - 2*(signed area);
 *   - the centres of the squares erected outwardly on the sides of the
 *     completed parallelogram A-B-D-C form a square (Thebault);
 *   - the square on AB and the fundamental cell of both lattices have
 *     area |AB|^2 (for the rounded step, a^2 + b^2).
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("cos-lattice/cos-lattice-core.js", "CosLatticeCore");

/* ------------------------------------------- second, literal transcription */

const tDiv = (x, y) => Math.trunc(x / y); // Java int division
const tRound = (x) => Math.round(x);      // Java Math.round(double)

function start2(W, H) {
  const cy = tDiv(H, 2), dy = tDiv(H, 10), dx = tDiv(W, 10);
  const left = tDiv(W, 2) - dx, right = tDiv(W, 2) + dx;
  return {
    A: { x: right, y: cy - dy },
    B: { x: left, y: cy + dy },
    C: { x: right, y: cy + dy },
  };
}

function range2(state, W) {
  const a = tRound(state.B.x - state.A.x);
  const b = tRound(state.B.y - state.A.y);
  const d1 = a + tDiv(b * b, a);
  const d2 = b + tDiv(a * a, b);
  const c1 = Math.abs(tRound(W / d1) + 1);
  const c2 = Math.abs(tRound(W / d2) + 1);
  return {
    skewed: Math.min(c1, c2),
    straight: Math.min(2 * c1, 2 * c2),
  };
}

function pieces2(state, i, j) {
  const a = tRound(state.B.x - state.A.x), b = tRound(state.B.y - state.A.y);
  const place = (p) => ({
    x: tRound(p.x + i * a - j * b),
    y: tRound(p.y + j * a + i * b),
  });
  const pa = place(state.A), pb = place(state.B), pc = place(state.C);
  const rv = { x: pc.y - pa.y, y: -(pc.x - pa.x) };
  const rcb = { x: pc.y - pb.y, y: -(pc.x - pb.x) };
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  return {
    pa, pb, pc,
    squareAC: [pa, pc, add(pc, rv), add(pa, rv)],
    parallelogram: [pc, pb, add(pb, rv), add(pc, rv)],
    squareBC: [pc, pb, add(pb, rcb), add(pc, rcb)],
  };
}

function skewed2(state, W) {
  const r = range2(state, W);
  const a = tRound(state.B.x - state.A.x), b = tRound(state.B.y - state.A.y);
  const o = { x: tRound(state.A.x), y: tRound(state.A.y) };
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const squareAB = [
    o, { x: o.x + a, y: o.y + b },
    { x: o.x + a - b, y: o.y + b + a },
    { x: o.x - b, y: o.y + a },
  ];
  const m = 3 * r.skewed;
  const lines = [];
  for (let k = -m; k <= m; k++) {
    const bx = o.x + a * k, by = o.y + b * k;
    lines.push([{ x: bx - (-b) * m, y: by - a * m }, { x: bx + (-b) * m, y: by + a * m }]);
    const cx = o.x - b * k, cy = o.y + a * k;
    lines.push([{ x: cx - a * m, y: cy - b * m }, { x: cx + a * m, y: cy + b * m }]);
  }
  return { squareAB, lines };
}

const approx = (x, y, tol = 1e-9) => Math.abs(x - y) <= tol * Math.max(1, Math.abs(x), Math.abs(y));

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start({});
  equal("default start is the 450x350 Reset position", { A: s.A, B: s.B, C: s.C }, start2(450, 350));
  let ok = true;
  for (const [W, H] of [[560, 420], [375, 300], [451, 351], [100, 99], [1000, 777], [320, 200]]) {
    const t = C.start({ width: W, height: H });
    const e = start2(W, H);
    ok = ok && JSON.stringify({ A: t.A, B: t.B, C: t.C }) === JSON.stringify(e);
  }
  check("start matches the Reset proportions for six board sizes", ok);
  const m = C.measure(s);
  check("the starting triangle is right-angled at C",
    approx(m.angleC, Math.PI / 2, 1e-12) && approx(m.cosC, 0, 1e-12));
}

/* ------------------------------------------------- 2. state handling rules */

{
  const s = C.start({});
  const s2 = C.withPoint(s, "B", { x: 12.5, y: 40 });
  check("withPoint moves only the named corner and does not mutate the old state",
    s.B.x !== 12.5 && s2.B.x === 12.5 && s2.B.y === 40 && JSON.stringify(s2.A) === JSON.stringify(s.A));
  check("withPoint refuses an unknown corner and a non-finite point",
    C.withPoint(s, "D", { x: 1, y: 1 }) === s && C.withPoint(s, "A", { x: NaN, y: 1 }) === s);
  check("withMode takes the applet's two modes and refuses others",
    C.withMode(s, "demo").mode === "demo" && C.withMode(s, "triangle").mode === "triangle"
    && C.withMode(s, "bogus") === s);
  check("a demonstration never ends: result is null for start and moved states",
    C.result(s) === null && C.result(C.withPoint(s, "A", { x: 5, y: 5 })) === null);
}

/* ------------------------------------- 3. sides and the rounded AB step */

{
  // ATriangle's dist() rounds to an int (and GetA/GetB/GetC are never used
  // for drawing); the core keeps exact lengths, so compare after rounding.
  const s = C.start({});
  const sd = C.sides(s);
  check("GetA/GetB/GetC are BC/CA/AB, compared after the applet's rounding",
    Math.round(sd.a) === tRound(Math.hypot(s.B.x - s.C.x, s.B.y - s.C.y))
    && Math.round(sd.b) === tRound(Math.hypot(s.C.x - s.A.x, s.C.y - s.A.y))
    && Math.round(sd.c) === tRound(Math.hypot(s.A.x - s.B.x, s.A.y - s.B.y)));
  const lv = C.latticeVectors({ A: { x: 10.2, y: 5.6 }, B: { x: 33.7, y: -2.4 } });
  check("latticeVectors rounds B-A to the integer step (a, b) and (-b, a)",
    lv.a === 24 && lv.b === -8 && lv.u.x === 24 && lv.perp.x === 8 && lv.perp.y === 24);
}

/* --------------------------- 4. the range counts, second transcription */

{
  let ok = true, compared = 0;
  for (let ai = -6; ai <= 6; ai++) {
    for (let bi = -6; bi <= 6; bi++) {
      if (!ai || !bi) continue;
      for (const W of [450, 560]) {
        const st = { A: { x: 200, y: 200 }, B: { x: 200 + ai * 37, y: 200 + bi * 29 }, C: { x: 200, y: 260 }, width: W, height: 350 };
        const e = range2(st, W);
        const r = C.latticeRange(st);
        const wantS = Math.min(Math.max(e.straight, 1), C.STRAIGHT_CAP);
        const wantK = Math.min(Math.max(e.skewed, 1), C.SKEWED_CAP);
        compared++;
        ok = ok && r.straight === wantS && r.skewed === wantK;
      }
    }
  }
  check(`range counts match the literal formula over ${compared} step/width cases (capped)`, ok);

  let guarded = true;
  for (const B of [{ x: 300, y: 200 }, { x: 200, y: 300 }, { x: 200, y: 200 }, { x: 201, y: 200 }]) {
    const st = { A: { x: 200, y: 200 }, B, C: { x: 250, y: 260 }, width: 450, height: 350 };
    const r = C.latticeRange(st);
    guarded = guarded && Number.isFinite(r.straight) && Number.isFinite(r.skewed)
      && r.straight >= 1 && r.straight <= C.STRAIGHT_CAP && r.skewed >= 1 && r.skewed <= C.SKEWED_CAP;
  }
  check("horizontal, vertical and collapsed AB give finite capped ranges (no division by zero)", guarded);
}

/* --------------------- 5. the three pieces per cell, second transcription */

{
  const triangles = [
    C.start({ width: 560, height: 420 }),
    { A: { x: 10.3, y: 20.7 }, B: { x: 150.4, y: 60.2 }, C: { x: 70.9, y: 180.1 } },
    { A: { x: 300, y: 40 }, B: { x: 90, y: 90 }, C: { x: 240, y: 300 } },
    { A: { x: 0, y: 0 }, B: { x: 4, y: 3 }, C: { x: -2, y: 5 } },
  ];
  let ok = true;
  for (const st of triangles) {
    for (let i = -3; i <= 3; i++) {
      for (let j = -3; j <= 3; j++) {
        const mine = C.piecesAt(st, i, j);
        const e = pieces2(st, i, j);
        ok = ok && JSON.stringify(mine.pa) === JSON.stringify(e.pa)
          && JSON.stringify(mine.pb) === JSON.stringify(e.pb)
          && JSON.stringify(mine.pc) === JSON.stringify(e.pc)
          && JSON.stringify(mine.squareAC) === JSON.stringify(e.squareAC)
          && JSON.stringify(mine.parallelogram) === JSON.stringify(e.parallelogram)
          && JSON.stringify(mine.squareBC) === JSON.stringify(e.squareBC);
      }
    }
  }
  check("piecesAt matches the literal per-cell formulas for 4 triangles x 49 cells", ok);

  const st = triangles[0];
  const cells = C.straightPieces(st);
  const N = C.latticeRange(st).straight;
  const central = C.piecesAt(st, 0, 0);
  const lv = C.latticeVectors(st);
  let shifted = true;
  for (const cell of cells) {
    const dx = cell.i * lv.a - cell.j * lv.b, dy = cell.j * lv.a + cell.i * lv.b;
    shifted = shifted && cell.squareAC.every((p, idx) => p.x === central.squareAC[idx].x + dx && p.y === central.squareAC[idx].y + dy);
  }
  check(`straightPieces has (2N)^2 = ${(2 * N) ** 2} cells, each the central cell shifted by i*u + j*perp`,
    cells.length === (2 * N) ** 2 && shifted);
}

/* ------------------------------------ 6. the skewed square and grid lines */

{
  const triangles = [
    C.start({ width: 450, height: 350 }),
    { A: { x: 10.3, y: 20.7 }, B: { x: 150.4, y: 60.2 }, C: { x: 70.9, y: 180.1 }, width: 450, height: 350 },
    { A: { x: 300, y: 40 }, B: { x: 90, y: 90 }, C: { x: 240, y: 300 }, width: 450, height: 350 },
  ];
  let ok = true;
  for (const st of triangles) {
    const e = skewed2(st, st.width ?? 450);
    const mine = C.skewedFigure(st);
    ok = ok && JSON.stringify(mine.squareAB) === JSON.stringify(e.squareAB);
    // Grid lines: same count and same endpoints as a set, order aside within a family.
    const key = (l) => JSON.stringify(l);
    const mineKeys = mine.lines.map((l) => key([l.p, l.q])).sort();
    const eKeys = e.lines.map((l) => key(l)).sort();
    ok = ok && mineKeys.length === eKeys.length && mineKeys.every((v, idx) => v === eKeys[idx]);
  }
  check("skewed square on AB and grid lines match the literal transcription (3 triangles)", ok);

  let square = true;
  for (const st of triangles) {
    const f = C.skewedFigure(st);
    const m = C.measure(st);
    const [p, q, r] = f.squareAB;
    square = square && approx(C.area(f.squareAB), m.latticeCellArea, 1e-12)
      && approx(C.distance(p, q), C.distance(q, r), 1e-12)
      && approx(C.dot(C.sub(q, p), C.sub(r, q)), 0, 1e-12);
  }
  check("the highlighted square on AB is square and its area is a^2+b^2 for the rounded step", square);
}

/* ------------------------- 7. piece areas on integer triangles (exact) */

{
  const pts = [];
  for (const x of [-2, 0, 2]) for (const y of [-1, 1, 3]) pts.push({ x: x * 30, y: y * 25 });
  let ok = true, n = 0;
  for (const A of pts) for (const B of pts) for (const Cc of pts) {
    const st = { A, B, C: Cc };
    if (C.cross(C.sub(B, A), C.sub(Cc, A)) === 0) continue; // degenerate
    n++;
    const m = C.measure(st);
    const cell = C.piecesAt(st, 0, 0);
    ok = ok && approx(C.area(cell.squareAC), m.squareACArea, 1e-12)
      && approx(C.area(cell.squareBC), m.squareBCArea, 1e-12)
      && approx(C.area(cell.parallelogram), m.parallelogramArea, 1e-12);
  }
  check(`piece areas are b^2, a^2 and |ab*cos C| on ${n} non-degenerate integer triangles`, ok && n > 400);
}

/* --------------------------------------- 8. the page's two claims, broadly */

{
  // Law of cosines, and the signed-parallelogram form of it, over a grid.
  let law = true, signed = true, n = 0;
  const offs = [];
  for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) offs.push({ x: x * 37, y: y * 29 });
  for (const B of offs) for (const Cc of offs) {
    const st = { A: { x: 100, y: 100 }, B: { x: 100 + B.x, y: 100 + B.y }, C: { x: 100 + Cc.x, y: 100 + Cc.y } };
    if (C.cross(C.sub(st.B, st.A), C.sub(st.C, st.A)) === 0) continue;
    n++;
    const m = C.measure(st);
    law = law && approx(m.left, m.right, 1e-9);
    signed = signed && approx(m.signedParallelogram, m.a * m.b * m.cosC, 1e-9)
      && approx(m.left, m.a * m.a + m.b * m.b - 2 * m.signedParallelogram, 1e-9);
  }
  check(`law of cosines c^2 = a^2+b^2-2ab*cos(C) holds on ${n} grid triangles`, law && n > 2000);
  check("the signed parallelogram area is ab*cos(C), so c^2 = a^2+b^2-2*(signed area)", signed);

  // Centres of the outward squares on a parallelogram form a square.
  const locs = [{ x: 0, y: 0 }, { x: 90, y: 20 }, { x: 20, y: 90 }, { x: 110, y: 110 },
    { x: -50, y: 60 }, { x: 60, y: -40 }, { x: 30, y: 30 }, { x: -80, y: -70 }];
  let centresOk = true, cn = 0;
  for (const A of locs) for (const B of locs) for (const Cc of locs) {
    const st = { A, B, C: Cc };
    if (C.cross(C.sub(B, A), C.sub(Cc, A)) === 0) continue;
    cn++;
    const { centres } = C.squareCentres(st);
    const e0 = C.sub(centres[1], centres[0]), e1 = C.sub(centres[2], centres[1]);
    const e2 = C.sub(centres[3], centres[2]), e3 = C.sub(centres[0], centres[3]);
    const L = (v) => Math.hypot(v.x, v.y);
    centresOk = centresOk && approx(L(e0), L(e1), 1e-9) && approx(L(e1), L(e2), 1e-9)
      && approx(L(e2), L(e3), 1e-9) && approx(C.dot(e0, e1), 0, 1e-9)
      && approx(L(C.sub(centres[2], centres[0])), Math.SQRT2 * L(e0), 1e-9);
  }
  check(`centres of outward squares on A-B-D-C form a square on ${cn} triangles (Thebault)`, centresOk && cn > 300);

  const st = { A: { x: 10, y: 20 }, B: { x: 130, y: 60 }, C: { x: 40, y: 150 } };
  const D = C.fourthPoint(st);
  check("D completes the parallelogram: D-B = C-A and D-C = B-A",
    D.x - st.B.x === st.C.x - st.A.x && D.y - st.B.y === st.C.y - st.A.y
    && D.x - st.C.x === st.B.x - st.A.x && D.y - st.C.y === st.B.y - st.A.y);
}

/* ------------------------------------------- 9. angles and degenerate cases */

{
  const right = C.start({});
  const obtuse = { A: { x: 0, y: 0 }, B: { x: 100, y: 0 }, C: { x: 50, y: 20 } };
  const acute = { A: { x: 0, y: 0 }, B: { x: 100, y: 0 }, C: { x: 30, y: 90 } };
  check("angle at C classifies right, obtuse and acute triangles",
    approx(C.angleAt(right.C, right.A, right.B), Math.PI / 2, 1e-12)
    && C.angleAt(obtuse.C, obtuse.A, obtuse.B) > Math.PI / 2
    && C.angleAt(acute.C, acute.A, acute.B) < Math.PI / 2);
  check("the correction term changes sign with angle C (obtuse: signed area < 0)",
    C.measure(obtuse).signedParallelogram < 0 && C.measure(acute).signedParallelogram > 0
    && C.measure(obtuse).cosC < 0 && C.measure(acute).cosC > 0);

  const collapsed = { A: { x: 100, y: 100 }, B: { x: 100, y: 100 }, C: { x: 160, y: 180 }, width: 450, height: 350 };
  const cell = C.piecesAt(collapsed, 1, 1);
  const finite = [...cell.squareAC, ...cell.squareBC, ...cell.parallelogram]
    .every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const sk = C.skewedFigure(collapsed);
  check("collapsed AB (A = B) stays finite everywhere: zero step, zero-size pieces, no NaN points",
    finite && sk.lines.every((l) => Number.isFinite(l.p.x) && Number.isFinite(l.q.y))
    && C.latticeVectors(collapsed).a === 0);
}

done("cos-lattice");
