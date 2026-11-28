#!/usr/bin/env node
"use strict";

/*
 * Logic test for napoleon/napoleon-core.js.
 *
 *   node porting/check-napoleon.mjs
 *
 * 1. The applet's own arithmetic transcribed a second time straight from the
 *    byte code (int apexes, int centres, GetSide, Inside and the two -20..19
 *    lattice loops), compared with the core on 720 configurations including
 *    negative and clamped corners.
 * 2. The page's claims checked exactly on 720 non-degenerate triangles: the
 *    two translations have equal length and meet at 60 degrees; centres of
 *    one colour make a hexagonal lattice; the other centres are centroids of
 *    its lattice triangles; all centres sit on the lattice v0/3, v1/3; the
 *    Napoleon centre triangle is equilateral; the fine cell has 1/9 the area.
 * 3. Edge cases: coincident corners, tiny triangles, clamping and options.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("napoleon/napoleon-core.js", "NapoleonCore");
const SIN = Math.sqrt(3) / 2, COS = 0.5, W = 300, H = 300;
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const eqPoint = (a, b, tol = 1e-7) => near(a.x, b.x, tol) && near(a.y, b.y, tol);
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
const len = (a) => Math.hypot(a.x, a.y);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("the applet's starting corners are (170,180), (130,180), (170,120)", s.points, [
    { x: 170, y: 180 }, { x: 130, y: 180 }, { x: 170, y: 120 },
  ]);
  equal("all three triangle colours start visible", s.showTriangles, [true, true, true]);
  equal("no black lattice starts visible", s.showLattice, [false, false, false]);
  check("the green Napoleon links start hidden", s.showNapoleons === false);
  check("a fresh diagram is unexplored", s.explored === false);
  const g = C.geometry(s);
  check("the start has all three lattice sides", g.sides.every((v) => v > 0));
  check("the start draws a handful of tiles, not the whole 40x40 loop", g.tiles.length > 0 && g.tiles.length < 100);
  check("the status names the centre triangle", /equal, as the tessellation predicts/.test(C.describe(s, g)));
  check("Track gets a plain position with board units", C.position(s, g).A.x === 170 && C.position(s, g).centres.length === 3);
}

/* ------------------------------------- 2. a second transcription of the code */

/* MovingTriangle1/MovingTriangle1.GetSide and RegularTriangle's constructor,
 * centre and GetCenter, as literally as javap -c prints them. */
const ref = {
  getSide(p, q) {
    return Math.round(Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)));
  },
  apex(p, q) {
    const dx = q.x - p.x, dy = q.y - p.y;
    return {
      x: Math.trunc(p.x + COS * dx + SIN * dy),
      y: Math.trunc(p.y - SIN * dx + COS * dy),
    };
  },
  centre(t) {
    return {
      x: Math.trunc((t[0].x + t[1].x + t[2].x) / 3),
      y: Math.trunc((t[0].y + t[1].y + t[2].y) / 3),
    };
  },
  inside(x, y, w) {
    if (x < -w || y < -w) return false;
    if (x + w > W || y + w > H) return false;
    return true;
  },
  geometry(points) {
    const t0 = [points[0], points[1], this.apex(points[0], points[1])];
    const t1 = [points[1], points[2], this.apex(points[1], points[2])];
    const t2 = [points[2], points[0], this.apex(points[2], points[0])];
    const v0 = { x: points[1].x - t2[2].x, y: points[1].y - t2[2].y };
    const v1 = { x: t1[2].x - points[0].x, y: t1[2].y - points[0].y };
    let leftX = points[0].x, topY = points[0].y;
    for (let k = 1; k < 3; k++) {
      if (points[k].x <= leftX) leftX = points[k].x;
      if (points[k].y <= topY) topY = points[k].y;
    }
    const longest = Math.max(
      this.getSide(points[0], points[1]),
      this.getSide(points[1], points[2]),
      this.getSide(points[2], points[0]),
    );
    const w = 2 * longest;
    const tiles = [];
    for (let i = -20; i < 20; i++) {
      for (let j = -20; j < 20; j++) {
        const x = v0.x * i + v1.x * j, y = v0.y * i + v1.y * j;
        if (this.inside(x + leftX, y + topY, w)) tiles.push({ i, j, dx: x, dy: y });
      }
    }
    return { tips: [t0[2], t1[2], t2[2]], centres: [this.centre(t0), this.centre(t1), this.centre(t2)], v0, v1, tiles, longest, leftX, topY, w };
  },
};

const rand = rng(20261128);
const configs = [C.start({}).points];
for (let n = 0; n < 719; n++) {
  const pts = Array.from({ length: 3 }, () => ({
    x: Math.floor(rand() * 801) - 250,
    y: Math.floor(rand() * 801) - 250,
  }));
  configs.push(pts);
}
let tipMismatch = 0, centreMismatch = 0, vectorMismatch = 0, tileMismatch = 0, boundsMismatch = 0;
for (const points of configs) {
  const state = C.start({ points });
  const g = C.geometry(state);
  const r = ref.geometry(points);
  for (let k = 0; k < 3; k++) {
    if (JSON.stringify(g.tris[k].tip) !== JSON.stringify(r.tips[k])) tipMismatch++;
    if (JSON.stringify(g.centresInt[k]) !== JSON.stringify(r.centres[k])) centreMismatch++;
  }
  if (JSON.stringify(g.vectors) !== JSON.stringify({ v0: r.v0, v1: r.v1 })) vectorMismatch++;
  if (JSON.stringify(g.tiles) !== JSON.stringify(r.tiles)) tileMismatch++;
  if (g.longest !== r.longest || g.leftX !== r.leftX || g.topY !== r.topY || g.box !== r.w) boundsMismatch++;
}
check("720 configs: every integer apex matches the RegularTriangle byte code", tipMismatch === 0, `${tipMismatch} differences`);
check("720 configs: every whole-pixel centre matches GetCenter", centreMismatch === 0, `${centreMismatch} differences`);
check("720 configs: both lattice vectors match NapoleonCanvas.init", vectorMismatch === 0, `${vectorMismatch} differences`);
check("720 configs: the clipped -20..19 tile loop matches the applet", tileMismatch === 0, `${tileMismatch} differences`);
check("720 configs: GetSide, LeftX and BottomY match", boundsMismatch === 0, `${boundsMismatch} differences`);

/* ------------------------------------------- 3. every claim from the page */

/* The page's own words: the centres of one colour form a hexagonal lattice,
 * the other centres lie at the centres of its lattice triangles, and all
 * centres lie on a finer lattice whose lines are the green ones. */
const exactApex = (p, q) => {
  const dx = q.x - p.x, dy = q.y - p.y;
  return { x: p.x + COS * dx + SIN * dy, y: p.y - SIN * dx + COS * dy };
};
const rot60 = (a) => ({ x: COS * a.x - SIN * a.y, y: SIN * a.x + COS * a.y });
const cross = (a, b) => a.x * b.y - a.y * b.x;
const coeff = (v, a, b) => {
  const d = cross(a, b);
  return { s: cross(v, b) / d, t: cross(a, v) / d };
};

const claimConfigs = [];
for (let n = 0; n < 720; n++) {
  const pts = Array.from({ length: 3 }, () => ({
    x: Math.floor(rand() * 900) + 10,
    y: Math.floor(rand() * 900) + 10,
  }));
  const area = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
  if (Math.abs(area) > 500) claimConfigs.push(pts);
}
let hexagonal = 0, equilateral = 0, thirds = 0, centroids = 0, fineArea = 0, rounding = 0, latticeRepeat = 0;
const maxThirdError = { value: 0 }, maxSideError = { value: 0 }, maxPixelError = { value: 0 };
for (const points of claimConfigs) {
  const g = C.geometry(C.start({ points }));
  const [a, b, c] = points;
  const tipAB = exactApex(a, b), tipBC = exactApex(b, c), tipCA = exactApex(c, a);
  const V0 = sub(b, tipCA), V1 = sub(tipBC, a);
  const G = [
    { x: (a.x + b.x + tipAB.x) / 3, y: (a.y + b.y + tipAB.y) / 3 },
    { x: (b.x + c.x + tipBC.x) / 3, y: (b.y + c.y + tipBC.y) / 3 },
    { x: (c.x + a.x + tipCA.x) / 3, y: (c.y + a.y + tipCA.y) / 3 },
  ];

  /* "centres of a single colour form a hexagonal lattice": equal spacings at 60°. */
  const scale = Math.max(1, len(V0));
  if (near(len(V0), len(V1), 1e-8 * scale) && near(cross(V0, V1), len(V0) * len(V1) * SIN, 1e-7 * scale * scale)) hexagonal++;

  /* The three centre dots are an equilateral triangle (Napoleon's theorem). */
  const sides = [len(sub(G[0], G[1])), len(sub(G[1], G[2])), len(sub(G[2], G[0]))];
  const spread = Math.max(...sides) - Math.min(...sides);
  maxSideError.value = Math.max(maxSideError.value, spread);
  if (spread < 1e-8 * scale) equilateral++;

  /* G1, G2 are nodes of the fine lattice: coefficients (-1,2)/3 and (-2,1)/3. */
  const q1 = coeff(sub(G[1], G[0]), V0, V1);
  const q2 = coeff(sub(G[2], G[0]), V0, V1);
  const err = Math.max(
    Math.abs(q1.s + 1 / 3), Math.abs(q1.t - 2 / 3),
    Math.abs(q2.s + 2 / 3), Math.abs(q2.t - 1 / 3),
  );
  maxThirdError.value = Math.max(maxThirdError.value, err);
  if (err < 1e-8) thirds++;

  /* ...and specifically the centroids of two lattice triangles of colour 0. */
  const cell1 = {
    x: (G[0].x + (G[0].x + V1.x) + (G[0].x + V1.x - V0.x)) / 3,
    y: (G[0].y + (G[0].y + V1.y) + (G[0].y + V1.y - V0.y)) / 3,
  };
  const cell2 = {
    x: (G[0].x + (G[0].x - V0.x) + (G[0].x - V0.x + V1.x)) / 3,
    y: (G[0].y + (G[0].y - V0.y) + (G[0].y - V0.y + V1.y)) / 3,
  };
  if (eqPoint(cell1, G[1], 1e-7 * scale) && eqPoint(cell2, G[2], 1e-7 * scale)) centroids++;

  /* The fine lattice cell is a ninth of the black lattice cell. */
  if (near(Math.abs(cross(mul(V0, 1 / 3), mul(V1, 1 / 3))), Math.abs(cross(V0, V1)) / 9, 1e-7 * scale * scale)) fineArea++;

  /* The port's exact centres agree with the claim, and the applet's whole-pixel
   * centres are within a pixel of them (a drawing rounding, not a different claim). */
  if (G.every((p, k) => eqPoint(p, g.centres[k], 1e-8))) latticeRepeat++;
  const pixelErr = Math.max(...G.map((p, k) => Math.hypot(p.x - g.centresInt[k].x, p.y - g.centresInt[k].y)));
  maxPixelError.value = Math.max(maxPixelError.value, pixelErr);
  // The tip is truncated first (up to 1px) and its average is truncated again:
  // the distance between the drawn dot and the exact centre can reach ~1.9px.
  if (pixelErr < 2) rounding++;
}
check(`${claimConfigs.length} triangles: the two translations are equal and 60 degrees apart`, hexagonal === claimConfigs.length, `${hexagonal}/${claimConfigs.length}`);
check(`${claimConfigs.length} triangles: centre dots form an equilateral triangle`, equilateral === claimConfigs.length, `${equilateral}/${claimConfigs.length}, worst side spread ${maxSideError.value.toExponential(2)}`);
check(`${claimConfigs.length} triangles: other centres sit at (-1,2)/3 and (-2,1)/3 nodes`, thirds === claimConfigs.length, `${thirds}/${claimConfigs.length}, worst error ${maxThirdError.value.toExponential(2)}`);
check(`${claimConfigs.length} triangles: the other centres are lattice-triangle centroids`, centroids === claimConfigs.length, `${centroids}/${claimConfigs.length}`);
check(`${claimConfigs.length} triangles: the green cell has a ninth of the black cell's area`, fineArea === claimConfigs.length, `${fineArea}/${claimConfigs.length}`);
check(`${claimConfigs.length} triangles: the port draws the exact centres`, latticeRepeat === claimConfigs.length, `${latticeRepeat}/${claimConfigs.length}`);
check(`${claimConfigs.length} triangles: the applet's pixel centres stay within two pixels of the exact ones`, rounding === claimConfigs.length, `${rounding}/${claimConfigs.length}, worst ${maxPixelError.value.toFixed(3)}px`);

/* ------------------------------------------------- 4. options and edges */

{
  let s = C.start({});
  s = C.setFlag(s, "tri1", false);
  s = C.setFlag(s, "lat2", true);
  s = C.setFlag(s, "nap", true);
  equal("the three checkboxes can be switched independently", [s.showTriangles, s.showLattice, s.showNapoleons], [
    [true, false, true], [false, false, true], true,
  ]);
  s = C.setFlag(s, "tri1", true);
  s = C.setFlag(s, "lat2", false);
  s = C.setFlag(s, "nap", false);
  equal("every checkbox switches back", [s.showTriangles, s.showLattice, s.showNapoleons], [
    [true, true, true], [false, false, false], false,
  ]);
  check("switching a box marks the diagram explored", s.explored === true);
  const moved = C.movePoint(s, "B", -50, 9999);
  equal("a dragged corner is clamped to the board", moved.points[1], { x: 2, y: 298 });
  equal("a fractional pointer position is truncated like the applet's int Point", C.movePoint(s, "A", 10.9, 20.7).points[0], { x: 10, y: 20 });
  check("an unknown corner is refused", C.movePoint(s, "D", 10, 10) === null);
  check("a non-finite drag is refused", C.movePoint(s, "A", NaN, 10) === null);
  check("the original position is untouched by a move", s.points[1].x === 130);
  const r = C.reset(moved);
  equal("Reset restores the triangle", r.points, C.start({}).points);
  check("Reset keeps the player's boxes", r.showTriangles[0] === true && r.showLattice[2] === false);
}

{
  const g = C.geometry(C.start({ points: [{ x: 80, y: 80 }, { x: 80, y: 80 }, { x: 80, y: 80 }] }));
  check("three coincident corners make the pattern degenerate", g.degenerate === true);
  equal("no tiles are drawn when the lattice vectors vanish", g.tiles, []);
  const s = C.start({ points: [{ x: 80, y: 80 }, { x: 80, y: 80 }, { x: 80, y: 80 }] });
  check("the status asks for a real triangle", /Move the dots apart/.test(C.describe(s, g)));
  const tiny = C.geometry(C.start({ points: [{ x: 100, y: 100 }, { x: 101, y: 100 }, { x: 100, y: 101 }] }));
  check("a tiny triangle does not flood the SVG", tiny.tiles.length <= C.MAX_TILES);
  const normal = C.geometry(C.start({}));
  check("the normal diagram has the applet's three lattice edges per tile", C.latticeEdges(normal, 1).length === 3 * normal.tiles.length);
  check("the normal diagram has the applet's nine Napoleon links per tile", C.napoleonEdges(normal).length === 9 * normal.tiles.length);
  const first = normal.tiles[0];
  check("the first Napoleon link joins two translated centre dots", eqPoint(
    C.napoleonEdges(normal)[0][0],
    { x: normal.centres[0].x + first.dx, y: normal.centres[0].y + first.dy },
  ));
}

done("napoleon");
