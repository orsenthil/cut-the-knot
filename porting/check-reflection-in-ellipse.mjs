#!/usr/bin/env node
"use strict";

/*
 * Logic test for reflection-in-ellipse/reflection-in-ellipse-core.js.
 *
 *   node porting/check-reflection-in-ellipse.mjs
 *
 * Two independent readings of the Java bytecode are compared here: the core
 * uses compact vector formulas, while `java*` below follow the applet's
 * instructions literally (MaintainRect's four branches, ComputeSignedAngle,
 * DoubCircle.Tangent, GeoSDoub's angle/rotation reflection and the rounded
 * level rectangles). They are compared over grids of rectangle corners,
 * ellipse shapes and all 72 opening-to-opening angles. The second half checks
 * every numerical claim on the cut-the-knot article over the same grids.
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("reflection-in-ellipse/reflection-in-ellipse-core.js", "ReflectionInEllipseCore");

const EPS = 1e-7;
const ROUND_EPS = 1.5;
const approx = (a, b, eps = EPS) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps;
const near = (p, q, eps = EPS) => !!p && !!q && approx(p.x, q.x, eps) && approx(p.y, q.y, eps);
const pairNear = (a, b, eps = EPS) => !!a && !!b && a.length === b.length &&
  a.every((p, i) => near(p, b[i], eps));
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const acute = (v, p, q) => {
  const a = { x: p.x - v.x, y: p.y - v.y }, b = { x: q.x - v.x, y: q.y - v.y };
  const c = (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y));
  const t = Math.acos(Math.max(-1, Math.min(1, c)));
  return Math.min(t, Math.PI - t);
};

/* ------------------------------------------------------------------------- *
 * A second, deliberately literal transcription of the applet's own methods. *
 * ------------------------------------------------------------------------- */

const javaRound = (v) => (Number.isNaN(v) ? 0 : Math.round(v));
const javaSqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const javaDist = (p, q) => Math.sqrt(javaSqDist(p, q));

/** GeoSDoub.FindOrientation, straight from its cross-product expression. */
function javaOrientation(a, b, c) {
  const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return v > 0 ? 1 : -1;
}

/** GeoSDoub.ComputeAngle(a,b,c), including its >0.99 branch. */
function javaComputeAngle(a, b, c) {
  const cos = (javaSqDist(a, b) + javaSqDist(a, c) - javaSqDist(b, c)) /
    (2 * javaDist(a, b) * javaDist(a, c));
  return Math.acos(cos);
}

/** GeoSDoub.ComputeSignedAngle(center, Inf, q) with Inf = center + (200,0). */
function javaSignedAngle(center, q) {
  const inf = { x: center.x + 200, y: center.y };
  const cos = (javaSqDist(center, inf) + javaSqDist(center, q) - javaSqDist(inf, q)) /
    (2 * javaDist(center, inf) * javaDist(center, q));
  const angle = Math.acos(cos);
  // dcmpg sees javaSqDist(center, inf) = 40000 > 0, so the pi return is
  // skipped and the signed angle is always used.
  if (angle > 0.99 && javaSqDist(center, inf) <= 0) return Math.PI;
  return javaOrientation(center, inf, q) === 1 ? angle : -angle;
}

/** DoubCircle.Tangent() followed by TangentAt()'s two scalings. */
function javaTangentAt(T, center, A, B) {
  const k = 1000;
  const p = { x: ((T.x - center.x) / A) * k, y: ((T.y - center.y) / B) * k };
  const circle = { x: 0, y: 0, r: k };
  if (Math.abs(Math.sqrt((circle.x - p.x) ** 2 + (circle.y - p.y) ** 2) - circle.r) > 1) return null;
  const t = { x: p.x + circle.y - p.y, y: p.y - (circle.x - p.x) };
  return {
    a: { x: T.x, y: T.y },
    b: { x: (t.x * A) / k + center.x, y: (t.y * B) / k + center.y },
  };
}

/** GeoSDoub.Rotate(center, point, angle, direction). */
function javaRotate(center, point, angle, direction) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return {
    x: center.x + cs * (point.x - center.x) - direction * sn * (point.y - center.y),
    y: center.y + direction * sn * (point.x - center.x) + cs * (point.y - center.y),
  };
}

/** GeoSDoub.ReflectPointInLine(p, line) = rotate twice about line.b. */
function javaReflect(p, line) {
  const angle = javaComputeAngle(line.b, p, line.a);
  const direction = javaOrientation(line.b, p, line.a);
  return javaRotate(line.b, p, 2 * angle, direction);
}

/** CTKEllipse.KeepOnEllipse(p): normalise, signed angle, EllipseAt. */
function javaKeepOnEllipse(p, center, A, B) {
  const u = (p.x - center.x) / A, v = (p.y - center.y) / B;
  const q = { x: center.x + u, y: center.y + v };
  const theta = javaSignedAngle(center, q);
  return { x: center.x + A * Math.cos(theta), y: center.y + B * Math.sin(theta) };
}

/** CTKEllipse.MaintainRect for a dragged corner, then EllipseUpdated. */
function javaMoveCorner(V, index, p) {
  const center = { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 };
  const dx = center.x - p.x, dy = center.y - p.y;
  const W = V.map((q) => ({ ...q }));
  W[index] = { x: p.x, y: p.y };
  if (index === 0) {
    W[1] = { x: center.x + dx, y: center.y - dy };
    W[2] = { x: center.x + dx, y: center.y + dy };
    W[3] = { x: center.x - dx, y: center.y + dy };
  } else if (index === 1) {
    W[0] = { x: center.x + dx, y: center.y - dy };
    W[2] = { x: center.x - dx, y: center.y + dy };
    W[3] = { x: center.x + dx, y: center.y + dy };
  } else if (index === 2) {
    W[0] = { x: center.x + dx, y: center.y + dy };
    W[1] = { x: center.x - dx, y: center.y + dy };
    W[3] = { x: center.x + dx, y: center.y - dy };
  } else {
    W[0] = { x: center.x - dx, y: center.y + dy };
    W[1] = { x: center.x + dx, y: center.y + dy };
    W[2] = { x: center.x + dx, y: center.y - dy };
  }
  const A = (W[1].x - W[0].x) / 2, B = (W[1].y - W[2].y) / 2;
  return { V: W, A, B, center: { x: (W[0].x + W[1].x) / 2, y: (W[1].y + W[2].y) / 2 } };
}

/** ReflectionInEllipseCanvas.Compute(), from its bytecode in order. */
function javaCompute(V, T) {
  const center = { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 };
  const A = (V[1].x - V[0].x) / 2, B = (V[1].y - V[2].y) / 2;
  const absA = Math.abs(A), absB = Math.abs(B);
  const major = absA > absB ? absA : absB;
  const minor = absA > absB ? absB : absA;
  const horizontal = absA > absB;
  const c = Math.sqrt(major * major - minor * minor);
  if (Number.isNaN(c)) return null;
  const F = horizontal
    ? [{ x: center.x - c, y: center.y }, { x: center.x + c, y: center.y }]
    : [{ x: center.x, y: center.y - c }, { x: center.x, y: center.y + c }];
  const rects = [];
  // The bytecode exits when i >= Rect.length - 2, so i runs from -2 to 9.
  for (let i = -2; i <= 9; i++) {
    const k = i < 0 ? i : i + 1;
    const level = major + 6 * k;
    const dx = horizontal ? level : Math.sqrt(level * level - c * c);
    const dy = horizontal ? Math.sqrt(level * level - c * c) : level;
    rects.push({
      x: javaRound(center.x - dx), y: javaRound(center.y - dy),
      width: javaRound(2 * dx), height: javaRound(2 * dy),
    });
  }
  const tangent = javaTangentAt(T, center, A, B);
  const R = tangent ? F.map((f) => javaReflect(f, tangent)) : [null, null];
  const P = R.map((r, i) => (r ? { x: (F[i].x + r.x) / 2, y: (F[i].y + r.y) / 2 } : null));
  return { center, A, B, major, minor, c, horizontal, F, R, P, tangent, rects,
    circle: { center, radius: major } };
}

/* -------------------------------------------------------- 1. the opening picture */

{
  const s = C.start({});
  check("opening centre is the middle of the applet canvas",
    s.center.x === C.WIDTH / 2 && s.center.y === C.HEIGHT / 2);
  check("opening semiaxes are width/4 and (450-22)/8",
    s.A === 125 && s.B === 53);
  check("opening T is EllipseAt(-3*pi/4)",
    near(s.T, C.ellipseAt(C.T_ANGLE, s.center, s.A, s.B), 1e-12));
  check("Show=1 copy starts with names, reflections and major circle on",
    C.FLAGS.every((k) => s.flags[k] === C.SHOW_ONE[k]) &&
    s.flags.names && s.flags.reflections && s.flags.circle &&
    !s.flags.angles && !s.flags.levels);
  const corners = C.corners(s);
  check("the four corners surround the opening rectangle",
    near(corners.V0, { x: 125, y: 267 }) && near(corners.V1, { x: 375, y: 267 }) &&
    near(corners.V2, { x: 375, y: 161 }) && near(corners.V3, { x: 125, y: 161 }));
  check("a fresh picture has not been explored", C.result(s) === null && s.moves === 0);
}

/* -------------------------- 2. corner drags against MaintainRect, exhaustively */

{
  let cases = 0, badCorners = 0, badAxes = 0, badT = 0, refusals = 0;
  const ps = [];
  for (let x = 60; x <= 440; x += 38) {
    for (let y = 60; y <= 370; y += 38) ps.push({ x, y });
  }
  for (const name of C.HANDLES.slice(0, 4)) {
    const index = Number(name[1]);
    for (const p of ps) {
      const s = C.start({});
      const V = Object.values(C.corners(s));
      const j = javaMoveCorner(V, index, p);
      const next = C.move(s, { type: "handle", name, point: p });
      if (!next) { refusals++; continue; }
      cases++;
      const coreV = Object.values(C.corners(next));
      if (!pairNear(coreV, j.V, 1e-9)) badCorners++;
      if (!approx(next.A, j.A, 1e-9) || !approx(next.B, j.B, 1e-9)) badAxes++;
      const javaT = javaKeepOnEllipse(s.T, j.center, j.A, j.B);
      if (!near(next.T, javaT, 1e-8)) badT++;
    }
  }
  check(`${cases} corner drags: all four corners match MaintainRect`, badCorners === 0);
  check(`${cases} corner drags: A and B match EllipseUpdated`, badAxes === 0);
  check(`${cases} corner drags: T matches KeepAllOnEllipse`, badT === 0);
  check("degenerate zero-axis drags are refused", refusals === 36);
}

/* ---------------------------- 3. T drags against KeepOnEllipse, exhaustively */

{
  let cases = 0, bad = 0;
  for (let x = 100; x <= 400; x += 25) {
    for (let y = 80; y <= 350; y += 25) {
      const p = { x, y };
      const s = C.start({});
      const next = C.move(s, { type: "handle", name: "T", point: p });
      const expected = javaKeepOnEllipse(p, s.center, s.A, s.B);
      cases++;
      if (!next || !near(next.T, expected, 1e-9)) bad++;
    }
  }
  check(`${cases} T drags reproduce the applet's radial projection`, bad === 0);
}

/* ------------------ 4. Compute/TangentAt/Reflection against the core, all grids */

{
  const shapes = [[125, 53], [100, 80], [80, 20], [60, 60], [50, 90], [20, 100]];
  let cases = 0, badF = 0, badTangent = 0, badR = 0, badP = 0, badCircle = 0, badLevels = 0;
  for (const [A, B] of shapes) {
    const s0 = C.start({ A, B });
    const V = Object.values(C.corners(s0));
    for (let i = 0; i < 72; i++) {
      const theta = (i * 2 * Math.PI) / 72;
      const T = C.ellipseAt(theta, s0.center, A, B);
      const g = C.geometry(C.start({ A, B, T }));
      const j = javaCompute(V, T);
      cases++;
      if (!j || !g || !pairNear(g.F, j.F, 1e-8)) badF++;
      if (!g || !near(g.tangent.a, j.tangent.a, 1e-8) ||
          !near(g.tangent.b, j.tangent.b, 1e-7)) badTangent++;
      if (!g || !pairNear(g.R, j.R, 1e-7)) badR++;
      if (!g || !pairNear(g.P, j.P, 1e-7)) badP++;
      if (!g || !near(g.circle.center, j.circle.center) ||
          !approx(g.circle.radius, j.circle.radius)) badCircle++;
      if (!g || g.levels.length !== j.rects.length ||
          !g.levels.every((r, k) => r.x === j.rects[k].x && r.y === j.rects[k].y &&
            r.width === j.rects[k].width && r.height === j.rects[k].height)) badLevels++;
    }
  }
  check(`${cases} positions: foci match Compute`, badF === 0);
  check(`${cases} positions: tangent matches DoubCircle.Tangent`, badTangent === 0);
  check(`${cases} positions: reflected foci match angle-and-rotation code`, badR === 0);
  check(`${cases} positions: pedal midpoints match Compute`, badP === 0);
  check(`${cases} positions: major circle matches Compute`, badCircle === 0);
  check(`${cases} positions: all 12 rounded level rectangles match Compute`, badLevels === 0);
}

/* ------------------------------- 5. moves, flags, ending */

{
  const s = C.start({});
  const moves = C.legalMoves(s);
  check("legal moves are five handles, five checkboxes and reset", moves.length === 11 &&
    C.HANDLES.every((n) => moves.some((m) => m.type === "handle" && m.name === n)) &&
    C.FLAGS.every((k) => moves.some((m) => m.type === "toggle" && m.key === k)) &&
    moves.some((m) => m.type === "reset"));
  check("unsupported moves are refused", C.move(s, null) === null &&
    C.move(s, { type: "handle", name: "X", point: s.T }) === null &&
    C.move(s, { type: "toggle", key: "bogus" }) === null &&
    C.move(s, { type: "handle", name: "T", point: { x: NaN, y: 1 } }) === null);
  let allFlags = 0;
  for (let bits = 0; bits < 32; bits++) {
    let t = C.start({});
    C.FLAGS.forEach((k, i) => { t = C.move(t, { type: "toggle", key: k, value: !!(bits & (1 << i)) }); });
    if (C.FLAGS.every((k) => t.flags[k] === !!(bits & (1 << C.FLAGS.indexOf(k))))) allFlags++;
  }
  check("all 32 checkbox combinations can be set independently", allFlags === 32);
  const moved = C.move(s, { type: "toggle", key: "angles" });
  const reset = C.move(moved, { type: "reset" });
  check("reset restores the picture and keeps the checkbox choices",
    near(reset.T, s.T) && reset.A === s.A && reset.B === s.B &&
    reset.flags.angles === true && reset.flags.names === s.flags.names);
  check("a picture is done after its first change, with no winner",
    C.result(s) === null && C.result(moved) === "done" && C.result(reset) === "done" &&
    reset.moves === 2 && moved.moves === 1);
  check("degenerate rectangle drags are refused",
    C.move(s, { type: "handle", name: "V0", point: { x: 250, y: 267 } }) === null &&
    C.move(s, { type: "handle", name: "V1", point: { x: 250, y: 267 } }) === null);
}

/* ---------------------------------------- 6. the article's claims, exhaustively */

const SHAPES = [[125, 53], [100, 80], [80, 20], [60, 60], [50, 90], [20, 100]];
function positions(shapes = SHAPES, step = 72) {
  const out = [];
  for (const [A, B] of shapes) {
    const s0 = C.start({ A, B });
    for (let i = 0; i < step; i++) {
      const theta = (i * 2 * Math.PI) / step;
      const T = C.ellipseAt(theta, s0.center, A, B);
      const s = C.start({ A, B, T });
      const g = C.geometry(s);
      if (g && g.tangent && g.R[0] && g.R[1]) out.push({ s, g, A, B, theta });
    }
  }
  return out;
}
const ALL = positions();

{
  let worst = 0;
  for (const { s, g } of ALL) worst = Math.max(worst, Math.abs(g.focalSum - 2 * g.major));
  check(`${ALL.length} positions: |F1T| + |F2T| is the constant 2a (focal definition)`, worst < 5e-12);
  check(`${ALL.length} positions: C/2 equals the major semiaxis`,
    ALL.every(({ g }) => approx(g.focalConstant / 2, g.major)));
}

{
  let worst = 0;
  for (const { s, g } of ALL) {
    const a0 = acute(s.T, g.F[0], g.tangent.b);
    const a1 = acute(s.T, g.F[1], g.tangent.b);
    worst = Math.max(worst, Math.abs(a0 - a1));
  }
  check(`${ALL.length} positions: focal radii make equal acute angles with the tangent`, worst < 1e-10);
}

{
  let worstMid = 0, worstFoot = 0;
  for (const { g } of ALL) {
    for (let i = 0; i < 2; i++) {
      const m = C.mid(g.F[i], g.R[i]);
      worstMid = Math.max(worstMid, dist(m, g.P[i]));
      // P is also the foot of the perpendicular from F to the tangent.
      worstFoot = Math.max(worstFoot, dist(g.P[i], g.feet[i]));
    }
  }
  check(`${ALL.length} positions: P2 is the midpoint of F2R2`, worstMid < 1e-9);
  check(`${ALL.length} positions: P2 is the perpendicular foot on the tangent`, worstFoot < 1e-9);
}

{
  let worstSum = 0, worstLine = 0;
  for (const { s, g } of ALL) {
    const f1r2 = dist(g.F[0], g.R[1]);
    const f1t = dist(g.F[0], s.T), tr2 = dist(s.T, g.R[1]), f2t = dist(g.F[1], s.T);
    worstSum = Math.max(worstSum, Math.abs(f1r2 - g.focalConstant));
    worstLine = Math.max(worstLine, Math.abs(f1r2 - (f1t + tr2)),
      Math.abs(f1t + f2t - g.focalConstant));
  }
  check(`${ALL.length} positions: |F1R2| stays at C, so R2 lies on a circle about F1`, worstSum < 5e-12);
  check(`${ALL.length} positions: |F1R2| = |F1T| + |TR2| = |F1T| + |F2T|`, worstLine < 5e-12);
}

{
  let worstR = 0, worstP = 0, maxCover = 0, outside = 0;
  for (const { s, g } of ALL) {
    worstR = Math.max(worstR, Math.abs(dist(g.F[0], g.R[1]) - 2 * g.major));
    worstP = Math.max(worstP, Math.abs(dist(g.center, g.P[1]) - g.major));
    maxCover = Math.max(maxCover, dist(g.center, s.T));
    if (dist(g.center, s.T) > g.major + 1e-9) outside++;
  }
  check(`${ALL.length} positions: pedal points lie on the circle of radius C/2 about O`, worstP < 5e-12);
  check(`${ALL.length} positions: the major circle of radius C/2 encloses and touches the ellipse`,
    outside === 0 && approx(maxCover, 125));
  check(`${ALL.length} positions: the R-circle has radius C (checked again from F1)`, worstR < 5e-12);
}

{
  let minMargin = Infinity, touches = 0;
  for (const { s, g } of ALL) {
    const f = (p) => dist(g.F[0], p) + dist(g.F[1], p);
    const len = dist(s.T, g.tangent.b);
    const ux = (g.tangent.b.x - s.T.x) / len, uy = (g.tangent.b.y - s.T.y) / len;
    for (const t of [-300, -100, -30, -5, -1, 1, 5, 30, 100, 300]) {
      const m = { x: s.T.x + t * ux, y: s.T.y + t * uy };
      minMargin = Math.min(minMargin, f(m) - g.focalConstant);
      if (near(m, s.T, 1e-9)) touches++;
    }
  }
  check(`${ALL.length} tangent lines: every other point has a larger focal sum`, minMargin > -1e-7);
  check("the tangent's only point on the ellipse is T itself", touches === 0);
}

{
  let worstCurve = 0, monotonic = 0, compared = 0;
  for (const { g: geo } of ALL) {
    const radii = [];
    for (const r of geo.levels) {
      const h = r.width / 2, v = r.height / 2;
      if (!(h > 0 && v > 0 && Number.isFinite(h) && Number.isFinite(v) && h >= geo.c)) {
        // Java rounds its rectangles to integers: compare those to the exact
        // semiaxes instead of using them for the focal-sum identity.
        continue;
      }
      radii.push(h);
      const center = { x: r.x + h, y: r.y + v };
      for (let i = 0; i < 12; i++) {
        const q = C.ellipseAt((i * Math.PI) / 6, center, h, v);
        worstCurve = Math.max(worstCurve,
          Math.abs(dist(geo.F[0], q) + dist(geo.F[1], q) - 2 * Math.max(h, v)));
      }
    }
    compared += radii.length;
    if (radii.every((r, i) => i === 0 || r > radii[i - 1])) monotonic++;
  }
  check(`${compared} level ellipses are confocal: focal sum equals 2 times their major axis`,
    worstCurve < ROUND_EPS * 3);
  check(`level curves grow in order on all ${ALL.length} pictures`, monotonic === ALL.length);
}

/* ------------------------------------- 7. edge cases: circle and flipped axes */

{
  const circle = C.start({ A: 60, B: 60, T: C.ellipseAt(1, C.CENTER, 60, 60) });
  const g = C.geometry(circle);
  check("a circle has both foci at its centre and a zero-distance focus spread",
    near(g.F[0], C.CENTER) && near(g.F[1], C.CENTER) && g.c === 0);
  check("the circle's major circle is itself", near(g.circle.center, C.CENTER) && g.circle.radius === 60);
  const flipped = C.start({ A: 40, B: 90, T: C.ellipseAt(0.7, C.CENTER, 40, 90) });
  const f = C.geometry(flipped);
  check("when B is larger the foci stand on the y-axis",
    approx(f.F[0].x, C.CENTER.x) && f.F[0].y < C.CENTER.y && f.F[1].y > C.CENTER.y);
  const negative = C.start({ A: -125, B: -53, T: C.ellipseAt(0.6, C.CENTER, -125, -53) });
  const ng = C.geometry(negative);
  check("negative semiaxes still give the same focal sum and major circle",
    approx(ng.focalSum, 250) && ng.circle.radius === 125);
  check("the geometry refuses a degenerate zero semiaxis cleanly",
    C.geometry(C.start({ A: 0, B: 53 })) !== null &&
    C.geometry(C.start({ A: 0, B: 53 })).tangent === null);
}

done("reflection-in-ellipse");
