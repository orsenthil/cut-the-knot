#!/usr/bin/env node
"use strict";

/*
 * Logic test for rotation/rotation-core.js.
 *
 *   node porting/check-rotation.mjs
 *
 * 1. A second transcription of the applet's own methods, straight from the
 *    bytecode of Rotation.zip, GeoSDoub, CTKMoveableDoub, Mover and
 *    MoveablePoly (their field-mutating style kept), compared with the core:
 *    the dial at every whole-pixel press within 60 pixels of its middle, the
 *    transform at every whole degree, the chain for every N from 1 to 20,
 *    AddNGon for every number of sides, N changed from every value to every
 *    other, and mousePressed at every pixel of whole scenes.
 * 2. The page's claims, for every whole degree (all pairs of degrees for the
 *    claims about two rotations). One claim is false: a half-turn does have
 *    fixed lines. The test asserts what is true.
 * 3. The moves, their refusals and the saved position.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("rotation/rotation-core.js", "RotationCore");
const PI = 3.141592653589793;
const near = (a, b, eps = 1e-7) => Math.abs(a - b) <= eps;
const same = (p, q, eps = 1e-7) => near(p.x, q.x, eps) && near(p.y, q.y, eps);
const mod360 = (a) => ((a % 360) + 360) % 360;

/** A loop of cases counted as one check; the first failure is reported. */
function every(label, run) {
  let bad = null, count = 0;
  run((ok, detail) => { count++; if (!ok && bad === null) bad = detail === undefined ? "" : String(detail); });
  check(label, bad === null && count > 0, bad === null ? "no cases" : bad);
}

/* ================================== the applet, written out a second time */

const J = {
  SqDist: (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y),
  Dist: (a, b) => Math.sqrt(J.SqDist(a, b)),
  FindOrientation(p0, p1, p2) {
    const v = p2.x * (p0.y - p1.y) + p2.y * (p1.x - p0.x) + (p0.x * p1.y - p1.x * p0.y);
    return v > 0 ? 1 : -1;
  },
  ComputeSignedAngle(p0, p1, p2) {
    const num = J.SqDist(p0, p1) + J.SqDist(p0, p2) - J.SqDist(p1, p2);
    const cos = num / 2 / J.Dist(p0, p1) / J.Dist(p0, p2);
    // acos of a value a rounding error outside [-1, 1] is clamped here.
    const a = Math.acos(Math.max(-1, Math.min(1, cos)));
    return J.FindOrientation(p0, p1, p2) === 1 ? a : -a;
  },
  Rotate(p0, p1, ang, k) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const x = p0.x + c * (p1.x - p0.x) - k * s * (p1.y - p0.y);
    const y = p0.y + k * s * (p1.x - p0.x) + c * (p1.y - p0.y);
    return { x, y };
  },
  d2i: (v) => Math.trunc(v),
  javaRound: (v) => (Number.isNaN(v) ? 0 : Math.floor(v + 0.5)),

  // RotationCanvas$Dial(canvas, x, y, r, index, name)
  Dial(x, y, r) {
    const dial = { x, y, R: r, Angle: 60 };
    dial.P = { x: x + r * Math.sin(PI * dial.Angle / 180), y: y + r * Math.cos(PI * dial.Angle / 180) };
    dial.E = { x: x + dial.R, y };
    return dial;
  },
  UpgradeP(dial, p) {
    dial.P.x = p.x;
    dial.P.y = p.y;
    dial.Angle = J.ComputeSignedAngle(dial, dial.E, dial.P) * 180 / PI;
  },
  // CTKMoveableDoub.IsHit(x, y), then UpdateLocation(x, y)
  IsHit(pt, x, y, r) {
    pt.defect = { x: pt.x - x, y: pt.y - y };
    return pt.defect.x * pt.defect.x + pt.defect.y * pt.defect.y < r * r;
  },
  UpdateOnCircle(pt, glider, x, y) {
    pt.x = pt.defect.x + x;
    pt.y = pt.defect.y + y;
    const R = glider.R, d = J.Dist(pt, glider);
    pt.x = (pt.x - glider.x) * R / d + glider.x;
    pt.y = (pt.y - glider.y) * R / d + glider.y;
  },
  // RotationCanvas$Transform.PerformTransform
  PerformTransform(transform, dial, vertices) {
    const centre = { x: J.d2i(transform.x), y: J.d2i(transform.y) };
    const angle = J.javaRound(dial.Angle);
    return vertices.map((v) => J.Rotate(centre, v, angle * PI / 180, 1));
  },
  // RotationCanvas.Reset(), the branch that adds rotations
  Reset(canvas, N, random, size) {
    const old = canvas.Rotations.length;
    const k = 40, m = 10, r = k - m;
    for (let i = old; i < N; i++) {
      const x = (random() - 0.5) / 2 * size.width + Math.floor(size.width / 2);
      const y = (random() - 0.5) / 2 * size.height + Math.floor(size.height / 2);
      const dial = J.Dial(k, size.height - m - r - i * (m + 2 * r), r);
      J.UpgradeP(dial, dial.P);
      canvas.Rotations[i] = { x, y };
      canvas.Dials[i] = dial;
    }
    if (old > N) { canvas.Rotations.length = N; canvas.Dials.length = N; }
  },
  // RotationCanvas.AddNGon(n)
  AddNGon(n, random, size) {
    const step = 6.283185307179586 / n;
    const cx = J.d2i(Math.floor(size.width * 2 / 3) + random() * 30 - 15);
    const cy = J.d2i(Math.floor(size.height / 2) + random() * 30 - 15);
    const vertices = [];
    for (let j = 0; j < n; j++) vertices.push({ x: cx + 30 * Math.cos(step * j), y: cy + 30 * Math.sin(step * j) });
    const r = Math.fround(random()), g = Math.fround((random() + 1) / 2), b = Math.fround(random());
    return { vertices, color: [r, g, b].map((f) => Math.floor(f * 255 + 0.5)) };
  },
  // java.awt.Polygon.inside, by the winding of a ray to the left
  PolygonInside(vertices, x, y) {
    const q = vertices.map((v) => [J.javaRound(v.x), J.javaRound(v.y)]);
    let crossings = 0;
    for (let i = 0; i < q.length; i++) {
      let [x1, y1] = q[i], [x2, y2] = q[(i + 1) % q.length];
      if (y1 === y2) continue;
      if (y1 > y2) { [x1, y1, x2, y2] = [x2, y2, x1, y1]; }
      if (y < y1 || y >= y2) continue;
      // Is the crossing strictly to the right of x? (integers only)
      if ((x2 - x1) * (y - y1) > (x - x1) * (y2 - y1)) crossings++;
    }
    return crossings % 2 === 1;
  },
  // Mover.IsHit: the list walked from its end; RotationCanvas.mousePressed
  mousePressed(centres, shapes, x, y) {
    for (let i = centres.length - 1; i >= 0; i--) {
      if (J.IsHit({ ...centres[i] }, x, y, 5)) return { kind: "centre", index: i };
    }
    const points = [];
    shapes.forEach((s, si) => s.forEach((v, vi) => points.push({ v, si, vi })));
    for (let i = points.length - 1; i >= 0; i--) {
      if (J.IsHit({ ...points[i].v }, x, y, 5)) return { kind: "vertex", shape: points[i].si, index: points[i].vi };
    }
    for (let i = shapes.length - 1; i >= 0; i--) {
      if (J.PolygonInside(shapes[i], x, y)) return { kind: "shape", shape: i };
    }
    return null;
  },
};

const SIZE = { width: C.WIDTH, height: C.HEIGHT };
const stream = (seed, from = 0) => { let k = from; return () => C.random(seed, k++); };
const R = C.DIAL_RADIUS;

/* ------------------------------------------------------- 1. core v. applet */

{
  const dial = J.Dial(40, 460, 30);
  J.UpgradeP(dial, dial.P);
  check("a new dial reads 30 degrees", near(dial.Angle, C.START_ANGLE) && Math.round(C.START_ANGLE) === 30, dial.Angle);
  check("the applet's dial radius is 30", dial.R === C.DIAL_RADIUS);
  const tip = C.dialPoint(C.START_ANGLE);
  check("the dial's point starts where UpgradeP leaves it",
    same({ x: 40 + tip.x, y: 460 + tip.y }, dial.P));
}

every("dial: every pixel pressed within 60 of its middle gives the applet's angle", (t) => {
  for (let dx = -60; dx <= 60; dx++) {
    for (let dy = -60; dy <= 60; dy++) {
      if (!dx && !dy) { t(C.dialAngle(0, 0) === null, "middle"); continue; }
      const dial = J.Dial(40, 460, 30);
      J.UpgradeP(dial, dial.P);
      // grab the point exactly, drag it to the pixel, let the circle take it back
      J.IsHit(dial.P, dial.P.x, dial.P.y, 5);
      J.UpdateOnCircle(dial.P, dial, 40 + dx, 460 + dy);
      J.UpgradeP(dial, dial.P);
      const mine = C.dialAngle(dx, dy);
      // exactly west is -180 or 180 by the last bit; the same turn either way
      const diff = mod360(mine - dial.Angle + 180) - 180;
      t(Math.abs(diff) < 1e-5, `${dx},${dy}: ${mine} v ${dial.Angle}`);
      t(same(C.dialPoint(mine), { x: dial.P.x - 40, y: dial.P.y - 460 }, 1e-5), `point ${dx},${dy}`);
    }
  }
});

every("transform: every whole and half degree, centres cut to pixels", (t) => {
  const rand = rng(7);
  const shape = Array.from({ length: 6 }, () => ({ x: rand() * 600, y: rand() * 500 }));
  for (let a = -360; a <= 360; a += 0.5) {
    const centre = { x: rand() * 600, y: rand() * 500 };
    const theirs = J.PerformTransform(centre, { Angle: a }, shape);
    const g = C.compute({ rotations: [{ centre, angle: a }], shapes: [{ points: shape }] });
    theirs.forEach((p, i) => t(same(p, g.stages[1][0][i], 1e-9), `angle ${a}`));
  }
});

every("chain: every N from 1 to 20, 100 random pictures each", (t) => {
  const rand = rng(11);
  for (let n = 1; n <= 20; n++) {
    for (let k = 0; k < 100; k++) {
      const rotations = Array.from({ length: n }, () => ({ centre: { x: rand() * 600, y: rand() * 500 }, angle: rand() * 360 - 180 }));
      const shapes = [3, 5].map((m) => ({ points: Array.from({ length: m }, () => ({ x: rand() * 600, y: rand() * 500 })) }));
      let theirs = shapes.map((s) => s.points);
      const g = C.compute({ rotations, shapes });
      rotations.forEach((r, i) => {
        theirs = theirs.map((v) => J.PerformTransform(r.centre, { Angle: r.angle }, v));
        theirs.forEach((poly, s) => poly.forEach((p, v) => t(same(p, g.stages[i + 1][s][v], 1e-6), `n ${n}`)));
      });
    }
  }
});

every("AddNGon: every number of sides 3..20, 200 seeds", (t) => {
  for (let n = 3; n <= 20; n++) {
    for (let seed = 0; seed < 200; seed++) {
      const theirs = J.AddNGon(n, stream(seed, 2), SIZE);
      const mine = C.newShape(n, seed, 2);
      t(mine.shape.points.length === n && theirs.vertices.every((p, i) => same(p, mine.shape.points[i], 1e-9)), `n ${n} seed ${seed}`);
      t(JSON.stringify(theirs.color) === JSON.stringify(mine.shape.color) && mine.draws === 7, `colour ${n} ${seed}`);
    }
  }
});

every("Reset: N changed from every value to every other, 1..20", (t) => {
  for (let from = 1; from <= 20; from++) {
    for (let to = 1; to <= 20; to++) {
      if (from === to) continue;
      const rand = stream(5);
      const canvas = { Rotations: [], Dials: [] };
      J.Reset(canvas, 1, rand, SIZE);
      J.Reset(canvas, from, rand, SIZE);
      J.Reset(canvas, to, rand, SIZE);
      let s = C.start({ seed: 5 });
      if (from !== 1) s = C.move(s, { type: "n", value: from });
      s = C.move(s, { type: "n", value: to });
      t(s.rotations.length === to && canvas.Rotations.length === to, `${from}->${to}`);
      s.rotations.forEach((r, i) => t(same(r.centre, canvas.Rotations[i]) && near(r.angle, canvas.Dials[i].Angle), `${from}->${to} #${i}`));
    }
  }
});

every("new centres stay in the middle half of the picture", (t) => {
  for (let seed = 0; seed < 5000; seed++) {
    const c = C.start({ seed }).rotations[0].centre;
    t(c.x >= 150 && c.x < 450 && c.y >= 125 && c.y < 375, `${c.x},${c.y}`);
  }
});

every("mousePressed: every pixel of 6 crowded scenes agrees", (t) => {
  for (let seed = 1; seed <= 6; seed++) {
    let s = C.start({ seed });
    s = C.move(s, { type: "n", value: 1 + seed });
    for (const sides of [3, 5, 8, 20]) {
      if (sides !== s.sides) s = C.move(s, { type: "sides", value: sides });
      s = C.move(s, { type: "add" });
    }
    // put a centre on top of a corner, to test the order of precedence
    s = C.move(s, { type: "centre", index: 0, point: s.shapes[3].points[0] });
    const centres = s.rotations.map((r) => r.centre);
    const shapes = s.shapes.map((x) => x.points);
    for (let x = 330; x <= 480; x++) {
      for (let y = 180; y <= 320; y++) {
        const a = J.mousePressed(centres, shapes, x, y), b = C.pick(s, { x, y });
        t(JSON.stringify(a) === JSON.stringify(b), `seed ${seed} at ${x},${y}: ${JSON.stringify(a)} v ${JSON.stringify(b)}`);
      }
    }
    for (const c of centres) {
      const x = Math.round(c.x), y = Math.round(c.y);
      t(JSON.stringify(J.mousePressed(centres, shapes, x, y)) === JSON.stringify(C.pick(s, { x, y })), "centre");
    }
  }
});

{
  let s = C.start({ seed: 3 });
  s = C.move(s, { type: "add" });
  const poly = s.shapes[0].points;
  const mid = { x: poly.reduce((a, p) => a + p.x, 0) / 5, y: poly.reduce((a, p) => a + p.y, 0) / 5 };
  s = C.move(s, { type: "centre", index: 0, point: { x: 60, y: 60 } });
  equal("finger reach: the middle of a shape still takes the whole shape", C.pick(s, mid, 40), { kind: "shape", shape: 0 });
  equal("finger reach: just outside a corner takes the corner", C.pick(s, { x: poly[0].x + 15, y: poly[0].y }, 40), { kind: "vertex", shape: 0, index: 0 });
  equal("finger reach: near a centre takes the centre", C.pick(s, { x: 75, y: 60 }, 40), { kind: "centre", index: 0 });
  check("empty space takes nothing", C.pick(s, { x: 5, y: 490 }, 40) === null);
  const hidden = C.move(s, { type: "toggle", name: "showDrags" });
  equal("hidden corners can still be dragged, as in the applet", C.pick(hidden, poly[1]), { kind: "vertex", shape: 0, index: 1 });
}

/* ---------------------------------------------------- 2. the page's claims */

const O = { x: 17, y: -4 };
const PTS = [];
for (let x = -30; x <= 60; x += 15) for (let y = -40; y <= 40; y += 16) PTS.push({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
const dotAt = (o, p, q) => (p.x - o.x) * (q.x - o.x) + (p.y - o.y) * (q.y - o.y);

every("claim: a turn of 0 mod 360 moves no point", (t) => {
  for (let k = -5; k <= 5; k++) for (const p of PTS) t(same(C.rotate(O, p, 360 * k), p), `${k}`);
});

every("claim: OP' = OP, and the turn from OP to OP' is the angle (mod 360)", (t) => {
  for (let a = -720; a <= 720; a++) {
    for (const p of PTS) {
      const q = C.rotate(O, p, a);
      t(near(dist(O, p), dist(O, q)), `radius ${a}`);
      if (dist(O, p) < 1e-9) continue;
      const turned = Math.atan2(cross(O, p, q), dotAt(O, p, q)) * 180 / PI;
      t(Math.abs(mod360(turned - a + 180) - 180) < 1e-7, `angle ${a}: ${turned}`);
      // the unsigned angle POP' is the smaller of the two
      const plain = Math.acos(Math.max(-1, Math.min(1, dotAt(O, p, q) / dist(O, p) ** 2))) * 180 / PI;
      t(Math.abs(plain - Math.min(mod360(a), 360 - mod360(a))) < 1e-4, `unsigned ${a}: ${plain}`);
    }
  }
});

every("claims: distances, angles, orientation and parallels are kept", (t) => {
  const rand = rng(23);
  const pt = () => ({ x: rand() * 200 - 100, y: rand() * 200 - 100 });
  for (let a = 0; a < 360; a++) {
    for (let k = 0; k < 40; k++) {
      const P = pt(), Q = pt(), S = pt();
      const T = { x: S.x + (Q.x - P.x) * 0.7, y: S.y + (Q.y - P.y) * 0.7 }; // ST parallel to PQ
      const [p, q, s, u] = [P, Q, S, T].map((v) => C.rotate(O, v, a));
      t(near(dist(p, q), dist(P, Q), 1e-8), `distance ${a}`);
      t(near(dotAt(p, q, s), dotAt(P, Q, S), 1e-6), `angle ${a}`);
      t(near(cross(p, q, s), cross(P, Q, S), 1e-6), `orientation ${a}`);
      t(near((q.x - p.x) * (u.y - s.y) - (q.y - p.y) * (u.x - s.x), 0, 1e-6), `parallel ${a}`);
    }
  }
});

every("claim: a nontrivial rotation fixes the centre and no other point", (t) => {
  for (let a = 1; a < 360; a++) {
    t(same(C.rotate(O, O, a), O), `centre ${a}`);
    for (const p of PTS) if (dist(p, O) > 0.5) t(dist(C.rotate(O, p, a), p) > 1e-3, `${a}`);
  }
});

every("claim: every circle about the centre is mapped to itself", (t) => {
  for (let a = 0; a < 360; a++) {
    for (let r = 1; r <= 50; r += 7) {
      for (let b = 0; b < 360; b += 15) {
        const p = { x: O.x + r * Math.cos(b * PI / 180), y: O.y + r * Math.sin(b * PI / 180) };
        t(near(dist(C.rotate(O, p, a), O), r), `${a} ${r}`);
      }
    }
  }
});

/** Is the line with normal angle n (degrees), offset d from O, mapped to itself? */
function lineFixed(n, d, a) {
  const u = { x: Math.cos(n * PI / 180), y: Math.sin(n * PI / 180) };
  return [-25, 40].every((s) => {
    const p = { x: O.x + d * u.x - s * u.y, y: O.y + d * u.y + s * u.x };
    const q = C.rotate(O, p, a);
    return near((q.x - O.x) * u.x + (q.y - O.y) * u.y, d);
  });
}

{
  let throughO = 0, others = 0, otherAngles = 0;
  for (let a = 1; a < 360; a++) {
    for (let n = 0; n < 180; n++) {
      for (let d = -6; d <= 6; d++) {
        if (!lineFixed(n, d, a)) continue;
        if (a !== 180) otherAngles++;
        else if (d === 0) throughO++;
        else others++;
      }
    }
  }
  check("page claim 'no fixed lines' holds for every angle but 180", otherAngles === 0, otherAngles);
  check("page claim 'no fixed lines' is FALSE for a half-turn: all 180 sampled directions through O are fixed", throughO === 180, throughO);
  check("a half-turn fixes no line that misses O", others === 0, others);
}

const twoState = (a, b, p, q) => ({ rotations: [{ centre: p, angle: a }, { centre: q, angle: b }], shapes: [{ points: PTS.slice(0, 3) }] });

every("claim: two rotations make a rotation or a translation (all pairs of degrees)", (t) => {
  const P = { x: 100, y: 120 }, Q = { x: 340, y: 260 };
  for (let a = -179; a <= 180; a++) {
    for (let b = -179; b <= 180; b++) {
      const s = twoState(a, b, P, Q);
      const c = C.composition(s), g = C.compute(s);
      const expected = mod360(a + b) === 0 ? (a === 0 ? "identity" : "translation") : "rotation";
      t(c.kind === expected, `${a},${b}: ${c.kind}`);
      s.shapes[0].points.forEach((p, i) => {
        const q = c.kind === "rotation" ? C.rotate(c.centre, p, c.turn) : { x: p.x + c.shift.x, y: p.y + c.shift.y };
        t(same(q, g.stages[2][0][i], 1e-5), `${a},${b}`);
      });
    }
  }
});

every("chains of 1..20 rotations are one rotation or translation", (t) => {
  const rand = rng(41);
  for (let n = 1; n <= 20; n++) {
    for (let k = 0; k < 300; k++) {
      const rotations = Array.from({ length: n }, () => ({ centre: { x: rand() * 600, y: rand() * 500 }, angle: Math.floor(rand() * 360) - 179 }));
      if (k % 3 === 0 && n > 1) rotations[n - 1].angle = -rotations.slice(0, -1).reduce((s, r) => s + r.angle, 0);
      const s = { rotations, shapes: [{ points: PTS.slice(0, 4) }] };
      const c = C.composition(s), last = C.compute(s).stages[n][0];
      PTS.slice(0, 4).forEach((p, i) => {
        const q = c.kind === "rotation" ? C.rotate(c.centre, p, c.turn) : { x: p.x + c.shift.x, y: p.y + c.shift.y };
        t(same(q, last[i], 1e-4), `n ${n} ${c.kind}`);
      });
    }
  }
});

every("claim: different centres never commute, a common centre always does (all pairs of degrees)", (t) => {
  const P = { x: 10, y: 20 }, Q = { x: 31, y: 4 }, X = { x: -7, y: 55 };
  for (let a = 1; a < 360; a++) {
    for (let b = 1; b < 360; b++) {
      const ab = C.rotate(Q, C.rotate(P, X, a), b), ba = C.rotate(P, C.rotate(Q, X, b), a);
      t(dist(ab, ba) > 1e-4, `apart ${a},${b}`);
      t(same(C.rotate(P, C.rotate(P, X, a), b), C.rotate(P, C.rotate(P, X, b), a), 1e-8), `common ${a},${b}`);
    }
  }
});

every("a half-turn is the reflection in its centre; a quarter-turn is clockwise on screen", (t) => {
  for (const p of PTS) {
    t(same(C.rotate(O, p, 180), { x: 2 * O.x - p.x, y: 2 * O.y - p.y }), "half");
    t(same(C.rotate(O, p, -180), { x: 2 * O.x - p.x, y: 2 * O.y - p.y }), "half back");
    t(same(C.rotate(O, p, 90), { x: O.x - (p.y - O.y), y: O.y + (p.x - O.x) }), "quarter");
  }
});

every("two half-turns slide by twice the step between the centres", (t) => {
  for (let x = 0; x <= 600; x += 25) {
    for (let y = 0; y <= 500; y += 25) {
      const c = C.composition(twoState(180, 180, { x: 300, y: 250 }, { x, y }));
      const still = x === 300 && y === 250;
      t(c.kind === (still ? "identity" : "translation") && same(c.shift, { x: 2 * (x - 300), y: 2 * (y - 250) }, 1e-6), `${x},${y}`);
    }
  }
});

/* ------------------------------------------------------------ 3. the rules */

{
  const s = C.start({ seed: 9 });
  equal("opening picture: one rotation, no shape, 5 sides, no lines, drag controls on",
    [s.rotations.length, s.shapes.length, s.sides, s.lines, s.showDrags], [1, 0, 5, false, true]);
  equal("the applet's ranges", [C.MIN_N, C.MAX_N, C.MIN_SIDES, C.MAX_SIDES], [1, 20, 3, 20]);
  const refused = [
    { type: "remove" }, { type: "n", value: 0 }, { type: "n", value: 21 }, { type: "n", value: 1 },
    { type: "n", value: 2.5 }, { type: "sides", value: 2 }, { type: "sides", value: 21 },
    { type: "toggle", name: "moves" }, { type: "centre", index: 1, point: { x: 1, y: 1 } },
    { type: "centre", index: 0, point: { x: NaN, y: 1 } }, { type: "dial", index: 0, point: { x: 0, y: 0 } },
    { type: "angle", index: 0, value: Infinity }, { type: "vertex", shape: 0, index: 0, point: { x: 1, y: 1 } },
    { type: "shape", shape: 0, dx: 1, dy: 1 }, { type: "fly" },
  ];
  every("moves that must be refused", (t) => refused.forEach((m) => t(C.move(s, m) === null, JSON.stringify(m))));
  const before = JSON.stringify(s);
  let a = C.move(s, { type: "add" });
  check("a move leaves the old position alone", JSON.stringify(s) === before);
  const b = C.move(a, { type: "shape", shape: 0, dx: 10, dy: -20 });
  check("a whole shape slides rigidly", b.shapes[0].points.every((p, i) => same(p, { x: a.shapes[0].points[i].x + 10, y: a.shapes[0].points[i].y - 20 })));
  const far = C.move(a, { type: "shape", shape: 0, dx: 5000, dy: 5000 });
  check("a slide stops at the edge without bending the shape",
    near(Math.max(...far.shapes[0].points.map((p) => p.x)), C.WIDTH) &&
    near(dist(far.shapes[0].points[0], far.shapes[0].points[2]), dist(a.shapes[0].points[0], a.shapes[0].points[2])));
  const v = C.move(a, { type: "vertex", shape: 0, index: 2, point: { x: -50, y: 123.25 } });
  equal("one corner moves, held on the picture", v.shapes[0].points[2], { x: 0, y: 123.25 });
  check("and only that corner", v.shapes[0].points.every((p, i) => i === 2 || same(p, a.shapes[0].points[i])));
  equal("remove takes the last shape", C.move(a, { type: "remove" }).shapes, []);
  equal("the keyboard angle wraps", [181, -180, 540, -360].map((x) => C.move(s, { type: "angle", index: 0, value: x }).rotations[0].angle), [-179, 180, 180, 0]);
  const r = C.move(a, { type: "reset" });
  check("reset returns to the opening picture", r.shapes.length === 0 && r.rotations.length === 1 && near(r.rotations[0].angle, C.START_ANGLE));
  let big = C.move(s, { type: "n", value: 20 });
  big = C.move(big, { type: "sides", value: 20 });
  for (let i = 0; i < 40; i++) big = C.move(big, { type: "add" });
  const snap = C.snapshot(big);
  check("the saved position fits the record, however many shapes",
    JSON.stringify(snap).length <= 8000 && snap.shapeCount === 40 && snap.shapes.length > 0 && snap.rotations.length === 20, JSON.stringify(snap).length);
  equal("a small position is saved whole", C.snapshot(a).shapes.length, 1);
}

done("rotation");
