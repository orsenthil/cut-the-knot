#!/usr/bin/env node
"use strict";

/*
 * Logic test for reversed-walk/reversed-walk-core.js.
 *
 *   node porting/check-reversed-walk.mjs
 *
 * The applet is an illustration and its cut-the-knot page is gone (its address
 * now answers 404 and only a 404 copy is archived), so there are no page claims
 * to check. Instead the applet's own methods are
 * written a second time, straight from the bytecode (AddAWalk, run,
 * MakeOneStep, UpdateReversion, and the grid arithmetic of Reset/Stretch), and
 * compared with the core over the whole 20 by 10 grid with several seeds. On
 * top of that the walk's own claims are checked exhaustively: the parity
 * fix-up, the arrival on the goal row, one square right per step, and the red
 * walk being the blue walk turned half a turn about the midpoint of A and B.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("reversed-walk/reversed-walk-core.js", "ReversedWalkCore");

/* ------------------- the applet's own methods, transcribed again ---------- */

// ReversedWalkCanvas.AddAWalk + run() + MakeOneStep + UpdateReversion, kept as
// literal as the bytecode allows: the same vectors, the same parity fix-up and
// the same order of the random draw.
function appletWalk(ax, ay, bx, by, random) {
  const Walk = [{ x: ax, y: ay }];   // Walk.addElement(DoubPointToPoint(O, A))
  const WalkR = [{ x: bx, y: by }];  // WalkR.addElement(DoubPointToPoint(O, B))
  let NSteps = bx - ax;              // p1.x - p2.x
  let NCurrentStep = 0;
  const JGoal = by;                 // p1.y
  if ((NSteps - (JGoal - ay)) % 2 === 1) NSteps = NSteps - 1;
  while (NCurrentStep < NSteps) {
    // MakeOneStep(Walk)
    const last = Walk[Walk.length - 1];
    const remaining = NSteps - NCurrentStep;
    const dy = JGoal - last.y;
    let s;
    if (Math.abs(dy) < remaining - 1) s = random() < 0.5 ? 1 : -1;
    else s = dy < 0 ? -1 : 1;
    Walk.push({ x: last.x + 1, y: last.y + s });
    // UpdateReversion(s)
    const first = WalkR[0];
    WalkR.splice(0, 0, { x: first.x - 1, y: first.y - s });
    NCurrentStep += 1;
  }
  return { Walk, WalkR, NSteps, JGoal };
}

/* ------------------------------------------- 1. the applet's fixed numbers */

{
  const s = C.start();
  equal("A starts at (1,3)", s.A, { x: 1, y: 3 });
  equal("B starts at (18,4)", s.B, { x: 18, y: 4 });
  check("the grid is the applet's 20 by 10", C.NX === 20 && C.NY === 10, `${C.NX}x${C.NY}`);
  // Java's Math.round, which the applet calls a(double): halves go up, also
  // for negatives, and -0.5 rounds to 0.
  const halves = [[-2.5, -2], [-1.5, -1], [-0.5, 0], [0.5, 1], [1.5, 2], [2.5, 3]];
  check("round is Java's Math.round on the half-way cases", halves.every(([v, r]) => C.round(v) === r));
}

/* -------------------------------- 2. the grid: index <-> point, both ways */

{
  const O = { x: 100, y: 125 };
  let roundTrip = true;
  for (let dx = 1; dx <= 20; dx++) {
    for (let dy = 1; dy <= 20; dy++) {
      for (let x = -10; x <= 10; x++) {
        for (let y = -10; y <= 10; y++) {
          const p = C.toBoard({ x, y }, O, dx, dy);
          const q = C.toIndex(p, O, dx, dy);
          if (q.x !== x || q.y !== y) roundTrip = false;
        }
      }
    }
  }
  check("every grid index survives point -> index", roundTrip);
  equal("a cell is dx wide and dy tall", C.toBoard({ x: 2, y: 3 }, O, 13, 10), { x: 126, y: 95 });
}

/* ------------------- 3. the plan: steps, goal and the parity fix-up, all A,B */

let planOk = true;
let parityOk = true;
let stepsRangeOk = true;
for (let ax = 0; ax < 20; ax++) {
  for (let bx = 0; bx < 20; bx++) {
    for (let ay = 0; ay < 10; ay++) {
      for (let by = 0; by < 10; by++) {
        const p = C.plan({ x: ax, y: ay }, { x: bx, y: by });
        const t = appletWalk(ax, ay, bx, by, () => 0.5);
        if (p.steps !== t.NSteps || p.goal !== t.JGoal) planOk = false;
        // Whenever the goal row is within reach, the step count and the height
        // difference have the same parity, so the walk can arrive. The applet
        // only fixes a remainder of exactly 1 (Java's % keeps the sign), but a
        // negative odd remainder means the goal is further than the steps, so
        // it could not arrive anyway.
        const reachable = p.steps >= 0 && Math.abs(by - ay) <= p.steps;
        if (reachable && (p.steps - (p.goal - ay)) % 2 !== 0) parityOk = false;
        if (!(p.steps === bx - ax || p.steps === bx - ax - 1)) stepsRangeOk = false;
      }
    }
  }
}
check("plan is the applet's NSteps and JGoal on the whole grid", planOk);
check("the parity fix-up makes every reachable goal reachable", parityOk);
check("the walk is the x distance, or one step shorter", stepsRangeOk);

/* ------------------ 4. the walks against the second transcription, all A,B */

let forwardSame = true;
let reverseSame = true;
let arriveOk = true;
let xStepOk = true;
let halfTurnOk = true;
let orderOk = true;
let oneSquareRight = true;
let firstMismatch = null;

for (let ax = 0; ax < 20; ax++) {
  for (let bx = 0; bx < 20; bx++) {
    for (let ay = 0; ay < 10; ay++) {
      for (let by = 0; by < 10; by++) {
        for (let seed = 1; seed <= 3; seed++) {
          const random = rng(seed * 7919 + ax * 101 + ay * 11 + bx);
          const t = appletWalk(ax, ay, bx, by, random);
          const w = C.makeWalk({ x: ax, y: ay }, { x: bx, y: by }, rng(seed * 7919 + ax * 101 + ay * 11 + bx));
          if (!firstMismatch && JSON.stringify(w.forward) !== JSON.stringify(t.Walk)) {
            firstMismatch = { ax, ay, bx, by, seed, core: w.forward, applet: t.Walk };
          }
          if (JSON.stringify(w.forward) !== JSON.stringify(t.Walk)) forwardSame = false;
          if (JSON.stringify(w.reverse) !== JSON.stringify(t.WalkR)) reverseSame = false;
          if (w.stepList.length !== Math.max(0, w.steps)) oneSquareRight = false;

          const last = w.forward[w.forward.length - 1];
          // The applet arrives exactly when the goal row is no further than
          // the number of steps: the fix-up covers reachable goals with the
          // wrong parity, and nothing can cover an unreachable one.
          if ((last.y === w.goal) !== (Math.abs(by - ay) <= Math.max(0, w.steps))) arriveOk = false;
          for (let i = 1; i < w.forward.length; i++) {
            if (w.forward[i].x !== w.forward[i - 1].x + 1) xStepOk = false;
            if (Math.abs(w.forward[i].y - w.forward[i - 1].y) !== 1) oneSquareRight = false;
          }
          // The red walk is the blue one turned half a turn about the midpoint
          // of A and B, not the same path.
          const n = Math.max(0, w.steps);
          for (let k = 0; k <= n; k++) {
            const f = w.forward[n - k];
            if (w.reverse[k].y !== ay + by - f.y) halfTurnOk = false;
            if (w.reverse[k].x !== ax + k + (bx - ax - n)) halfTurnOk = false;
          }
          // Read from A to B, the red walk takes the blue walk's steps in the
          // opposite order (each is still +-1, so it is just as random).
          for (let k = 1; k <= n; k++) {
            if (w.reverse[k].y - w.reverse[k - 1].y !== w.forward[n - k + 1].y - w.forward[n - k].y) orderOk = false;
          }
        }
      }
    }
  }
}
check("the forward walk matches the applet's Walk over the whole grid", forwardSame, JSON.stringify(firstMismatch));
check("the red walk matches the applet's WalkR over the whole grid", reverseSame);
check("a walk arrives exactly when the goal row is within reach", arriveOk);
check("every step goes exactly one square right", xStepOk);
check("every step is one square up or down, and there is one per step count", oneSquareRight);
check("the red walk is the blue walk's half-turn about the midpoint", halfTurnOk);
check("the red walk takes the blue walk's steps in the opposite order", orderOk);

/* ----------------------------------------------- 5. the odd corners of the grid */

{
  // B left of A: the applet's loop does not run at all.
  const back = C.makeWalk({ x: 15, y: 5 }, { x: 4, y: 2 }, rng(3));
  check("a walk to the left has no steps", back.steps < 0 && back.forward.length === 1 && back.reverse.length === 1);
  equal("and the red walk is just B", back.reverse[0], { x: 4, y: 2 });

  // B exactly above A: NSteps 0, the parity check can make it -1, no steps either way.
  const up = C.makeWalk({ x: 7, y: 2 }, { x: 7, y: 9 }, rng(3));
  check("a walk with no x distance has no steps", up.steps <= 0 && up.forward.length === 1);

  // A and B on the same point: the applet starts a thread that does nothing.
  const same = C.makeWalk({ x: 5, y: 5 }, { x: 5, y: 5 }, rng(9));
  check("A on B gives an empty walk", same.steps === 0 && same.forward.length === 1);

  // A biased coin still arrives: the forced steps at the end do the work.
  const alwaysUp = C.makeWalk({ x: 0, y: 0 }, { x: 12, y: 0 }, () => 0);
  check("even always-up coin tosses arrive on the goal row", alwaysUp.forward[alwaysUp.forward.length - 1].y === 0);

  // Outside the visible grid the same rules hold (the applet has no clamp).
  const far = C.makeWalk({ x: -3, y: -2 }, { x: 25, y: 13 }, rng(5));
  check("outside the grid the walk still arrives", far.forward[far.forward.length - 1].y === 13);
}

done("reversed-walk");
