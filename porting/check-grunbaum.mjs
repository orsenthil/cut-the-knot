#!/usr/bin/env node
"use strict";

/*
 * Logic test for grunbaum/grunbaum-core.js.
 *
 *   node porting/check-grunbaum.mjs
 *
 * Sections: (1) the applet's constants, triangle and drag rules; (2) a
 * second, literal transcription of GrunbaumCanvas.init, CreateMidPoint,
 * UpdateMidPoint, DrawReflections and PointIsEligible, compared over board
 * sizes, every hundredth of t and grids/seeded sequences of drags; (3) every
 * claim from the cut-the-knot page that this archived applet can exercise:
 * the closed six-corner path, its constant perimeter, the midpoint collapse,
 * gcd(n,d) overlapping n/gcd(n,d)-gons, the {14/2}-to-{14/5} slide, and the
 * 60-degree billiard itinerary. The page's remarks about n being twice a
 * prime, odd n and multiples of 4 describe the PolyStar applet now on the
 * page, not this archived one, and are not encoded.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("grunbaum/grunbaum-core.js", "GrunbaumCore");
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const samePoint = (a, b, tol = 1e-7) => near(a.x, b.x, tol) && near(a.y, b.y, tol);
const samePoints = (a, b, tol = 1e-7) => a.length === b.length && a.every((p, i) => samePoint(p, b[i], tol));

/* -------------------- a second transcription of the applet's own methods */

class AppletCanvas {
  constructor(width, height) {
    this.m_Rect = { x: 0, y: 0, width, height };
    // init(): centre = size/2, R = min(w/2, h*2/3), i = -1, 0, 1.
    const centreX = width / 2, centreY = height / 2;
    const theta = 2.0943951023931953;
    const R = Math.min(width / 2, (height * 2) / 3);
    this.m_Points = new Array(3);
    for (let i = -1; i < 2; i++) {
      this.m_Points[(i + 3) % 3] = {
        x: centreX + R * Math.sin(theta * i),
        y: centreY - R * Math.cos(theta * i),
      };
    }
    // new DoubLine(m_Points[0], m_Points[1]); RestrictToSegment(true);
    // CreateMidPoint(0.3) stores m_T and puts the dot at A*t + B*(1-t).
    this.m_T = 0.3;
    this.m_Point = this.CreateMidPoint(this.m_T);
  }

  CreateMidPoint(t) {
    this.m_T = t;
    const a = this.m_Points[0], b = this.m_Points[1];
    return { x: a.x * t + b.x * (1 - t), y: a.y * t + b.y * (1 - t) };
  }

  // DoubPoint GetBaryPoint(double, double, double)
  GetBaryPoint(a, b, c) {
    const p = this.m_Points;
    return {
      x: p[0].x * a + p[1].x * b + p[2].x * c,
      y: p[0].y * a + p[1].y * b + p[2].y * c,
    };
  }

  // DrawReflections: the seven GetBaryPoint calls, in bytecode order.
  DrawReflections() {
    const t = this.m_T;
    return [
      this.GetBaryPoint(t, 1 - t, 0),
      this.GetBaryPoint(t, 0, 1 - t),
      this.GetBaryPoint(0, t, 1 - t),
      this.GetBaryPoint(1 - t, t, 0),
      this.GetBaryPoint(1 - t, 0, t),
      this.GetBaryPoint(0, 1 - t, t),
      this.GetBaryPoint(t, 1 - t, 0),
    ];
  }

  // DoubLine.UpdateMidPoint: t = -(A-B).(B-P)/|A-B|², clamped, then the dot
  // is replaced by A*t + B*(1-t) even if the pointer was elsewhere.
  UpdateMidPoint() {
    const a = this.m_Points[0], b = this.m_Points[1];
    const dx = a.x - b.x, dy = a.y - b.y;
    const scalar = (x1, y1, x2, y2) => x1 * x2 + y1 * y2;
    this.m_T = -scalar(dx, dy, b.x - this.m_Point.x, b.y - this.m_Point.y) /
      scalar(dx, dy, dx, dy);
    if (this.m_T < 0) this.m_T = 0;
    if (this.m_T > 1) this.m_T = 1;
    this.m_Point = this.CreateMidPoint(this.m_T);
    return this.m_Point;
  }

  // The applet ignores a press/drag outside a strict rectangle inset.
  PointIsEligible(x, y) {
    const r = this.m_Rect;
    return x > r.x + 2 && y > r.y && x < r.width && y < r.height - 2;
  }

  dragTo(x, y) {
    if (!this.PointIsEligible(x, y)) return false;
    this.m_Point = { x, y };
    this.UpdateMidPoint();
    return true;
  }
}

/* --------------------------------------------------- 1. rules and start */

{
  const s = C.start();
  equal("the applet's default canvas is 400 by 250", [s.width, s.height], [400, 250]);
  check("the moving dot starts at t = 0.3", s.t === C.START_T && s.t === 0.3);
  check("a fresh picture has not been explored", C.result(s) === null);
  check("there is no win or loss in this illustration",
    C.result(C.setT(s, 1)) === "done" && C.result(s) === null);

  const v = C.vertices(400, 250);
  check("the three corners are an equilateral triangle",
    near(dist(v[0], v[1]), dist(v[1], v[2]), 1e-9) &&
    near(dist(v[1], v[2]), dist(v[2], v[0]), 1e-9),
    `${dist(v[0], v[1])}, ${dist(v[1], v[2])}, ${dist(v[2], v[0])}`);
  check("corner 0 is the top one, 1 the lower right, 2 the lower left",
    v[0].x === 200 && v[0].y < 0 && v[1].x > 200 && v[2].x < 200 && v[1].y === v[2].y);

  const m = C.measure(s);
  check("the dot is A*t + B*(1-t)", samePoint(m.point, {
    x: v[0].x * 0.3 + v[1].x * 0.7,
    y: v[0].y * 0.3 + v[1].y * 0.7,
  }));
  equal("the path has six corners plus its closing point", m.path.length, 7);
  check("the path is closed", samePoint(m.path[0], m.path[6]));
  // A point with barycentric weights (a, b, c) is a*t + b*(1-t) on the side
  // joining two corners, so "on a side" means: some pair of corners p, q with
  // q_weight pairs matching and the third weight 0.
  const onSide = (q) => {
    const sides = [[v[0], v[1]], [v[1], v[2]], [v[2], v[0]]];
    return sides.some(([a, b]) => {
      const t = C.parameterFor([a, b, v[0]], q);
      return samePoint({ x: a.x * t + b.x * (1 - t), y: a.y * t + b.y * (1 - t) }, q, 1e-6);
    });
  };
  check("every corner of the path lies on a side of the triangle", m.path.slice(0, 6).every(onSide));
  check("a point outside the canvas is refused and leaves the state alone",
    !C.eligible(s, { x: 2, y: 100 }) && !C.eligible(s, { x: 100, y: 248 }) &&
    C.dragTo(s, { x: -10, y: -10 }) === s && C.dragTo(s, { x: 100, y: 300 }) === s);
  check("the projection clamps to the ends of the side",
    C.parameterFor(v, { x: 10000, y: 10000 }) === 0 &&
    C.parameterFor(v, { x: -10000, y: -10000 }) === 1);
  const moved = C.setT(s, 0.8);
  check("a move returns a new position and keeps the old one unchanged",
    s.t === 0.3 && moved.t === 0.8 && s.explored === false && moved.explored === true);
  const snapshot = C.position(moved);
  equal("the saved position is plain data the tutor can read",
    Object.keys(snapshot).sort(),
    ["distinctCorners", "height", "path", "perimeter", "point", "t", "triangle", "width"]);
  check("the saved position holds no functions", JSON.stringify(snapshot).length > 0 &&
    Object.values(snapshot).every((value) => typeof value !== "function"));
}

/* ------------------------ 2. the core against the applet's own methods */

{
  const sizes = [[400, 250], [500, 400], [320, 240], [200, 600], [401, 251], [640, 250]];
  for (const [w, h] of sizes) {
    const lit = new AppletCanvas(w, h);
    const core = C.start({ width: w, height: h });
    check(`init() corners agree at ${w}x${h}`, samePoints(C.vertices(w, h), lit.m_Points));
    check(`the initial dot agrees at ${w}x${h}`, samePoint(C.measure(core).point, lit.m_Point));
  }

  // Every hundredth of t against a fresh transcription.
  {
    let bad = 0, first = null;
    for (let k = 0; k <= 100; k++) {
      const t = k / 100;
      const lit = new AppletCanvas(400, 250);
      lit.m_Point = lit.CreateMidPoint(t);
      const core = C.setT(C.start(), t);
      if (!samePoint(C.measure(core).point, lit.m_Point) ||
          !samePoints(C.measure(core).path, lit.DrawReflections())) {
        bad++;
        if (first === null) first = t;
      }
    }
    check("all 101 hundredths of t give the same dot and path", bad === 0, `first=${first}`);
  }

  // A dense grid of drag targets: the projection, the re-anchoring, and the
  // refusal outside the rectangle.
  for (const [w, h] of [[400, 250], [320, 240]]) {
    let bad = 0, first = null;
    const core0 = C.start({ width: w, height: h });
    for (let y = 1; y < h; y += 5) for (let x = 1; x < w; x += 5) {
      const lit = new AppletCanvas(w, h);
      lit.m_Point = lit.CreateMidPoint(0.42);
      const accepted = lit.dragTo(x, y);
      const core = C.dragTo(C.setT(core0, 0.42), { x, y });
      if (accepted !== C.eligible(core0, { x, y }) ||
          (accepted && (!near(core.t, lit.m_T, 1e-10) ||
            !samePoint(C.measure(core).point, lit.m_Point, 1e-9)))) {
        bad++;
        if (!first) first = [x, y, core.t, lit.m_T];
      }
    }
    check(`the whole drag grid agrees at ${w}x${h}`, bad === 0, JSON.stringify(first));
  }

  // Long seeded mouse sequences, including refusals at the rectangle edge.
  {
    const rand = rng(20261210);
    let core = C.start();
    const lit = new AppletCanvas(400, 250);
    let bad = 0, first = null;
    for (let i = 0; i < 3000; i++) {
      const p = { x: Math.floor(rand() * 420) - 10, y: Math.floor(rand() * 270) - 10 };
      const accepted = lit.dragTo(p.x, p.y);
      core = C.dragTo(core, p);
      if (accepted !== C.eligible(C.start(), p) || (accepted && !near(core.t, lit.m_T, 1e-10))) {
        bad++;
        if (!first) first = [i, p, core.t, lit.m_T, accepted];
      }
    }
    check("3000 seeded drags agree with the transcription", bad === 0, JSON.stringify(first));
  }

  check("the dot's hit radius is five board units", C.HIT_RADIUS === 5);
}

/* ----------------------------- 3. every claim from the page we can test */

{
  const s = C.start();
  const m = C.measure(s);
  const side = m.side;

  // Perimeter: each of the six edges has length t*side or (1-t)*side, three
  // of each, so the total is exactly 3*side at every t.
  let structureBad = 0, worstPerimeter = 0;
  for (let k = 0; k <= 1000; k++) {
    const t = k / 1000;
    const mm = C.measure(C.setT(s, t));
    const lengths = [];
    for (let i = 1; i < mm.path.length; i++) lengths.push(dist(mm.path[i - 1], mm.path[i]) / side);
    if (near(t, 0.5, 1e-12)) {
      if (!lengths.every((len) => near(len, 0.5, 1e-9))) structureBad++;
    } else {
      const counts = [0, 0];
      for (const len of lengths) {
        if (near(len, t, 1e-9)) counts[0]++;
        else if (near(len, 1 - t, 1e-9)) counts[1]++;
        else structureBad++;
      }
      if (counts[0] !== 3 || counts[1] !== 3) structureBad++;
    }
    worstPerimeter = Math.max(worstPerimeter, Math.abs(mm.perimeter - 3 * side));
  }
  check("all 1001 positions keep the three-and-three edge structure", structureBad === 0, `bad=${structureBad}`);
  check("the path's perimeter is the triangle's at all 1001 positions", worstPerimeter < 1e-9, `worst=${worstPerimeter}`);

  const edge = C.measure(C.setT(s, 0));
  check("at t=0 the path retraces the triangle's three corners",
    edge.distinctCorners === 3 && samePoint(edge.path[0], m.B) && samePoint(edge.path[3], m.A));
  const end = C.measure(C.setT(s, 1));
  check("at t=1 it also retraces the triangle", end.distinctCorners === 3 && samePoint(end.path[0], m.A));
  const half = C.measure(C.setT(s, 0.5));
  const midpoints = [
    C.lerp(m.A, m.B, 0.5), C.lerp(m.A, m.C, 0.5), C.lerp(m.B, m.C, 0.5),
    C.lerp(m.A, m.B, 0.5), C.lerp(m.A, m.C, 0.5), C.lerp(m.B, m.C, 0.5),
  ];
  check("at t=1/2 the six corners meet in pairs at the three midpoints",
    half.distinctCorners === 3 && half.path.slice(0, 6).every((q, i) => samePoint(q, midpoints[i], 1e-9)));
  check("the midpoint path is the medial triangle walked twice",
    half.path.length === 7 && near(half.perimeter, 3 * side, 1e-9) &&
    samePoint(half.path[0], half.path[3], 1e-9));
  check("between the ends the path has six distinct corners", C.measure(C.setT(s, 0.3)).distinctCorners === 6);

  // t and 1-t give the same six points, in the opposite order: a mirrored
  // closed path (the starting point is a different corner of the cycle).
  let mirrorBad = 0;
  for (let k = 1; k < 100; k++) {
    const t = k / 100;
    const a = C.measure(C.setT(s, t)).path.slice(0, 6);
    const b = C.measure(C.setT(s, 1 - t)).path.slice(0, 6);
    const mirrored = a.map((q) => ({ x: 400 - q.x, y: q.y }));
    if (!mirrored.every((q) => b.some((r) => samePoint(q, r, 1e-9)))) mirrorBad++;
  }
  check("sliding to t and to 1-t gives the mirror-image six points", mirrorBad === 0, `bad=${mirrorBad}`);

  // The page's gcd claim: {n/d} visits n/gcd(n,d) evenly spaced positions,
  // i.e. gcd(n,d) overlapping copies of a regular n/gcd(n,d)-gon.
  let gcdBad = 0, spacingBad = 0;
  for (let n = 4; n <= 30; n++) for (let d = 1; d < n; d++) {
    const star = C.starPolygon(n, d);
    if (star.distinct !== n / star.gcd) gcdBad++;
    const angles = star.points
      .map((p) => Math.atan2(p.y, p.x))
      .sort((a, b) => a - b)
      .filter((angle, i, all) => i === 0 || angle - all[i - 1] > 1e-6);
    const step = (2 * Math.PI) / star.distinct;
    for (let i = 1; i < angles.length; i++) {
      if (Math.abs(angles[i] - angles[i - 1] - step) > 1e-9) spacingBad++;
    }
  }
  check("every {n/d} visits n/gcd(n,d) distinct positions", gcdBad === 0, `bad=${gcdBad}`);
  check("those positions are a regular n/gcd(n,d)-gon", spacingBad === 0, `bad=${spacingBad}`);
  equal("{14/2} looks like two heptagons", [C.starPolygon(14, 2).gcd, C.starPolygon(14, 2).distinct], [2, 7]);
  equal("{14/5} has fourteen vertices", [C.starPolygon(14, 5).gcd, C.starPolygon(14, 5).distinct], [1, 14]);

  // Grünbaum's slide: the even-numbered vertices move by +t and the odd by
  // -t; at t = pi/7 the {14/2} configuration is exactly {14/5}, so the
  // overlapping {14/2} and the conventional {14/5} are one continuous family.
  const slide = (t) => {
    const pts = [];
    for (let k = 0; k < 14; k++) {
      const angle = (2 * Math.PI * k * 2) / 14 + (k % 2 === 0 ? t : -t);
      pts.push({ x: Math.cos(angle), y: Math.sin(angle) });
    }
    return pts;
  };
  const key = (p) => `${Math.round(p.x * 1e8)},${Math.round(p.y * 1e8)}`;
  check("the {14/2} pairs coincide at t=0 and split for t>0",
    new Set(slide(0).map(key)).size === 7 && new Set(slide(0.02).map(key)).size === 14);
  const fifth = C.starPolygon(14, 5).points;
  check("at t=pi/7 the slide has become {14/5}",
    slide(Math.PI / 7).every((p) => fifth.some((q) => samePoint(p, q, 1e-9))));

  // The billiard paragraph: in an equilateral triangle of side 1, a ball
  // shot from the base at 60 degrees returns to its start; the trip's length
  // is 3 everywhere except the midpoint, where the plain triangle is 3/2.
  function billiard(startFraction) {
    const f = C.clamp(startFraction, 0, 1);
    const s3 = Math.sqrt(3);
    const corners = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.5, y: s3 / 2 }];
    const sides = [[corners[0], corners[1]], [corners[1], corners[2]], [corners[2], corners[0]]];
    const cross = (a, b) => a.x * b.y - a.y * b.x;
    const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
    const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
    const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
    let p = { x: f, y: 0 }, d = { x: 0.5, y: s3 / 2 }, total = 0;
    const hits = [];
    for (let step = 0; step < 24; step++) {
      let best = null;
      for (let i = 0; i < sides.length; i++) {
        const e = sub(sides[i][1], sides[i][0]);
        const den = cross(d, e);
        if (Math.abs(den) < 1e-12) continue;
        const diff = sub(sides[i][0], p);
        const t = cross(diff, e) / den;
        const u = cross(diff, d) / den;
        if (t > 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 && (!best || t < best.t)) best = { t, i };
      }
      if (!best) return { perimeter: total, hits, closed: false };
      total += best.t;
      p = add(p, mul(d, best.t));
      hits.push({ x: p.x, y: p.y, side: best.i });
      const e = sub(sides[best.i][1], sides[best.i][0]);
      const along = mul(e, (d.x * e.x + d.y * e.y) / (e.x * e.x + e.y * e.y));
      d = sub(d, mul(sub(d, along), 2));
      if (Math.hypot(p.x - f, p.y) < 1e-7) return { perimeter: total, hits, closed: true };
    }
    return { perimeter: total, hits, closed: false };
  }
  let billiardBad = 0, firstBad = null;
  for (let k = 1; k <= 39; k++) {
    const f = k / 40;
    const path = billiard(f);
    const expected = k === 20 ? 1.5 : 3;
    const hitsExpected = k === 20 ? 3 : 6;
    if (!path.closed || !near(path.perimeter, expected, 1e-8) || path.hits.length !== hitsExpected) {
      billiardBad++;
      if (!firstBad) firstBad = [f, path.perimeter, path.hits.length, path.closed];
    }
  }
  check("all 39 billiard starts return with the claimed perimeter", billiardBad === 0, JSON.stringify(firstBad));
  check("the midpoint itinerary is the half-perimeter triangle", near(billiard(0.5).perimeter, 1.5, 1e-8));

  // The page's n-dependent remarks (works best for twice a prime, odd n,
  // multiples of 4) are about the PolyStar applet now on the page. This
  // archived applet has no n control and no Auto update box to exercise.
  check("the archived applet has no n or Auto-update control to exercise",
    !("n" in s) && !("auto" in s) &&
    Object.keys(C.start()).sort().join(",") === "explored,height,t,width");
}

done("grunbaum");
