#!/usr/bin/env node
"use strict";

/*
 * Logic test for napoleon-by-transformation/napoleon-by-transformation-core.js.
 *
 *   node porting/check-napoleon-by-transformation.mjs
 *
 * 1. The applet's starting points, its four draggable points and its Rots
 *    stack (including Pop being useless when the stack is empty).
 * 2. A second, literal transcription of NapoleonByTransformationCanvas.Compute()
 *    and GeoSDoub.Rotate, compared with the core for every rotation sequence
 *    of length 0..4 on dozens of triangles, and the add/pop history too.
 * 3. The page's claims, checked rather than copied: the centres are
 *    equilateral and each interior angle is 60°; the turns about C', A', B'
 *    carry A→B, B→C, C→A; the A',B',C' product is the identity and fixes B;
 *    the first two turns are one 240° turn fixing the third centre; the
 *    isosceles quadrilaterals give 60° at C'; and the 60° lines through A',
 *    B' meet at that centre. Reversed orders and a reversed triangle show
 *    where the page's wording stops being true.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore(
  "napoleon-by-transformation/napoleon-by-transformation-core.js",
  "NapoleonByTransformationCore",
);

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closeP = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const W = C.VIEW.width, H = C.VIEW.height;
const R60 = Math.PI / 3, R120 = 2 * Math.PI / 3;
const RANDOM = 0.5;

function startFrom(V, p) {
  return { A: V[0], B: V[1], C: V[2], P: p || P(W * 3 / 43, H * 2 / 3), rots: [], pMoved: false, explored: false };
}

const INITIAL = C.initialTriangle();
const OBTUSE = [P(W / 2, H / 4 + 5), P(W - 30, H - 15), P(30, H - 15)];
const REVERSED = [INITIAL[0], INITIAL[2], INITIAL[1]];
const TRIANGLES = [
  INITIAL,
  OBTUSE,
  REVERSED,
  [P(100, 80), P(330, 200), P(140, 220)],
  [P(320, 50), P(60, 210), P(300, 230)],
  [P(70, 200), P(350, 60), P(210, 230)],
];

const rand = rng(6662);
const MANY = TRIANGLES.concat(Array.from({ length: 180 }, () =>
  [P(20 + rand() * (W - 40), 20 + rand() * (H - 40)),
   P(20 + rand() * (W - 40), 20 + rand() * (H - 40)),
   P(20 + rand() * (W - 40), 20 + rand() * (H - 40))]));

/* ---------------- a second transcription of the applet's own methods -------- */

/* GeoSDoub.Rotate(DoubPoint C, DoubPoint P, double a, int dir), from javap. */
function appRotate(c, p, a, dir) {
  const co = Math.cos(a), si = Math.sin(a);
  return P(
    c.x + co * (p.x - c.x) - dir * si * (p.y - c.y),
    c.y + dir * si * (p.x - c.x) + co * (p.y - c.y),
  );
}

/* NapoleonByTransformationCanvas.Midpoint(a, b, c). */
function appMidpoint(a, b, c) {
  return P((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);
}

/* Compute(), transcribed from the bytecode with dir = +1 throughout. */
function appCompute(V, p, rots) {
  const Napoleons = [], Centers = [], Points = [];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    Napoleons[i] = appRotate(V[i], V[j], 1.0471975511965976, 1);
    Centers[i] = appMidpoint(V[i], V[j], Napoleons[i]);
  }
  let current = p;
  for (const i of rots) {
    current = appRotate(Centers[i], current, 2.0943951023931953, 1);
    Points.push(current);
  }
  return { Napoleons, Centers, Points, current };
}

function allSequences(maxLength) {
  const out = [[]];
  let level = [[]];
  for (let n = 1; n <= maxLength; n++) {
    level = level.flatMap((s) => [0, 1, 2].map((i) => s.concat([i])));
    out.push(...level);
  }
  return out;
}

const SEQUENCES = allSequences(4);

/* ------------------------------------------- 1. the applet's starting state */

{
  const s = C.start();
  equal("VIEW is the applet's optimal 400 by 250 canvas", [W, H], [400, 250]);
  equal("P starts at the applet's integer divisions (3w/43, 2h/3)", [s.P.x, s.P.y], [27, 166]);
  check("A starts where init() puts V[0] for the fixed random draw",
    closeP(s.A, P(W / 2 + 50 * Math.sin((Math.PI / 2 - Math.PI * RANDOM) / 4),
      H / 2 - 50 * Math.cos((Math.PI / 2 - Math.PI * RANDOM) / 4)), 1e-9));
  check("B and C start 120° and 240° around that circle, as init() does",
    closeP(s.B, P(W / 2 + 50 * Math.sin((Math.PI / 2 - Math.PI * RANDOM) / 4 - R120),
      H / 2 - 50 * Math.cos((Math.PI / 2 - Math.PI * RANDOM) / 4 - R120)), 1e-9) &&
    closeP(s.C, P(W / 2 + 50 * Math.sin((Math.PI / 2 - Math.PI * RANDOM) / 4 - 2 * R120),
      H / 2 - 50 * Math.cos((Math.PI / 2 - Math.PI * RANDOM) / 4 - 2 * R120)), 1e-9));
  check("the Rots stack starts empty", s.rots.length === 0);
  check("P has not been moved at the start", s.pMoved === false);
  check("the illustration is not yet marked explored", s.explored === false);
  check("there is no win, loss or finish in this applet", C.result(s) === null);
  check("the generated triangle has its three equilateral apexes outside it",
    C.geometry(s).claims.exterior);
  check("Pop on the empty stack is a no-op, as the disabled button is",
    C.pop(s) === s && C.pop(s).rots.length === 0);
  check("an unknown rotation button index is ignored",
    C.addRotation(s, 3) === s && C.addRotation(s, -1) === s && C.addRotation(s, "x") === s);
  check("the three real buttons push 0 (C′), 1 (A′) and 2 (B′)",
    [0, 1, 2].every((i) => C.addRotation(s, i).rots[0] === i));

  const added = [1, 2, 0].reduce((st, i) => C.addRotation(st, i), s);
  equal("the stack keeps the button order", added.rots, [1, 2, 0]);
  equal("Pop removes only the newest turn",
    [C.pop(added).rots, C.pop(C.pop(added)).rots, C.pop(C.pop(C.pop(added))).rots],
    [[1, 2], [1], []]);
  check("no method mutates the position it is given",
    s.rots.length === 0 && added.rots.length === 3 && s.explored === false);
  check("moving a point clamps it inside the canvas", (() => {
    const q = C.move(s, "P", P(-100, 999));
    return q.P.x === C.VIEW.x + C.PAD && q.P.y === C.VIEW.height - C.PAD;
  })());
  check("only A, B, C and P can be dragged",
    ["X", "", null].every((n) => C.move(s, n, P(50, 50)) === s));
  check("a non-finite point is refused",
    C.move(s, "A", P(NaN, 10)) === s && C.move(s, "A", null) === s);
  const moved = C.move(s, "P", P(100, 100));
  check("moving P marks it moved and the diagram explored",
    moved.pMoved && moved.explored && moved.A === s.A);
  check("Reset returns to the starting diagram and keeps the explored flag",
    (() => { const r = C.reset(added); return !r.rots.length && closeP(r.P, s.P, 0) && r.explored; })());
  check("Reset on a fresh diagram leaves it unexplored", !C.reset(s).explored);
}

/* ----------------- 2. a second transcription, over every short sequence ---- */

{
  let worst = 0, compared = 0;
  for (const V of TRIANGLES.concat(MANY.slice(0, 30))) {
    const p = P(W * 3 / 43, H * 2 / 3);
    for (const seq of SEQUENCES) {
      const state = startFrom(V, p);
      seq.forEach((i) => { state.rots = state.rots.concat([i]); });
      const g = C.geometry(state);
      const a = appCompute(V, p, seq);
      if (!g) { worst = Infinity; break; }
      const pts = [g.apexes, g.centres, g.path].flat();
      const ref = [a.Napoleons, a.Centers, a.Points].flat();
      for (let k = 0; k < pts.length; k++) worst = Math.max(worst, dist(pts[k], ref[k]));
      if (!closeP(g.current, a.current, 1e-8) || g.path.length !== seq.length) worst = Infinity;
      compared++;
    }
  }
  check(`${compared} configurations match a literal second transcription of Compute()`,
    compared >= TRIANGLES.length * SEQUENCES.length && worst < 1e-8, `worst error ${worst}`);
  check("the core's rotate() is GeoSDoub.Rotate with dir = +1", (() => {
    const c = P(131, 47), q = P(259, 188);
    return closeP(C.rotate(c, q, R120, 1), appRotate(c, q, R120, 1), 0) &&
      closeP(C.rotate(c, q, R60), appRotate(c, q, R60, 1), 0);
  })());

  let history = 0, bad = 0;
  for (const V of TRIANGLES) {
    for (const seq of allSequences(5)) {
      let s = startFrom(V);
      for (const i of seq) s = C.addRotation(s, i);
      if (s.rots.join() !== seq.join()) bad++;
      for (let n = seq.length; n >= 0; n--) {
        const g = C.geometry(s);
        const a = appCompute(V, s.P, s.rots);
        if (!g || !closeP(g.current, a.current, 1e-8)) bad++;
        s = C.pop(s);
        history++;
      }
      if (s.rots.length || C.pop(s) !== s) bad++;
    }
  }
  check(`${history} add/pop steps agree with the stack and recomputed position`, bad === 0);
}

/* ------------------------------------------------- 3. the page's claims ---- */

{
  let equilateral = 0, cornerMaps = 0, identity = 0, pairClaims = 0,
    quads = 0, intersections = 0, exterior = 0, angles60 = 0, usable = 0;
  for (const V of MANY) {
    const g = C.geometry(startFrom(V));
    if (!g || g.centreAngles.some((a) => !Number.isFinite(a))) continue;
    usable++;
    if (g.claims.napoleonEquilateral) equilateral++;
    if (g.centreAngles.every((a) => close(a, 60, 1e-7))) angles60++;
    if (g.claims.cornerTurns) cornerMaps++;
    if (g.claims.tripleIdentity) identity++;
    if (g.claims.pairsFixThird) pairClaims++;
    if (g.claims.quadrilateral) quads++;
    if (g.claims.intersectionIsCentre) intersections++;
    if (g.claims.exterior) exterior++;
  }
  check(`${equilateral}/${usable} non-degenerate triangles have an equilateral centre triangle`,
    equilateral === usable && usable >= 180);
  check(`${angles60}/${usable} centre triangles have all three angles exactly 60°`,
    angles60 === usable);
  check(`${cornerMaps}/${usable} triangles: rotations about C′, A′, B′ carry A→B, B→C, C→A`,
    cornerMaps === usable);
  check(`${identity}/${usable} triangles: A′ → B′ → C′ (and its cyclic shifts) is the identity`,
    identity === usable);
  check(`${pairClaims}/${usable} triangles: two turns are 240° about the third centre`,
    pairClaims === usable);
  check(`${quads}/${usable} triangles: C′ about A′ and then B′ returns to C′, with 120° apexes`,
    quads === usable);
  check(`${intersections}/${usable} triangles: 60° lines through A′, B′ meet at C′`,
    intersections === usable);
  check("the quadrilateral's isosceles triangles have 30° base angles and 60° at C′", (() => {
    const g = C.geometry(startFrom(INITIAL));
    const a1 = g.centreAngles[0];
    const base1 = C.angle(g.centres[0], g.centres[1], g.pPrime);
    const base2 = C.angle(g.pPrime, g.centres[2], g.centres[0]);
    return close(a1, 60, 1e-7) && close(base1, 30, 1e-7) && close(base2, 30, 1e-7);
  })());
  check("the page's claim fixes B itself when P is dropped on B", (() => {
    const V = INITIAL;
    let s = startFrom(V, V[1]);
    for (const i of [1, 2, 0]) s = C.addRotation(s, i);
    const g = C.geometry(s);
    return closeP(g.current, V[1], 1e-8) && /B stays put/.test(C.describe(s));
  })());
  check("a fourth point away from B still returns after the three turns", (() => {
    let s = startFrom(INITIAL, P(319, 219));
    for (const i of [1, 2, 0]) s = C.addRotation(s, i);
    return closeP(C.geometry(s).current, P(319, 219), 1e-8);
  })());
  check("reversed orders are not the identity; the page only claims the cyclic order", (() => {
    const V = INITIAL;
    let s = startFrom(V, P(319, 219));
    for (const i of [0, 2, 1]) s = C.addRotation(s, i);
    return !closeP(C.geometry(s).current, P(319, 219), 1e-8);
  })());
  check("reversed pairs do not fix the third centre", (() => {
    const g = C.geometry(startFrom(INITIAL));
    /* [0,1] fixes C2; the reversed [1,0] does not. */
    return closeP(appRotate(g.centres[0], appRotate(g.centres[1], g.centres[2], R120, 1), R120, 1),
      g.centres[2], 1e-8) === false;
  })());
  check("the page's 'exterior' wording depends on the corner order, but Napoleon's theorem does not", (() => {
    const g = C.geometry(startFrom(REVERSED));
    return !g.claims.exterior && g.claims.napoleonEquilateral && g.claims.tripleIdentity;
  })());
  check("a degenerate triangle is handled without throwing", (() => {
    const g = C.geometry(startFrom([P(100, 100), P(100, 100), P(200, 100)]));
    return g !== null && g.apexes.length === 3 && Number.isFinite(g.sides[0]);
  })());
  check("the status counts turns and names their centres in stack order", (() => {
    let s = startFrom(INITIAL);
    check("no turns says so", /No turns yet/.test(C.describe(s)));
    s = C.addRotation(s, 1);
    s = C.addRotation(s, 2);
    return /A′ → B′/.test(C.describe(s)) && /240°/.test(C.describe(s)) && /C′ stays fixed/.test(C.describe(s));
  })());
  check("the three-turn status describes the full turn", (() => {
    let s = startFrom(INITIAL);
    for (const i of [2, 0, 1]) s = C.addRotation(s, i);
    return /B′ → C′ → A′/.test(C.describe(s)) && /full turn/.test(C.describe(s));
  })());
  check("Pop changes the status back to two turns", (() => {
    let s = startFrom(INITIAL);
    for (const i of [1, 2, 0]) s = C.addRotation(s, i);
    s = C.pop(s);
    return /A′ → B′/.test(C.describe(s)) && /240°/.test(C.describe(s));
  })());
  check("the initial exterior apexes are opposite the third corner", (() => {
    const g = C.geometry(startFrom(INITIAL));
    return [0, 1, 2].every((i) => C.cross(g.vertices[i], g.vertices[(i + 1) % 3], g.vertices[(i + 2) % 3]) *
      C.cross(g.vertices[i], g.vertices[(i + 1) % 3], g.apexes[i]) < 0);
  })());
}

done("napoleon-by-transformation");
