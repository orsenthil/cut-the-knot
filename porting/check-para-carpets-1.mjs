#!/usr/bin/env node
"use strict";

/*
 * Logic test for para-carpets-1/para-carpets-1-core.js.
 *
 *   node porting/check-para-carpets-1.mjs
 *
 * Four things are checked:
 *  1. the applet's opening handles, Fix(2), UpgradePoints, the x-order swap
 *     in Compute(), its two checkboxes and its NoDraw test;
 *  2. every claim on the cut-the-knot page on a lattice of parallelograms and
 *     point positions, plus thousands of random pictures: AB = CD, ME+MF =
 *     EF, each opposite pair = Area(ABCD)/2, the two equal pairs on either
 *     diagonal, and Matt Henderson's four half-cut parallelograms;
 *  3. an honest outside case, where the page's "inside" condition matters;
 *  4. a second transcription of init(), Compute(), UpgradePoints(),
 *     GeoSDoub.NearestPoint(), Draw(), ShowHint() and IsInside(), compared
 *     with the core over thousands of random handles and moves.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("para-carpets-1/para-carpets-1-core.js", "ParaCarpets1Core");

const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;
const nearPt = (p, q, tol = 1e-8) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (C.finite(p) && C.finite(q) && near(p.x, q.x, tol) && near(p.y, q.y, tol));
const nearState = (a, b) =>
  C.HANDLES.every((n) => nearPt(a[n], b[n])) &&
  a.showNames === b.showNames && a.showHint === b.showHint && a.noDraw === b.noDraw;
const W = C.WIDTH, H = C.HEIGHT;

/* -------------------------------------- a second, literal applet transcription */

/** ParaCarpets1Canvas.init(): u=W/5, v=H/5, M=0.4*Bm+0.6*Dm. */
function appletInit() {
  const u = W / 5, v = H / 5;
  const Am = { x: u, y: H - v };
  const Bm = { x: 3 * u, y: Am.y };
  const Cm = { x: W - u, y: v };
  const Dm = { x: Cm.x - (Bm.x - Am.x), y: v };
  const M = { x: Bm.x * 0.4 + Dm.x * 0.6, y: Bm.y * 0.4 + Dm.y * 0.6 };
  return { Am, Bm, Cm, Dm, M, showNames: false, showHint: false, noDraw: false, explored: false, moves: 0 };
}

/** GeoSDoub.NearestPoint(P,A,B), straight from its bytecode. */
function appletFoot(P, A, B) {
  const dx = B.x - A.x, dy = B.y - A.y;
  if ((A.x - P.x) ** 2 + (A.y - P.y) ** 2 < 0.1) return { x: P.x, y: P.y };
  const dot = dx * (P.x - A.x) + dy * (P.y - A.y);
  const den = dx * dx + dy * dy;
  if (!den) return { x: NaN, y: NaN };
  const t = dot / den;
  return { x: A.x + dx * t, y: A.y + dy * t };
}

/** GeoSDoub.FindOrientation(a,b,p): +1 if cross(b-a,p-a)>0, else -1. */
function appletOrientation(a, b, p) {
  const v = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  return v > 0 ? 1 : -1;
}

/** InsideTest.IsInside(p,a,b): (p-a).(p-b) <= 0. */
function appletInsideSegment(p, a, b) {
  return (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
}

/** ParaCarpets1Canvas.IsInside(e.getPoint()). */
function appletInside(p, A, B, Cc, D) {
  return appletOrientation(p, A, B) === appletOrientation(p, Cc, D) &&
         appletOrientation(p, B, Cc) === appletOrientation(p, D, A);
}

/** UpgradePoints() plus CTKMoveableDoub.Fix(2); the y of a corner is fixed. */
function appletMove(s, m) {
  if (!m) return null;
  if (m.type === "reset") return { ...appletInit(), showNames: s.showNames, showHint: s.showHint, moves: s.moves + 1 };
  if (m.type === "option") {
    if (m.key !== "showNames" && m.key !== "showHint") return null;
    return { ...s, [m.key]: !!m.value, explored: true, moves: s.moves + 1 };
  }
  if (m.type !== "point" || !C.HANDLES.includes(m.name) || !m.point ||
      !Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
  const p = C.clampPoint(m.point);
  const t = { ...s };
  if (m.name === "M") t.M = { x: p.x, y: p.y };
  else {
    const w = s.Cm.x - s.Dm.x;
    if (m.name === "Am") {
      t.Am = { x: p.x, y: s.Am.y };
      t.Dm = { x: s.Cm.x - (s.Bm.x - p.x), y: s.Dm.y };
    } else if (m.name === "Bm") {
      t.Bm = { x: p.x, y: s.Bm.y };
      t.Cm = { x: s.Dm.x + (p.x - s.Am.x), y: s.Cm.y };
    } else if (m.name === "Cm") {
      t.Cm = { x: p.x, y: s.Cm.y };
      t.Dm = { x: p.x - w, y: s.Dm.y };
    } else {
      t.Dm = { x: p.x, y: s.Dm.y };
      t.Cm = { x: p.x + w, y: s.Cm.y };
    }
    if (Math.abs(t.Bm.x - t.Am.x) < 1 || Math.abs(t.Cm.x - t.Dm.x) < 1) return null;
  }
  const g = appletCompute(t);
  t.noDraw = !appletInside(p, g.A, g.B, g.C, g.D);
  t.explored = true;
  t.moves = s.moves + 1;
  return t;
}

/** Compute() then Draw(): x-order swap, feet, four painted triangles. */
function appletCompute(s) {
  const swapped = s.Am.x >= s.Bm.x;
  const A = { x: swapped ? s.Bm.x : s.Am.x, y: s.Am.y };
  const B = { x: swapped ? s.Am.x : s.Bm.x, y: s.Bm.y };
  const Cc = { x: swapped ? s.Dm.x : s.Cm.x, y: s.Cm.y };
  const D = { x: swapped ? s.Cm.x : s.Dm.x, y: s.Dm.y };
  const E = appletFoot(s.M, A, B);
  const F = appletFoot(s.M, Cc, D);
  const tri = (p, q, r) => Math.abs((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)) / 2;
  /* Draw() paints MDA and MBC blue, then MBA and MDC red. */
  return {
    A, B, C: Cc, D, E, F, swapped,
    blue: tri(s.M, D, A) + tri(s.M, B, Cc),
    red: tri(s.M, B, A) + tri(s.M, D, Cc),
    hint: C.finite(E) && C.finite(F) ? [
      [s.M, E], [s.M, F],
      [E, appletInsideSegment(E, A, B) ? A : B],
      [F, appletInsideSegment(F, Cc, D) ? Cc : D],
    ] : [],
  };
}

/* ----------------------------------------------------- independent helpers */

const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (t, p) => ({ x: t * p.x, y: t * p.y });
const at = (p, q, t) => add(p, mul(t, { x: q.x - p.x, y: q.y - p.y }));
const xarea = (p, q, r) => Math.abs((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)) / 2;
const quadArea = (p, q, r, s) =>
  Math.abs((p.x * q.y - q.x * p.y) + (q.x * r.y - r.x * q.y) +
           (r.x * s.y - s.x * r.y) + (s.x * p.y - p.x * s.y)) / 2;

/** Parallelogram with bottom-left a, bottom-right b and top-left d. */
function makeState(a, b, d, M) {
  return C.start({
    Am: a, Bm: b, Dm: d, Cm: { x: d.x + (b.x - a.x), y: d.y }, M,
  });
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* ------------------------------------------------------- 1. the applet's setup */

{
  const s = C.start();
  equal("init places Am, Bm, Cm and Dm at W/5, 3W/5, 4W/5 and 2W/5",
    [s.Am, s.Bm, s.Cm, s.Dm],
    [{ x: 80, y: 240 }, { x: 240, y: 240 }, { x: 320, y: 60 }, { x: 160, y: 60 }]);
  check("M starts at CreateMidPoint(0.4) along Bm-Dm, not at random",
    nearPt(s.M, { x: 192, y: 132 }));
  check("the panel's two checkboxes start off", s.showNames === false && s.showHint === false);
  equal("the five handles, two options and reset are offered",
    C.legalMoves(s),
    [{ type: "point", name: "Am" }, { type: "point", name: "Bm" }, { type: "point", name: "Cm" },
      { type: "point", name: "Dm" }, { type: "point", name: "M" },
      { type: "option", key: "showNames", value: true }, { type: "option", key: "showHint", value: true },
      { type: "reset" }]);
  check("unknown handles, options and moves are refused",
    C.move(s, { type: "point", name: "A", point: s.M }) === null &&
    C.move(s, { type: "option", key: "size", value: 3 }) === null &&
    C.move(s, { type: "fly" }) === null && C.move(s, null) === null);
  const slid = C.move(s, { type: "point", name: "Am", point: { x: 120, y: 111 } });
  check("Fix(2) keeps a corner's y and UpgradePoints moves the far corner",
    slid && slid.Am.y === 240 && slid.Am.x === 120 && slid.Dm.x === 200 &&
    slid.Bm.x === 240 && slid.Cm.x === 320);
  const crossed = C.compute(C.start({ Am: { x: 260, y: 240 }, Bm: { x: 120, y: 240 } }));
  check("Compute's x-order swap reverses both horizontal sides",
    crossed.A.x === 120 && crossed.B.x === 260 && crossed.C.x === 160 && crossed.D.x === 320);
  const out = C.move(s, { type: "point", name: "M", point: { x: 380, y: 280 } });
  check("NoDraw follows IsInside of the dragged pointer", out.noDraw === true);
  const back = C.move(out, { type: "point", name: "M", point: s.M });
  check("NoDraw clears when the pointer returns inside", back.noDraw === false);
  const toggled = C.move(C.move(s, { type: "option", key: "showHint", value: true }),
    { type: "reset" });
  check("reset restores the opening picture but keeps the checkboxes",
    toggled.showHint === true && toggled.showNames === false && nearPt(toggled.M, s.M) && !toggled.explored);
  check("an illustration has no win, loss or finish", C.result(s) === null && C.result(out) === null);
  check("a collapsed base is refused instead of dividing by zero",
    C.move(s, { type: "point", name: "Bm", point: { x: 80, y: 240 } }) === null);
}

/* --------------------------------------------------- 2. every claim on the page */

{
  const corners = [
    [{ x: 80, y: 240 }, { x: 240, y: 240 }, { x: 160, y: 60 }],
    [{ x: 60, y: 250 }, { x: 300, y: 250 }, { x: 130, y: 40 }],
    [{ x: 110, y: 220 }, { x: 190, y: 220 }, { x: 250, y: 70 }],
    [{ x: 50, y: 180 }, { x: 330, y: 180 }, { x: 90, y: 120 }],
  ];
  let cases = 0, redMax = 0, blueMax = 0, baseMax = 0, altMax = 0, formulaMax = 0;
  for (const [a, b, d] of corners) {
    for (let i = 1; i <= 12; i++) {
      for (let j = 1; j <= 12; j++) {
        const u = i / 13, v = j / 13;
        const M = { x: a.x + u * (b.x - a.x) + v * (d.x - a.x),
                    y: a.y + v * (d.y - a.y) };
        const g = C.compute(makeState(a, b, d, M));
        cases++;
        redMax = Math.max(redMax, Math.abs(g.red - g.half));
        blueMax = Math.max(blueMax, Math.abs(g.blue - g.half));
        baseMax = Math.max(baseMax, Math.abs(g.ab - g.cd));
        altMax = Math.max(altMax, Math.abs(g.me + g.mf - g.ef));
        formulaMax = Math.max(formulaMax, Math.abs(g.red - g.ab * g.ef / 2));
        if (!g.inside) throw new Error(`the constructed point should be inside: ${JSON.stringify(M)}`);
      }
    }
  }
  check("Area(AMB)+Area(CMD) = half the parallelogram on all 576 interior points",
    cases === 576 && redMax < 1e-8, `${cases} cases, max error ${redMax}`);
  check("Area(BMC)+Area(AMD) = the other half on all 576 interior points",
    blueMax < 1e-8, `max error ${blueMax}`);
  check("the two bases are equal, AB = CD (the page's first blank)",
    baseMax < 1e-8, `max error ${baseMax}`);
  check("ME + MF = EF for every interior point (the page's second blank)",
    altMax < 1e-8, `max error ${altMax}`);
  check("Area(AMB)+Area(CMD) = AB*EF/2 = Area(ABCD)/2 (the page's last blank)",
    formulaMax < 1e-8, `max error ${formulaMax}`);

  /* The old hundred-year problem: on a diagonal the pairs split into two
     pairs of equal triangles. Test both diagonals, all four shapes. */
  let ac = 0, bd = 0, acMax = 0, bdMax = 0;
  for (const [a, b, d] of corners) {
    const Cc = { x: d.x + (b.x - a.x), y: d.y };
    for (let k = 1; k < 20; k++) {
      const t = k / 20;
      const gAC = C.compute(makeState(a, b, d, at(a, Cc, t)));
      ac++; acMax = Math.max(acMax, Math.abs(gAC.amb - gAC.dma), Math.abs(gAC.bmc - gAC.cmd));
      const gBD = C.compute(makeState(a, b, d, at(b, d, t)));
      bd++; bdMax = Math.max(bdMax, Math.abs(gBD.amb - gBD.bmc), Math.abs(gBD.dma - gBD.cmd));
    }
  }
  check("on diagonal AC the pairs are equivalent triangles, as the page says",
    ac === 76 && acMax < 1e-8, `${ac} points, max error ${acMax}`);
  check("on diagonal BD the other two pairs are equivalent triangles",
    bd === 76 && bdMax < 1e-8, `${bd} points, max error ${bdMax}`);

  /* An off-diagonal point generally does NOT give four equal triangles: that
     is exactly why the page calls the diagonal result a special case. */
  let unequal = 0;
  for (const [a, b, d] of corners) {
    const M = { x: a.x + 0.31 * (b.x - a.x) + 0.47 * (d.x - a.x),
                y: a.y + 0.47 * (d.y - a.y) };
    const h = C.compute(makeState(a, b, d, M));
    if (!h.onAC && !h.onBD && Math.abs(h.amb - h.dma) > 1 && Math.abs(h.bmc - h.cmd) > 1) unequal++;
  }
  check("off the diagonals the individual triangles need not be equal",
    unequal === corners.length, `${unequal} of ${corners.length} shapes`);

  /* Matt Henderson's cut: lines through M parallel to the sides make four
     parallelograms, and the M-corner diagonal bisects each one. */
  let cells = 0, halfMax = 0, tileMax = 0, nonDiagonal = 0;
  for (const [a, b, d] of corners) {
    for (let i = 1; i <= 7; i++) for (let j = 1; j <= 7; j++) {
      const u = i / 8, v = j / 8;
      const M = { x: a.x + u * (b.x - a.x) + v * (d.x - a.x), y: a.y + v * (d.y - a.y) };
      const four = C.fourParallelograms(makeState(a, b, d, M));
      if (!four || !near(four.u, u) || !near(four.v, v)) throw new Error("bad basis coefficients");
      let total = 0;
      for (const cell of four.cells) {
        cells++;
        if (!cell.diagonal) nonDiagonal++;
        halfMax = Math.max(halfMax, Math.abs(cell.halves[0] - cell.halves[1]));
        total += cell.area;
      }
      tileMax = Math.max(tileMax, Math.abs(total - quadArea(a, b, { x: d.x + (b.x - a.x), y: d.y }, d)));
    }
  }
  check("each of the four little parallelograms is cut into equal areas",
    cells === 784 && nonDiagonal === 0 && halfMax < 1e-8,
    `${cells} cells, max half difference ${halfMax}`);
  check("the four little parallelograms tile the whole one",
    tileMax < 1e-8, `max area gap ${tileMax}`);

  /* The page says "M inside". Outside the strip the sum of unsigned altitudes
     is bigger than EF, so the half-area claim genuinely stops holding. */
  const outside = C.compute(makeState(corners[0][0], corners[0][1], corners[0][2], { x: 160, y: 20 }));
  check("the claim needs M inside: above AB the red sum exceeds half",
    !outside.inStrip && outside.red - outside.half > 1 &&
    Math.abs(outside.me + outside.mf - outside.ef) > 1);
  check("the outside case is reported honestly in the status text",
    C.describe(makeState(corners[0][0], corners[0][1], corners[0][2], { x: 600, y: 20 }))
      .includes("outside the parallelogram"));
}

/* ------------------------------ 3. the core against the applet's own bytecode */

{
  const s0 = C.start(), a0 = appletInit();
  check("the second transcription's opening position is the core's start", nearState(s0, a0));

  let moves = 0, refused = 0, pictures = 0, hints = 0;
  for (let k = 0; k < 6000; k++) {
    /* Random handles with two well-separated horizontal sides and slants. */
    const x1 = rnd(6, 300), x2 = x1 + rnd(20, 90);
    const xD = rnd(6, 250), xC = xD + rnd(20, 90);
    const s = C.start({
      Am: { x: x1, y: rnd(30, 280) },
      Bm: { x: x2, y: rnd(30, 280) },
      Cm: { x: xC, y: rnd(30, 280) },
      Dm: { x: xD, y: rnd(30, 280) },
      M: { x: rnd(6, 394), y: rnd(30, 280) },
      showNames: k % 3 === 0, showHint: k % 5 === 0,
    });
    const name = C.HANDLES[k % C.HANDLES.length];
    const target = { x: rnd(6, 394), y: rnd(30, 280) };
    const m = { type: "point", name, point: target };
    const got = C.move(s, m);
    const want = appletMove(s, m);
    if (!want || !got) {
      if (!!want !== !!got) {
        check("a move is accepted or refused in both transcriptions", false, `sample ${k}`);
        break;
      }
      refused++;
    } else {
      if (!nearState(got, want) || got.moves !== want.moves) {
        check("UpgradePoints/Fix(2)/NoDraw match the applet's bytecode", false,
          `${name} sample ${k}: ${JSON.stringify(got)} vs ${JSON.stringify(want)}`);
        break;
      }
      moves++;
    }
    const g = C.compute(got || s), h = appletCompute(want || s);
    if (!nearPt(g.A, h.A) || !nearPt(g.B, h.B) || !nearPt(g.C, h.C) || !nearPt(g.D, h.D) ||
        !nearPt(g.E, h.E) || !nearPt(g.F, h.F) || g.swapped !== h.swapped ||
        !near(g.red, h.red) || !near(g.blue, h.blue)) {
      check("Compute/Draw corners, feet and painted areas match the applet", false, `sample ${k}`);
      break;
    }
    pictures++;
    if (g.hint.length !== h.hint.length ||
        g.hint.some((seg, i) => !nearPt(seg[0], h.hint[i][0]) || !nearPt(seg[1], h.hint[i][1]))) {
      check("ShowHint's four pink segments match the applet", false, `sample ${k}`);
      break;
    }
    hints++;
  }
  check("all 6000 random drags match the applet's own move code",
    moves + refused === 6000 && moves > 5900, `${moves} moves, ${refused} refused by both`);
  check("all 6000 pictures match Compute() and Draw()", pictures === 6000, `${pictures} pictures`);
  check("all 6000 hint drawings match ShowHint()", hints === 6000, `${hints} hints`);

  /* The < 0.1 early return in NearestPoint is a real quirk. */
  const nearFoot = C.start({ M: { x: 80.02, y: 239.98 } });
  check("NearestPoint returns M itself when M is within 0.1 of A",
    nearPt(C.compute(nearFoot).E, nearFoot.M) && nearPt(appletFoot(nearFoot.M, { x: 80, y: 240 }, { x: 240, y: 240 }), nearFoot.M));
  check("an option toggled in both transcriptions agrees",
    nearState(C.move(s0, { type: "option", key: "showNames", value: true }),
              appletMove(a0, { type: "option", key: "showNames", value: true })));
  check("reset after a drag agrees with the applet's option-preserving reset",
    nearState(C.move(s0, { type: "reset" }), appletMove(a0, { type: "reset" })));
}

done("para-carpets-1");
