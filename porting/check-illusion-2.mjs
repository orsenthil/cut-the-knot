#!/usr/bin/env node
"use strict";

/*
 * Logic test for illusion-2/illusion-2-core.js.
 *
 *   node porting/check-illusion-2.mjs
 *
 * The applet's own page is gone (.../Geometry/Illusion2 answers 404 and the
 * Wayback Machine has no copy), so there are no page claims to check. What is
 * checked instead is the whole drawing, against a second, literal
 * transcription of Illusion2Canvas.DrawLines, init and update written from
 * javap bytecode:
 *
 *   - every one of the 73 slants (15..87) for both passes;
 *   - every one of the 45 gaps x 40 widths at a fixed slant;
 *   - 3000 random settings of all five options;
 *   - the inner copy's size and position over 40,401 board sizes;
 *   - the properties the maths section states: stripes are parallelograms,
 *     neighbours are Dist apart, the pattern is periodic, the inner copy is
 *     3/5 of the board and centred, "Same direction" removes the crossing.
 */

import { loadCore, check, equal, rng, done } from "./lib/load-core.mjs";

const C = loadCore("illusion-2/illusion-2-core.js", "Illusion2Core");

const W = C.VIEW.width, H = C.VIEW.height;
const same = (a, b) => a.x === b.x && a.y === b.y;
const samePolygon = (a, b) => a.length === b.length && a.every((p, i) => same(p, b[i]));
const samePolygons = (a, b) => a.length === b.length && a.every((p, i) => samePolygon(p, b[i]));

/* -------------------------- a second transcription, straight from the bytecode */

/**
 * Illusion2Canvas.DrawLines(Graphics, boolean), offsets 0-256, geometry only:
 *
 *   double a = Angle * PI / 180;
 *   if (!DIR) a = b ? a : -a;
 *   int dx = (int)Math.round(2 * height / Math.tan(a));
 *   int x = -Math.abs(dx);
 *   Polygon p = new Polygon();
 *   p.addPoint(x, -height); p.addPoint(x + Width, -height);
 *   p.addPoint(x + Width + dx, height); p.addPoint(x + dx, height);
 *   while (x <= width + Math.abs(dx)) {
 *     g.fillPolygon(p);
 *     p.translate(Dist + Width, 0);
 *     x += Dist + Width;
 *   }
 */
function javapDrawLines(st, b, size) {
  const width = size.width, height = size.height;
  let a = (st.angle * Math.PI) / 180;
  if (!st.dir) a = b ? a : -a;
  const dx = Math.round((2 * height) / Math.tan(a));
  let x = -Math.abs(dx);
  const poly = [
    { x: x, y: -height },
    { x: x + st.width, y: -height },
    { x: x + st.width + dx, y: height },
    { x: x + dx, y: height },
  ];
  const out = [];
  while (x <= width + Math.abs(dx)) {
    out.push(poly.map((p) => ({ x: p.x, y: p.y })));
    poly.forEach((p) => { p.x += st.dist + st.width; });
    x += st.dist + st.width;
  }
  return out;
}

/** Illusion2Canvas.init/update, offsets 86-110 and 62-117: the 3/5 image and where it lands. */
function javapInnerRect(size) {
  const iw = Math.trunc((size.width * 3) / 5);
  const ih = Math.trunc((size.height * 3) / 5);
  return {
    x: Math.trunc(size.width / 2) - Math.trunc(iw / 2),
    y: Math.trunc(size.height / 2) - Math.trunc(ih / 2),
    width: iw,
    height: ih,
  };
}

function matchesApplet(st, size) {
  const s = size || C.VIEW;
  const g = C.geometry(st, s);
  return samePolygons(g.outer.polygons, javapDrawLines(st, true, s)) &&
    samePolygons(g.inner.polygons, javapDrawLines(st, false, s)) &&
    same(g.rect, javapInnerRect(s)) &&
    g.outer.dx === Math.round((2 * s.height) / Math.tan(C.passAngle(st, "outer"))) &&
    g.inner.dx === Math.round((2 * s.height) / Math.tan(C.passAngle(st, "inner")));
}

/* -------------------------------------- 1. the applet's own constants */

{
  equal("Dist scrollbar is Scrollbar(0, 20, 5, 1, 50)", C.scrollbar([0, 20, 5, 1, 50]), C.SCROLLBARS.dist);
  equal("Angle scrollbar is Scrollbar(0, 45, 8, 15, 95)", C.scrollbar([0, 45, 8, 15, 95]), C.SCROLLBARS.angle);
  equal("Width scrollbar is Scrollbar(0, 10, 6, 5, 50)", C.scrollbar([0, 10, 6, 5, 50]), C.SCROLLBARS.width);
  equal("AWT's reachable range is [min, max - visible] for all three",
    [C.limitOf(C.SCROLLBARS.dist), C.limitOf(C.SCROLLBARS.angle), C.limitOf(C.SCROLLBARS.width)],
    [[1, 45], [15, 87], [5, 44]]);
  equal("the core's limits are exactly those ranges", C.LIMITS, { dist: [1, 45], angle: [15, 87], width: [5, 44] });
  equal("a new picture starts at the scrollbar values with both boxes unchecked",
    { dist: C.START.dist, angle: C.START.angle, width: C.START.width, fgr: C.START.fgr, dir: C.START.dir },
    { dist: 20, angle: 45, width: 10, fgr: false, dir: false });
  equal("the parameter info's suggested board is 400 x 300", [W, H], [400, 300]);
  check("the three options span 73 slants, 45 gaps and 40 widths",
    C.LIMITS.angle[1] - C.LIMITS.angle[0] + 1 === 73 &&
    C.LIMITS.dist[1] - C.LIMITS.dist[0] + 1 === 45 &&
    C.LIMITS.width[1] - C.LIMITS.width[0] + 1 === 40);
}

/* ------------------------ 2. every slant, against the bytecode transcription */

{
  let outer = 0, inner = 0, mirrored = 0;
  for (let angle = 15; angle <= 87; angle++) {
    const st = C.start({ angle });
    const g = C.geometry(st);
    if (samePolygons(g.outer.polygons, javapDrawLines(st, true, C.VIEW))) outer++;
    if (samePolygons(g.inner.polygons, javapDrawLines(st, false, C.VIEW))) inner++;
    // DIR unchecked negates the inner angle; tan is odd, and no half-integer
    // rounding cases occur, so the inner shear is exactly the outer's, negated.
    if (g.inner.dx === -g.outer.dx) mirrored++;
  }
  equal("all 73 slants: the big sheet matches DrawLines(g, true)", outer, 73);
  equal("all 73 slants: the middle copy matches DrawLines(g, false)", inner, 73);
  equal("all 73 slants: the middle copy is sheared exactly the other way", mirrored, 73);
}

/* -------------------- 3. every gap x width, against the same transcription */

{
  let ok = 0;
  for (let dist = 1; dist <= 45; dist++) {
    for (let width = 5; width <= 44; width++) {
      if (matchesApplet(C.start({ dist, width }))) ok++;
    }
  }
  equal("all 45 gaps x 40 widths match the applet's two passes and the inner square", ok, 45 * 40);
}

/* ------------------------- 4. random settings of all five options */

{
  const r = rng(2007);
  let ok = 0;
  for (let i = 0; i < 3000; i++) {
    const st = C.start({
      dist: 1 + Math.floor(r() * 45),
      angle: 15 + Math.floor(r() * 73),
      width: 5 + Math.floor(r() * 40),
      fgr: r() < 0.5,
      dir: r() < 0.5,
    });
    if (matchesApplet(st)) ok++;
  }
  equal("3000 random settings match the bytecode transcription", ok, 3000);
}

/* ---------------------------------- 5. the inner copy over many board sizes */

{
  let ok = 0, total = 0;
  for (let w = 300; w <= 500; w++) {
    for (let h = 200; h <= 400; h++) {
      total++;
      const r = C.innerRect({ width: w, height: h });
      const j = javapInnerRect({ width: w, height: h });
      const fiveNinths = r.width * 5 <= w * 3 && w * 3 < (r.width + 1) * 5 &&
        r.height * 5 <= h * 3 && h * 3 < (r.height + 1) * 5;
      const centred = Math.abs(r.x - (w - (r.x + r.width))) <= 1 &&
        Math.abs(r.y - (h - (r.y + r.height))) <= 1;
      if (same(r, j) && fiveNinths && centred) ok++;
    }
  }
  equal("40,401 board sizes: the inner copy is 3/5 of the board, centred, as init/update place it", ok, total);
  equal("on the 400 x 300 board it is 240 x 180 at (80, 60)", C.innerRect(C.VIEW), { x: 80, y: 60, width: 240, height: 180 });
}

/* ------------------------------- 6. the properties the maths section states */

{
  const st = C.start({ angle: 37, dist: 13, width: 9 });
  let parallelograms = 0, polygons = 0, gaps = 0, pairs = 0, periodic = 0;
  let bounds = 0, configs = 0;
  for (let angle = 15; angle <= 87; angle++) {
    for (const dist of [1, 7, 20, 45]) {
      for (const width of [5, 10, 44]) {
        const s = C.start({ angle, dist, width });
        const g = C.geometry(s);
        for (const part of [g.outer, g.inner]) {
          const dx = part.dx, H2 = 2 * C.VIEW.height;
          configs++;
          // Bounds: the first stripe starts at -|dx| and the last is the last
          // one at or under W + |dx|.
          const first = part.polygons[0][0].x;
          const last = part.polygons[part.polygons.length - 1][0].x;
          if (first === -Math.abs(dx) && last <= C.VIEW.width + Math.abs(dx) &&
              last + part.step > C.VIEW.width + Math.abs(dx) &&
              part.polygons.length === Math.floor((C.VIEW.width + 2 * Math.abs(dx)) / part.step) + 1) bounds++;
          for (let i = 0; i < part.polygons.length; i++) {
            const p = part.polygons[i];
            polygons++;
            // A parallelogram: horizontal top and bottom edges Width long,
            // vertical span 2H, and both slanted sides with run dx.
            if (p[0].y === -C.VIEW.height && p[1].y === -C.VIEW.height &&
                p[2].y === C.VIEW.height && p[3].y === C.VIEW.height &&
                p[1].x - p[0].x === s.width && p[2].x - p[3].x === s.width &&
                p[3].x - p[0].x === dx) parallelograms++;
            // Neighbours: the same stripe shifted by Dist + Width, so the
            // horizontal gap between them is exactly Dist at every height.
            if (i > 0) {
              pairs++;
              const prev = part.polygons[i - 1];
              if (p[0].x - prev[0].x === s.dist + s.width &&
                  p[3].x - prev[3].x === s.dist + s.width) gaps++;
            }
          }
        }
        // Periodicity: shifting the first stripe by one step gives the second.
        const g2 = C.geometry(s);
        if (g2.outer.polygons.every((p, i) => i === 0 ||
            p.every((q, k) => q.x - g2.outer.polygons[i - 1][k].x === s.dist + s.width &&
              q.y === g2.outer.polygons[i - 1][k].y))) periodic++;
      }
    }
  }
  equal("all 876 drawings: every stripe is a parallelogram with straight edges", parallelograms, polygons);
  equal("all 876 drawings: neighbouring stripes are exactly Dist apart", gaps, pairs);
  equal("all 876 drawings: the first stripe starts at -|dx| and the loop stops at W + |dx|", bounds, configs);
  equal("all 876 settings: the pattern is periodic with period Dist + Width", periodic, configs / 2);
}

/* ------------------------------- 7. the special slants and the two boxes */

{
  const upright = C.start({ angle: 87 });
  equal("at the largest reachable slant (87 degrees) the shear is 31 board units", C.geometry(upright).outer.dx, 31);
  check("at 87 degrees a stripe is still a parallelogram, sheared by 31 over 600",
    C.geometry(upright).outer.polygons[0][3].x - C.geometry(upright).outer.polygons[0][0].x === 31);

  const steep = C.start({ angle: 15 });
  equal("at 15 degrees the shear is the applet's 2239 board units", C.geometry(steep).outer.dx, 2239);

  let sameDirection = 0, crossed = 0;
  for (let angle = 15; angle <= 87; angle++) {
    for (let dist = 1; dist <= 45; dist += 4) {
      const on = C.geometry(C.start({ angle, dist, dir: true }));
      const off = C.geometry(C.start({ angle, dist, dir: false }));
      if (samePolygons(on.outer.polygons, on.inner.polygons)) sameDirection++;
      if (!samePolygons(off.outer.polygons, off.inner.polygons)) crossed++;
    }
  }
  equal("Same direction ticked: both sheets have the same slant", sameDirection, 73 * 12);
  equal("Same direction unticked: the sheets cross", crossed, 73 * 12);

  equal("the colours start as paper outside, ink inside", C.colors(C.start()), { outer: "paper", inner: "ink" });
  equal("White/Black swaps them", C.colors(C.start({ fgr: true })), { outer: "ink", inner: "paper" });
}

/* ------------------------------- 8. plain-data state */

{
  const s = C.start();
  equal("a low gap clamps to the scrollbar minimum", C.setParam(s, "dist", -7).dist, 1);
  equal("a high gap clamps to maximum - visible", C.setParam(s, "dist", 999).dist, 45);
  equal("the slant clamps to 15..87", [C.setParam(s, "angle", 1).angle, C.setParam(s, "angle", 999).angle], [15, 87]);
  equal("the width clamps to 5..44", [C.setParam(s, "width", 1).width, C.setParam(s, "width", 999).width], [5, 44]);
  equal("an unknown or nonnumeric option is refused",
    [C.setParam(s, "colour", 4), C.setParam(s, "dist", "nope"), C.setParam(s, "dist", null)],
    [s, s, s]);
  equal("changing an option does not mutate the old position",
    [s.dist, s.angle, s.width, s.fgr, s.dir, s.touches], [20, 45, 10, false, false, 0]);
  check("the two boxes are plain data", C.setFlag(s, "fgr", true).fgr && !s.fgr && C.setFlag(s, "dir", true).dir && !s.dir);
  equal("an unknown checkbox changes nothing", C.setFlag(s, "side", true), s);
  check("an illustration has no win, loss or finished play",
    [s, C.setParam(s, "angle", 90), C.setFlag(s, "dir", true)].every((p) => C.result(p) === null));
}

done("illusion-2");
