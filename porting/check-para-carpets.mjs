#!/usr/bin/env node
"use strict";

/*
 * Logic test for para-carpets/para-carpets-core.js.
 *
 *   node porting/check-para-carpets.mjs
 *
 * Four things are checked:
 *  1. the applet's opening parallelogram, its five handles, two checkboxes
 *     and its horizontal-only corner drags / diagonal-projected M drag;
 *  2. the cut-the-knot page's claims over a grid of parallelograms and every
 *     twentieth point of the diagonal, plus a sweep of off-diagonal points
 *     for the linked generalization page: AE = CF, AMB = CMB, AMD = CMD,
 *     the centre case, the MM'A / MM'C identity, the equal carpet sums, and
 *     two wrong or loose statements on the page;
 *  3. a second transcription of the applet's init, Compute, UpgradePoints,
 *     DoubLine.CreateMidPoint, GeoSDoub.NearestPoint and InsideTest, compared
 *     with the core over thousands of random positions and move sequences;
 *  4. the edge cases the applet handles oddly: a nearly zero diagonal,
 *     points dragged past one another, and M outside the segment.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("para-carpets/para-carpets-core.js", "ParaCarpetsCore");

const close = (a, b, tol = 1e-7) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const near = (p, q, tol = 1e-7) =>
  !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const len = (p) => Math.hypot(p.x, p.y);
const area = (p, q, r) => Math.abs(cross(sub(q, p), sub(r, p))) / 2;
const distLine = (p, a, b) => Math.abs(cross(sub(b, a), sub(p, a))) / len(sub(b, a));
const scale = (s) => Math.max(1, s.width, s.height);
const tol = (s) => 1e-7 * scale(s) * scale(s);

/* ---------------------- a second transcription of the applet's own methods */

const W = 400, H = 300;

/** ParaCarpetsCanvas.init(): u = width/5, v = height/5, coef = 0.6. */
function appletStart(w = W, h = H) {
  const u = w / 5, v = h / 5;
  const A = { x: u, y: h - v };
  const B = { x: 3 * u, y: A.y };
  const Cpt = { x: w - u, y: v };
  const D = { x: Cpt.x - (B.x - A.x), y: v };
  const t = 1 - 0.6;                     // DoubLine.CreateMidPoint(1 - coef)
  const M = { x: t * B.x + (1 - t) * D.x, y: t * B.y + (1 - t) * D.y };
  return { width: w, height: h, A, B, C: Cpt, D, M, coef: 0.6,
    showNames: false, showHint: false, explored: false, moves: 0 };
}

/** GeoSDoub.NearestPoint: squared line length < 0.1 returns the point itself. */
function appletFoot(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 0.1) return { x: p.x, y: p.y };
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/** Compute(): dcmpg on A.x - B.x swaps A/B and C/D x coordinates. */
function appletDisplay(s) {
  if (s.A.x < s.B.x) {
    return {
      A: { x: s.A.x, y: s.A.y }, B: { x: s.B.x, y: s.B.y },
      C: { x: s.C.x, y: s.C.y }, D: { x: s.D.x, y: s.D.y },
    };
  }
  return {
    A: { x: s.B.x, y: s.A.y }, B: { x: s.A.x, y: s.B.y },
    C: { x: s.D.x, y: s.C.y }, D: { x: s.C.x, y: s.D.y },
  };
}

function appletCompute(s) {
  const d = appletDisplay(s);
  const E = appletFoot(s.A, s.B, s.D);
  const F = appletFoot(s.C, s.B, s.D);
  const inside = (s.M.x - d.B.x) * (s.M.x - d.D.x) +
    (s.M.y - d.B.y) * (s.M.y - d.D.y) <= 0;
  return { ...d, E, F, M: { ...s.M }, inside };
}

/**
 * UpgradePoints() after MoveablePoint.UpdateLocation. Fix(2) freezes the
 * corner's y; a projected M recovers coef as |M-Bdisplay| / |Bdisplay-Ddisplay|.
 */
function appletMove(s, name, target) {
  const p = { x: target.x, y: target.y };
  const next = { ...s };
  for (const n of C.HANDLES) next[n] = { ...s[n] };
  if (name === "M") {
    const dx = next.B.x - next.D.x, dy = next.B.y - next.D.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-9) return null;         // only this guard differs from Java
    next.M = appletFoot(p, next.B, next.D);
    const d = appletDisplay(next);
    next.coef = Math.hypot(next.M.x - d.B.x, next.M.y - d.B.y) /
      Math.hypot(d.B.x - d.D.x, d.B.y - d.D.y);
  } else if (name === "A" || name === "C") {
    const q = { x: p.x, y: next[name].y };
    next[name] = q;
    next.D = { x: next.C.x - (next.B.x - next.A.x), y: next.D.y };
    const t = 1 - next.coef;              // CreateMidPoint(t)
    next.M = { x: t * next.B.x + (1 - t) * next.D.x,
      y: t * next.B.y + (1 - t) * next.D.y };
  } else {
    const q = { x: p.x, y: next[name].y };
    next[name] = q;
    next.C = { x: next.D.x + (next.B.x - next.A.x), y: next.C.y };
    const t = 1 - next.coef;
    next.M = { x: t * next.B.x + (1 - t) * next.D.x,
      y: t * next.B.y + (1 - t) * next.D.y };
  }
  next.moves = s.moves + 1;
  next.explored = true;
  return next;
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the opening corners use u=w/5 and v=h/5",
    [s.A, s.B, s.C, s.D],
    [{ x: 80, y: 240 }, { x: 240, y: 240 }, { x: 320, y: 60 }, { x: 160, y: 60 }]);
  check("M starts at CreateMidPoint(1-0.6) on BD, so 60% from B to D",
    near(s.M, { x: 192, y: 132 }) && s.coef === 0.6);
  check("the live page's 450x400 parameters scale the same picture",
    near(C.start({ width: 450, height: 400 }).A, { x: 90, y: 320 }) &&
    near(C.start({ width: 450, height: 400 }).M, { x: 216, y: 176 }));
  equal("five handles, two checkboxes and a reset are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "point:D", "point:M",
      "option:showNames", "option:showHint", "reset"]);
  check("a new picture is not finished", C.result(s) === null && s.moves === 0 &&
    !s.showNames && !s.showHint);
  check("unknown handles, options and malformed points are refused",
    C.move(s, { type: "point", name: "X", point: s.A }) === null &&
    C.move(s, { type: "option", name: "hint" }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, null) === null);
  const moved = C.move(s, { type: "point", name: "B", point: { x: 280, y: 90 } });
  check("a corner drag is horizontal only and keeps AB = DC and coef",
    moved && moved.B.x === 280 && moved.B.y === 240 &&
    near(moved.C, { x: 360, y: 60 }) && near(moved.D, s.D) &&
    moved.coef === s.coef && near(moved.M, appletMove(s, "B", { x: 280, y: 90 }).M) &&
    C.result(moved) === "done");
  const slid = C.move(s, { type: "point", name: "M", point: { x: 150, y: 60 } });
  const projected = appletFoot({ x: 150, y: 60 }, s.B, s.D);
  check("dragging M projects it onto BD and updates coef by distance from B",
    slid && near(slid.M, projected) &&
    close(slid.coef, Math.hypot(projected.x - s.B.x, projected.y - s.B.y) /
      Math.hypot(s.D.x - s.B.x, s.D.y - s.B.y)) &&
    Math.abs(cross(sub(slid.M, slid.B), sub(slid.D, slid.B))) < 1e-6 * scale(s));
  const checked = C.move(C.move(s, { type: "option", name: "showNames" }),
    { type: "option", name: "showHint" });
  const reset = C.move(checked, { type: "reset" });
  check("both checkboxes work and Reset keeps them, restoring the picture",
    checked.showNames && checked.showHint && reset.showNames && reset.showHint &&
    near(reset.A, C.start().A) && near(reset.M, C.start().M) && reset.moves === 3);
  check("a drag beyond the board is clamped to it",
    C.move(s, { type: "point", name: "D", point: { x: -500, y: 9999 } }).D.x === 0 &&
    C.move(s, { type: "point", name: "D", point: { x: -500, y: 9999 } }).D.y === 60);
}

/* --------------------------------- 2. the page's claims, over a grid of cases */

{
  const starts = [40, 80, 120];
  const widths = [80, 160, 200];
  const right = [260, 320, 380];
  let n = 0, worstPair = 0, worstAlt = 0, worstSum = 0, worstOnLine = 0;
  let centreOK = 0, centreTotal = 0, typoFailures = 0;
  for (const ax of starts) for (const ab of widths) for (const cx of right) {
    const A = { x: ax, y: 240 }, B = { x: ax + ab, y: 240 };
    const Cc = { x: cx, y: 60 }, D = { x: cx - ab, y: 60 };
    const boxArea = ab * 180;
    for (let k = 0; k <= 20; k++) {
      const t = k / 20;
      const s = C.start({ A, B, C: Cc, D, coef: t });
      const g = C.compute(s), a = C.areas(s);
      const errPair = Math.max(Math.abs(a.AMB - a.CMB), Math.abs(a.AMD - a.CMD));
      const errAlt = Math.abs(distLine(s.A, s.B, s.D) - distLine(s.C, s.B, s.D));
      const errSum = Math.abs(a.AMB + a.AMD - boxArea / 2) +
        Math.abs(a.CMB + a.CMD - boxArea / 2);
      const errLine = Math.abs(cross(sub(g.E, s.B), sub(s.D, s.B))) +
        Math.abs(cross(sub(g.F, s.B), sub(s.D, s.B)));
      worstPair = Math.max(worstPair, errPair);
      worstAlt = Math.max(worstAlt, errAlt);
      worstSum = Math.max(worstSum, errSum);
      worstOnLine = Math.max(worstOnLine, errLine);
      if (!close(s.coef, Math.hypot(g.M.x - g.B.x, g.M.y - g.B.y) /
        Math.hypot(g.D.x - g.B.x, g.D.y - g.B.y), 1e-8)) {
        throw new Error("coef disagrees with |MB|/|BD|");
      }
      if (close(t, 0.5)) {
        centreTotal++;
        if (Math.max(a.AMB, a.CMB, a.AMD, a.CMD) -
          Math.min(a.AMB, a.CMB, a.AMD, a.CMD) < 1e-7 * boxArea) centreOK++;
      }
      // The page says "AMD, CMB are shown to be equivalent": generally false.
      if (!close(a.AMD, a.CMB, 1e-7 * boxArea) && !close(t, 0.5)) typoFailures++;
      n++;
    }
  }
  check(`AMB=CMB and AMD=CMD over ${n} parallelogram/point cases`,
    worstPair < 1e-6, `worst area gap ${worstPair}`);
  check("the altitudes AE and CF are equal (congruent halves)", worstAlt < 1e-8,
    `worst altitude gap ${worstAlt}`);
  check("E and F lie on the diagonal BD (they are perpendicular feet)",
    worstOnLine < 1e-6, `worst cross product ${worstOnLine}`);
  check("the two carpets each cover half the parallelogram", worstSum < 1e-6,
    `worst sum gap ${worstSum}`);
  check("at the intersection of the diagonals all four triangles are equal",
    centreOK === centreTotal && centreTotal > 0);
  check("the page's AMD/CMB pair is a typo: it fails away from the centre",
    typoFailures > 0 && typoFailures === n - starts.length * widths.length * right.length);
}

/* ------------------------ 3. the page's MM' argument, checked as written */

{
  const A = { x: 80, y: 240 }, B = { x: 240, y: 240 };
  const Cc = { x: 320, y: 60 }, D = { x: 160, y: 60 };
  let pairs = 0, worstEqual = 0, worstAdd = 0;
  for (let i = 0; i <= 10; i += 2) for (let j = 0; j <= 10; j += 2) {
    const t = i / 10, tp = j / 10;
    const s = C.start({ A, B, C: Cc, D, coef: t });
    const g = C.compute(s);
    const Mp = C.along(B, D, 1 - tp);                 // same CreateMidPoint rule
    const other = C.start({ A, B, C: Cc, D, M: Mp });
    const og = C.compute(other);
    worstEqual = Math.max(worstEqual,
      Math.abs(area(g.M, Mp, g.A) - area(g.M, Mp, g.C)));
    const before = C.areas(s), after = C.areas(other);
    const diffA = after.AMB - before.AMB;
    const diffC = after.CMB - before.CMB;
    const diffD = after.CMD - before.CMD;
    const mmA = area(g.M, Mp, g.A), mmC = area(g.M, Mp, g.C);
    worstAdd = Math.max(worstAdd,
      Math.abs(diffA - diffC),
      Math.abs(Math.abs(diffA) - mmA),
      // The page's AM'B / CM'D pair: one adds MM'A, the other subtracts MM'C.
      Math.abs(diffA + diffD),
      Math.abs(Math.abs(diffD) - mmC),
      Math.abs(mmA - mmC),
      Math.abs(after.AMD - before.AMD + diffA));
    if (!og.inside || !g.inside) throw new Error("both M positions should be on BD");
    pairs++;
  }
  check(`MM'A and MM'C are equal for all ${pairs} pairs of M positions`,
    worstEqual < 1e-6, `worst gap ${worstEqual}`);
  check("moving M adds the same triangle area on the A side and the C side",
    worstAdd < 1e-6, `worst gap ${worstAdd}`);
}

/* ----------------------- 4. the linked generalization page's equal sums */

{
  const next = rng(20261128);
  const A = { x: 80, y: 240 }, B = { x: 240, y: 240 };
  const Cc = { x: 320, y: 60 }, D = { x: 160, y: 60 };
  const boxArea = 2 * area(A, B, D);   // area(A,B,D) is one triangle, not the box
  let worst = 0, offDiagonal = 0, total = 0;
  for (let i = 0; i < 2000; i++) {
    const u = 0.05 + next() * 0.9, v = 0.05 + next() * 0.9;
    const M = {
      x: A.x + u * (B.x - A.x) + v * (D.x - A.x),
      y: A.y + u * (B.y - A.y) + v * (D.y - A.y),
    };
    const s = C.start({ A, B, C: Cc, D, M });
    const a = C.areas(s);
    const sum1 = a.AMB + a.CMD, sum2 = a.AMD + a.CMB;
    worst = Math.max(worst, Math.abs(sum1 - boxArea / 2), Math.abs(sum2 - boxArea / 2));
    if (Math.abs(a.AMB - a.CMB) > 1e-6) offDiagonal++;
    total++;
  }
  check("for 2000 interior points, opposite-pair sums are each half the area",
    worst < 1e-6, `worst gap ${worst}`);
  check("for a general interior point the single pairs are NOT equivalent",
    offDiagonal > 1900, `${offDiagonal} of ${total} broke individual equality`);
}

/* ----------------------------------- 5. same answers as the applet's methods */

{
  const next = rng(7112);
  let worstState = 0, worstCompute = 0, cases = 0;
  for (let i = 0; i < 2400; i++) {
    const w = [300, 400, 450, 520][i % 4];
    const h = [250, 300, 400][i % 3];
    let core = C.start({ width: w, height: h });
    let ap = appletStart(w, h);
    for (const key of ["A", "B", "C", "D", "M", "coef", "showNames", "showHint"]) {
      checkState(core[key], ap[key], i);
    }
    for (let step = 0; step < 4; step++) {
      const pick = next();
      let m;
      if (pick < 0.62) {
        const name = C.HANDLES[Math.floor(next() * C.HANDLES.length)];
        const target = { x: 2 + next() * (w - 4), y: 2 + next() * (h - 4) };
        m = { type: "point", name, point: target };
      } else if (pick < 0.85) {
        m = { type: "option", name: C.OPTIONS[Math.floor(next() * C.OPTIONS.length)] };
      } else {
        m = { type: "reset" };
      }
      const cNext = C.move(core, m);
      const aNext = m.type === "reset"
        ? { ...appletStart(w, h), showNames: ap.showNames, showHint: ap.showHint,
            moves: ap.moves + 1, explored: true }
        : m.type === "option"
          ? { ...ap, [m.name]: !ap[m.name], moves: ap.moves + 1, explored: true }
          : appletMove(ap, m.name, m.point);
      if (!cNext || !aNext) {
        if (!!cNext !== !!aNext) throw new Error("a move was refused by only one side");
        continue;
      }
      core = cNext;
      ap = aNext;
      for (const key of ["A", "B", "C", "D", "M", "coef", "showNames", "showHint"]) {
        checkState(core[key], ap[key], i);
      }
      const g = C.compute(core), ag = appletCompute(ap);
      for (const key of ["A", "B", "C", "D", "M", "E", "F", "inside"]) {
        const cval = g[key], aval = ag[key];
        if (typeof cval === "boolean") {
          if (cval !== aval) throw new Error(`inside mismatch at case ${i}`);
        } else {
          worstCompute = Math.max(worstCompute,
            Math.abs(cval.x - aval.x), Math.abs(cval.y - aval.y));
        }
      }
      cases++;
    }
  }
  function checkState(cval, aval, i) {
    if (typeof cval === "boolean") {
      if (cval !== aval) throw new Error(`option mismatch at case ${i}`);
    } else if (typeof cval === "number") {
      worstState = Math.max(worstState, Math.abs(cval - aval));
    } else if (!near(cval, aval, 1e-7)) {
      throw new Error(`point mismatch at case ${i}: ${JSON.stringify(cval)} vs ${JSON.stringify(aval)}`);
    }
  }
  check(`the core matches a literal second transcription on ${cases} random moves`,
    worstState < 1e-8, `worst point/coef gap ${worstState}`);
  check("the same is true of Compute's feet, swapped corners and inside flag",
    worstCompute < 1e-7, `worst geometry gap ${worstCompute}`);
}

/* ------------------------------------------------------- 6. the edge cases */

{
  const s = C.start();
  const crossed = C.move(C.move(s, { type: "point", name: "A", point: { x: 300, y: 10 } }),
    { type: "point", name: "C", point: { x: 60, y: 10 } });
  const g = C.compute(crossed);
  check("when A passes B, Compute swaps A/B and C/D x, as the dcmpg branch does",
    g.A.x === crossed.B.x && g.B.x === crossed.A.x &&
    g.C.x === crossed.D.x && g.D.x === crossed.C.x);
  const crossedAreas = C.areas(crossed);
  check("the swap is a quirk: the old equal pairs no longer match (AMB=AMD, CMB=CMD)",
    Math.abs(crossedAreas.AMB - crossedAreas.AMD) < 1e-6 &&
    Math.abs(crossedAreas.CMB - crossedAreas.CMD) < 1e-6 &&
    Math.abs(crossedAreas.AMB - crossedAreas.CMB) > 1);
  const outside = C.start({ coef: 1.4 });
  check("M beyond D hides the four carpets (NoDraw) but keeps its position",
    !C.compute(outside).inside && C.compute(outside).triangles.length === 4);
  const before = C.start({ height: 0.3, B: { x: 100, y: 0.24 }, D: { x: 100.01, y: 0.06 } });
  const tiny = C.move(before, { type: "point", name: "M", point: { x: 120, y: 0.1 } });
  check("with a diagonal shorter than sqrt(0.1), the foot shortcut returns the pointer",
    tiny && near(tiny.M, { x: 120, y: 0.1 }, 1e-9));
  const collapsed = C.start({ height: 1e-6,
    B: { x: 100, y: 8e-7 }, D: { x: 100, y: 2e-7 } });
  check("a collapsed diagonal refuses an M drag instead of creating NaN",
    C.move(collapsed, { type: "point", name: "M", point: { x: 1e-7, y: 5e-7 } }) === null &&
    Number.isFinite(collapsed.coef) && Number.isFinite(collapsed.M.x));
  const oneMove = C.move(s, { type: "point", name: "M", point: { x: 200, y: 150 } });
  check("one interaction finishes the illustration without a win or a loss",
    C.result(oneMove) === "done" && oneMove.moves === 1);
}

done("para-carpets");
