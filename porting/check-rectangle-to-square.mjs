#!/usr/bin/env node
"use strict";

/*
 * Logic test for rectangle-to-square/rectangle-to-square-core.js.
 *
 *   node porting/check-rectangle-to-square.mjs
 *
 * What is checked:
 *  1. init()'s opening picture, the three handles, the single "Show names"
 *     option and the Reset button, including the y-line drag rule and the
 *     one-unit rectangle-height quirk;
 *  2. a second, closer-to-the-bytecode transcription of InsideTest.IsInside
 *     and RectangleToSquareCanvas.Compute(), compared field by field with the
 *     core for every triple of x values on a 12-unit grid (including equal
 *     and out-of-order points) at three heights, and every handle drag to
 *     every grid point;
 *  3. every testable claim on the cut-the-knot page over that same grid:
 *     BF² = AB·BC, F on the semicircle on AC, BF perpendicular to AC, and
 *     the square's area. The page's BC = BD and BF² = AB·BD are FALSE in the
 *     applet (BD = BC + 1) and that is verified exhaustively too.
 *
 * The continuous plane cannot be enumerated, so the grid is dense enough to
 * cover all orderings, ties and degeneracies; the algebraic identities are
 * then checked at every grid position rather than at a few samples.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("rectangle-to-square/rectangle-to-square-core.js", "RectangleToSquareCore");

const near = (a, b, tol = 1e-7) =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const same = (a, b, tol) => !!a && !!b && near(a.x, b.x, tol) && near(a.y, b.y, tol);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* ------------------------------------------------ 1. the opening picture */

{
  const s = C.start({});
  equal("init: P at a quarter of the width", s.P, { x: 105, y: 200 });
  equal("init: Q weighted two thirds toward R", s.Q, { x: 245, y: 200 });
  equal("init: R three quarters across", s.R, { x: 315, y: 200 });
  check("the page has no ShowNames param, so names start off", s.showNames === false);
  check("a fresh picture is not over", C.result(s) === null);
  equal("init: AB is 140", C.geometry(s).ab, 140);
  equal("init: BC is 70", C.geometry(s).bc, 70);
  check("init: BF² is exactly AB·BC = 9800", near(C.geometry(s).squareArea, 9800));
  check("init: the semicircle is centred on AC", same(C.geometry(s).semicircle.center, { x: 210, y: 200 }));
  check("init: rectangle height is BC+1, not BC", near(C.geometry(s).D.y - s.P.y, 71));
}

/* ------------------------------------------ 2. moves, options and refusals */

{
  const s = C.start({});
  const moved = C.move(s, { type: "point", name: "Q", point: { x: 300, y: 90 } });
  equal("a drag moves the chosen handle in x", moved.Q, { x: 300, y: 90 });
  check("a drag puts all three handles on the same y line",
    moved.P.y === 90 && moved.R.y === 90 && moved.P.x === 105 && moved.R.x === 315);
  check("a drag leaves the starting state alone", s.Q.y === 200);
  check("a drag marks the demo explored", C.result(moved) === "done");
  equal("a drag counts one move", moved.moves, 1);

  const clamped = C.move(s, { type: "point", name: "P", point: { x: -50, y: 999 } });
  equal("drags stay on the board", clamped.P, { x: C.PAD, y: C.HEIGHT - C.PAD });
  check("all y values follow a clamped drag",
    clamped.Q.y === C.HEIGHT - C.PAD && clamped.R.y === C.HEIGHT - C.PAD);

  check("an unknown handle is refused", C.move(s, { type: "point", name: "Z", point: s.P }) === null);
  check("a non-finite drag is refused",
    C.move(s, { type: "point", name: "P", point: { x: NaN, y: 10 } }) === null);
  check("an unknown option is refused", C.move(s, { type: "toggle", key: "hint" }) === null);
  check("no move is refused from the opening picture", C.legalMoves(s).length === 5);

  const on = C.move(s, { type: "toggle", key: "names" });
  check("Show names can be switched on", on.showNames === true);
  const off = C.move(on, { type: "toggle", key: "names" });
  check("Show names can be switched off again", off.showNames === false);
  const reset = C.move(on, { type: "reset" });
  check("Reset restores the picture", reset.P.x === 105 && reset.Q.x === 245 && reset.R.x === 315);
  check("Reset keeps the Show names choice", reset.showNames === true);
  check("Reset leaves the exploration recorded, as in the other demos", C.result(reset) === "done");
}

/* ------------------------ 3. the applet's own methods, a second transcription */

const Xs = [];
for (let x = C.PAD; x <= C.WIDTH - C.PAD; x += 12) Xs.push(x);
if (Xs[Xs.length - 1] !== C.WIDTH - C.PAD) Xs.push(C.WIDTH - C.PAD);
const Ys = [C.PAD, 100, C.HEIGHT - C.PAD];

/** InsideTest.IsInside, transcribed from CTKGeometry.zip's bytecode. */
function appletInside(p, q, r) {
  const dx1 = p.x - q.x, dx2 = p.x - r.x;
  const dy1 = p.y - q.y, dy2 = p.y - r.y;
  return dx1 * dx2 + dy1 * dy2 <= 0;
}

/**
 * RectangleToSquareCanvas.Compute(), transcribed directly from the bytecode:
 * the three ordered inside tests, the midpoints, D's extra unit, the GeoSDoub
 * distance guard and the square's four corners.
 */
function appletCompute(P, Q, R) {
  let A = null, B = null, Cc = null;
  if (appletInside(Q, P, R)) {
    B = Q;
    if (P.x < R.x) { A = P; Cc = R; } else { A = R; Cc = P; }
  } else if (appletInside(R, Q, P)) {
    B = R;
    if (Q.x < P.x) { A = Q; Cc = P; } else { A = P; Cc = Q; }
  } else if (appletInside(P, Q, R)) {
    B = P;
    if (Q.x < R.x) { A = Q; Cc = R; } else { A = R; Cc = Q; }
  }
  if (!A || !B || !Cc) return null;
  const O = { x: (A.x + Cc.x) / 2.0, y: (A.y + Cc.y) / 2.0 };
  const D = { x: B.x, y: B.y + (Cc.x - B.x) + 1 };
  const E = { x: A.x, y: D.y };
  const dAB = Math.sqrt((A.x - B.x) * (A.x - B.x) + (A.y - B.y) * (A.y - B.y));
  const dBC = Math.sqrt((B.x - Cc.x) * (B.x - Cc.x) + (B.y - Cc.y) * (B.y - Cc.y));
  const side = dAB < 1 || dBC < 1 ? 0 : Math.sqrt((B.x - A.x) * (Cc.x - B.x));
  const F = { x: B.x, y: B.y - side };
  const H = { x: B.x + side, y: A.y };
  const G = { x: H.x, y: F.y };
  return { A, B, C: Cc, D, E, F, G, H, O, ab: dAB, bc: dBC, side };
}

/** Mover.UpdateLocation plus UpgradePoints for one drag. */
function appletDrag(P, Q, R, which, target) {
  const q = {
    x: Math.min(C.WIDTH - C.PAD, Math.max(C.PAD, target.x)),
    y: Math.min(C.HEIGHT - C.PAD, Math.max(C.PAD, target.y)),
  };
  const out = { P: { x: P.x, y: q.y }, Q: { x: Q.x, y: q.y }, R: { x: R.x, y: q.y } };
  out[which] = q;
  return out;
}

{
  let compared = 0, mismatches = 0, first = null;
  for (const y of Ys) {
    for (const x1 of Xs) {
      for (const x2 of Xs) {
        for (const x3 of Xs) {
          const pos = { P: { x: x1, y }, Q: { x: x2, y }, R: { x: x3, y } };
          const g = C.geometry(pos);
          const a = appletCompute(pos.P, pos.Q, pos.R);
          compared++;
          if (!a) { mismatches++; continue; }
          for (const name of ["A", "B", "C", "D", "E", "F", "G", "H", "O"]) {
            if (!same(g[name], a[name], 1e-12)) {
              mismatches++;
              first = first || `${name} at ${JSON.stringify(pos)}: ${JSON.stringify(g[name])} vs ${JSON.stringify(a[name])}`;
            }
          }
          if (!near(g.ab, a.ab, 1e-12) || !near(g.bc, a.bc, 1e-12) || !near(g.side, a.side, 1e-12)) {
            mismatches++;
            first = first || `lengths at ${JSON.stringify(pos)}`;
          }
        }
      }
    }
  }
  check(`Compute() matches the core at all ${compared} three-point positions`,
    mismatches === 0, first || `${mismatches} mismatches`);

  let moves = 0, bad = 0;
  for (const name of C.HANDLES) {
    for (const x of Xs) {
      for (const y of Ys) {
        const s = C.start({});
        const next = C.move(s, { type: "point", name, point: { x, y } });
        const a = appletDrag(s.P, s.Q, s.R, name, { x, y });
        moves++;
        if (!same(next[name], a[name]) || !same(next.P, a.P) || !same(next.Q, a.Q) || !same(next.R, a.R)) bad++;
      }
    }
  }
  check(`UpgradePoints() matches the core on all ${moves} drags`, bad === 0, `${bad} bad drags`);
}

/* ---------------------------------------- 4. every testable page claim */

{
  let valid = 0, degenerate = 0;
  let meanBad = 0, circleBad = 0, perpBad = 0, sideBad = 0;
  let bdBad = 0, abbdBad = 0, areaBad = 0, downBad = 0, whereBad = 0;
  for (const y of Ys) {
    for (const x1 of Xs) {
      for (const x2 of Xs) {
        for (const x3 of Xs) {
          const s = { P: { x: x1, y }, Q: { x: x2, y }, R: { x: x3, y } };
          const g = C.geometry(s);
          const { A, B, C: Cc, D, E, F, G, H, O, ab, bc, side } = g;
          if (ab < 1 || bc < 1) {
            degenerate++;
            if (side !== 0) sideBad++;
          } else {
            valid++;
            // The page: BF² = AB·BC (the geometric-mean theorem). TRUE.
            if (!near(side * side, ab * bc, 1e-12)) meanBad++;
            // F lies on the semicircle with diameter AC. TRUE.
            if (!near(dist(O, F), (Cc.x - A.x) / 2, 1e-12)) circleBad++;
            // BF is perpendicular to AC: altitude in the right triangle AFC.
            if (!near((F.x - B.x) * (Cc.x - A.x) + (F.y - B.y) * (Cc.y - A.y), 0, 1e-9)) perpBad++;
            // The page's AB·BD: FALSE, because BD = BC+1 in the applet.
            if (!near(ab * (D.y - B.y) - side * side, ab, 1e-9)) abbdBad++;
            if (!near(D.y - B.y, bc + 1, 1e-12)) bdBad++;
            // The square equals the IDEAL rectangle; the drawn one is AB larger.
            if (!near(side * side, ab * bc, 1e-12) ||
                !near(g.rectangleArea, side * side + ab, 1e-9)) areaBad++;
            if (Math.abs(D.x - B.x) > 1e-12 || Math.abs(F.x - B.x) > 1e-12 ||
                Math.abs(E.x - A.x) > 1e-12 || Math.abs(E.y - D.y) > 1e-12 ||
                Math.abs(H.x - G.x) > 1e-12 || Math.abs(H.y - A.y) > 1e-12 ||
                Math.abs(G.y - F.y) > 1e-12) whereBad++;
          }
          // The square is drawn above the line, the rectangle below it.
          if (valid > 0 && !(F.y <= B.y && D.y >= B.y)) downBad++;
        }
      }
    }
  }
  check(`${valid} distinct genuine rectangles were swept`, valid > 1000);
  check(`${degenerate} collapsed positions took the applet's side = 0 branch`,
    degenerate > 0 && sideBad === 0);
  check("BF² = AB·BC at every genuine position (the page's first equality)", meanBad === 0, `${meanBad} failures`);
  check("F lies on the semicircle on AC at every genuine position", circleBad === 0, `${circleBad} failures`);
  check("BF is perpendicular to AC at every genuine position", perpBad === 0, `${perpBad} failures`);
  check("the square's area equals AB·BC at every genuine position", areaBad === 0, `${areaBad} failures`);
  check("D, E, F, G, H keep their bytecode coordinates", whereBad === 0, `${whereBad} failures`);
  check("the square is above the line and the rectangle below it", downBad === 0);
  check("the page's BC = BD is false: BD is always one unit longer", bdBad === 0);
  check("the page's BF² = AB·BD is false: it exceeds BF² by exactly AB", abbdBad === 0);
}

/* ------------------------------------- 5. ties, labels and the whole span */

{
  const tied = C.geometry({ P: { x: 100, y: 80 }, Q: { x: 100, y: 80 }, R: { x: 100, y: 80 } });
  check("equal x values take the applet's first inside test (Q is B)",
    tied.B.x === 100 && tied.A.x === 100 && tied.C.x === 100);
  const two = C.geometry({ P: { x: 60, y: 80 }, Q: { x: 240, y: 80 }, R: { x: 60, y: 80 } });
  check("a repeated left x keeps the ordering by the bytecode's second test",
    two.B.x === 60 && two.A.x === 60 && two.C.x === 240);

  const g = C.geometry(C.start({}));
  check("the opening picture shows all point names", g.Hnamed && g.Onamed);
  const close = C.geometry({
    P: { x: 100, y: 200 }, Q: { x: 101, y: 200 }, R: { x: 102, y: 200 },
  });
  check("H and O are hidden when they come within 10 of B or C",
    !close.Hnamed && !close.Onamed);
  check("A, B and C labels are suppressed when their dots coincide",
    !close.named.A && !close.named.B && !close.named.C);

  let spanBad = 0;
  for (const x of Xs) {
    const s = C.start({ Q: { x, y: 200 } });
    const p = C.geometry(s);
    if (!Number.isFinite(p.side) || p.side < 0 || p.side > C.WIDTH) spanBad++;
  }
  check("the square side stays finite and on the board across the option span", spanBad === 0);
}

done("rectangle-to-square");
