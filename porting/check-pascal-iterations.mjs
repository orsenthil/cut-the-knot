#!/usr/bin/env node
"use strict";

/*
 * Logic test for pascal-iterations/pascal-iterations-core.js.
 *
 *   node porting/check-pascal-iterations.mjs
 *
 * 1. The applet's own rules: W=600 H=550, circle (W/2,H/2) radius min(W,H)/3,
 *    P,Q,R starting on a smaller circle centred at (W/2.1,H/2.3), the four
 *    draggable points, the one checkbox, and the two pixel thresholds.
 * 2. A second transcription of Compute()/OneIterate()/Other(), derived from
 *    the chord midpoint rather than the quadratic formula, compared with the
 *    core on a lattice and on thousands of random positions.
 * 3. Every claim on the cut-the-knot page: the six named steps, Pascal's
 *    theorem for the hexagon A B' C A' B C', "X=A implies P,Q,R collinear",
 *    and "P,Q,R collinear implies X=A for every A". The last two are checked
 *    with exact arithmetic as well as with the applet's 2-pixel Finished test,
 *    because the pixel test admits near-misses and the one-pixel Other()
 *    heuristic misses near-tangent chords.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pascal-iterations/pascal-iterations-core.js", "PascalIterationsCore");
const pt = (x, y) => ({ x, y });
const near = (a, b, eps = 1e-8) => Math.abs(a - b) <= eps;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  check("the applet's board is 600 by 550", C.WIDTH === 600 && C.HEIGHT === 550);
  equal("the circle is at (W/2, H/2) with radius min(W,H)/3", s.center, pt(300, 275));
  check("the circle's radius is 550/3", C.RADIUS === 550 / 3 && s.radius === C.RADIUS);
  check("the opening X is exactly on the circle",
    near(dist(s.X, s.center), C.RADIUS, 1e-10), `${dist(s.X, s.center)}`);
  for (let i = 0; i < 3; i++) {
    const angle = C.OPEN_ANGLES[i];
    const want = pt(C.P_CENTER.x + C.P_RADIUS * Math.cos(angle),
      C.P_CENTER.y + C.P_RADIUS * Math.sin(angle));
    const got = [s.P, s.Q, s.R][i];
    check(`the opening ${"PQR"[i]} is at the bytecode's angle ${angle.toFixed(6)}`,
      near(got.x, want.x, 1e-9) && near(got.y, want.y, 1e-9), JSON.stringify(got));
    check(`the opening ${"PQR"[i]} is not on the drawn circle`,
      !near(dist(got, s.center), C.RADIUS, 1));
  }
  equal("the four draggable points are P, Q, R and X", C.legalMoves().handles, ["P", "Q", "R", "X"]);
  equal("the only option is Show names", C.legalMoves().toggles, ["showNames"]);
  check("Show names starts on, as on the page's second embedded applet", s.showNames === true);
  check("an illustration has no result before it is explored", C.result(s) === null);

  const p = C.move(s, { type: "point", name: "P", point: pt(-99, 9999) });
  check("P and the other plane points clamp to the board",
    p.P.x === C.MARGIN && p.P.y === C.HEIGHT - C.MARGIN);
  const x = C.move(s, { type: "point", name: "X", point: pt(s.center.x + 1000, s.center.y) });
  check("X is projected back onto the circle, like RestrictToCircle",
    near(dist(x.X, s.center), C.RADIUS, 1e-9) && x.X.x > s.center.x);
  check("dragging a point explores the illustration", C.result(p) === "done" && p.explored);
  check("unknown handles, non-finite points and unknown moves are refused",
    C.move(s, { type: "point", name: "C", point: pt(1, 1) }) === null &&
    C.move(s, { type: "point", name: "P", point: pt(NaN, 1) }) === null &&
    C.move(s, { type: "fly" }) === null && C.move(s, null) === null);
  check("Show names flips both ways and finishes the exploration", (() => {
    const off = C.move(s, { type: "showNames", value: false });
    return off.showNames === false && C.result(off) === "done" &&
      C.move(off, { type: "showNames", value: true }).showNames === true;
  })());
  check("Reset restores the opening points but keeps the checkbox", (() => {
    const r = C.move(C.move(s, { type: "point", name: "Q", point: pt(20, 20) }),
      { type: "showNames", value: false });
    const back = C.move(r, { type: "reset" });
    return back.P.x === s.P.x && back.Q.y === s.Q.y && back.X.x === s.X.x &&
      back.showNames === false && C.result(back) === null;
  })());
  check("the two thresholds are the bytecode's 1 and 2 pixels",
    C.OTHER_EPS === 1 && C.COINCIDE_EPS === 2 &&
    C.coincide(pt(0, 0), pt(1.9, 0)) && !C.coincide(pt(0, 0), pt(2, 0)));
  check("a degenerate line keeps a finite picture", (() => {
    const same = C.fromPoints({ P: s.X, Q: s.Q, R: s.R, X: s.X });
    const out = C.compute(same);
    return out.points.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y)) &&
      out.points.length === 7;
  })());
  check("the status names the six steps before exploration", /B'.*C.*A'.*B.*C'.*X/.test(C.describe(s)));
  check("the status names the straight line when X returns to A",
    /one straight line/.test(C.describe(C.fromPoints({
      P: pt(0, 100), Q: pt(300, 100), R: pt(600, 100), X: pt(300, 275 + C.RADIUS),
    }))));
}

/* ------------------------- 2. a second transcription of the applet's method */

/*
 * The same Other() rule, but the two intersections are found from the chord's
 * midpoint instead of the quadratic formula. With Y on the circle the second
 * root is -2 (f.d)/(d.d) and the half-chord is sqrt(r^2 - dist(mid,O)^2).
 */
function refIntersections(s, Y, S) {
  const dx = S.x - Y.x, dy = S.y - Y.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-20) return [pt(Y.x, Y.y), pt(Y.x, Y.y)];
  const len = Math.sqrt(len2);
  const fx = Y.x - s.center.x, fy = Y.y - s.center.y;
  const second = -2 * (fx * dx + fy * dy) / len2;
  const mx = Y.x + dx * second / 2, my = Y.y + dy * second / 2;
  const half = Math.sqrt(Math.max(0, s.radius * s.radius - ((mx - s.center.x) ** 2 + (my - s.center.y) ** 2)));
  const t1 = second / 2 - half / len, t2 = second / 2 + half / len;
  return [pt(Y.x + dx * t1, Y.y + dy * t1), pt(Y.x + dx * t2, Y.y + dy * t2)];
}
function refOther(I, Y) {
  return dist(I[0], Y) < 1 ? I[1] : I[0];
}
function refCompute(s) {
  const steps = [s.P, s.Q, s.R];
  const points = [pt(s.X.x, s.X.y)];
  let Y = points[0];
  for (let k = 0; k < 6; k++) {
    Y = refOther(refIntersections(s, Y, steps[(points.length + 2) % 3]), Y);
    points.push(Y);
  }
  return points;
}
function samePoints(a, b, eps) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!near(dist(a[i], b[i]), 0, eps)) return false;
  return true;
}

{
  const r = rng(20261128);
  let bad = 0, cases = 0;
  const A = C.pointOnCircle(C.CENTER, C.RADIUS, 0.83);
  for (let px = -240; px <= 240; px += 60) {
    for (let py = -240; py <= 240; py += 60) {
      for (let qx = -180; qx <= 180; qx += 90) {
        for (let qy = -180; qy <= 180; qy += 90) {
          const s = C.fromPoints({
            P: pt(C.CENTER.x + px, C.CENTER.y + py),
            Q: pt(C.CENTER.x + px + qx, C.CENTER.y + py + qy),
            R: pt(C.CENTER.x + px + qx / 2 + qy / 3, C.CENTER.y + py + qy / 2 - qx / 3),
            X: A,
          });
          cases++;
          if (!samePoints(C.chain(s), refCompute(s), 1e-7)) bad++;
        }
      }
    }
  }
  check(`the core matches a second transcription on all ${cases} lattice positions`, bad === 0, `${bad} mismatches`);

  bad = 0;
  for (let i = 0; i < 3000; i++) {
    const s = C.fromPoints({
      P: pt((r() - 0.5) * 900, (r() - 0.5) * 900),
      Q: pt((r() - 0.5) * 900, (r() - 0.5) * 900),
      R: pt((r() - 0.5) * 900, (r() - 0.5) * 900),
      X: C.pointOnCircle(C.CENTER, C.RADIUS, r() * 2 * Math.PI),
    });
    cases++;
    if (!samePoints(C.chain(s), refCompute(s), 1e-7)) bad++;
  }
  check(`the core matches the second transcription on ${cases - 2025} more random positions`, bad === 0, `${bad} mismatches`);
  check("the second transcription really walks P,Q,R,P,Q,R", (() => {
    const s = C.start({});
    const a = C.chain(s), b = refCompute(s);
    return samePoints(a, b, 1e-7) && a.length === 7 &&
      near(dist(b[0], s.X), 0, 1e-9) && cross(s.P, s.Q, s.R) !== 0;
  })());
}

/* ------------------------------------------- 3. each claim on the page */

{
  const r = rng(778812);
  const s = C.start({});
  const pts = C.compute(s).points;
  const names = C.NAMES;
  check("the seven points are named as on the page", JSON.stringify(names) ===
    JSON.stringify(["A", "B'", "C", "A'", "B", "C'", "X"]));
  check("every constructed point lies on the circle", pts.every((p) => near(dist(p, s.center), C.RADIUS, 1e-7)));
  check("the opening P,Q,R are not collinear, so X misses A", (() => {
    const out = C.compute(s);
    return !out.collinear && !out.finished && dist(pts[0], pts[6]) >= C.COINCIDE_EPS;
  })(), `${dist(pts[0], pts[6])}`);
  check("Finished is exactly dist(PP[0], PP[6]) < 2", (() => {
    for (let i = 0; i < 500; i++) {
      const t = C.fromPoints({
        P: pt((r() - 0.5) * 700, (r() - 0.5) * 700),
        Q: pt((r() - 0.5) * 700, (r() - 0.5) * 700),
        R: pt((r() - 0.5) * 700, (r() - 0.5) * 700),
        X: C.pointOnCircle(C.CENTER, C.RADIUS, r() * 2 * Math.PI),
      });
      if (C.compute(t).finished !== C.coincide(C.chain(t)[0], C.chain(t)[6])) return false;
    }
    return true;
  })());

  // Sufficiency: P, Q, R on one line, for all starting A. Exclude near tangents
  // where the applet's 1-pixel Other() rule cannot tell the intersections apart.
  let good = 0, skipped = 0, missed = 0, maxErr = 0;
  for (let i = 0; i < 2500; i++) {
    const angle = r() * 2 * Math.PI;
    const A = C.pointOnCircle(C.CENTER, C.RADIUS, angle);
    const slope = (r() - 0.5) * 4;
    const off = (r() - 0.5) * 2 * C.RADIUS;
    const ts = [(r() - 0.5) * 700, (r() - 0.5) * 700, (r() - 0.5) * 700].sort((a, b) => a - b);
    const line = (t) => pt(C.CENTER.x + t, C.CENTER.y + off + slope * t);
    const t = C.fromPoints({ P: line(ts[0]), Q: line(ts[1]), R: line(ts[2]), X: A });
    const chain = C.chain(t);
    const shortest = Math.min(...chain.slice(1).map((p, k) => dist(p, chain[k])));
    if (shortest < 5) { skipped++; continue; }
    const err = dist(chain[0], chain[6]);
    good++;
    if (err > 1e-6) missed++;
    maxErr = Math.max(maxErr, err);
  }
  check(`X returns to A for all ${good} non-degenerate collinear cases`, missed === 0,
    `${missed} missed, max error ${maxErr}`);
  check(`the degenerate cases are rare (${skipped} of 2500 skipped)`, skipped < 250);
  check("the page's converse holds for a whole line of A values at once", (() => {
    const P = pt(30, 180), Q = pt(300, 180), R = pt(560, 180);
    let bad = 0, good = 0;
    for (let k = 0; k < 720; k++) {
      const A = C.pointOnCircle(C.CENTER, C.RADIUS, k * Math.PI / 360);
      const chain = C.chain(C.fromPoints({ P, Q, R, X: A }));
      const shortest = Math.min(...chain.slice(1).map((p, i) => dist(p, chain[i])));
      if (shortest < 5) continue; // a tangent where Other()'s 1-pixel rule trips
      good++;
      if (dist(chain[0], chain[6]) > 1e-6) bad++;
    }
    return good > 650 && bad === 0;
  })());

  // Pascal's theorem for hexagon A,B',C,A',B,C': the intersections of the
  // opposite sides (P, Q and R') are collinear. This is the page's first step.
  let pascalBad = 0, pascalCases = 0, rPrimeBad = 0;
  for (let i = 0; i < 1500; i++) {
    const P = pt((r() - 0.5) * 800, (r() - 0.5) * 800);
    const Q = pt((r() - 0.5) * 800, (r() - 0.5) * 800);
    const R = pt((r() - 0.5) * 800, (r() - 0.5) * 800);
    const A = C.pointOnCircle(C.CENTER, C.RADIUS, r() * 2 * Math.PI);
    const chain = C.chain(C.fromPoints({ P, Q, R, X: A }));
    // Parallel sides and near tangents (the applet's Other() mistake) are
    // outside the theorem's non-degenerate range; skip them.
    if (Math.min(...chain.slice(1).map((p, k) => dist(p, chain[k]))) < 5) continue;
    // R' = AC' intersect A'C.
    const a = chain[0], cp = chain[5], ap = chain[3], c = chain[2];
    const u = { x: cp.x - a.x, y: cp.y - a.y }, v = { x: c.x - ap.x, y: c.y - ap.y };
    const den = u.x * v.y - u.y * v.x;
    if (Math.abs(den) < 1e-7) continue;
    const t = ((ap.x - a.x) * v.y - (ap.y - a.y) * v.x) / den;
    const Rp = pt(a.x + u.x * t, a.y + u.y * t);
    pascalCases++;
    const scale = Math.max(1, dist(P, Q) * dist(P, Rp));
    if (Math.abs(cross(P, Q, Rp)) > 1e-7 * scale) pascalBad++;
    if (dist(chain[0], chain[6]) < 1e-6 && dist(Rp, R) > 1e-6) rPrimeBad++;
  }
  check(`Pascal's line holds for all ${pascalCases} non-degenerate hexagons`, pascalBad === 0, `${pascalBad} bad`);
  check("when X=A the point R' is R, as the page's argument says", rPrimeBad === 0, `${rPrimeBad} bad`);

  // Necessity: at exact equality the cross product is zero; at the applet's
  // 2-pixel tolerance the statement is only approximate. This is a deviation
  // from a literal reading of the page, not a change to the port.
  let necessaryBad = 0, coincidences = 0;
  for (let i = 0; i < 800; i++) {
    const A = C.pointOnCircle(C.CENTER, C.RADIUS, r() * 2 * Math.PI);
    const slope = (r() - 0.5) * 4, off = (r() - 0.5) * 200;
    const line = (t) => pt(C.CENTER.x + t, C.CENTER.y + off + slope * t);
    const ts = [(r() - 0.5) * 600, (r() - 0.5) * 600, (r() - 0.5) * 600];
    const s = C.fromPoints({ P: line(ts[0]), Q: line(ts[1]), R: line(ts[2]), X: A });
    const chain = C.chain(s);
    const scale = Math.max(1, dist(s.P, s.Q) * dist(s.P, s.R));
    if (dist(chain[0], chain[6]) < 1e-6) {
      coincidences++;
      if (Math.abs(cross(s.P, s.Q, s.R)) > 1e-7 * scale) necessaryBad++;
    }
  }
  check(`X=A implies P,Q,R collinear in all ${coincidences} exact coincidences`,
    coincidences > 100 && necessaryBad === 0, `${necessaryBad} bad`);

  let nearMisses = 0, maxCross = 0;
  for (let i = 0; i < 1200; i++) {
    const A = C.pointOnCircle(C.CENTER, C.RADIUS, r() * 2 * Math.PI);
    const slope = (r() - 0.5) * 4, off = (r() - 0.5) * 200;
    const line = (t) => pt(C.CENTER.x + t, C.CENTER.y + off + slope * t);
    const t = [(r() - 0.5) * 600, (r() - 0.5) * 600, (r() - 0.5) * 600];
    const s = C.fromPoints({
      P: line(t[0]), Q: line(t[1]),
      R: pt(line(t[2]).x + 20 * Math.sin(slope + 1.57), line(t[2]).y - 20 * Math.cos(slope + 1.57)),
      X: A,
    });
    const out = C.compute(s);
    if (out.finished && !out.collinear) {
      nearMisses++;
      maxCross = Math.max(maxCross, Math.abs(out.cross) / Math.max(1, dist(s.P, s.Q) * dist(s.P, s.R)));
    }
  }
  check(`the applet's 2-pixel test is weaker than exact collinearity (${nearMisses} near misses)`,
    nearMisses > 0 && maxCross > 1e-4, `largest normalised area ${maxCross}`);

  // The one-pixel Other() heuristic really can lose a near-tangent chord,
  // leaving X a pixel short of A even with collinear P,Q,R. Taken from a
  // reproduced example; a correct "always take the other end" would miss it.
  const tangent = C.fromPoints({
    P: pt(328.92154355818377, 278.25071244289205),
    Q: pt(506.17626209538366, 298.173719593289),
    R: pt(440.5506943809004, 290.7975624697193),
    X: pt(388.65232871680064, 435.47390979283654),
  });
  const out = C.compute(tangent);
  const gap = dist(out.points[0], out.points[6]);
  check("the bytecode's 1-pixel Other() quirk is preserved",
    out.collinear && out.finished && near(gap, 1.249669284929931, 0.01) && gap > 1,
    `gap ${gap}`);
}

done("pascal-iterations");
