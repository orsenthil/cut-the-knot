#!/usr/bin/env node
"use strict";

/*
 * Logic test for problem-with-reflections/problem-with-reflections-core.js.
 *
 *   node porting/check-problem-with-reflections.mjs
 *
 * Four things are checked:
 *  1. the applet's opening geometry (its two sides, its random A and the two
 *     random "midpoint" parameters) and every move, including refusals;
 *  2. the cut-the-knot page's claims: AB+BC+CA = A_B B + BC + C A_C, that
 *     broken line is never shorter than A_B A_C, and equality at the two
 *     crossings of the sides with A_B A_C — checked on a full lattice of
 *     B/C positions and on thousands of random pictures;
 *  3. the consequence 2·OA·sin(angle), the acute-angle condition, and the
 *     page's printed "≠", which the test shows is a typo for "≥";
 *  4. a second transcription of the applet's own init(), UpdateMidPoint(),
 *     ReflectPointInLine() and Draw(), compared with the core over the whole
 *     parameter range.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("problem-with-reflections/problem-with-reflections-core.js", "ProblemWithReflectionsCore");
const W = C.WIDTH, H = C.HEIGHT;

const nearPoint = (p, q, tol = 1e-7) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(q.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);

/* --------------------------- a second transcription of the applet's methods */

const sq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const dlen = (p, q) => Math.sqrt(sq(p, q));

/** GeoSDoub.ComputeAngle(c,a,b): the angle at c, straight from the bytecode. */
function angleAt(c, a, b) {
  const num = sq(c, a) + sq(c, b) - sq(a, b);
  return Math.acos(Math.max(-1, Math.min(1, (num / 2) / dlen(c, a) / dlen(c, b))));
}
/** GeoSDoub.FindOrientation(c,a,b): +1 when the signed area is positive. */
function orientation(c, a, b) {
  const z = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return z > 0 ? 1 : -1;
}
/** GeoSDoub.Rotate(c,p,angle,orient): c + R(angle,orient)·(p-c). */
function rotate(c, p, angle, orient) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return {
    x: c.x + co * (p.x - c.x) - orient * si * (p.y - c.y),
    y: c.y + orient * si * (p.x - c.x) + co * (p.y - c.y),
  };
}
/** GeoSDoub.ReflectPointInLine(p, line) as ProblemWithReflectionsCanvas.Draw calls it. */
function appletReflect(p, a, b) {
  return rotate(b, p, 2 * angleAt(b, p, a), orientation(b, p, a));
}
function along(first, second, t) {
  return { x: t * first.x + (1 - t) * second.x, y: t * first.y + (1 - t) * second.y };
}
/** DoubLine.UpdateMidPoint(): |d|², d·(m2-p), clamp t to [0,1], snap rider. */
function appletReproject(s, i, p) {
  const first = i === 0 ? s.P1a : s.P1b, second = i === 0 ? s.P2a : s.P2b;
  const rider = i === 0 ? "B" : "C", param = i === 0 ? "tB" : "tC";
  const dx = first.x - second.x, dy = first.y - second.y;
  const scalar1 = dx * dx + dy * dy;
  const scalar2 = dx * (second.x - p.x) + dy * (second.y - p.y);
  if (!scalar1) return null;
  let t = -scalar2 / scalar1;
  t = Math.max(0, Math.min(1, t));
  return { ...s, [param]: t, [rider]: along(first, second, t) };
}
/** ProblemWithReflectionsCanvas.init(): three Math.random() calls, exposed. */
function appletStart(jitter, tB, tC) {
  const hx = W / 2, hy = H / 2;
  const A = { x: hx / 2, y: hy - Math.floor(hy * (1 + jitter) / 4) };
  const s = {
    P1a: { x: 10, y: hy }, P2a: { x: W - 10, y: hy },
    P1b: { x: hx - 20, y: 10 }, P2b: { x: hx + 20, y: H - 10 },
    A, tB, tC,
  };
  s.B = along(s.P1a, s.P2a, tB);
  s.C = along(s.P1b, s.P2b, tC);
  return s;
}
/** The applet's mouseDragged/mouseReleased: IsHit picks the new object. */
function appletMove(s, m) {
  if (!m) return null;
  const clampPoint = (p) => ({
    x: Math.max(C.EDGE, Math.min(W - C.EDGE, p.x)),
    y: Math.max(C.EDGE, Math.min(H - C.EDGE, p.y)),
  });
  if (m.type === "handle") {
    const p = clampPoint(m.point);
    if (m.name === "A") return { ...s, A: p };
    if (m.name === "B" || m.name === "C") return appletReproject(s, m.name === "B" ? 0 : 1, p);
    const names = ["P1a", "P2a", "P1b", "P2b"];
    const i = names.indexOf(m.name);
    if (i < 0) return null;
    return appletReproject({ ...s, [m.name]: p }, i >> 1, s[(i >> 1) === 0 ? "B" : "C"]);
  }
  if (m.type === "line") {
    if (m.index !== 0 && m.index !== 1) return null;
    const first = m.index === 0 ? "P1a" : "P1b", second = m.index === 0 ? "P2a" : "P2b";
    const rider = m.index === 0 ? "B" : "C";
    const old = { ...s[rider] };
    return appletReproject({
      ...s, [first]: clampPoint({ x: s[first].x + m.point.x, y: s[first].y + m.point.y }),
      [second]: clampPoint({ x: s[second].x + m.point.x, y: s[second].y + m.point.y }),
    }, m.index, old);
  }
  if (m.type === "mirrors") return { ...s, showMirrors: m.show !== undefined ? !!m.show : !s.showMirrors };
  return null;
}
/** ProblemWithReflectionsCanvas.Draw(): the exact order and colours of lines. */
function appletDraw(s) {
  const A0 = appletReflect(s.A, s.P1a, s.P2a);
  const A1 = appletReflect(s.A, s.P1b, s.P2b);
  return {
    A0, A1,
    lines: [
      ["pink", s.A, A0], ["pink", s.A, A1], ["pink", A0, A1],
      ["red", A0, s.B], ["red", A1, s.C],
      ["blue", s.A, s.B], ["blue", s.A, s.C], ["blue", s.B, s.C],
    ],
  };
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const nearState = (a, b, tol = 1e-7) =>
  C.HANDLES.every((n) => nearPoint(a[n], b[n], tol)) &&
  Math.abs(a.tB - b.tB) < tol && Math.abs(a.tC - b.tC) < tol;

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start({ jitter: 0.37, tB: 0.3, tC: 0.7 });
  equal("the first side is the horizontal line through the middle",
    [s.P1a, s.P2a], [{ x: 10, y: 225 }, { x: 590, y: 225 }]);
  equal("the second side runs near-vertically through the middle",
    [s.P1b, s.P2b], [{ x: 280, y: 10 }, { x: 320, y: 440 }]);
  check("A sits at W/4 with the applet's random upward jitter",
    s.A.x === 150 && s.A.y === 225 - Math.floor(225 * 1.37 / 4));
  check("the two riders start at their stored segment parameters",
    nearPoint(s.B, along(s.P1a, s.P2a, 0.3)) && nearPoint(s.C, along(s.P1b, s.P2b, 0.7)));
  check("a fresh picture is not yet explored", C.result(s) === null && s.moves === 0 && !s.explored);
  equal("seven handles, two draggable lines and three controls are offered",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.index !== undefined ? ":" + m.index : "")),
    ["handle:A", "handle:B", "handle:C", "handle:P1a", "handle:P2a", "handle:P1b", "handle:P2b",
      "line:0", "line:1", "shortest", "reset", "mirrors"]);
  check("unknown handles, lines and move types are refused",
    C.move(s, { type: "handle", name: "Q", point: s.A }) === null &&
    C.move(s, { type: "line", index: 2, point: { x: 1, y: 1 } }) === null &&
    C.move(s, { type: "fly", point: s.A }) === null);

  const moved = C.move(s, { type: "handle", name: "A", point: { x: 200, y: 180 } });
  check("moving A leaves the sides and riders alone and marks the picture explored",
    moved && moved.A.x === 200 && moved.A.y === 180 &&
    nearPoint(moved.B, s.B) && nearPoint(moved.C, s.C) &&
    C.result(moved) === "done" && moved.moves === 1);

  const slid = C.move(s, { type: "handle", name: "B", point: { x: 460, y: 260 } });
  const tWant = Math.max(0, Math.min(1, (590 - 460) / (590 - 10)));
  check("dragging B projects it onto the first side and clamps t to the segment",
    slid && Math.abs(slid.tB - tWant) < 1e-12 && Math.abs(slid.B.y - 225) < 1e-12 &&
    slid.tC === s.tC && nearPoint(slid.C, s.C));
  check("clamping keeps a wildly dragged handle on the canvas",
    C.move(s, { type: "handle", name: "A", point: { x: 1e6, y: -1e6 } }).A.x === W - C.EDGE);

  const end = C.move(s, { type: "handle", name: "P2a", point: { x: 400, y: 300 } });
  check("dragging an end re-projects its rider with UpdateMidPoint()",
    end && nearPoint(end.P2a, { x: 400, y: 300 }) &&
    Math.abs((end.B.x - end.P1a.x) * (end.P2a.y - end.P1a.y) -
      (end.B.y - end.P1a.y) * (end.P2a.x - end.P1a.x)) < 1e-7);
  const shifted = C.move(s, { type: "line", index: 0, point: { x: 5, y: 25 } });
  check("dragging a whole side shifts both ends and slides its rider",
    shifted && shifted.P1a.x === 15 && shifted.P1a.y === 250 &&
    shifted.P2a.x === 595 && shifted.P2a.y === 250 &&
    Math.abs(shifted.B.y - 250) < 1e-9);
  check("a refused move leaves the original position untouched",
    s.moves === 0 && C.result(s) === null &&
    C.move(s, { type: "handle", name: "A", point: { x: NaN, y: 10 } }) === null);
  const reset = C.move(moved, { type: "reset" });
  check("New starting picture restores the sides but keeps the mirror-line choice",
    reset && reset.moves === 2 && reset.explored && reset.showMirrors === moved.showMirrors &&
    nearPoint(reset.P1a, C.start().P1a) && reset.tB >= 0 && reset.tB <= 1);
}

/* ------------------------ 2. the page's claims, over the whole lattice */

{
  let cases = 0, worstBroken = 0, worstPerimeter = 0, equalities = 0;
  for (const jitter of [0, 0.11, 0.27, 0.5, 0.73, 0.89, 0.999]) {
    for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
      const s = C.start({ jitter, tB: i / 20, tC: j / 20 });
      const g = C.compute(s);
      cases++;
      worstBroken = Math.max(worstBroken, g.target - g.broken);
      worstPerimeter = Math.max(worstPerimeter, g.target - g.perimeter);
      if (Math.abs(g.perimeter - g.broken) < 1e-9 * g.scale) equalities++;
      checkIdentity: {
        if (Math.abs(C.dist(s.A, s.B) - C.dist(g.A0, s.B)) > 1e-9 * g.scale ||
            Math.abs(C.dist(s.A, s.C) - C.dist(g.A1, s.C)) > 1e-9 * g.scale) {
          check("AB=A_B B and AC=A_C C on the lattice", false, `jitter ${jitter}, i ${i}, j ${j}`);
          break checkIdentity;
        }
      }
    }
  }
  check("the broken mirror path is never shorter than A_B A_C (3087 lattice positions)",
    cases === 3087 && worstBroken < 1e-7, `${cases} cases, worst deficit ${worstBroken}`);
  check("the perimeter obeys the same bound, as the page states",
    worstPerimeter < 1e-7, `worst deficit ${worstPerimeter}`);
  check("the page's identity AB+BC+CA = A_B B+BC+C A_C holds on every case", equalities === cases);
}

/* -------------------- 3. the optimum, the formula, and the typo on the page */

{
  let optima = 0, worstGap = 0, worstFormula = 0;
  for (const jitter of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) {
    for (let k = 0; k < 120; k++) {
      const s = C.start({ jitter, tB: k / 119, tC: 1 - k / 119 });
      const before = C.compute(s);
      const best = C.move(s, { type: "shortest" });
      const g = C.compute(best);
      optima++;
      worstGap = Math.max(worstGap, Math.abs(g.gap));
      worstFormula = Math.max(worstFormula, Math.abs(before.target - before.formula) / Math.max(1, before.target));
      if (!g.onShortestPath || Math.abs(g.broken - g.target) > 1e-7 * g.scale) {
        check("the two crossings give exactly the straight mirror length", false,
          `jitter ${jitter}, k ${k}, gap ${g.gap}, broken-target ${g.broken - g.target}`);
        break;
      }
    }
  }
  check("B and C at the crossings attain the minimum on 720 configurations",
    optima === 720 && worstGap < 1e-7, `${optima} optima, worst gap ${worstGap}`);
  check("the page's printed ≠ is false: equality is achieved, as its next sentence says",
    worstGap < 1e-7);
  check("the minimum is 2·OA·sin(angle), independent of the position of A in the angle",
    worstFormula < 1e-12, `worst relative error ${worstFormula}`);

  // For an acute angle the crossings of A_B A_C lie on the two *rays*; for an
  // obtuse angle they fall on the extensions, which is why the page says acute.
  let acute = 0, obtuse = 0, right = 0, bad = 0;
  for (const deg of [12, 25, 40, 55, 70, 85, 89, 90, 91, 100, 120, 145, 165]) {
    const t = deg * Math.PI / 180;
    const ray0 = { x: -1, y: 0 }, ray1 = { x: -Math.cos(t), y: -Math.sin(t) };
    const bis = { x: ray0.x + ray1.x, y: ray0.y + ray1.y };
    const bl = Math.hypot(bis.x, bis.y);
    for (const R of [40, 80, 120, 160]) {
      const O = { x: 300, y: 225 };
      const A = { x: O.x + R * bis.x / bl, y: O.y + R * bis.y / bl };
      const s = C.start({
        jitter: 0, tB: 0.5, tC: 0.5, A,
        P1a: { ...O }, P2a: { x: O.x - 200, y: O.y },
        P1b: { ...O }, P2b: { x: O.x + 200 * ray1.x, y: O.y + 200 * ray1.y },
      });
      const g = C.compute(s);
      const on0 = C.dot(C.sub(g.optimal.B, O), ray0);
      const on1 = C.dot(C.sub(g.optimal.C, O), ray1);
      if (deg < 90) {
        acute++;
        if (!(on0 > 0 && on1 > 0)) bad++;
      } else if (deg === 90) {
        right++;
        if (!(Math.abs(on0) < 1e-7 && Math.abs(on1) < 1e-7)) bad++;
      } else {
        obtuse++;
        if (!(on0 < 0 && on1 < 0)) bad++;
      }
      if (Math.abs(g.target - 2 * R * Math.sin(t)) > 1e-7) bad++;
    }
  }
  check("the crossings lie on the rays exactly for acute angles (and at the vertex for 90°)",
    acute === 28 && right === 4 && obtuse === 20 && bad === 0,
    `${acute} acute, ${right} right, ${obtuse} obtuse, ${bad} failures`);
  check("an obtuse angle still has the mirror lower bound but not equality on its rays",
    obtuse === 20 && bad === 0);
}

/* ------------------- 4. the core against the applet's own bytecode */

{
  for (let k = 0; k < 8000; k++) {
    const jitter = next(), tB = next(), tC = next();
    const s = C.start({ jitter, tB, tC });
    const a = appletStart(jitter, tB, tC);
    if (!nearState(s, a, 1e-9)) {
      check("init() matches the bytecode's opening picture", false, `sample ${k}`);
      break;
    }
    const m = k % 9;
    const target = { x: rnd(5, W - 5), y: rnd(5, H - 5) };
    let move;
    if (m === 0) move = { type: "handle", name: "A", point: target };
    else if (m === 1) move = { type: "handle", name: "B", point: target };
    else if (m === 2) move = { type: "handle", name: "C", point: target };
    else if (m < 7) move = { type: "handle", name: C.END_NAMES[m - 3], point: target };
    else move = { type: "line", index: m - 7, point: { x: rnd(-8, 8), y: rnd(-8, 8) } };
    const got = C.move(s, move);
    const want = appletMove(a, move);
    if (!got || !want || !nearState(got, want, 1e-7)) {
      check("every drag matches UpdateMidPoint() and the mouse handlers", false,
        `sample ${k}, move ${JSON.stringify(move)}`);
      break;
    }
    const g = C.compute(got), h = appletDraw(want);
    if (!nearPoint(g.A0, h.A0, 1e-6) || !nearPoint(g.A1, h.A1, 1e-6) ||
        !nearPoint(g.mirrorLines[2].a, h.lines[2][1], 1e-6)) {
      check("Draw()'s two reflections match the rotation bytecode", false,
        `sample ${k}, A0 ${JSON.stringify(g.A0)} vs ${JSON.stringify(h.A0)}`);
      break;
    }
    if (k === 7999) {
      check("8000 random opening pictures match the applet's init()", true);
      check("8000 random drags match the applet's mouse handlers", true);
      check("8000 random Draw() pictures match the applet's reflections", true);
    }
  }

  let reflectMax = 0;
  for (let k = 0; k < 4000; k++) {
    const p = { x: rnd(-200, 800), y: rnd(-200, 700) };
    const a = { x: rnd(-200, 800), y: rnd(-200, 700) };
    const b = { x: rnd(-200, 800), y: rnd(-200, 700) };
    if (C.dist(a, b) < 1) continue;
    reflectMax = Math.max(reflectMax, C.dist(C.reflect(p, a, b), appletReflect(p, a, b)));
  }
  check("the perpendicular reflection matches the applet's angle-and-rotation version",
    reflectMax < 1e-6, `worst difference ${reflectMax}`);

  const parallel = C.start({
    jitter: 0.5, tB: 0.5, tC: 0.5,
    P1a: { x: 50, y: 100 }, P2a: { x: 550, y: 100 },
    P1b: { x: 50, y: 300 }, P2b: { x: 550, y: 300 },
  });
  check("parallel sides have no vertex and no angle, but the mirror bound still works",
    C.compute(parallel).vertex === null && Number.isNaN(C.compute(parallel).angle) &&
    Number.isFinite(C.compute(parallel).target) &&
    C.compute(C.move(parallel, { type: "shortest" })).onShortestPath);
  const onSide = C.start({ jitter: 0.5, tB: 0.5, tC: 0.5, A: { x: 300, y: 225 } });
  check("A at the vertex is its own reflection in both sides",
    nearPoint(C.compute(onSide).A0, onSide.A) && nearPoint(C.compute(onSide).A1, onSide.A));
  const toggle = C.move(s0safe(), { type: "mirrors" });
  check("the presentation toggle changes only the mirror-line choice",
    toggle && toggle.showMirrors === false && toggle.moves === 1 && C.result(toggle) === "done");
}
function s0safe() { return C.start({ jitter: 0.5, tB: 0.5, tC: 0.5 }); }

done("problem-with-reflections");
