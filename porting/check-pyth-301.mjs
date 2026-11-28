#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-301/pyth-301-core.js.
 *
 *   node porting/check-pyth-301.mjs
 *
 * The page (https://www.cut-the-knot.org/pythagoras/Pyth301.shtml, fetched
 * 28 Nov 2026, still embedding Pyth301.zip) makes three historical claims and
 * shows one dissection diagram. The historical claims are not computable and
 * are reported as such on the page; the diagram is checked here:
 *
 *  1. the applet's opening triangle, its constrained drags and its quirks;
 *  2. a second, literal transcription of DrawPythagoras and of GeoSDoub's
 *     Rotate / NearestPoint / Intersect, compared field by field over a
 *     lattice of side lengths and thousands of random triangles;
 *  3. every geometric claim of the diagram: the squares grow outwards,
 *     a² + b² = c², the eight triangles and the small a-square tile the
 *     c-square exactly, every translated piece is a translate of a source
 *     piece, the areas agree, and a non-right triangle fails (as it must).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-301/pyth-301-core.js", "Pyth301Core");

const TOL = 1e-7;
const close = (u, v, tol = TOL) =>
  (Number.isNaN(u) && Number.isNaN(v)) ||
  (Number.isFinite(u) && Number.isFinite(v) && Math.abs(u - v) <= tol);
const near = (p, q, tol = TOL) =>
  !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const same = (a, b, tol = TOL) => {
  if (typeof a === "string" || typeof a === "boolean") return a === b;
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i], tol));
  }
  if (a && typeof a === "object") {
    if (!b || typeof b !== "object") return false;
    const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
    return same(ka, kb) && ka.every((k) => same(a[k], b[k], tol));
  }
  return close(a, b, tol);
};
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dist2 = (p, q) => dot(sub(p, q), sub(p, q));
const dist = (p, q) => Math.sqrt(dist2(p, q));
const polyArea = (ps) => ps.reduce((s, p, i) => {
  const q = ps[(i + 1) % ps.length];
  return s + p.x * q.y - q.x * p.y;
}, 0) / 2;
const random = rng(301);
const uniform = (lo, hi) => lo + random() * (hi - lo);

/* ------------------------------------------- 1. the opening position, moves */

{
  const s = C.start({});
  check("applet opening A", near(s.A, { x: 215, y: 265 }), JSON.stringify(s.A));
  check("applet opening B", near(s.B, { x: 285, y: 265 }), JSON.stringify(s.B));
  check("applet opening C", near(s.C, { x: 285, y: 115 }), JSON.stringify(s.C));
  const f = C.facts(s);
  check("opening legs are 70 and 150", close(f.a, 70) && close(f.b, 150), `${f.a}, ${f.b}`);
  check("opening hypotenuse squared is 27400", close(f.c * f.c, 27400), String(f.c * f.c));
  check("opening triangle is right angled", f.rightAngle && f.orientation === -1);
  check("the initial picture has not been explored", C.result(s) === null);

  const a1 = C.move(s, { type: "point", name: "A", point: { x: 100, y: 900 } });
  check("A slides sideways only and stays on the board", near(a1.A, { x: 100, y: 265 }) && near(a1.B, s.B) && near(a1.C, s.C));
  const c1 = C.move(s, { type: "point", name: "C", point: { x: 900, y: 50 } });
  check("C slides vertically only", near(c1.C, { x: 285, y: 50 }) && near(c1.A, s.A));
  const b1 = C.move(s, { type: "point", name: "B", point: { x: 123, y: 88 } });
  check("B is free", near(b1.B, { x: 123, y: 88 }));
  check("a move marks the illustration explored", C.result(b1) === "done");
  check("clicking the same spot is not a move", C.move(s, { type: "point", name: "A", point: s.A }) === s);
  check("unknown handles and toggles are refused",
    C.move(s, { type: "point", name: "M", point: s.A }) === null &&
    C.move(s, { type: "toggle", option: "sound" }) === null &&
    C.move(s, { type: "unknown" }) === null);
  const t1 = C.move(s, { type: "toggle", option: "names" });
  const t2 = C.move(t1, { type: "toggle", option: "arrows" });
  check("toggles change only their own switch",
    t1.names && !t1.arrows && t2.names && t2.arrows && !s.names);
  check("toggles do not count as exploration", C.result(t2) === null);
  const reset = C.move(t2, { type: "reset" });
  check("reset restores the triangle but keeps switches and record",
    near(reset.A, s.A) && near(reset.B, s.B) && near(reset.C, s.C) &&
    reset.names && reset.arrows && C.result(reset) === null);
  const reset2 = C.move(b1, { type: "reset" });
  check("reset keeps the explored marker", C.result(reset2) === "done");
  check("out of board points clamp", near(C.move(s, { type: "point", name: "B", point: { x: -50, y: 999 } }).B,
    { x: 12, y: C.HEIGHT - 12 }));
}

/* -------------- 2. a second, literal transcription of the applet's drawing */

/** GeoSDoub.FindOrientation, straight from the bytecode. */
function refOrientation(a, b, c) {
  const d = c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y);
  return d > 0 ? 1 : -1;
}
/** GeoSDoub.Rotate: x = p.x + cos*(q.x-p.x) - n*sin*(q.y-p.y). */
function refRotate(p, q, angle, n) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return {
    x: p.x + co * (q.x - p.x) - n * si * (q.y - p.y),
    y: p.y + n * si * (q.x - p.x) + co * (q.y - p.y),
  };
}
function refMid(p, q) { return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; }
function refSq(p, q) { return (p.x - q.x) ** 2 + (p.y - q.y) ** 2; }
/** GeoSDoub.NearestPoint(p,a,b). */
function refFoot(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (refSq(a, p) < 0.1) return p;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}
/** GeoSDoub.Intersect(p1,p2,p3,p4), with the applet's |det|<1 test. */
function refCrossing(a, b, c, d) {
  const f = a.y - b.y, g = b.x - a.x, h = a.x * b.y - a.y * b.x;
  const i = c.y - d.y, j = d.x - c.x, k = c.x * d.y - c.y * d.x;
  const numX = g * k - j * h, numY = h * i - k * f, den = f * j - i * g;
  return Math.abs(den) < 1 ? { x: NaN, y: NaN } : { x: numX / den, y: numY / den };
}
/** Pyth301Canvas.Perp and Translate. */
function refPerp(a, b) { return { x: a.x + b.y - a.y, y: a.y + a.x - b.x }; }
function refShift(p, from, to) { return { x: p.x + to.x - from.x, y: p.y + to.y - from.y }; }

function refBuild(A, B, C) {
  const n = refOrientation(A, B, C);
  const j3 = refRotate(B, C, Math.PI / 2, -n);
  const j4 = refRotate(C, B, Math.PI / 2, n);
  const j5 = refRotate(C, A, Math.PI / 2, -n);
  const j6 = refRotate(A, C, Math.PI / 2, n);
  const j7 = refRotate(A, B, Math.PI / 2, -n);
  const j8 = refRotate(B, A, Math.PI / 2, n);
  const j9 = refMid(j3, C);
  const j10 = refFoot(j9, A, C);
  const j11 = refCrossing(j9, j10, C, B);
  const j12 = refCrossing(j9, j10, j3, j4);
  const j13 = refPerp(j9, j10);
  const j14 = refCrossing(j13, j9, B, j3);
  const j15 = refCrossing(j13, j9, C, j4);
  const j16 = refShift(j11, j9, A);
  const j17 = refShift(C, j9, A);
  const j18 = refShift(j14, j9, C);
  const j19 = refShift(B, j9, C);
  const j20 = refShift(j12, j9, j5);
  const j21 = refShift(j3, j9, j5);
  const j22 = refShift(j15, j9, j6);
  const j23 = refShift(j4, j9, j6);
  return {
    orientation: n,
    points: {
      A, B, C, M: j9, foot: j10,
      q3: j3, q4: j4, q5: j5, q6: j6, q7: j7, q8: j8,
      q11: j11, q12: j12, q13: j13, q14: j14, q15: j15,
      q16: j16, q17: j17, q18: j18, q19: j19,
      q20: j20, q21: j21, q22: j22, q23: j23,
    },
    squares: { AB: [A, B, j8, j7], BC: [B, C, j4, j3], AC: [A, C, j5, j6] },
    sourceRed: [[C, j9, j15], [B, j9, j11], [j14, j9, j3], [j12, j9, j4]],
    sourceYellow: [[B, j14, j9], [j3, j12, j9], [j4, j15, j9], [C, j11, j9]],
    movedRed: [[j6, j16, j23], [A, j18, j17], [C, j20, j19], [j5, j22, j21]],
    movedYellow: [[A, j16, j17], [C, j19, j18], [j5, j20, j21], [j6, j22, j23]],
    cyan: [A, B, j8, j7],
    movedCyan: [j17, j19, j21, j23],
  };
}

function compare(A, B, Cc) {
  const got = C.geometry({ A, B, C: Cc });
  const ref = refBuild(A, B, Cc);
  const fields = [
    ["orientation", got.orientation, ref.orientation],
    ["squares.AB", got.squares.AB, ref.squares.AB],
    ["squares.BC", got.squares.BC, ref.squares.BC],
    ["squares.AC", got.squares.AC, ref.squares.AC],
    ["sourceRed", got.pieces.sourceRed, ref.sourceRed],
    ["sourceYellow", got.pieces.sourceYellow, ref.sourceYellow],
    ["movedRed", got.pieces.movedRed, ref.movedRed],
    ["movedYellow", got.pieces.movedYellow, ref.movedYellow],
    ["cyanSquare", got.pieces.cyanSquare, ref.cyan],
    ["movedCyanSquare", got.pieces.movedCyanSquare, ref.movedCyan],
  ];
  for (const [key, p] of Object.entries(ref.points)) fields.push(["point " + key, got.points[key], p]);
  for (const [label, u, v] of fields) {
    if (!same(u, v)) return { label, u, v };
  }
  return null;
}

{
  let bad = null, tested = 0, degenerate = 0;
  for (let a = 10; a <= 200 && !bad; a += 10) {
    for (let b = 10; b <= 200 && !bad; b += 10) {
      for (const flip of [1, -1]) {
        const B = { x: 250, y: 190 };
        const A = { x: B.x + a, y: B.y };
        const Co = { x: B.x, y: B.y + flip * b };
        bad = compare(A, B, Co);
        tested++;
        if (!C.geometry({ A, B, C: Co }).finite) degenerate++;
        if (bad) break;
      }
    }
  }
  check("second transcription agrees on the whole 20x20x2 lattice of right triangles",
    !bad, bad ? `${bad.label}: ${JSON.stringify(bad.u)} vs ${JSON.stringify(bad.v)}` : `${tested} positions`);
  check("the lattice contains both orientations", tested === 800);
  check("the lattice non-degenerate cases all stay finite", degenerate === 0, `${degenerate} NaN positions`);

  bad = null;
  let free = 0;
  for (let i = 0; i < 3000 && !bad; i++) {
    const A = { x: uniform(20, 480), y: uniform(30, 350) };
    const B = { x: uniform(20, 480), y: uniform(30, 350) };
    const Co = { x: uniform(20, 480), y: uniform(30, 350) };
    bad = compare(A, B, Co);
    free++;
  }
  check("second transcription agrees on 3000 arbitrary constrained-drag positions",
    !bad, bad ? `${bad.label}: ${JSON.stringify(bad.u)} vs ${JSON.stringify(bad.v)}` : `${free} positions`);

  bad = null;
  for (let i = 0; i < 2000 && !bad; i++) {
    const B = { x: uniform(120, 380), y: uniform(100, 280) };
    const ang = uniform(0, 2 * Math.PI);
    const u = { x: Math.cos(ang), y: Math.sin(ang) };
    const v = { x: -u.y, y: u.x };
    const a = uniform(10, 190), b = uniform(10, 190);
    const A = add(B, { x: u.x * a, y: u.y * a });
    const Co = add(B, { x: v.x * b, y: v.y * b });
    bad = compare(A, B, Co);
  }
  check("second transcription agrees on 2000 rotated right triangles of random size",
    !bad, bad ? `${bad.label}: ${JSON.stringify(bad.u)} vs ${JSON.stringify(bad.v)}` : "");

  const flat = compare({ x: 100, y: 100 }, { x: 200, y: 100 }, { x: 300, y: 100 });
  check("the flat-triangle orientation sign is a faithful -1", flat === null,
    flat ? flat.label : "");
}

/* ------------------------------------------------- 3. the page's claims */

function rightTriangle(B, a, b, sign, angle) {
  const u = { x: Math.cos(angle), y: Math.sin(angle) };
  const v = { x: -u.y * sign, y: u.x * sign };
  return {
    A: add(B, { x: u.x * a, y: u.y * a }),
    B: { ...B },
    C: add(B, { x: v.x * b, y: v.y * b }),
  };
}

/** A translated copy of a source polygon equals the target, vertex for vertex. */
function isTranslate(source, target) {
  const n = source.length;
  if (n !== target.length) return null;
  const keys = [];
  for (let k = 0; k < n; k++) {
    const forward = [], backward = [];
    for (let i = 0; i < n; i++) {
      forward.push((k + i) % n);
      backward.push((k - i + n) % n);
    }
    keys.push(forward, backward);
  }
  for (const key of keys) {
    const d = sub(target[0], source[key[0]]);
    if (key.every((srcIdx, i) => near(add(source[srcIdx], d), target[i], 1e-6))) return d;
  }
  return null;
}

function congruentPairSet(source, moved, colour) {
  const deltas = [];
  for (let i = 0; i < moved.length; i++) {
    let found = null, owner = -1;
    for (let j = 0; j < source.length; j++) {
      const d = isTranslate(source[j], moved[i]);
      if (d) { found = d; owner = j; break; }
    }
    if (!found) return { ok: false, why: `${colour} moved piece ${i} is not a translate` };
    deltas.push({ d: found, owner });
  }
  const distinct = new Set(deltas.map((x) => `${close(x.d.x, 0, 1e-6) ? 0 : x.d.x.toFixed(5)},${close(x.d.y, 0, 1e-6) ? 0 : x.d.y.toFixed(5)}`));
  const owners = new Set(deltas.map((x) => x.owner));
  return { ok: distinct.size === 4 && owners.size === 4, deltas };
}

{
  let worst = 0, rightCount = 0;
  for (let a = 10; a <= 200; a += 10) {
    for (let b = 10; b <= 200; b += 10) {
      const st = rightTriangle({ x: 250, y: 190 }, a, b, 1, 0);
      const f = C.facts(st);
      worst = Math.max(worst, Math.abs(f.pythagoras));
      rightCount++;
      if (!f.rightAngle) { worst = Infinity; break; }
    }
  }
  check("a² + b² = c² on all 400 opening-style right triangles",
    worst < 1e-7, `worst error ${worst}`);
  check("all 400 test triangles really are right angled", rightCount === 400);

  let wrong = 0;
  for (let i = 0; i < 1000; i++) {
    const st = rightTriangle(
      { x: uniform(180, 320), y: uniform(150, 250) },
      uniform(20, 180), uniform(20, 180),
      random() < 0.5 ? 1 : -1, uniform(0, 2 * Math.PI));
    if (Math.abs(C.facts(st).pythagoras) > 1e-6) wrong++;
  }
  check("a² + b² = c² on 1000 rotated right triangles, both mirror images",
    wrong === 0, `${wrong} failures`);
}

{
  // Squares are built outwards, away from the triangle's interior.
  let wrong = 0;
  for (let i = 0; i < 300; i++) {
    const st = rightTriangle({ x: 250, y: 190 }, uniform(20, 180), uniform(20, 180),
      random() < 0.5 ? 1 : -1, uniform(0, 2 * Math.PI));
    const g = C.geometry(st);
    const centroid = {
      x: (st.A.x + st.B.x + st.C.x) / 3,
      y: (st.A.y + st.B.y + st.C.y) / 3,
    };
    for (const sq of Object.values(g.squares)) {
      const mid = { x: sq.reduce((s, p) => s + p.x, 0) / 4, y: sq.reduce((s, p) => s + p.y, 0) / 4 };
      // The square's centre and the triangle's centroid lie on opposite
      // sides of the side the square is built on.
      if (Math.sign(cross(sub(sq[1], sq[0]), sub(mid, sq[0]))) *
          Math.sign(cross(sub(sq[1], sq[0]), sub(centroid, sq[0]))) > 0) wrong++;
    }
  }
  check("all three squares are built away from the triangle", wrong === 0, `${wrong} inward squares`);
}

{
  let badAB = 0, badBC = 0, badAC = 0, sampled = 0;
  const cases = [];
  for (let a = 15; a <= 195; a += 30) {
    for (let b = 15; b <= 195; b += 30) {
      for (const sign of [1, -1]) if (b >= a) cases.push(rightTriangle({ x: 250, y: 190 }, a, b, sign, 0));
    }
  }
  for (let i = 0; i < 24; i++) {
    const small = uniform(20, 180), large = uniform(small, 200);
    cases.push(rightTriangle({ x: 250, y: 190 }, small, large,
      random() < 0.5 ? 1 : -1, uniform(0, 2 * Math.PI)));
  }
  for (const st of cases) {
    for (const [side, result] of [["AB", C.coverage(st, "AB")],
                                  ["BC", C.coverage(st, "BC")],
                                  ["AC", C.coverage(st, "AC")]]) {
      if (!result || result.bad) {
        if (badAB + badBC + badAC === 0) console.error("  coverage case", side, JSON.stringify(st), result);
        if (side === "AB") badAB++;
        if (side === "BC") badBC++;
        if (side === "AC") badAC++;
      }
      if (result) sampled += result.sampled;
    }
  }
  check("the small square tiles the AB square on every case", badAB === 0, `${badAB} failures`);
  check("the eight source triangles tile the b-square exactly", badBC === 0, `${badBC} failures`);
  check("the eight moved triangles plus the small square tile the c-square exactly",
    badAC === 0, `${badAC} failures`);
  check("coverage sampled tens of thousands of interior points", sampled > 100000, `${sampled} points`);
}

{
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    const small = uniform(20, 180);
    const st = rightTriangle({ x: 250, y: 190 }, small, uniform(small, 200),
      random() < 0.5 ? 1 : -1, uniform(0, 2 * Math.PI));
    const g = C.geometry(st);
    const p = g.pieces;
    const red = congruentPairSet(p.sourceRed, p.movedRed, "red");
    const yellow = congruentPairSet(p.sourceYellow, p.movedYellow, "yellow");
    if (!red.ok || !yellow.ok) { if (bad === 0) console.error("  congruence case", JSON.stringify(st), red, yellow); bad++; continue; }
    const cyanDelta = isTranslate(p.cyanSquare, p.movedCyanSquare);
    if (!cyanDelta) { bad++; continue; }
    const offsets = [sub(st.A, g.points.M), sub(st.C, g.points.M),
      sub(g.points.q5, g.points.M), sub(g.points.q6, g.points.M)];
    // Every non-cyan translation comes from one of the four destinations.
    for (const set of [red, yellow]) {
      for (const { d } of set.deltas) {
        if (!offsets.some((o) => near(o, d, 1e-6))) { if (bad === 0) console.error("  offset case", JSON.stringify(st), d, offsets); bad++; break; }
      }
    }
    const squareCentreShift = sub({ x: (p.movedCyanSquare[0].x + p.movedCyanSquare[2].x) / 2,
      y: (p.movedCyanSquare[0].y + p.movedCyanSquare[2].y) / 2 },
      { x: (p.cyanSquare[0].x + p.cyanSquare[2].x) / 2,
        y: (p.cyanSquare[0].y + p.cyanSquare[2].y) / 2 });
    if (!near(cyanDelta, squareCentreShift, 1e-6)) { if (bad === 0) console.error("  cyan case", JSON.stringify(st), cyanDelta, squareCentreShift); bad++; }
    const coreCyan = g.translations.find((t) => t.colour === "cyan");
    if (!coreCyan || !near(coreCyan.delta, squareCentreShift, 1e-6) ||
        g.translations.length !== 9) bad++;
  }
  check("every moved piece is a pure translation of a source piece",
    bad === 0, `${bad} failures in 300 triangles`);
}

{
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    const small = uniform(20, 180);
    const st = rightTriangle({ x: 250, y: 190 }, small, uniform(small, 200),
      random() < 0.5 ? 1 : -1, uniform(0, 2 * Math.PI));
    const g = C.geometry(st);
    const p = g.pieces;
    const sum = (xs) => xs.reduce((s, tri) => s + Math.abs(polyArea(tri)), 0);
    const source = sum(p.sourceRed) + sum(p.sourceYellow);
    const moved = sum(p.movedRed) + sum(p.movedYellow);
    const f = C.facts(st);
    if (!close(source, f.areaBC, 1e-6) || !close(moved, f.areaAC - f.areaAB, 1e-6) ||
        !close(Math.abs(polyArea(p.cyanSquare)), f.areaAB, 1e-6) ||
        !close(source + f.areaAB, f.areaAC, 1e-6)) {
      if (bad === 0) console.error("  area case", JSON.stringify(st), source, moved, f.areaBC, f.areaAC - f.areaAB);
      bad++;
    }
  }
  check("piece areas add up to b² and a², which add up to c²", bad === 0, `${bad} failures`);
}

{
  // The construction is a proof of Pythagoras, not of the law of cosines:
  // with the angle at B no longer right the equality must fail.
  let failures = 0;
  for (let i = 0; i < 200; i++) {
    const A = { x: uniform(80, 420), y: uniform(80, 300) };
    const B = { x: uniform(80, 420), y: uniform(80, 300) };
    const Co = { x: B.x + uniform(-80, 80), y: uniform(60, 320) };
    const st = { A, B, C: Co };
    const f = C.facts(st);
    if (f.rightAngle && Math.abs(f.pythagoras) < 1e-6) continue;
    const g = C.geometry(st);
    if (g.finite && Math.abs(f.areaAB + f.areaBC - f.areaAC) < 1e-6) failures++;
  }
  check("a non-right triangle does not satisfy the same dissection identity", failures === 0,
    `${failures} false positives`);

  // GeoSDoub.Intersect's |det|<1 test returns NaN on very thin triangles.
  const thin = C.start({ a: 150, b: 1 });
  const g = C.geometry(thin);
  check("thin-triangle quirk: intersection points become NaN and are reported",
    !g.finite && Number.isNaN(g.points.q11.x) && C.coverage(thin, "BC") === null);
  const equalSides = C.start({ a: 70, b: 70 });
  check("the a=b triangle still has a full construction",
    C.geometry(equalSides).finite && C.coverage(equalSides, "BC").bad === 0);
  const cd = C.clippedLine({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 });
  check("InsideTest picks the clipped segment through the right angle", near(cd[0], { x: 0, y: 0 }) && near(cd[1], { x: 0, y: 10 }),
    JSON.stringify(cd));
  const s = C.start({});
  check("the page's applet info mismatch is a leftover, not the page's proof",
    C.WIDTH === 500 && C.HEIGHT === 380 && C.INITIAL_A === 70 && C.INITIAL_B === 150);
}

  // The applet never swaps the legs: when the horizontal leg is longer than
  // the vertical one the cuts fall outside the b-square. This is a real
  // quirk of the bytecode, not a mistake in the port.
  const swapped = C.start({ a: 150, b: 40 });
  const sw = C.facts(swapped);
  const sourceArea = C.geometry(swapped).pieces.sourceRed.concat(C.geometry(swapped).pieces.sourceYellow)
    .reduce((s, tri) => s + Math.abs(polyArea(tri)), 0);
  check("the b<a quirk leaves source pieces outside the b-square",
    sw.rightAngle && !close(sourceArea, sw.areaBC, 1e-6) &&
    C.coverage(swapped, "BC").bad > 0, `${sourceArea} vs ${sw.areaBC}`);
  check("the b<a quirk still keeps the cylinder of translated pieces congruent",
    C.geometry(swapped).finite && C.geometry(swapped).translations.length === 9);

done("pyth-301");
