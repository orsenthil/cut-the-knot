#!/usr/bin/env node
"use strict";

/*
 * Logic test for quad-tessellation/quad-tessellation-core.js.
 *
 *   node porting/check-quad-tessellation.mjs
 *
 * 1. A second, literal transcription of QuadTessellationCanvas.init(), Copy(),
 *    CopyAndRotate(), Clear(), its drag clamping and the panel's buttons,
 *    compared move-for-move with the core over hundreds of random sequences.
 * 2. Every claim on the cut-the-knot page, checked on squares, rectangles,
 *    parallelograms, trapezoids, non-convex quadrilaterals and thousands of
 *    random simple quadrilaterals: the 360-degree angle sum, the snug pair,
 *    the parallel-equal hexagon, the strip lattice, the concurrent medians,
 *    the Varignon parallelograms and the four-copy tile of fourfold area.
 * 3. All the buttons and their ranges, including illegal moves and edges.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("quad-tessellation/quad-tessellation-core.js", "QuadTessellationCore");

const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const len = (v) => Math.hypot(v.x, v.y);
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = 1e-7) =>
  near(p.x, q.x, tol) && near(p.y, q.y, tol);
const nearPoints = (a, b, tol = 1e-7) =>
  a.length === b.length && a.every((p, i) => nearPoint(p, b[i], tol));
const nearNums = (a, b, tol = 1e-7) =>
  a.length === b.length && a.every((x, i) => near(x, b[i], tol));
const parallelEqual = (p, q, r, s) =>
  near(cross(sub(q, p), sub(s, r)), 0, 1e-6) &&
  near(len(sub(q, p)), len(sub(s, r)), 1e-6);

/* ------------------------------------------------- 1. the applet's own code */

/*
 * QuadTessellationCanvas.init(), transcribed from the bytecode. The canvas
 * uses getSize().width/height, s = width/8, A = (cx-s,cy+20),
 * B = (cx+s,cy+20), C = (cx+s*cos(60), cy-s*sin(60)-10),
 * D = Reflect(B, Midpoint(A,B,C)) with Midpoint = (a+b+c)/3.
 */
function appletStart(width, height) {
  const cx = width / 2, cy = height / 2, s = width / 8;
  const A = { x: cx - s, y: cy + 20 };
  const B = { x: cx + s, y: cy + 20 };
  const C = {
    x: cx + s * Math.cos(1.0471975511965976),
    y: cy - s * Math.sin(1.0471975511965976) - 20 / 2,
  };
  const M = {
    x: (A.x + B.x + C.x) / 3,
    y: (A.y + B.y + C.y) / 3,
  };
  const D = { x: 2 * M.x - B.x, y: 2 * M.y - B.y };
  return {
    width: width,
    height: height,
    quads: [{ id: 0, v: [A, B, C, D], upright: 0 }],
    nextId: 1,
    selected: 0,
    showAngles: false,
    showMedians: false,
    showFour: false,
    showDrags: true,
    moves: 0,
    explored: false,
  };
}

/* Quad.Copy() / Quad.CopyAndRotate() + QuadTessellationCanvas.Copy()/Clear(). */
function appletMove(s, m) {
  if (!m) return null;
  const copy = (q, rotated) => {
    const pivot = mid(q.v[0], q.v[1]);
    return q.v.map((p) => {
      const t = rotated ? { x: 2 * pivot.x - p.x, y: 2 * pivot.y - p.y } : p;
      return { x: t.x + 10, y: t.y + 10 };
    });
  };
  const next = { ...s, quads: s.quads.map((q) => ({ ...q, v: q.v.map((p) => ({ ...p })) })) };
  const finish = () => ({ ...next, moves: s.moves + 1, explored: true });
  switch (m.type) {
    case "point": {
      const i = C.HANDLES.indexOf(m.name);
      if (i < 0 || !Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
      const x = Math.min(next.width - C.EDGE, Math.max(C.EDGE, m.point.x));
      const y = Math.min(next.height - C.EDGE, Math.max(C.EDGE, m.point.y));
      next.quads = [next.quads[0]];
      next.quads[0].v[i] = { x: x, y: y };
      next.selected = 0;
      next.showDrags = true;
      return finish();
    }
    case "quad": {
      const q = next.quads.find((x) => x.id === m.id);
      if (!q || !Number.isFinite(m.dx) || !Number.isFinite(m.dy)) return null;
      q.v = q.v.map((p) => ({ x: p.x + m.dx, y: p.y + m.dy }));
      next.selected = q.id;
      return finish();
    }
    case "copy":
    case "rotate": {
      if (!next.quads.length) return null;
      const base = next.quads[0]; // elementAt(0), never LastQuad
      next.quads.push({
        id: next.nextId,
        v: copy(base, m.type === "rotate"),
        upright: m.type === "rotate" ? 1 - base.upright : base.upright,
      });
      next.nextId++;
      next.selected = next.nextId - 1;
      next.showDrags = false;
      return finish();
    }
    case "clear":
      if (!next.quads.length) return null;
      next.quads = [next.quads[0]];
      next.selected = 0;
      next.showDrags = true;
      return finish();
    case "toggle": {
      if (!C.TOGGLES.includes(m.name)) return null;
      const key = { angles: "showAngles", medians: "showMedians", four: "showFour" }[m.name];
      next[key] = !next[key];
      return finish();
    }
    case "reset":
      return {
        ...appletStart(s.width, s.height),
        showAngles: s.showAngles, showMedians: s.showMedians, showFour: s.showFour,
        moves: s.moves + 1, explored: true,
      };
    default:
      return null;
  }
}

const equalState = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* -------------------------------------------------------------- test shapes */

const square = [
  { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 },
];
const rectangle = [
  { x: 0, y: 0 }, { x: 12, y: 0 }, { x: 12, y: 5 }, { x: 0, y: 5 },
];
const parallelogram = [
  { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 13, y: 6 }, { x: 3, y: 6 },
];
const trapezoid = [
  { x: 0, y: 0 }, { x: 12, y: 0 }, { x: 9, y: 5 }, { x: 3, y: 5 },
];
const concave = [
  { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 8, y: 8 }, { x: 3, y: 2 },
];
const SHAPES = { square, rectangle, parallelogram, trapezoid, concave };

const rand = rng(7209);
/** A random strictly simple quadrilateral, convex or concave, with jitter. */
function randomQuad(convex) {
  const ox = -20 + rand() * 40, oy = -20 + rand() * 40;
  const sx = 2 + rand() * 18, sy = 2 + rand() * 18;
  const rot = rand() * Math.PI * 2;
  let local;
  if (convex) {
    const ts = [0, 1, 2, 3].map(() => rand() * 2 * Math.PI).sort((a, b) => a - b);
    local = ts.map((t) => ({ x: Math.cos(t), y: Math.sin(t) }));
  } else {
    local = [
      { x: 0, y: 0 }, { x: 1, y: 0 },
      { x: 0.55 + rand() * 0.4, y: 0.6 + rand() * 0.4 },
      { x: 0.15 + rand() * 0.25, y: 0.1 + rand() * 0.3 },
    ];
  }
  const co = Math.cos(rot), si = Math.sin(rot);
  return local.map((p) => ({
    x: ox + sx * (co * p.x - si * p.y),
    y: oy + sy * (si * p.x + co * p.y),
  }));
}
const QUADS = Object.values(SHAPES).concat(
  Array.from({ length: 220 }, (_, i) => randomQuad(i % 2 === 0)));

/** Counting coverage of a lattice of translated tiles: must be exactly one. */
function latticeCovers(tile, steps, base, samples = 13, reach = 5) {
  const shift = { x: 0.037 * base + 0.29, y: 0.041 * base + 0.17 };
  for (let a = -samples; a <= samples; a++) {
    for (let b = -samples; b <= samples; b++) {
      const p = { x: a * 0.73 + shift.x, y: b * 0.71 + shift.y };
      let hits = 0;
      for (let i = -reach; i <= reach; i++) {
        for (let j = -reach; j <= reach; j++) {
          const t = add(mul(steps[0], i), mul(steps[1], j));
          const q = add(p, t);
          if (tile.some((poly) => C.pointInPolygon(q, poly))) hits++;
        }
      }
      if (hits !== 1) return { ok: false, p: p, hits: hits };
    }
  }
  return { ok: true };
}

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start({});
  equal("the applet is 600 by 550 and opens with one quadrilateral",
    [s.width, s.height, s.quads.length, s.quads[0].id],
    [600, 550, 1, 0]);
  check("a fresh picture has no result yet", C.result(s) === null && s.moves === 0);
  check("the four corner handles and the panel's buttons are all legal moves",
    C.legalMoves(s).some((m) => m.type === "point" && m.name === "D") &&
    ["copy", "rotate", "clear", "reset"].every((t) => C.legalMoves(s).some((m) => m.type === t)) &&
    C.TOGGLES.every((n) => C.legalMoves(s).some((m) => m.type === "toggle" && m.name === n)));
  check("unknown handles, toggles and moves are refused",
    C.move(s, { type: "point", name: "E", point: { x: 1, y: 1 } }) === null &&
    C.move(s, { type: "toggle", name: "hidden" }) === null &&
    C.move(s, { type: "nonsense" }) === null && C.move(s, null) === null);
  const copied = C.move(s, { type: "copy" });
  check("Copy shifts every vertex by (10,10) and hides the drags",
    copied && copied.quads.length === 2 &&
    nearPoints(copied.quads[1].v, s.quads[0].v.map((p) => add(p, { x: 10, y: 10 }))) &&
    copied.quads[1].upright === 0 && copied.showDrags === false &&
    copied.quads[1].id === 1 && copied.selected === 1);
  const rotated = C.move(s, { type: "rotate" });
  const pivot = mid(s.quads[0].v[0], s.quads[0].v[1]);
  check("Copy and rotate is a half-turn about the midpoint of the first side",
    rotated && rotated.quads.length === 2 && rotated.quads[1].upright === 1 &&
    nearPoints(rotated.quads[1].v, s.quads[0].v.map((p) =>
      add({ x: 2 * pivot.x - p.x, y: 2 * pivot.y - p.y }, { x: 10, y: 10 }))));
  check("both copy buttons keep the quadrilateral congruent",
    nearNums(C.sideLengths(copied.quads[1].v).slice().sort((a, b) => a - b),
      C.sideLengths(s.quads[0].v).slice().sort((a, b) => a - b)) &&
    nearNums(C.sideLengths(rotated.quads[1].v).slice().sort((a, b) => a - b),
      C.sideLengths(s.quads[0].v).slice().sort((a, b) => a - b), 1e-9));
  const twice = C.move(rotated, { type: "rotate" });
  check("the buttons always copy the first quad, so two straight rotations agree",
    twice.quads.length === 3 && twice.quads[1].upright === 1 &&
    twice.quads[2].upright === 1 && twice.nextId === 3 &&
    nearPoints(twice.quads[1].v, twice.quads[2].v));
  const cleared = C.move(twice, { type: "clear" });
  check("Clear removes the copies but keeps the original and its handles",
    cleared.quads.length === 1 && cleared.quads[0].id === 0 &&
    cleared.showDrags === true && cleared.selected === 0 &&
    nearPoints(cleared.quads[0].v, s.quads[0].v));
  const moved = C.move(twice, { type: "point", name: "C", point: { x: 123, y: 45 } });
  check("dragging a corner clears the copies and moves just that corner",
    moved.quads.length === 1 && nearPoint(moved.quads[0].v[2], { x: 123, y: 45 }) &&
    nearPoint(moved.quads[0].v[3], s.quads[0].v[3]) && moved.showDrags === true);
  const outside = C.move(s, { type: "point", name: "A", point: { x: -999, y: 9999 } });
  check("a drag outside the canvas is clamped to the canvas edge",
    nearPoint(outside.quads[0].v[0], { x: C.EDGE, y: C.HEIGHT - C.EDGE }));
  const draggedCopy = C.move(copied, { type: "quad", id: 1, dx: 30, dy: -12 });
  check("dragging a copy moves only that copy",
    draggedCopy.quads.length === 2 &&
    nearPoints(draggedCopy.quads[0].v, copied.quads[0].v) &&
    nearPoints(draggedCopy.quads[1].v, copied.quads[1].v.map((p) => add(p, { x: 30, y: -12 }))));
  check("a drag of a missing copy is refused",
    C.move(copied, { type: "quad", id: 99, dx: 1, dy: 1 }) === null &&
    C.move(copied, { type: "quad", id: 1, dx: NaN, dy: 0 }) === null);
  const toggled = C.move(copied, { type: "toggle", name: "angles" });
  check("Show angles and Show medians are independent checkboxes",
    toggled.showAngles === true && toggled.showMedians === false &&
    C.move(toggled, { type: "toggle", name: "angles" }).showAngles === false &&
    C.move(toggled, { type: "toggle", name: "medians" }).showMedians === true);
  check("all controls mark the picture explored",
    ["copy", "rotate", "clear", "toggle", "reset"].every((t) =>
      C.result(C.move(s, { type: t, name: t === "toggle" ? "four" : undefined })) === "done"));
  const reset = C.move(toggled, { type: "reset" });
  check("Reset rebuilds the original quadrilateral and drops the copies",
    reset.quads.length === 1 && reset.showAngles === toggled.showAngles &&
    reset.explored === true && nearPoints(reset.quads[0].v, s.quads[0].v));
}

/* ----------------------------- 2. the exact applet, over the whole option range */

{
  let cases = 0;
  for (const width of [80, 200, 400, 600, 601, 900, 1200]) {
    for (const height of [60, 250, 550, 800]) {
      const a = C.start({ width: width, height: height });
      const b = appletStart(width, height);
      check(`opening vertices match the bytecode at ${width}x${height}`, equalState(a, b));
    }
  }
  const actions = [
    { type: "copy" }, { type: "rotate" }, { type: "rotate" }, { type: "clear" },
    { type: "toggle", name: "angles" }, { type: "toggle", name: "medians" },
    { type: "toggle", name: "four" }, { type: "reset" },
    { type: "point", name: "A", point: { x: 12.5, y: 33.25 } },
    { type: "point", name: "B", point: { x: 999, y: -9 } },
    { type: "point", name: "C", point: { x: 200, y: 400 } },
    { type: "point", name: "D", point: { x: -1, y: 700 } },
  ];
  for (let trial = 0; trial < 240; trial++) {
    let a = C.start({ width: 300 + Math.floor(rand() * 900), height: 200 + Math.floor(rand() * 700) });
    let b = appletStart(a.width, a.height);
    const steps = 1 + Math.floor(rand() * 22);
    for (let k = 0; k < steps; k++) {
      const action = actions[Math.floor(rand() * actions.length)];
      const movable = action.type === "quad" ? { ...action, id: b.quads[Math.floor(rand() * b.quads.length)].id } : action;
      a = C.move(a, movable);
      b = appletMove(b, movable);
      if (!equalState(a, b)) break;
      cases++;
    }
    check(`random applet sequence ${trial} agrees with the core`, equalState(a, b));
  }
  check("the second transcription was compared over hundreds of moves", cases > 2000);
}

/* ----------------------------------------- 3. the page's claims, exhaustively */

{
  for (const [name, v] of Object.entries(SHAPES)) {
    check(`${name}: its four interior angles add to 360 degrees`,
      near(C.angleSum(v), 2 * Math.PI, 1e-9));
  }
  let convexChecked = 0, concaveChecked = 0;
  for (const v of QUADS) {
    const concave = C.signedArea(v) < 0 || C.angles(v).some((a) => a > Math.PI + 1e-8);
    if (concave) concaveChecked++; else convexChecked++;
    check("every random simple quadrilateral has a 360-degree angle sum",
      near(C.angleSum(v), 2 * Math.PI, 1e-8), `sum ${C.angleSum(v)}`);
  }
  check("the set includes both convex and non-convex quadrilaterals",
    convexChecked > 100 && concaveChecked > 20);

  /* A parallelogram cut by a diagonal: two equal triangles; a half-turn
     reunites them into the same parallelogram. */
  for (const v of [square, rectangle, parallelogram]) {
    const t1 = [v[0], v[1], v[2]], t2 = [v[2], v[3], v[0]];
    const sides = (t) => [len(sub(t[1], t[0])), len(sub(t[2], t[1])), len(sub(t[0], t[2]))].sort((a, b) => a - b);
    check("a diagonal cuts a parallelogram into two equal triangles",
      nearNums(sides(t1), sides(t2)) && near(C.area(t1) + C.area(t2), C.area(v)));
    const pivot = mid(v[0], v[2]);
    const other = t2.map((p) => ({ x: 2 * pivot.x - p.x, y: 2 * pivot.y - p.y }));
    check("two triangles after a half-turn make the parallelogram back",
      nearPoints(other, [v[0], v[1], v[2]]));
  }

  for (const v of QUADS) {
    const hex = C.pairHexagon(v);
    check("a quad and its half-turn copy fit snugly: a hexagon of opposite parallel equal sides",
      parallelEqual(hex[0], hex[1], hex[3], hex[4]) &&
      parallelEqual(hex[1], hex[2], hex[4], hex[5]) &&
      parallelEqual(hex[2], hex[3], hex[5], hex[0]));
    check("the pair has twice the area and its centre is the midpoint of the shared side",
      near(C.area(hex), 2 * C.area(v), 1e-6) &&
      nearPoint(mid(hex[0], hex[3]), mid(v[0], v[1])));
    const steps = C.pairLattice(v);
    check("the strip's lattice cell has exactly twice the quadrilateral's area",
      near(Math.abs(cross(steps[0], steps[1])), 2 * C.area(v), 1e-6));
  }
  const stripCover = latticeCovers([C.pairHexagon(parallelogram)], C.pairLattice(parallelogram), 200);
  check("the paired strips tile a region with no gaps and no overlaps", stripCover.ok,
    JSON.stringify(stripCover));

  for (const v of QUADS) {
    const g = C.medianCentre(v);
    check("the three bimedians meet at the barycentre and are bisected there",
      C.bimedians(v).every((s) =>
        nearPoint(mid(s.a, s.b), g, 1e-6) &&
        near(cross(sub(g, s.a), sub(s.b, s.a)), 0, 1e-6)));
    const varP = C.varignon(v);
    check("the four side midpoints form a Varignon parallelogram of half the area",
      parallelEqual(varP[0], varP[1], varP[2], varP[3]) &&
      parallelEqual(varP[1], varP[2], varP[3], varP[0]) &&
      near(C.area(varP), C.area(v) / 2, 1e-6));
    const cluster = C.fourCluster(v);
    check("four copies around one vertex use the four angles at that vertex",
      near(C.angleSum(cluster[0]), 2 * Math.PI, 1e-8) &&
      cluster.length === 4 &&
      cluster.every((q) => q.some((p) => nearPoint(p, v[0], 1e-6))));
    check("each four-copy tile is congruent to the original",
      cluster.every((q) => nearNums(
        C.sideLengths(q).slice().sort((a, b) => a - b),
        C.sideLengths(v).slice().sort((a, b) => a - b), 1e-6)));
    const steps = C.fourLattice(v);
    check("the four-copy grid cell has four times the quadrilateral's area",
      near(Math.abs(cross(steps[0], steps[1])), 4 * C.area(v), 1e-5));
  }
  for (const [name, v] of Object.entries(SHAPES)) {
    const cover = latticeCovers(C.fourCluster(v), C.fourLattice(v), 200 + name.length);
    check(`${name}: four copies tile the plane exactly once under that grid`, cover.ok,
      JSON.stringify(cover));
  }
  let bad = 0;
  for (let i = 0; i < 16; i++) {
    const cover = latticeCovers(C.fourCluster(QUADS[i]), C.fourLattice(QUADS[i]), 150 + i, 5, 9);
    if (!cover.ok) bad++;
  }
  check("random quadrilaterals, including non-convex ones, tile by fours", bad === 0);
}

/* -------------------------------------------------- 4. rendering data / edges */

{
  const s = C.start({});
  const far = C.move(s, { type: "point", name: "A", point: { x: 1e9, y: 1e9 } });
  check("a non-finite drag is refused, while a far one clamps",
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: null, y: 3 } }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: 1, y: null } }) === null &&
    nearPoint(far.quads[0].v[0], { x: C.WIDTH - C.EDGE, y: C.HEIGHT - C.EDGE }));
  const stack = [0, 1, 2, 3].reduce((st) => C.move(st, { type: "copy" }), s);
  const g = C.compute(stack);
  check("compute mirrors every quad and derives the original's guides",
    g.quads.length === 5 && g.quads.every((q) => q.angles.length === 4 && q.medians.length === 2) &&
    g.original.bimedians.length === 3 && g.original.varignon.length === 4 &&
    g.original.fourCluster.length === 4 && g.original.hexagon.length === 6);
  const top = stack.quads[stack.quads.length - 1].v;
  const insideTop = {
    x: top.reduce((a, p) => a + p.x, 0) / 4,
    y: top.reduce((a, p) => a + p.y, 0) / 4,
  };
  check("the pointer finds the topmost polygon",
    C.hitQuad(stack, insideTop) === stack.quads.length - 1 &&
    C.hitQuad(stack, { x: 1e6, y: 1e6 }) === null);
  check("empty and degenerate inputs do not throw",
    C.area([]) === 0 && C.angles([]).length === 0 && C.pointInPolygon({ x: 0, y: 0 }, []) === false);
}

done("quad-tessellation");
