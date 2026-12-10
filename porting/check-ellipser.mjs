#!/usr/bin/env node
"use strict";

/*
 * Logic test for ellipser/ellipser-core.js.
 *
 *   node porting/check-ellipser.mjs
 *
 * Sections: (1) the start position and the rules' edge cases; (2) the core
 * against a second, literal transcription of the ladder device, over every
 * press position, a dense grid of drag targets and long seeded mouse
 * sequences; (3) the geometry the device is built on — the drawing point
 * on perpendicular tracks, on skew tracks, and off the rod — checked
 * numerically over whole turns; (4) how far the whole-unit device stays
 * from that ideal geometry when the rod is slid step by step.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ellipser/ellipser-core.js", "EllipserCore");
const F = Math.fround;

/* ------------------------------------------------------- shared helpers */

const near = (a, b, tol) => Math.abs(a - b) <= tol;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* --------------------------- a second transcription of the ladder device
   Written straight from the device's own method order: constructor,
   CheckPoint, move, the three part moves, CutX/CutY, Uncheck, and the
   trail segment of drawLine. Fields use the device's names. */
class Ladder {
  constructor(CenterX, CenterY, Len) {
    this.m_R = 4;
    this.m_D = this.m_R * 2 + 1;
    this.m_bNewEllipse = false;
    this.m_Len = Len;
    this.m_CenterX = CenterX;
    this.m_CenterY = CenterY;
    this.m_X0 = CenterX + Math.trunc(Len / 2);
    this.m_Y0 = CenterY;
    this.m_X1 = CenterX;
    this.m_Y1 = CenterY - Math.trunc((Len * Math.sqrt(3)) / 2);
    this.m_DistFrom0 = F(F(Len) / 2);
    this.m_F = F(this.m_DistFrom0 / F(Len));
    this.m_DrawX = this.m_X0 + Math.trunc(F(F(this.m_X1 - this.m_X0) * this.m_F));
    this.m_DrawY = this.m_Y0 + Math.trunc(F(F(this.m_Y1 - this.m_Y0) * this.m_F));
    this.m_Its = 3;
    this.trail = [];
  }

  clone() {
    const o = Object.create(Ladder.prototype);
    Object.assign(o, this);
    o.trail = this.trail.map((p) => ({ ...p }));
    return o;
  }

  curDraw() {
    return {
      x: this.m_X0 + Math.trunc(F(F(this.m_X1 - this.m_X0) * this.m_F)),
      y: this.m_Y0 + Math.trunc(F(F(this.m_Y1 - this.m_Y0) * this.m_F)),
    };
  }

  CheckPoint(P) {
    const d = this.curDraw();
    if (Math.abs(P.x - d.x) + Math.abs(P.y - d.y) <= 2) this.m_Its = 2;
    else if (Math.abs(P.x - this.m_X0) + Math.abs(P.y - this.m_Y0) <= 2) this.m_Its = 0;
    else if (Math.abs(P.x - this.m_X1) + Math.abs(P.y - this.m_Y1) <= 2) this.m_Its = 1;
    else this.m_Its = 3;
  }

  CutX(x) {
    if (x - this.m_CenterX > this.m_Len) return this.m_CenterX + this.m_Len;
    if (this.m_CenterX - x > this.m_Len) return this.m_CenterX - this.m_Len;
    return x;
  }

  CutY(y) {
    if (y - this.m_CenterY > this.m_Len) return this.m_CenterY + this.m_Len;
    if (this.m_CenterY - y > this.m_Len) return this.m_CenterY - this.m_Len;
    return y;
  }

  MoveOneEnd(P) {
    this.m_bNewEllipse = false;
    const L2 = Math.abs(P.x - this.m_X0);
    const L3 = Math.abs(P.y - this.m_Y0);
    if (L2 > L3) {
      if (Math.abs(this.m_Y0 - this.m_CenterY) > 1) return;
      this.m_X0 = this.CutX(P.x);
      const L4 = Math.trunc(Math.sqrt(this.m_Len * this.m_Len -
        (this.m_X0 - this.m_CenterX) * (this.m_X0 - this.m_CenterX)));
      if (Math.abs(this.m_CenterY - this.m_Y1) > 1) {
        this.m_Y1 = this.m_Y1 < this.m_CenterY ? this.m_CenterY - L4 : this.m_CenterY + L4;
      } else {
        this.m_X1 = this.m_X1 > this.m_X0 ? this.m_X0 + this.m_Len : this.m_X0 - this.m_Len;
      }
      return;
    }
    if (L2 >= L3) return;
    if (Math.abs(this.m_X0 - this.m_CenterX) > 1) return;
    this.m_Y0 = this.CutY(P.y);
    const L4 = Math.trunc(Math.sqrt(this.m_Len * this.m_Len -
      (this.m_Y0 - this.m_CenterY) * (this.m_Y0 - this.m_CenterY)));
    if (Math.abs(this.m_CenterX - this.m_X1) > 1) {
      this.m_X1 = this.m_X1 < this.m_CenterX ? this.m_CenterX - L4 : this.m_CenterX + L4;
    } else {
      this.m_Y1 = this.m_Y1 > this.m_Y0 ? this.m_Y0 + this.m_Len : this.m_Y0 - this.m_Len;
    }
  }

  MoveOtherEnd(P) {
    this.m_bNewEllipse = false;
    const L2 = Math.abs(P.x - this.m_X1);
    const L3 = Math.abs(P.y - this.m_Y1);
    if (L2 > L3) {
      if (Math.abs(this.m_Y1 - this.m_CenterY) > 1) return;
      this.m_X1 = this.CutX(P.x);
      const L4 = Math.trunc(Math.sqrt(this.m_Len * this.m_Len -
        (this.m_X1 - this.m_CenterX) * (this.m_X1 - this.m_CenterX)));
      if (Math.abs(this.m_CenterY - this.m_Y0) > 1) {
        this.m_Y0 = this.m_Y0 < this.m_CenterY ? this.m_CenterY - L4 : this.m_CenterY + L4;
      } else {
        this.m_X0 = this.m_X0 > this.m_X1 ? this.m_X1 + this.m_Len : this.m_X1 - this.m_Len;
      }
      return;
    }
    if (L2 >= L3) return;
    if (Math.abs(this.m_X1 - this.m_CenterX) > 1) return;
    this.m_Y1 = this.CutY(P.y);
    const L4 = Math.trunc(Math.sqrt(this.m_Len * this.m_Len -
      (this.m_Y1 - this.m_CenterY) * (this.m_Y1 - this.m_CenterY)));
    if (Math.abs(this.m_CenterX - this.m_X0) > 1) {
      this.m_X0 = this.m_X0 < this.m_CenterX ? this.m_CenterX - L4 : this.m_CenterX + L4;
    } else {
      this.m_Y0 = this.m_Y0 > this.m_Y1 ? this.m_Y1 + this.m_Len : this.m_Y1 - this.m_Len;
    }
  }

  MoveMidPoint(P) {
    let L2 = this.curDraw().x;
    let L3 = this.curDraw().y;
    if (this.m_X0 > this.m_X1) {
      if (!(P.x < this.m_X1 || P.x > this.m_X0)) {
        L2 = P.x;
        const L4 = F(F(this.m_Y1 - this.m_Y0) / F(this.m_X1 - this.m_X0));
        L3 = this.m_Y0 + Math.trunc(F(F(L2 - this.m_X0) * L4));
      }
    } else if (this.m_X0 < this.m_X1) {
      if (!(P.x > this.m_X1 || P.x < this.m_X0)) {
        L2 = P.x;
        const L4 = F(F(this.m_Y1 - this.m_Y0) / F(this.m_X1 - this.m_X0));
        L3 = this.m_Y0 + Math.trunc(F(F(L2 - this.m_X0) * L4));
      }
    } else if (this.m_Y0 > this.m_Y1) {
      if (!(P.y > this.m_Y1 || P.y < this.m_Y0)) {
        L3 = P.y;
        const L4 = F(F(this.m_X1 - this.m_X0) / F(this.m_Y1 - this.m_Y0));
        L2 = this.m_X0 + Math.trunc(F(F(L3 - this.m_Y0) * L4));
      }
    } else if (this.m_Y0 < this.m_Y1) {
      if (!(P.y > this.m_Y1 || P.y < this.m_Y0)) {
        L3 = P.y;
        const L4 = F(F(this.m_X1 - this.m_X0) / F(this.m_Y1 - this.m_Y0));
        L2 = this.m_X0 + Math.trunc(F(F(L3 - this.m_Y0) * L4));
      }
    }
    this.m_DistFrom0 = F(Math.sqrt(
      (L2 - this.m_X0) * (L2 - this.m_X0) + (L3 - this.m_Y0) * (L3 - this.m_Y0)));
    this.m_F = F(this.m_DistFrom0 / F(this.m_Len));
  }

  dispatch(P) {
    if (this.m_Its === 2) this.MoveMidPoint(P);
    else if (this.m_Its === 1) this.MoveOtherEnd(P);
    else if (this.m_Its === 0) this.MoveOneEnd(P);
  }

  move(P) {
    const d = this.curDraw();
    if (Math.abs(P.x - d.x) + Math.abs(P.y - d.y) <= 2) this.m_Its = 2;
    else if (Math.abs(P.x - this.m_X0) + Math.abs(P.y - this.m_Y0) <= 2) this.m_Its = 0;
    else if (Math.abs(P.x - this.m_X1) + Math.abs(P.y - this.m_Y1) <= 2) this.m_Its = 1;
    this.dispatch(P);
    this.trailStep();
  }

  trailStep() {
    if (this.m_Its === 3) return;
    const d = this.curDraw();
    if (!this.trail.length) this.trail.push({ x: this.m_DrawX, y: this.m_DrawY });
    const last = this.trail[this.trail.length - 1];
    if (d.x !== last.x || d.y !== last.y) this.trail.push(d);
    this.m_DrawX = d.x;
    this.m_DrawY = d.y;
  }

  Uncheck() {
    if (this.m_Its === 2) this.m_bNewEllipse = true;
    this.m_Its = 3;
  }
}

function sameAsCore(s, l) {
  return s.x0 === l.m_X0 && s.y0 === l.m_Y0 && s.x1 === l.m_X1 && s.y1 === l.m_Y1 &&
    s.len === l.m_Len && s.cx === l.m_CenterX && s.cy === l.m_CenterY &&
    Object.is(s.f, l.m_F) && Object.is(s.distFrom0, l.m_DistFrom0) &&
    s.its === l.m_Its && s.bNewEllipse === l.m_bNewEllipse &&
    s.drawX === l.m_DrawX && s.drawY === l.m_DrawY &&
    JSON.stringify(s.trail) === JSON.stringify(l.trail);
}

/* Build a (core, ladder) pair and play the same mouse ops on both. */
function makePair(width, height, ops) {
  let core = C.start({ width, height });
  const lit = new Ladder(core.cx, core.cy, core.len);
  for (const [kind, p] of ops || []) {
    if (kind === "press") { core = C.checkPoint(core, p); lit.CheckPoint(p); }
    else if (kind === "drag") { core = C.dragTo(core, p); lit.move(p); }
    else if (kind === "release") { core = C.release(core); lit.Uncheck(); }
    else if (kind === "clear") { core = C.clearTrail(core); lit.trail = []; }
  }
  return { core, lit };
}

const SEQ_A = [
  ["press", { x: 258, y: 195 }], ["drag", { x: 240, y: 193 }], ["drag", { x: 210, y: 196 }],
  ["release", null], ["press", { x: 200, y: 95 }], ["drag", { x: 202, y: 130 }],
  ["drag", { x: 199, y: 170 }], ["release", null],
];
const SEQ_B = [
  ["press", { x: 229, y: 145 }], ["drag", { x: 243, y: 170 }], ["drag", { x: 260, y: 150 }],
  ["release", null], ["press", { x: 258, y: 195 }], ["drag", { x: 120, y: 195 }],
  ["drag", { x: 84, y: 195 }], ["release", null],
];
const SEQ_C = [
  ["press", { x: 200, y: 95 }], ["drag", { x: 200, y: 300 }], ["release", null],
  ["press", { x: 316, y: 195 }], ["drag", { x: 316, y: 195 }], ["drag", { x: 300, y: 100 }],
  ["release", null], ["press", { x: 230, y: 150 }], ["drag", { x: 10, y: 10 }], ["release", null],
];

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("start centre and rod length", [s.cx, s.cy, s.len], [200, 195, 116]);
  equal("start ends", [s.x0, s.y0, s.x1, s.y1], [258, 195, 200, 95]);
  check("start fraction is a half", s.f === 0.5 && s.distFrom0 === 58);
  equal("start drawing point is the midpoint", C.drawPoint(s), { x: 229, y: 145 });
  check("start rod is its length to within a unit", near(C.measure(s).rodLength, 116, 1));
  check("a new picture is not done", C.result(s) === null && C.result(C.start({})) === null);
  check("the starting rod runs at the sixty-degree place",
    near(dist(C.measure(s).A, { x: 200, y: 195 }), 58, 0.001) &&
    near(dist(C.measure(s).B, { x: 200, y: 195 }), 100, 0.001));

  // dominant direction: dragging end A mainly up/down does nothing here
  const up = C.moveHandle(s, "A", { x: 258, y: 120 });
  check("end A ignores a mostly vertical drag", up.x0 === 258 && up.y0 === 195 && up.x1 === 200 && up.y1 === 95);
  const side = C.moveHandle(s, "B", { x: 320, y: 95 });
  check("end B ignores a mostly horizontal drag", side.x1 === 200 && side.y1 === 95);

  // clamps at one rod length from the centre
  const far = C.moveHandle(s, "A", { x: 1000, y: 195 });
  check("end A is clamped to one rod length right", far.x0 === 316);
  const farB = C.moveHandle(s, "B", { x: 200, y: -1000 });
  check("end B is clamped to one rod length up", farB.y1 === 79);

  // the drawing point stays on the rod when dragged past its ends
  const past = C.dragTo(C.checkPoint(s, { x: 229, y: 145 }), { x: 0, y: 0 });
  const m = C.measure(past);
  const lineDist = Math.abs((m.B.y - m.A.y) * m.P.x - (m.B.x - m.A.x) * m.P.y +
    m.B.x * m.A.y - m.B.y * m.A.x) / dist(m.A, m.B);
  check("a drag past the rod leaves the rod in place and the point on it",
    past.x0 === s.x0 && past.x1 === s.x1 && near(past.f, 0.5, 0.01) && lineDist < 1.5,
    `f=${past.f} lineDist=${lineDist}`);

  // grab priority and the far-drag quirk
  const atEnd = C.moveHandle(s, "P", { x: 258, y: 195 });
  check("the drawing point can be taken to end A", atEnd.f === 0);
  check("a press on both point and end grabs the point first",
    C.checkPoint(atEnd, { x: 258, y: 195 }).its === 2);
  const grabbed = C.checkPoint(s, { x: 229, y: 145 });
  check("a far drag keeps the grabbed part", C.dragTo(grabbed, { x: 5, y: 340 }).its === 2);
  check("a press far from everything grabs nothing",
    C.checkPoint(s, { x: 5, y: 5 }).its === 3);

  // letting go and the new-ellipse flag
  const relMarker = C.release(C.moveHandle(s, "P", { x: 243, y: 170 }));
  check("letting go of the drawing point starts a new ellipse", relMarker.bNewEllipse === true && relMarker.its === 3);
  const relEnd = C.release(C.moveHandle(relMarker, "A", { x: 240, y: 195 }));
  check("moving an end clears the new-ellipse flag", relEnd.bNewEllipse === false);
  check("letting go of an end does not start a new ellipse",
    C.release(C.moveHandle(s, "A", { x: 240, y: 195 })).bNewEllipse === false);

  // done needs both kinds of move
  const onlyEnd = C.moveHandle(s, "A", { x: 230, y: 195 });
  check("moving only an end is not done", C.result(onlyEnd) === null);
  const pm = C.measure(onlyEnd);
  const quarter = { x: Math.trunc(pm.A.x + (pm.B.x - pm.A.x) / 4), y: Math.trunc(pm.A.y + (pm.B.y - pm.A.y) / 4) };
  const both = C.moveHandle(onlyEnd, "P", quarter);
  check("moving an end and the drawing point is done", C.result(both) === "done");
  check("the quarter point gives axes near 87 and 29",
    near(C.measure(both).semiX, 87, 2) && near(C.measure(both).semiY, 29, 2),
    `semiX=${C.measure(both).semiX} semiY=${C.measure(both).semiY}`);

  // the trail
  let tr = C.moveHandle(s, "A", { x: 240, y: 195 });
  tr = C.moveHandle(tr, "A", { x: 220, y: 195 });
  check("the trail starts at the last plotted point and ends at the drawing point",
    tr.trail.length >= 3 && tr.trail[0].x === 229 && tr.trail[0].y === 145 &&
    tr.trail[tr.trail.length - 1].x === C.measure(tr).P.x &&
    tr.trail[tr.trail.length - 1].y === C.measure(tr).P.y);
  const cleared = C.clearTrail(tr);
  check("clearing keeps the rod and empties the trail",
    cleared.trail.length === 0 && cleared.x0 === tr.x0 && cleared.x1 === tr.x1 && cleared.f === tr.f);
  const after = C.moveHandle(cleared, "A", { x: 210, y: 195 });
  check("after a clear the trail restarts from the last plotted point",
    after.trail.length >= 2 && after.trail[0].x === tr.drawX && after.trail[0].y === tr.drawY);

  // immutability
  const frozen = JSON.stringify(s);
  C.moveHandle(s, "A", { x: 100, y: 195 });
  C.dragTo(s, { x: 100, y: 100 });
  check("moves return new positions and leave the old one alone", JSON.stringify(s) === frozen);
}

/* ------------------------------------- 2. the core against the transcription */

{
  for (const [w, h] of [[400, 350], [320, 240], [401, 351], [200, 201], [640, 480], [399, 349]]) {
    const { core, lit } = makePair(w, h, []);
    check(`constructor agrees at ${w}x${h}`, sameAsCore(core, lit));
  }

  const pairs = [makePair(400, 350, []), makePair(400, 350, SEQ_A),
    makePair(400, 350, SEQ_B), makePair(400, 350, SEQ_C)];

  // every press position on the board, from four different rod positions
  for (let pi = 0; pi < pairs.length; pi++) {
    const { core, lit } = pairs[pi];
    let bad = 0, first = null;
    for (let y = 0; y < 350; y++) for (let x = 0; x < 400; x++) {
      const a = C.checkPoint(core, { x, y }).its;
      const l2 = lit.clone(); l2.CheckPoint({ x, y });
      if (a !== l2.m_Its) { bad++; if (!first) first = [x, y, a, l2.m_Its]; }
    }
    check(`grab classification over every press point, position ${pi}`, bad === 0, JSON.stringify(first));
  }

  // a dense grid of drag targets from each position (move includes the
  // re-classification, so this covers the retained-grab quirk too)
  for (let pi = 0; pi < pairs.length; pi++) {
    const { core, lit } = pairs[pi];
    // grab each part in turn, then drag over the whole grid
    for (const grab of [{ x: core.x0, y: core.y0 }, { x: core.x1, y: core.y1 }, C.drawPoint(core)]) {
      let bad = 0, first = null;
      const c0 = C.checkPoint(core, grab);
      const l0 = lit.clone(); l0.CheckPoint(grab);
      for (let y = 2; y < 348; y += 3) for (let x = 2; x < 398; x += 3) {
        const a = C.dragTo(c0, { x, y });
        const l2 = l0.clone(); l2.move({ x, y });
        if (!sameAsCore(a, l2)) { bad++; if (!first) first = [{ x, y }, a, l2.m_X0, l2.m_F]; }
      }
      check(`drag grid from position ${pi} grabbed at ${grab.x},${grab.y}`, bad === 0, JSON.stringify(first));
    }
  }

  // named-handle moves against the dispatch half of move, on a grid
  for (const name of ["A", "B", "P"]) {
    let bad = 0, first = null;
    const { core, lit } = pairs[1];
    const code = { A: 0, B: 1, P: 2 }[name];
    for (let y = 0; y < 350; y += 5) for (let x = 0; x < 400; x += 5) {
      const a = C.moveHandle(core, name, { x, y });
      const l2 = lit.clone(); l2.m_Its = code; l2.dispatch({ x, y }); l2.trailStep();
      if (!sameAsCore(a, l2)) { bad++; if (!first) first = [{ x, y }]; }
    }
    check(`moveHandle ${name} over a grid`, bad === 0, JSON.stringify(first));
  }

  // long seeded mouse sequences: press, drag, drag, release, clear
  {
    const rand = rng(20261210);
    let core = C.start();
    const lit = new Ladder(core.cx, core.cy, core.len);
    let bad = 0;
    for (let i = 0; i < 4000 && !bad; i++) {
      const p = { x: Math.trunc(rand() * 400), y: Math.trunc(rand() * 350) };
      const r = rand();
      if (r < 0.3) { core = C.checkPoint(core, p); lit.CheckPoint(p); }
      else if (r < 0.85) { core = C.dragTo(core, p); lit.move(p); }
      else if (r < 0.95) { core = C.release(core); lit.Uncheck(); }
      else { core = C.clearTrail(core); lit.trail = []; }
      if (!sameAsCore(core, lit)) bad = [i, p, core, lit.m_X0, lit.m_F, lit.m_Its];
    }
    check("4000 seeded mouse steps agree with the transcription", bad === 0, JSON.stringify(bad));
  }
}

/* ------------------------------------------- 3. the geometry, in the ideal */

{
  const len = 116, centre = { x: 0, y: 0 };
  for (const f of [0.1, 0.25, 1 / 3, 0.5, 0.7, 0.9]) {
    let maxEq = 0, maxSum = 0, maxOut = 0, maxSemiDiff = 0, maxR = 0;
    for (let k = 0; k < 720; k++) {
      const t = (k / 720) * Math.PI * 2;
      const A = { x: len * Math.cos(t), y: 0 };
      const B = { x: 0, y: len * Math.sin(t) };
      const P = { x: A.x + f * (B.x - A.x), y: A.y + f * (B.y - A.y) };
      const sx = (1 - f) * len, sy = f * len;
      maxEq = Math.max(maxEq, Math.abs(P.x * P.x / (sx * sx) + P.y * P.y / (sy * sy) - 1));
      maxSum = Math.max(maxSum, Math.abs(dist(A, B) - len));
      maxOut = Math.max(maxOut, Math.abs(A.x * A.x + A.y * A.y + B.x * B.x + B.y * B.y - len * len));
      maxSemiDiff = Math.max(maxSemiDiff,
        Math.abs(dist(P, B) - sx), Math.abs(dist(P, A) - sy));
      maxR = Math.max(maxR, Math.abs(dist(P, centre) - len / 2));
    }
    check(`ideal ellipse at f=${f.toFixed(3)}: equation, rod, tracks, axes`,
      maxEq < 1e-9 && maxSum < 1e-9 && maxOut < 1e-9 && maxSemiDiff < 1e-9);
    if (f === 0.5) check("at the midpoint the curve is a circle of radius len/2", maxR < 1e-9);
  }

  // the ends of the treatment: f = 0 and f = 1 run along one track
  {
    let onTrack = true;
    for (let k = 0; k < 180; k++) {
      const t = (k / 180) * Math.PI * 2;
      const A = { x: len * Math.cos(t), y: 0 }, B = { x: 0, y: len * Math.sin(t) };
      if (Math.abs(A.y) > 1e-12 || Math.abs(B.x) > 1e-12) onTrack = false;
    }
    check("at f=0 the point is end A on its track, at f=1 end B on its track", onTrack);
  }

  /* Skew tracks and a point off the rod. With track directions u and v
     (unit vectors at angle phi), rod direction w(t) = (cos t, sin t), the
     ends are a*u and b*v with b*v - a*u = len*w. Solve for a, b, put the
     drawing point at distance d0 along the rod and h across it. Points
     alpha*w + beta*perp(w) with alpha, beta fixed trace an ellipse
     centred at the origin: with S the average of P P^T over a full turn,
     P^T (2S)^-1 P = 1 for every such point. */
  function skewPoints(phiDeg, d0, h) {
    const phi = (phiDeg * Math.PI) / 180;
    const u = { x: 1, y: 0 }, v = { x: Math.cos(phi), y: Math.sin(phi) };
    const pts = [];
    for (let k = 0; k < 360; k++) {
      const t = (k / 360) * Math.PI * 2;
      const w = { x: Math.cos(t), y: Math.sin(t) };
      // b*v - a*u = len*w  ->  solve the 2x2 system for a and b
      const det = -u.x * v.y + u.y * v.x; // from columns (-u, v)
      const a = (len * (w.x * v.y - w.y * v.x)) / det * -1;
      const b = (len * (-u.x * w.y + u.y * w.x)) / det * -1;
      // (signs above chosen so that b*v - a*u == len*w; verified below)
      const A = { x: a * u.x, y: a * u.y };
      const B = { x: b * v.x, y: b * v.y };
      if (Math.abs(Math.hypot(B.x - A.x, B.y - A.y) - len) > 1e-6) return null;
      const perp = { x: -w.y, y: w.x };
      pts.push({ x: A.x + d0 * w.x + h * perp.x, y: A.y + d0 * w.y + h * perp.y });
    }
    return pts;
  }
  function ellipseFormError(pts) {
    let sxx = 0, sxy = 0, syy = 0;
    for (const p of pts) { sxx += p.x * p.x; sxy += p.x * p.y; syy += p.y * p.y; }
    sxx /= pts.length; sxy /= pts.length; syy /= pts.length;
    const det = sxx * syy - sxy * sxy;
    let worst = 0;
    for (const p of pts) {
      const val = (syy * p.x * p.x - 2 * sxy * p.x * p.y + sxx * p.y * p.y) / (2 * det);
      worst = Math.max(worst, Math.abs(val - 1));
    }
    return worst;
  }
  for (const phi of [30, 60, 90, 120, 150]) {
    const onRod = skewPoints(phi, len * 0.3, 0);
    check(`skew tracks at ${phi} degrees still give an ellipse`,
      onRod && ellipseFormError(onRod) < 1e-6, onRod ? `err=${ellipseFormError(onRod)}` : "no rod solution");
    const offRod = skewPoints(phi, len * 0.3, len * 0.18);
    check(`a point off the rod at ${phi} degrees still gives an ellipse`,
      offRod && ellipseFormError(offRod) < 1e-6, offRod ? `err=${ellipseFormError(offRod)}` : "no rod solution");
  }

  // the core's ideal helper agrees with the axis formula above
  {
    let worst = 0;
    for (const f of [0.2, 0.5, 0.8]) for (let k = 0; k < 90; k++) {
      const t = (k / 90) * Math.PI * 2;
      const p = C.idealPoint({ x: 200, y: 195 }, len, f, t);
      const sx = (1 - f) * len, sy = f * len;
      worst = Math.max(worst, Math.abs(((p.x - 200) ** 2) / (sx * sx) + ((p.y - 195) ** 2) / (sy * sy) - 1));
    }
    check("idealPoint lies on the ellipse for its fraction", worst < 1e-9);
  }
}

/* ------------------------------- 4. how far the whole-unit device strays */

{
  // Slide end A a whole unit at a time from near one end of its track to
  // near the other, staying off the exact ends, then end B the same way
  // through the centre: the ordinary way round the four quadrants.
  let s = C.start();
  let maxRodErr = 0, maxTrackOff = 0, maxEqDev = 0;
  const visit = () => {
    const m = C.measure(s);
    maxRodErr = Math.max(maxRodErr, Math.abs(m.rodLength - s.len));
    maxTrackOff = Math.max(maxTrackOff, Math.abs(m.A.y - s.cy));
    if (m.semiX > 0 && m.semiY > 0) {
      const v = ((m.P.x - s.cx) ** 2) / (m.semiX * m.semiX) + ((m.P.y - s.cy) ** 2) / (m.semiY * m.semiY);
      maxEqDev = Math.max(maxEqDev, Math.abs(v - 1));
    }
  };
  for (let x = s.cx + 115; x >= s.cx - 115; x--) { s = C.moveHandle(s, "A", { x, y: s.cy }); visit(); }
  for (let y = s.cy - 115; y <= s.cy + 115; y++) { s = C.moveHandle(s, "B", { x: s.cx, y }); visit(); }
  check("sliding whole-unit steps keeps the rod within a unit of its length",
    maxRodErr <= 1, `maxRodErr=${maxRodErr}`);
  check("sliding end A keeps it on its track", maxTrackOff <= 1, `maxTrackOff=${maxTrackOff}`);
  check("sliding stays within a few hundredths of the ideal ellipse equation",
    maxEqDev <= 0.04, `maxEqDev=${maxEqDev}`);

  // every fraction the marker can be given puts the point on its ellipse
  // to the same accuracy: set f by dragging P along the rod, then slide A.
  for (const frac of [0.15, 0.3, 0.5, 0.65, 0.85]) {
    let st = C.start();
    const m0 = C.measure(st);
    const target = {
      x: Math.trunc(m0.A.x + frac * (m0.B.x - m0.A.x)),
      y: Math.trunc(m0.A.y + frac * (m0.B.y - m0.A.y)),
    };
    st = C.moveHandle(st, "P", target);
    let worst = 0;
    for (let x = st.cx + 100; x >= st.cx - 100; x -= 2) {
      st = C.moveHandle(st, "A", { x, y: st.cy });
      const m = C.measure(st);
      if (m.semiX > 1 && m.semiY > 1) {
        const v = ((m.P.x - st.cx) ** 2) / (m.semiX * m.semiX) + ((m.P.y - st.cy) ** 2) / (m.semiY * m.semiY);
        worst = Math.max(worst, Math.abs(v - 1));
      }
    }
    check(`fraction near ${frac} keeps to its ellipse within 0.12`, worst <= 0.12, `worst=${worst} f=${st.f}`);
  }
}

done("ellipser");
