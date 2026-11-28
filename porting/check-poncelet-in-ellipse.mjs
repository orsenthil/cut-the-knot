#!/usr/bin/env node
"use strict";

/*
 * Logic test for poncelet-in-ellipse/poncelet-in-ellipse-core.js.
 *
 *   node porting/check-poncelet-in-ellipse.mjs
 *
 * 1. The applet's opening picture (400x300, centre (200,150), half-axes 133/100,
 *    T at -3π/4), the gap Λ (scrollbar 10..360, starting at 40), all handles and
 *    buttons, refused moves and the "done" result of an illustration.
 * 2. The page's claims: a tangent from every vertex touches the inner ellipse
 *    and the next vertex lies on the outer one; the chain closes at Λ≈57.0815
 *    (triangle) and Λ≈33.5778 (quadrilateral); Poncelet's porism returns every
 *    one of 360 starting points after 3/4 steps there and none at Λ=40;
 *    concentric circles close at R/r = 2 and √2; γ is nested for 0<Λ<200.
 * 3. A second, independent transcription of the applet's arithmetic (the
 *    1000-scaled CTKEllipse.TangentFrom, GetLineCoefs, Intersect via line/circle
 *    root solving, Other, Compute, MaintainRect, KeepOnEllipse, Foci) compared
 *    with the core over thousands of random pictures, gaps, drags and chains.
 * 4. Edges: the centre guard, no tangents beyond Λ=200, Remove down to one
 *    vertex, Add5, Reset, non-finite input and plain-data positions.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("poncelet-in-ellipse/poncelet-in-ellipse-core.js", "PonceletInEllipseCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const copy = (p) => ({ x: p.x, y: p.y });
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const near = (p, q, tol = 1e-6) => finite(p) && finite(q) &&
  close(p.x, q.x, tol) && close(p.y, q.y, tol);
/** Equal points, or both NaN from a degenerate construction. */
const same = (p, q, tol = 1e-6) => {
  if (!finite(p) || !finite(q)) return !finite(p) && !finite(q) &&
    Number.isNaN(p.x) === Number.isNaN(q.x) && Number.isNaN(p.y) === Number.isNaN(q.y);
  const scale = Math.max(1, Math.abs(p.x), Math.abs(p.y), Math.abs(q.x), Math.abs(q.y));
  return dist(p, q) <= tol * scale;
};
const onEllipse = (e, p, tol = 1e-7) => finite(p) && Math.abs(
  ((p.x - e.center.x) / e.A) ** 2 + ((p.y - e.center.y) / e.B) ** 2 - 1) < tol;

/* ------------------------- the applet's arithmetic, transcribed a second time */

const R = 1000;

/** CTKEllipse(MoveablePoint[]) and EllipseUpdated, literal from javap. */
function appletEllipse(V) {
  const center = P((V[0].x + V[1].x) / 2, (V[1].y + V[2].y) / 2);
  return { center, inf: P(center.x + 200, center.y),
    A: (V[1].x - V[0].x) / 2, B: (V[1].y - V[2].y) / 2 };
}

/** CTKEllipse.EllipseAt, literal. */
function appletAt(e, t) {
  return P(e.center.x + e.A * Math.cos(t), e.center.y + e.B * Math.sin(t));
}

/** GeoSDoub.FindOrientation, literal (c·(a-b) + a×b > 0). */
function appletOrientation(a, b, c) {
  return c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y > 0 ? 1 : -1;
}

/** GeoSDoub.ComputeSignedAngle, literal: no cosine clamp, as in the bytecode. */
function appletSignedAngle(a, b, c) {
  const sq = (u, v) => (u.x - v.x) ** 2 + (u.y - v.y) ** 2;
  const cosine = (sq(a, b) + sq(a, c) - sq(b, c)) /
    (2 * Math.sqrt(sq(a, b)) * Math.sqrt(sq(a, c)));
  const angle = Math.acos(cosine);
  return appletOrientation(a, b, c) === 1 ? angle : -angle;
}

/** CTKEllipse.KeepOnEllipse, literal. */
function appletKeepOnEllipse(e, p) {
  const u = P((p.x - e.center.x) / e.A, (p.y - e.center.y) / e.B);
  const onUnitCircle = P(e.center.x + u.x, e.center.y + u.y);
  return appletAt(e, appletSignedAngle(e.center, e.inf, onUnitCircle));
}

/** CTKEllipse.MaintainRect, one branch per corner, literal. */
function appletMaintainRect(V, index, p) {
  const center = appletEllipse(V).center;
  const dx = center.x - p.x, dy = center.y - p.y;
  const v = V.map(copy);
  v[index] = copy(p);
  const set = (i, x, y) => { v[i].x = x; v[i].y = y; };
  if (index === 0) {
    set(1, center.x + dx, center.y - dy);
    set(2, center.x + dx, center.y + dy);
    set(3, center.x - dx, center.y + dy);
  } else if (index === 1) {
    set(0, center.x + dx, center.y - dy);
    set(2, center.x - dx, center.y + dy);
    set(3, center.x + dx, center.y + dy);
  } else if (index === 2) {
    set(0, center.x + dx, center.y + dy);
    set(1, center.x - dx, center.y + dy);
    set(3, center.x + dx, center.y - dy);
  } else {
    set(0, center.x - dx, center.y + dy);
    set(1, center.x + dx, center.y + dy);
    set(2, center.x + dx, center.y - dy);
  }
  return v;
}

/** CTKEllipse.Foci, literal (max² - min² on the major axis). */
function appletFoci(e) {
  const a = Math.abs(e.A), b = Math.abs(e.B);
  const hi = Math.max(a, b), lo = Math.min(a, b);
  const c = Math.sqrt(hi * hi - lo * lo);
  if (Number.isNaN(c)) return null;
  return a > b ? [P(e.center.x - c, e.center.y), P(e.center.x + c, e.center.y)]
               : [P(e.center.x, e.center.y - c), P(e.center.x, e.center.y + c)];
}

/** PonceletInEllipseCanvas.Compute's γ rectangle, literal. */
function appletInnerV(e, lambda) {
  const cx = e.center.x, cy = e.center.y;
  const a = Math.abs(e.A), b = Math.abs(e.B);
  return [P(cx - a + lambda, cy + b - lambda),
    P(cx + a - lambda, cy + b - lambda),
    P(cx + a - lambda, cy - b + lambda),
    P(cx - a + lambda, cy - b + lambda)];
}

function appletBounds(pts) {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

function appletNested(V, innerV) {
  const o = appletBounds(V), i = appletBounds(innerV);
  return i.width > 0 && i.height > 0 && i.x >= o.x && i.y >= o.y &&
    i.x + i.width <= o.x + o.width && i.y + i.height <= o.y + o.height;
}

/**
 * CTKEllipse.TangentFrom, via the applet's auxiliary circle of radius
 * sqrt(|u|²-R²) about u and its circle-circle intersection with circle O,R.
 */
function appletTangentFrom(e, p) {
  const u = P((p.x - e.center.x) / e.A * R, (p.y - e.center.y) / e.B * R);
  const sq = u.x * u.x + u.y * u.y;
  const aux2 = sq - R * R;
  if (!(aux2 > 0)) return null;
  const dCentre = Math.sqrt(sq);
  const along = R * R / dCentre;                 // circle intersection distance
  const across = Math.sqrt(Math.max(0, R * R - along * along));
  const unit = P(-u.y / dCentre, u.x / dCentre);
  const base = P(along * u.x / dCentre, along * u.y / dCentre);
  const hits = [P(base.x + across * unit.x, base.y + across * unit.y),
    P(base.x - across * unit.x, base.y - across * unit.y)];
  const world = hits.map((h) => P(e.center.x + e.A * h.x / R,
    e.center.y + e.B * h.y / R));
  return appletOrientation(e.center, p, world[0]) === 1 ? world[0] : world[1];
}

/** PonceletInEllipseCanvas.GetLineCoefs, literal. */
function appletLineCoefs(p, q) {
  const a = q.y - p.y, b = p.x - q.x;   // GetLineCoefs: S6 = q.x - p.x = -b
  return [a, b, -p.x * a + p.y * (-b)];
}

/**
 * CTKEllipse.Intersect(a,b,c): scale line and circle to 1000, then solve the
 * resulting quadratic as GeoSDoub.IntersectX/IntersectY do (t parameters, not
 * the core's foot/direction form). The order is the applet's +root, -root.
 */
function appletIntersect(e, a, b, c) {
  const u = a * e.A, v = b * e.B;
  const w = a * e.center.x + b * e.center.y + c;
  const useY = Math.abs(v) >= Math.abs(u);       // avoid the vertical slope
  const m = useY ? -u / v : -v / u;
  const intercept = -R * w / (useY ? v : u);
  const denom = 1 + m * m;
  const p = m * intercept;
  const q = intercept * intercept - R * R;
  const disc = p * p - denom * q;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const roots = [(-p + root) / denom, (-p - root) / denom];
  return roots.map((t) => {
    const s = m * t + intercept;
    const x = useY ? t : s, y = useY ? s : t;
    return P(e.center.x + e.A * x / R, e.center.y + e.B * y / R);
  });
}

/** Other(): the intersection at least one pixel from the earlier vertex. */
function appletOther(points, p) {
  return dist(points[0], p) > 1 ? points[0] : points[1];
}

/** AddTangent, one step. */
function appletNext(B, S, p) {
  const touch = appletTangentFrom(S, p);
  if (!touch) return null;
  const hits = appletIntersect(B, ...appletLineCoefs(p, touch));
  if (!hits) return null;
  return appletOther(hits, p);
}

/** RecomputeTangents(): rebuild n sides from T under the current ellipses. */
function appletChain(V, lambda, T, n) {
  const B = appletEllipse(V), S = appletEllipse(appletInnerV(B, lambda));
  const chain = [copy(T)];
  for (let k = 1; k < n; k++) {
    const p = appletNext(B, S, chain[chain.length - 1]);
    if (!p || !finite(p)) break;
    chain.push(p);
  }
  return chain;
}

/** The map's signed turn, for locating the closing gaps independently. */
function appletTurn(B, S, p0, n) {
  const angle = (p) => Math.atan2((p.y - B.center.y) / B.B, (p.x - B.center.x) / B.A);
  let p = p0, total = 0;
  for (let k = 0; k < n; k++) {
    const q = appletNext(B, S, p);
    if (!q) return NaN;
    let d = angle(q) - angle(p);
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    total += d;
    p = q;
  }
  return total / (2 * Math.PI);
}

/** Locate Λ where an n-gon closes, by bisection on the total turn. */
function closingLambda(n, k, a = 10, b = 100) {
  const V = C.start().V, B = appletEllipse(V);
  const T = appletAt(B, C.START_ANGLE);
  const f = (lam) => appletTurn(B, appletEllipse(appletInnerV(B, lam)), T, n) - k;
  let lo = a, hi = b;
  for (let i = 0; i < 70; i++) {
    const mid = (lo + hi) / 2;
    if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid;
  }
  return (lo + hi) / 2;
}
const TRIANGLE_LAMBDA = closingLambda(3, 1);
const QUAD_LAMBDA = closingLambda(4, 1);

const nextRandom = rng(20261128);
const rnd = (lo, hi) => lo + nextRandom() * (hi - lo);
const randomPoint = () => P(rnd(-250, 650), rnd(-200, 500));
const randomPicture = () => {
  const cx = rnd(120, 330), cy = rnd(110, 290);
  const V = [P(cx - rnd(40, 180), cy + rnd(40, 140)),
    P(cx + rnd(40, 180), cy + rnd(40, 140)),
    P(cx + rnd(40, 180), cy - rnd(40, 140)),
    P(cx - rnd(40, 180), cy - rnd(40, 140))];
  return { V, lambda: rnd(11, 95) };
};

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("the applet's board is 400 by 300", s.view, { width: 400, height: 300 });
  const e = C.ellipseFrom(s.V);
  check("Γ is centred at (200,150) with half-axes 133 and 100",
    near(e.center, P(200, 150)) && close(e.A, 133, 1e-12) && close(e.B, 100, 1e-12));
  check("the four corners are where Java int division puts them",
    near(s.V[0], P(67, 250)) && near(s.V[1], P(333, 250)) &&
    near(s.V[2], P(333, 50)) && near(s.V[3], P(67, 50)));
  check("T starts at EllipseAt(-3π/4) on Γ", near(s.T, appletAt(e, C.START_ANGLE), 1e-12) &&
    onEllipse(e, s.T));
  equal("the chain starts with just T", s.P.length, 1);
  check("Λ starts at 40 inside the scrollbar's 10..360 range",
    s.lambda === 40 && C.LAMBDA.min === 10 && C.LAMBDA.max === 360);
  const inner = C.geometry(s);
  check("γ's rectangle and semi-axes come from |A|-Λ and |B|-Λ",
    C.innerRectangle(e, 40).every((p, i) => near(p, appletInnerV(e, 40)[i])) &&
    close(inner.S.A, 93, 1e-12) && close(inner.S.B, 60, 1e-12));
  check("the foci are on the major axis with c² = 133² - 100²",
    inner.foci.length === 2 &&
    near(inner.foci[0], P(200 - Math.sqrt(133 ** 2 - 100 ** 2), 150), 1e-9) &&
    near(inner.foci[1], P(200 + Math.sqrt(133 ** 2 - 100 ** 2), 150), 1e-9));
  const moves = C.legalMoves(s);
  check("four box corners, the start dot, five buttons and the gap are the moves",
    moves.length === 11 &&
    C.CORNER_NAMES.every((n, i) => moves[i].name === n) &&
    moves[4].name === "T" &&
    C.ACTIONS.every((n, i) => moves[5 + i].type === n) &&
    moves[10].type === "lambda");
  check("an untouched picture has no result; any exploration is done",
    C.result(s) === null && C.result(C.move(s, "add")) === "done" &&
    C.result(C.move(s, "T", P(250, 60))) === "done" &&
    C.result(C.move(s, "lambda", 60)) === "done");
  check("unknown handles, unknown buttons and non-finite points are refused",
    C.move(s, "V9", P(20, 20)) === null && C.move(s, "Z", P(20, 20)) === null &&
    C.move(s, "wobble") === null && C.move(s, "T", P(NaN, 20)) === null &&
    C.move(s, "V0", P(20, Infinity)) === null && C.move(s, "lambda", NaN) === null &&
    s.moves === 0 && !s.explored);
  check("PointIsGood refuses a box corner within 10 px of the centre on both axes",
    C.move(s, "V0", P(205, 155)) === null && C.move(s, "V3", P(195, 145)) === null &&
    C.move(s, "V0", P(215, 155)) !== null);
}

/* ------------------------------------------- 2. the page's mathematical claims */

{
  check(`the triangle gap Λ ≈ ${TRIANGLE_LAMBDA.toFixed(6)} closes after three sides`,
    TRIANGLE_LAMBDA > 10 && TRIANGLE_LAMBDA < 100 &&
    Math.abs(appletTurn(appletEllipse(C.start().V),
      appletEllipse(appletInnerV(appletEllipse(C.start().V), TRIANGLE_LAMBDA)),
      appletAt(appletEllipse(C.start().V), C.START_ANGLE), 3) - 1) < 1e-7);
  check(`the quadrilateral gap Λ ≈ ${QUAD_LAMBDA.toFixed(6)} closes after four sides`,
    QUAD_LAMBDA > 10 && QUAD_LAMBDA < 100 && Math.abs(QUAD_LAMBDA - TRIANGLE_LAMBDA) > 1 &&
    Math.abs(appletTurn(appletEllipse(C.start().V),
      appletEllipse(appletInnerV(appletEllipse(C.start().V), QUAD_LAMBDA)),
      appletAt(appletEllipse(C.start().V), C.START_ANGLE), 4) - 1) < 1e-7);

  /* Poncelet's porism: closure at one point means closure at EVERY point. */
  for (const [n, lambda] of [[3, TRIANGLE_LAMBDA], [4, QUAD_LAMBDA]]) {
    const V = C.start().V, B = appletEllipse(V);
    const S = appletEllipse(appletInnerV(B, lambda));
    let worst = 0, tested = 0;
    for (let i = 0; i < 360; i++) {
      const t = -Math.PI + 2 * Math.PI * i / 360;
      const p0 = appletAt(B, t);
      let p = p0;
      for (let k = 0; k < n; k++) {
        p = appletNext(B, S, p);
        if (!p) break;
      }
      if (!p) continue;
      worst = Math.max(worst, dist(p, p0));
      tested++;
    }
    check(`the porism: all 360 starts close after ${n} sides at Λ=${lambda.toFixed(4)}`,
      tested === 360 && worst < 1e-6,
      `${tested} starts, largest return error ${worst.toExponential(2)}`);

    /* Each side is tangent to γ and every vertex lies on Γ, for every start. */
    let badSides = 0, badVertices = 0;
    for (let i = 0; i < 60; i++) {
      const t = -Math.PI + 2 * Math.PI * i / 60;
      const p0 = appletAt(B, t);
      let p = p0;
      for (let k = 0; k < n; k++) {
        const touch = appletTangentFrom(S, p);
        if (!touch || !onEllipse(S, touch, 1e-7) ||
            Math.abs(appletLineCoefs(p, touch)[0] * touch.x +
                    appletLineCoefs(p, touch)[1] * touch.y +
                    appletLineCoefs(p, touch)[2]) > 1e-6) badSides++;
        p = appletNext(B, S, p);
        if (!p || !onEllipse(B, p, 1e-7)) badVertices++;
      }
    }
    check(`all ${n * 60} sides touch γ and all vertices lie on Γ`,
      badSides === 0 && badVertices === 0, `${badSides} bad sides, ${badVertices} bad vertices`);

    /* The core itself reports the closure and the porism on its own picture. */
    let s = C.start({ lambda });
    for (let j = 0; j < n; j++) s = C.move(s, "add");
    const c = C.claims(s);
    check(`the core closes into a ${n}-gon and reports it`,
      c.closed && c.porism && c.geometry.sides === n &&
      c.verticesOnOuter && c.tangentsTouchInner && c.closure < 1e-6);
  }

  /* Away from a closing gap, no start closes after 3 or 4 steps. */
  for (const lambda of [40, 50, 65, QUAD_LAMBDA + 0.5]) {
    const V = C.start().V, B = appletEllipse(V);
    const S = appletEllipse(appletInnerV(B, lambda));
    let closes = 0;
    for (let i = 0; i < 120; i++) {
      const p0 = appletAt(B, -Math.PI + 2 * Math.PI * i / 120);
      let p = p0;
      for (let k = 0; k < 3; k++) { p = appletNext(B, S, p); if (!p) break; }
      if (p && dist(p, p0) < 0.05) closes++;
    }
    check(`Λ=${lambda.toFixed(3)} is not a triangle gap for any start`, closes === 0);
  }

  /* The page starts with two nested circles: R/r=2 closes a triangle,
     R/r=√2 a square. The same core handles the circle case (A=B). */
  const circleV = [P(100, 250), P(300, 250), P(300, 50), P(100, 50)];
  const circleE = appletEllipse(circleV);
  const circleCase = (n, lambda, ratio) => {
    const S = appletEllipse(appletInnerV(circleE, lambda));
    let worst = 0, tested = 0;
    for (let i = 0; i < 48; i++) {
      const p0 = appletAt(circleE, 2 * Math.PI * i / 48);
      let p = p0;
      for (let k = 0; k < n; k++) { p = appletNext(circleE, S, p); if (!p) break; }
      if (!p) continue;
      worst = Math.max(worst, dist(p, p0));
      tested++;
    }
    check(`concentric circles with R/r=${ratio.toFixed(6)} close a ${n}-gon from every start`,
      tested === 48 && worst < 1e-6 && close(100 / (100 - lambda), ratio, 1e-9),
      `${tested} starts, largest return error ${worst.toExponential(2)}`);
  };
  circleCase(3, 100 / 2, 2);
  circleCase(4, 100 * (1 - 1 / Math.SQRT2), Math.SQRT2);

  /* γ is a real closed ellipse strictly inside Γ's box before Λ=200. */
  const nestable = [10, 40, 100, 150, 199].every((lam) => {
    const V = C.start().V, B = appletEllipse(V);
    return C.geometry(C.start({ lambda: lam })).nested === appletNested(V, appletInnerV(B, lam));
  });
  check("γ is nested while 0 < Λ ≤ 200 for the opening Γ", nestable &&
    C.geometry(C.start({ lambda: 199 })).nested &&
    C.geometry(C.start({ lambda: 200 })).nested &&
    !C.geometry(C.start({ lambda: 201 })).nested &&
    !C.geometry(C.start({ lambda: 360 })).nested);
}

/* ------------------------- 3. core against the applet's own operations again */

{
  /* Tangent points from thousands of random external points. */
  let tangents = 0, tangentMax = 0, noTangent = 0;
  for (let k = 0; k < 4000; k++) {
    const { V, lambda } = randomPicture();
    const B = C.ellipseFrom(V), S = C.ellipseFrom(C.innerRectangle(B, lambda));
    const p = randomPoint();
    const a = C.tangentFrom(S, p), b = appletTangentFrom(S, p);
    if (!a || !b) { if (a || b) {
      check("both transcriptions agree when no tangent exists", false, `sample ${k}`);
      break;
    } noTangent++; continue; }
    if (!near(a, b, 1e-5)) {
      check("TangentFrom agrees with the auxiliary-circle transcription", false,
        `sample ${k}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
      break;
    }
    tangentMax = Math.max(tangentMax, dist(a, b));
    tangents++;
  }
  check("CTKEllipse.TangentFrom matches 4000 independent tangent constructions",
    tangents + noTangent === 4000 && tangents > 3900 && tangentMax < 1e-5,
    `${tangents} tangents, ${noTangent} inside γ, max difference ${tangentMax.toExponential(2)}`);

  /* KeepOnEllipse and MaintainRect, literal against the core. */
  let kept = 0, keepMax = 0;
  for (let k = 0; k < 4000; k++) {
    const { V } = randomPicture();
    const e = C.ellipseFrom(V);
    const p = randomPoint();
    const a = C.keepOnEllipse(e, p), b = appletKeepOnEllipse(e, p);
    if (!finite(a) || !finite(b)) continue;
    if (!near(a, b, 1e-5)) {
      check("KeepOnEllipse agrees with the bytecode", false, `sample ${k}`);
      break;
    }
    keepMax = Math.max(keepMax, dist(a, b));
    kept++;
  }
  check("CTKEllipse.KeepOnEllipse matches thousands of literal drags",
    kept > 3900 && keepMax < 1e-5, `${kept} drags, max difference ${keepMax.toExponential(2)}`);

  let rects = 0;
  for (let k = 0; k < 1200; k++) {
    const { V } = randomPicture();
    const p = randomPoint();
    if (Math.abs(p.x - C.ellipseFrom(V).center.x) <= 10 &&
        Math.abs(p.y - C.ellipseFrom(V).center.y) <= 10) continue;
    for (let i = 0; i < 4; i++) {
      const a = C.maintainRect(V, i, p), b = appletMaintainRect(V, i, p);
      if (!a.every((q, j) => near(q, b[j])) || !appletEllipse(a).center ||
          !near(C.ellipseFrom(a).center, appletEllipse(b).center)) {
        check("MaintainRect agrees with the bytecode", false, `corner ${i}, sample ${k}`);
        break;
      }
      rects++;
    }
  }
  check("CTKEllipse.MaintainRect matches all four bytecode branches",
    rects > 4700, `${rects} corner drags`);

  /* Full chains over random pictures, gaps and starting points. */
  let chains = 0, worstVertex = 0, worstFoci = 0;
  for (let k = 0; k < 2000; k++) {
    const { V, lambda } = randomPicture();
    const B = C.ellipseFrom(V), S = C.ellipseFrom(C.innerRectangle(B, lambda));
    const T = C.pointAt(B, rnd(-Math.PI, Math.PI));
    const s = C.start({ V, lambda, T });
    const n = 1 + (k % 8);
    let state = s;
    for (let j = 1; j < n; j++) state = C.move(state, "add") || state;
    const want = appletChain(V, lambda, T, n);
    const got = C.geometry(state).vertices;
    if (got.length !== want.length) {
      check("both transcriptions build the same number of sides", false, `sample ${k}`);
      break;
    }
    for (let j = 0; j < got.length; j++) {
      if (!same(got[j], want[j], 1e-5)) {
        check("both transcriptions find the same vertices", false,
          `sample ${k}, vertex ${j}: ${JSON.stringify(got[j])} vs ${JSON.stringify(want[j])}`);
        break;
      }
      worstVertex = Math.max(worstVertex, finite(got[j]) ? dist(got[j], want[j]) : 0);
    }
    const f = C.foci(B), g = appletFoci(B);
    if (f && g) worstFoci = Math.max(worstFoci, dist(f[0], g[0]), dist(f[1], g[1]));
    chains++;
  }
  check("both transcriptions build the same chains on 2000 random pictures",
    chains === 2000 && worstVertex < 1e-5,
    `${chains} chains, max vertex difference ${worstVertex.toExponential(2)}`);
  check("CTKEllipse.Foci matches the bytecode on every picture", worstFoci < 1e-9);

  /* A lambda change and a dot drag both recompute the chain from T. */
  let changed = 0;
  for (let k = 0; k < 800; k++) {
    const { V, lambda } = randomPicture();
    const s = C.start({ V, lambda });
    const grown = C.move(s, "add5");
    const gap = rnd(11, 95);
    const moved = C.move(grown, "lambda", gap);
    const want = appletChain(V, gap, s.T, grown.P.length);
    if (moved.P.length !== want.length ||
        !moved.P.every((p, j) => same(p, want[j], 1e-5))) {
      check("a gap change recomputes the same chain", false, `sample ${k}`);
      break;
    }
    const pt = randomPoint();
    const dragged = C.move(moved, "T", pt);
    const B = C.ellipseFrom(V);
    if (!dragged || !near(dragged.T, appletKeepOnEllipse(B, pt), 1e-5)) {
      check("a T drag matches KeepOnEllipse and recomputes", false, `sample ${k}`);
      break;
    }
    changed++;
  }
  check("gap changes and T drags rebuild the chain from the bytecode",
    changed === 800, `${changed} pairs of changes`);
}

/* --------------------------------------------- 4. edges, quirks and endings */

{
  const s = C.start();
  const added = C.move(s, "add");
  check("Add tangent appends one vertex and leaves the earlier ones alone",
    added.P.length === 2 && near(added.P[0], s.T) &&
    onEllipse(C.ellipseFrom(s.V), added.P[1]) && added.explored);
  const five = C.move(s, "add5");
  check("Add 5 tangents appends five vertices", five.P.length === 6,
    `${five.P.length} vertices`);
  const removed = C.move(five, "remove");
  check("Remove last pops one vertex, but is refused at one vertex",
    removed.P.length === 5 && C.move(C.move(s, "add"), "remove") === null &&
    C.move(s, "remove") === null);
  check("Remove all leaves just the solid starting point",
    C.move(five, "removeAll").P.length === 1 &&
    near(C.move(five, "removeAll").P[0], s.T));
  const reset = C.move(C.move(C.start({ lambda: 60 }), "add5"), "reset");
  check("Reset restores the opening chain while keeping the gap",
    reset.lambda === 60 && reset.P.length === 1 && near(reset.T, s.T) &&
    reset.V.every((p, i) => near(p, s.V[i])));

  const far = C.move(s, "lambda", 250);
  check("beyond Λ=200 there are no tangents and Add does nothing",
    far.lambda === 250 && C.geometry(far).noTangents && !C.geometry(far).nested &&
    C.describe(far).includes("Lower the gap") &&
    C.move(far, "add").P.length === 1 && C.move(far, "add5").P.length === 1);
  check("the gap is clamped to the scrollbar's 10..360 range",
    C.start({ lambda: -5 }).lambda === 10 && C.start({ lambda: 999 }).lambda === 360 &&
    C.move(s, "lambda", 400).lambda === 360);

  check("a corner drag mirrors the others and slides T back onto Γ",
    (() => {
      const g = C.move(s, "V1", P(350, 220));
      return g && near(g.V[1], P(350, 220)) &&
        near(C.ellipseFrom(g.V).center, C.ellipseFrom(s.V).center) &&
        onEllipse(C.ellipseFrom(g.V), g.T) &&
        g.V.every((p, i) => i === 1 || near(p, appletMaintainRect(s.V, 1, P(350, 220))[i]));
    })());
  check("claims() is honest on an impossible picture", (() => {
    const g = C.claims(C.start({ lambda: 250 }));
    return !g.nested && !g.porism && !g.closed && g.geometry.noTangents;
  })());
  check("positions are plain data that survive a JSON round trip",
    JSON.stringify(JSON.parse(JSON.stringify(C.position(five)))) ===
      JSON.stringify(C.position(five)));
  check("the status text describes the opening, a closed polygon and no tangents",
    C.describe(s).includes("Add tangent") &&
    C.describe(C.move(C.move(C.move(C.start({ lambda: TRIANGLE_LAMBDA }), "add"), "add"), "add"))
      .includes("triangle") &&
    C.describe(far).includes("no tangent"));
}

done("poncelet-in-ellipse");
