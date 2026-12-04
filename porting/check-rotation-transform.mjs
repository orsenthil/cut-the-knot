#!/usr/bin/env node
"use strict";

/*
 * Logic test for rotation-transform/rotation-transform-core.js.
 *
 *   node porting/check-rotation-transform.mjs
 *
 * Three independent routes are compared:
 *   - the core;
 *   - a second transcription of the applet's bytecode (GeoSDoub.Rotate and
 *     Intersect, GetPoint, GetAverage, init, update, ShowHint, SRotations.Draw,
 *     CTKNumber), written in the applet's own shape;
 *   - the composite map solved with complex numbers.
 * A few numbers were also printed by running the applet's own class files in a
 * JVM and are pinned here.
 *
 * The page's claims are tried for every pair of whole angles 0..359 (129,600
 * pairs), with the applet's two fixed centres, and on random centres.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("rotation-transform/rotation-transform-core.js", "RotationTransformCore");

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, e = 1e-6) => dist(a, b) <= e;
const mod = (a) => ((a % 360) + 360) % 360;

/* --------------------------------------------- the applet, a second time */

const A = (() => {
  // GeoSDoub.Rotate(c, p, radians, dir)
  const Rotate = (c, p, t, dir) => {
    const co = Math.cos(t), si = Math.sin(t);
    const x = c.x + co * (p.x - c.x) - dir * si * (p.y - c.y);
    const y = c.y + dir * si * (p.x - c.x) + co * (p.y - c.y);
    return { x, y };
  };
  // GeoSDoub.Intersect(a, b, c, d): NaN when |det| < 1
  const Intersect = (a, b, c, d) => {
    const l4 = a.y - b.y, l6 = b.x - a.x, l8 = a.x * b.y - a.y * b.x;
    const l10 = c.y - d.y, l12 = d.x - c.x, l14 = c.x * d.y - c.y * d.x;
    const l16 = l6 * l14 - l12 * l8;
    const l18 = l8 * l10 - l14 * l4;
    const l20 = l4 * l12 - l10 * l6;
    if (Math.abs(l20) < 1) return { x: NaN, y: NaN };
    return { x: l16 / l20, y: l18 / l20 };
  };
  const idiv = (a, b) => Math.trunc(a / b);
  const init = (w, h) => ({
    R1: { x: idiv(2 * w, 3), y: idiv(h, 3), angle: 45 },
    R2: { x: idiv(w, 3), y: idiv(h, 3), angle: 100 },
    State: 1, ShowHint: false, ShowRotations: false, ShowIntermediate: false,
  });
  const GetPoint = (w, h, random) => {
    const d2 = idiv(3 * w, 5), d4 = idiv(w, 5), d6 = idiv(2 * h, 3), d8 = idiv(h, 4);
    const x = d2 + random() * d4;
    const y = d6 + random() * d8;
    return { x, y };
  };
  const GetAverage = (v) => {
    const p = { x: 0, y: 0 };
    if (!v.length) return p;
    for (const e of v) { p.x += e.x; p.y += e.y; }
    p.x /= v.length; p.y /= v.length;
    return p;
  };
  // SRotation.Rotate(Vector)
  const RotateAll = (R, v) => v.map((p) => Rotate(R, p, (R.angle * Math.PI) / 180, 1));
  // SRotations.Draw(g, start): the legs of the pink path
  const Path = (rots, from) => {
    const legs = [];
    let prev = from;
    for (const R of rots) {
      const turned = Rotate(R, prev, (R.angle * Math.PI) / 180, 1);
      legs.push([prev, R, turned]);
      prev = turned;
    }
    return legs;
  };
  const ShowHint = (R1, R2, centroid) => {
    const d3 = 0.017453292519943295;
    let k = (R1.angle + R2.angle + 1080) % 360;
    k = k === 0 ? 1 : 0;
    const s6 = Rotate(R1, R2, d3 * (idiv(R1.angle, 2) + k), -1);
    const s7 = Rotate(R2, R1, (d3 * R2.angle) / 2.0, 1);
    const O = Intersect(R1, s6, R2, s7);
    const s9 = Rotate(O, centroid, d3 * (R1.angle + R2.angle), 1);
    return { O, s9 };
  };
  // CTKNumber.IsHit + UpdateFast with increment 1 and no limits
  const press = (value, x, left, width) => value + (x > left + idiv(width, 2) ? 1 : -1);
  return { Rotate, Intersect, init, GetPoint, GetAverage, RotateAll, Path, ShowHint, press };
})();

const applet = A.init(400, 300);
const shape = C.start({ random: rng(7) }).vertices;
const at = (alpha, beta, extra) => Object.assign(C.start({ vertices: shape }), { alpha, beta }, extra);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({ random: rng(3) });
  equal("centres as in init(), integer division", [s.p, s.q],
    [{ x: applet.R1.x, y: applet.R1.y }, { x: applet.R2.x, y: applet.R2.y }]);
  equal("opening angles", [s.alpha, s.beta], [applet.R1.angle, applet.R2.angle]);
  equal("opens in Drag cursor with nothing ticked",
    [s.mode, s.showHint, s.showRotations, s.showIntermediate], ["drag", false, false, false]);

  // GetPoint, same random stream
  let same = true;
  for (let seed = 1; seed <= 500; seed++) {
    const r = rng(seed);
    const mine = C.randomShape(rng(seed));
    const theirs = Array.from({ length: 7 }, () => A.GetPoint(400, 300, r));
    same = same && mine.length === 7 && mine.every((p, i) => near(p, theirs[i], 0.008));
  }
  check("500 starting shapes match GetPoint, seven corners each", same);

  check("a demo never ends", C.result(s) === null);
  check("angles cannot change under Drag cursor", C.move(s, { type: "angle", which: "alpha", delta: 1 }) === null);
  const angles = C.move(s, { type: "mode", value: "angles" });
  check("corners cannot be dragged under Change angles",
    C.move(angles, { type: "vertex", index: 0, point: { x: 1, y: 1 } }) === null &&
    C.move(angles, { type: "shape", dx: 1, dy: 1 }) === null);
  check("bad moves are refused", [
    { type: "angle", which: "gamma", delta: 1 }, { type: "angle", which: "alpha", delta: 0.5 },
    { type: "angle", which: "alpha", delta: 0 }, { type: "angle", which: "alpha", delta: 1e9 },
    { type: "mode", value: "x" }, { type: "option", key: "mode", value: true }, { type: "nothing" },
  ].every((m) => C.move(angles, m) === null));
  check("no seventh corner index", C.move(s, { type: "vertex", index: 7, point: { x: 1, y: 1 } }) === null);

  // one press is one degree, up or down, with no limits (CTKNumber)
  let value = 45, state = angles;
  const r = rng(11);
  for (let i = 0; i < 3000; i++) {
    const x = r() < 0.2 ? 90 : 110; // left or right half of a 20-wide box at 90
    const nextValue = A.press(value, x, 90, 20);
    state = C.move(state, { type: "angle", which: "alpha", delta: nextValue - value });
    value = nextValue;
  }
  check("repeated presses agree and pass 360", state.alpha === value && value > 360, `${state.alpha}`);
  let down = angles;
  for (let i = 0; i < 200; i++) down = C.move(down, { type: "angle", which: "beta", delta: -1 });
  equal("an angle can go negative", down.beta, -100);

  const moved = C.move(s, { type: "vertex", index: 2, point: { x: 9999, y: -50 } });
  equal("a corner stops at the edge of the canvas", moved.vertices[2], { x: 400, y: 0 });
  check("moves do not change what they are given", s.vertices[2].x !== 400);
  const slid = C.move(s, { type: "shape", dx: -1000, dy: 4 });
  check("the whole shape slides rigidly and stops at the edge",
    Math.min(...slid.vertices.map((v) => v.x)) === 0 &&
    slid.vertices.every((v, i) => Math.abs((v.x - slid.vertices[0].x) - (s.vertices[i].x - s.vertices[0].x)) < 0.02));
  const reset = C.move(down, { type: "reset", random: rng(5) });
  equal("reset is a fresh start", reset, C.start({ random: rng(5) }));
}

/* ----------------------------------- 2. the same picture as the applet */

{
  let images = true, paths = true, centroid = true;
  for (let alpha = -400; alpha <= 760; alpha += 7) {
    for (let beta = -400; beta <= 760; beta += 11) {
      const s = at(alpha, beta);
      const R1 = { x: s.p.x, y: s.p.y, angle: alpha }, R2 = { x: s.q.x, y: s.q.y, angle: beta };
      const g = C.compute(s);
      const mid = A.RotateAll(R1, shape), end = A.RotateAll(R2, mid);
      images = images && g.middle.every((v, i) => near(v, mid[i])) && g.image.every((v, i) => near(v, end[i]));
      const c = A.GetAverage(shape);
      centroid = centroid && near(c, g.centroid);
      const legs = A.Path([R1, R2], c);
      paths = paths && near(legs[0][2], g.centroid1) && near(legs[1][0], g.centroid1) && near(legs[1][2], g.centroid2);
    }
  }
  check("intermediate and final shapes match update()", images);
  check("the average of the corners matches GetAverage", centroid);
  check("the pink path matches SRotations.Draw", paths);

  // pinned from the applet's class files in a JVM: alpha 45, beta 100, point (300, 230)
  const s = at(45, 100);
  check("image of (300,230) as the JVM computed it",
    near(C.both(s, { x: 300, y: 230 }), { x: 7.488686138836556, y: 143.99126422899033 }, 1e-9));
  const hint = A.ShowHint(applet.R1, applet.R2, { x: 300, y: 230 });
  check("the transcribed hint matches the JVM",
    near(hint.O, { x: 166.67349769403936, y: 140.13051185208425 }, 1e-9) &&
    near(hint.s9, { x: 5.91180002363663, y: 142.98667698031625 }, 1e-9));
  check("the applet's opening hint misses the real image (45/2 taken as 22)",
    dist(hint.s9, C.both(s, { x: 300, y: 230 })) > 1.5);
  check("the core's centre carries that point to the real image",
    near(C.rotate(C.product(s).center, { x: 300, y: 230 }, 145), C.both(s, { x: 300, y: 230 }), 1e-8));
}

/* -------------------------- 3. every pair of whole angles, 0..359 */

const P = C.P, Q = C.Q;
const dirAngle = (v, a, b) => // directed angle at v from ray va to ray vb, degrees in [0,360)
  mod(((Math.atan2(b.y - v.y, b.x - v.x) - Math.atan2(a.y - v.y, a.x - v.x)) * 180) / Math.PI);
const angleGap = (a, b) => Math.min(mod(a - b), mod(b - a));
const plain = (v, a, b) => { const d = dirAngle(v, a, b); return Math.min(d, 360 - d); };

// h(z) = u z + w, solved with complex numbers (y down is just a mirrored plane)
function complexProduct(alpha, beta) {
  const cis = (d) => [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)];
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const p = [P.x, P.y], q = [Q.x, Q.y], a = cis(alpha), b = cis(beta);
  const w = add(sub(q, mul(b, q)), mul(b, sub(p, mul(a, p))));
  const u = mul(a, b);
  if (mod(alpha + beta) === 0) return { shift: w };
  const den = sub([1, 0], u), n = den[0] ** 2 + den[1] ** 2;
  const z = mul(w, [den[0] / n, -den[1] / n]);
  return { center: { x: z[0], y: z[1] } };
}

{
  const tally = { rotation: 0, translation: 0, identity: 0 };
  let single = true, complexSame = true, isometry = true, slide = true, slideLength = true, noFixed = true;
  let bisectors = 0, bisectorsOk = true, noBisector = 0, directed = true, unsignedFails = 0, unsignedTried = 0, unsignedRule = true;
  let commute = true;
  let mirror = true, appletEven = true, appletOddHits = [], appletNothing = [], appletOdd = 0, worst = 0, fudge = true, halfLines = true;
  const probe = { x: 301, y: 223 };
  for (let alpha = 0; alpha < 360; alpha++) {
    for (let beta = 0; beta < 360; beta++) {
      const s = { p: P, q: Q, alpha, beta };
      const pr = C.product(s);
      tally[pr.type]++;
      const cx = complexProduct(alpha, beta);
      const image = C.both(s, probe), image2 = C.both(s, P);
      const swapped = { p: Q, q: P, alpha: beta, beta: alpha };
      const sameMap = near(image, C.both(swapped, probe), 1e-8) && near(image2, C.both(swapped, P), 1e-8);
      commute = commute && sameMap === (alpha === 0 || beta === 0);
      const scale = pr.center ? 1 + dist(pr.center, P) : 1;
      isometry = isometry && Math.abs(dist(image, image2) - dist(probe, P)) < 1e-8;
      if (pr.type === "rotation") {
        const O = pr.center;
        complexSame = complexSame && dist(O, cx.center) < 1e-9 * scale;
        single = single && pr.angle === mod(alpha + beta) &&
          dist(C.rotate(O, probe, alpha + beta), image) < 1e-9 * scale &&
          dist(C.rotate(O, Q, alpha + beta), C.both(s, Q)) < 1e-9 * scale;
        // the page's construction
        const P1 = C.turnQ(s, P);              // P' = g_Q(P)
        const Q1 = C.rotate(P, Q, -alpha);     // g_P carries Q' onto Q
        if (alpha === 0 || beta === 0) {
          noBisector++;
          bisectorsOk = bisectorsOk && (alpha === 0 ? dist(Q1, Q) < 1e-9 : dist(P1, P) < 1e-9);
        } else {
          bisectors++;
          const bis = (a, b) => {
            const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            return [m, { x: m.x - (b.y - a.y), y: m.y + (b.x - a.x) }];
          };
          const [a1, a2] = bis(P, P1), [b1, b2] = bis(Q, Q1);
          const X = C.meet(a1, a2, b1, b2);
          bisectorsOk = bisectorsOk && X !== null && dist(X, O) < 1e-7 * scale &&
            Math.abs(dist(O, P) - dist(O, P1)) < 1e-9 * scale &&
            Math.abs(dist(O, Q) - dist(O, Q1)) < 1e-9 * scale;
          // directed angles: POP' = Q'OQ = PQP' + Q'PQ
          const lhs = dirAngle(O, P, P1), mid = dirAngle(O, Q1, Q);
          const t1 = dirAngle(Q, P, P1), t2 = dirAngle(P, Q1, Q);
          directed = directed && angleGap(lhs, mid) < 1e-5 && angleGap(lhs, t1 + t2) < 1e-5 &&
            angleGap(t1, beta) < 1e-6 && angleGap(t2, alpha) < 1e-6;
          // the same sentence read with ordinary (unsigned) angles
          unsignedTried++;
          const holds = Math.abs(plain(O, P, P1) - (plain(Q, P, P1) + plain(P, Q1, Q))) <= 1e-5;
          if (!holds) unsignedFails++;
          // ordinary angles only add up when both turns go the same way and total at most 180
          const sameWay = (alpha < 180 && beta < 180 && alpha + beta <= 180) ||
            (alpha > 180 && beta > 180 && alpha + beta >= 540);
          unsignedRule = unsignedRule && holds === sameWay;
        }
        // the two half-angle lines pass through O
        const l1 = C.rotate(P, Q, -alpha / 2), l2 = C.rotate(Q, P, beta / 2);
        const off = (a, b) => Math.abs((b.x - a.x) * (O.y - a.y) - (b.y - a.y) * (O.x - a.x)) / dist(a, b);
        halfLines = halfLines && off(P, l1) < 1e-9 * scale && off(Q, l2) < 1e-9 * scale;
        // the other order: same angle, centre mirrored in line PQ
        const other = C.product({ p: Q, q: P, alpha: beta, beta: alpha });
        mirror = mirror && other.type === "rotation" && other.angle === pr.angle &&
          dist(other.center, { x: O.x, y: 2 * P.y - O.y }) < 1e-8 * scale;
        // the applet's hint
        const h = A.ShowHint({ x: P.x, y: P.y, angle: alpha }, { x: Q.x, y: Q.y, angle: beta }, probe);
        const err = dist(h.O, O);
        if (alpha % 2 === 0) appletEven = appletEven && err < 1e-7 * scale;
        else {
          appletOdd++;
          if (err <= 1e-6) appletOddHits.push(beta);
          if (Number.isNaN(err)) appletNothing.push(mod(alpha + beta));
          // how far the drawn "image" lands from the real one, away from near-slides
          if (angleGap(alpha + beta, 0) >= 30) worst = Math.max(worst, dist(h.s9, image));
        }
      } else {
        const shift = pr.type === "translation" ? pr.shift : { x: 0, y: 0 };
        slide = slide && Math.abs(cx.shift[0] - shift.x) < 1e-8 && Math.abs(cx.shift[1] - shift.y) < 1e-8 &&
          near(image, { x: probe.x + shift.x, y: probe.y + shift.y }, 1e-8) &&
          near(image2, { x: P.x + shift.x, y: P.y + shift.y }, 1e-8);
        const L = 2 * dist(P, Q) * Math.abs(Math.sin((alpha * Math.PI) / 360));
        slideLength = slideLength && Math.abs(Math.hypot(shift.x, shift.y) - L) < 1e-8;
        if (pr.type === "translation") {
          noFixed = noFixed && pr.center === undefined && Math.hypot(shift.x, shift.y) > 1;
          // the applet invents a centre here, and it does not take the point to its image
          const h = A.ShowHint({ x: P.x, y: P.y, angle: alpha }, { x: Q.x, y: Q.y, angle: beta }, probe);
          fudge = fudge && Number.isFinite(h.O.x) && near(h.s9, probe, 1e-6) && dist(h.s9, image) > 1;
        }
      }
    }
  }
  equal("rotation, slide or nothing over all 129600 pairs", tally,
    { rotation: 129240, translation: 359, identity: 1 });
  check("a rotation: one turn through alpha + beta about O does the same", single);
  check("O agrees with the complex-number solution", complexSame);
  check("distances are kept", isometry);
  check("otherwise it is a slide (or nothing), as complex numbers say", slide);
  check("the slide is 2 PQ |sin(alpha/2)| long", slideLength);
  check("PAGE CLAIM FALSE: 359 pairs are not trivial yet have no centre", noFixed && tally.translation === 359);
  check("page's construction finds O whenever both turns move something", bisectorsOk && bisectors === 128522,
    `${bisectors}`);
  equal("pairs with one turn trivial, where one segment PP' or QQ' vanishes", noBisector, 718);
  check("POP' = Q'OQ = PQP' + Q'PQ for directed angles", directed);
  check("read as ordinary angles the equation fails for many pairs", unsignedFails > 0 && unsignedFails < unsignedTried,
    `${unsignedFails} of ${unsignedTried}`);
  equal("unsigned failures", [unsignedFails, unsignedTried], [96302, 128522]);
  check("ordinary angles add only for same-way turns totalling at most 180", unsignedRule);
  check("the half-angle lines through P and Q both pass through O", halfLines);
  check("swapping the order mirrors the centre in line PQ", mirror);
  check("the two orders agree only when one turn is 0 degrees", commute);
  check("the applet's hint is right for even alpha", appletEven);
  check("and wrong for every odd alpha unless beta is 0",
    appletOdd === 64620 && appletOddHits.length === 179 && appletOddHits.every((b) => b === 0),
    `${appletOddHits.length}/${appletOdd}`);
  check("for odd alpha with alpha + beta one degree over a full turn it finds no centre at all",
    appletNothing.length === 180 && appletNothing.every((m) => m === 1), `${appletNothing.length}`);
  check("its drawn image misses by several units even far from a slide", worst > 5 && worst < 30, `${worst}`);
  check("its one-degree fudge draws a centre for a slide", fudge);
  const s = at(120, 120);
  const O = C.product(s).center;
  check("example in the maths section: 120 and 120",
    Math.abs(plain(O, P, C.turnQ(s, P)) - 120) < 1e-6 &&
    Math.abs(plain(Q, P, C.turnQ(s, P)) + plain(P, C.rotate(P, Q, -120), Q) - 240) < 1e-6);
}

/* ----------------------------------------- 4. other centres, and angles */

{
  const r = rng(99);
  let ok = true, periodic = true;
  for (let i = 0; i < 20000; i++) {
    const s = {
      p: { x: r() * 400, y: r() * 300 }, q: { x: r() * 400, y: r() * 300 },
      alpha: Math.floor(r() * 2000) - 1000, beta: Math.floor(r() * 2000) - 1000,
    };
    const pr = C.product(s), v = { x: r() * 400, y: r() * 300 };
    if (pr.type === "rotation") {
      ok = ok && dist(C.rotate(pr.center, v, s.alpha + s.beta), C.both(s, v)) < 1e-8 * (1 + dist(pr.center, v));
    } else {
      ok = ok && dist(C.both(s, v), { x: v.x + (pr.shift ? pr.shift.x : 0), y: v.y + (pr.shift ? pr.shift.y : 0) }) < 1e-7;
    }
    const turned = C.product(Object.assign({}, s, { alpha: s.alpha + 360, beta: s.beta - 720 }));
    periodic = periodic && turned.type === pr.type && (!pr.center || near(turned.center, pr.center, 1e-6 * (1 + dist(pr.center, v))));
  }
  check("random centres and angles outside 0..359", ok);
  check("adding full turns changes nothing", periodic);
  const same = C.product({ p: P, q: P, alpha: 30, beta: 40 });
  check("a shared centre stays the centre", same.type === "rotation" && near(same.center, P));
  equal("a shared centre with opposite turns does nothing", C.product({ p: P, q: P, alpha: 30, beta: -30 }).type, "identity");
}

/* ---------------------------------------------------------- 5. the view */

{
  let fits = true, shaped = true;
  const r = rng(5);
  for (let alpha = 0; alpha < 360; alpha += 5) {
    for (let beta = 0; beta < 360; beta += 5) {
      const s = Object.assign(C.start({ random: r }), { alpha, beta });
      const v = C.view(s), g = C.compute(s);
      shaped = shaped && Math.abs(v.width * 3 - v.height * 4) < 1e-6 && v.width >= 440 - 1e-9;
      fits = fits && s.vertices.concat(g.middle, g.image).every((p) =>
        p.x >= v.x && p.x <= v.x + v.width && p.y >= v.y && p.y <= v.y + v.height);
    }
  }
  check("all three shapes are inside the view", fits);
  check("the view keeps a 4:3 shape and never shrinks below the canvas", shaped);
}

done("rotation-transform");
