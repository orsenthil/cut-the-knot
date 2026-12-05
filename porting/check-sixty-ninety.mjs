#!/usr/bin/env node
"use strict";

/*
 * Logic test for sixty-ninety/sixty-ninety-core.js.
 *
 *   node porting/check-sixty-ninety.mjs
 *
 * 1. A second transcription of SixtyNinetyCanvas.Compute and the GeoSDoub
 *    methods it calls, written from the byte code with complex numbers and a
 *    parametric intersection, is compared with the core for A on a grid over
 *    the whole canvas and F on a grid along the base line.
 * 2. Every step of the page's argument (CAX = CAF = 60, AC an external
 *    bisector of ABF, G an excentre, FG and FH bisectors, supplementary,
 *    GFH = 90) is tested on every premise drawing of that grid, with bisector
 *    feet and excentres built from side lengths, not from the applet's method.
 * 3. What the applet does outside the premise (angle A = 60, no right angle)
 *    and the degenerate drawings.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("sixty-ninety/sixty-ninety-core.js", "SixtyNinetyCore");

const near = (a, b, eps = 1e-6) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps;
const len = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const same = (p, q, eps = 1e-6) => !!p && !!q && len(p, q) <= eps * (1 + Math.hypot(p.x, p.y));
function angle(v, p, q) {
  const ax = p.x - v.x, ay = p.y - v.y, bx = q.x - v.x, by = q.y - v.y;
  return Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180 / Math.PI;
}
const distToLine = (p, a, b) => Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len(a, b);
/** Foot of the bisector from v on pq, by the angle bisector theorem. */
function foot(v, p, q) {
  const m = len(v, p), n = len(v, q);
  return { x: (p.x * n + q.x * m) / (m + n), y: (p.y * n + q.y * m) / (m + n) };
}

/* ------------------------------------------- the applet, a second time */
const Ref = (() => {
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const mul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
  const sq = (p, q) => sub(p, q)[0] ** 2 + sub(p, q)[1] ** 2;
  const rot = (c, p, t, s) => add(c, mul(sub(p, c), [Math.cos(t), s * Math.sin(t)]));
  function meet(p, q, r, s) {
    const u = sub(q, p), w = sub(s, r);
    const cr = u[0] * w[1] - u[1] * w[0];
    if (Math.abs(cr) < 1) return null; // the applet's det is this cross product
    const d = sub(r, p);
    const t = (d[0] * w[1] - d[1] * w[0]) / cr;
    return [p[0] + t * u[0], p[1] + t * u[1]];
  }
  function bis(v, p, q) {
    if (!v || !p || !q) return null;
    const cos = (sq(v, p) + sq(v, q) - sq(p, q)) / 2 / Math.sqrt(sq(v, p)) / Math.sqrt(sq(v, q));
    const half = Math.acos(cos) / 2;
    if (Number.isNaN(half)) return null;
    const side = q[0] * (v[1] - p[1]) + q[1] * (p[0] - v[0]) + (v[0] * p[1] - p[0] * v[1]);
    return meet(v, rot(v, p, half, side > 0 ? 1 : -1), p, q);
  }
  function compute(a, f) {
    const l = [10, 250], r = [540, 250];
    const b = meet(a, rot(a, f, 1.0471975511965976, 1), l, r);
    const c = meet(a, rot(a, f, 1.0471975511965976, -1), l, r);
    const x = b && [2 * a[0] - b[0], 2 * a[1] - b[1]];
    return { b, c, x, g: bis(f, c, a), h: bis(f, b, a) };
  }
  return { compute };
})();

/* ------------------------------------------------- 1. the opening picture */
{
  const s = C.start({});
  equal("A starts at (w/2-5, h/2)", s.A, { x: 270, y: 150 });
  equal("F starts on the base under the middle", s.F, { x: 275, y: 250 });
  equal("base line from (10, 5h/6) to (w-10, 5h/6)", C.BASE, [{ x: 10, y: 250 }, { x: 540, y: 250 }]);
  equal("all three boxes start off", [s.showNames, s.showPremise, s.showStatement], [false, false, false]);
  check("a new picture is not finished", C.result(s) === null);
  const d = C.compute(s);
  check("the opening picture satisfies the premise", d.kind === "premise" && d.right);
  check("B left, C right at the start", d.B.x < s.F.x && d.C.x > s.F.x);
}

/* -------------------------------------------------- 2. options and moves */
{
  const s = C.start({});
  const t = C.withPoint(s, "A", { x: -50, y: 900 });
  equal("A is kept on the board", t.A, { x: 8, y: 292 });
  equal("the old position is untouched", s.A, { x: 270, y: 150 });
  const u = C.withPoint(s, "F", { x: 321, y: 12 });
  equal("F stays on the base line", u.F, { x: 321, y: 250 });
  equal("F is kept on the board", C.withPoint(s, "F", { x: 9000, y: 0 }).F, { x: 542, y: 250 });
  equal("GeoSDoub.NearestPoint's snap quirk by the left end", C.onBase({ x: 10.1, y: 250.2 }), { x: 10.1, y: 250.2 });
  check("a bad point is refused", C.withPoint(s, "A", { x: NaN, y: 1 }) === s);
  check("B cannot be dragged", C.withPoint(s, "B", { x: 1, y: 1 }) === s);
  for (const k of C.OPTION_KEYS) {
    const v = C.withOption(s, k, true);
    check(`${k} switches on and counts as exploring`, v[k] === true && C.result(v) === "done");
    check(`${k} switches off again`, C.withOption(v, k, false)[k] === false);
  }
  check("an unknown option is refused", C.withOption(s, "x", true) === s);
}

/* ---------------------- 3. the grid: second transcription and the claims */
{
  const tally = { total: 0, premise: 0, outside: 0, flat: 0, parallel: 0 };
  const bad = {};
  const want = (name, ok, detail) => { bad[name] = bad[name] || []; if (!ok) bad[name].push(detail); };
  const ys = [8, 40, 90, 150, 200, 235, 248, 249.9, 250, 251, 270, 292];
  for (let ax = 8; ax <= 542; ax += 11) {
    for (const ay of ys) {
      for (let fx = 8; fx <= 542; fx += 3) {
        const A = { x: ax, y: ay }, F = { x: fx, y: 250 };
        const d = C.compute({ A, F });
        const r = Ref.compute([ax, ay], [fx, 250]);
        const at = `A(${ax},${ay}) F(${fx})`;
        tally.total++;
        tally[d.kind]++;
        const pairs = [["B", d.B, r.b], ["C", d.C, r.c], ["X", d.X, r.x]];
        if (d.kind !== "flat") pairs.push(["G", d.G, r.g], ["H", d.H, r.h]);
        for (const [k, p, q] of pairs) {
          want("transcription", (!p && !q) || (!!p && !!q && same(p, { x: q[0], y: q[1] }, 1e-5)), `${at} ${k}`);
        }
        for (const k of ["B", "C", "X", "G", "H"]) want("nan", d[k] === null || C.finite(d[k]), `${at} ${k}`);
        want("nanAngles", [d.angleA, d.angleF].every((v) => v === null || Number.isFinite(v)), at);
        if (d.kind === "flat" || d.kind === "parallel") { want("honest", !d.right, at); continue; }
        // The wedge in which the premise holds: |Fx - Ax| < height / sqrt 3.
        const gap = Math.abs(fx - ax) - Math.abs(250 - ay) / Math.sqrt(3);
        want("wedge", (gap < 0) === (d.kind === "premise"), at);
        if (!d.G || !d.H) { want("honest", !d.right, at); continue; }
        const { B, C: Cc, X, G, H } = d;
        if (len(A, B) > 1e5 || len(A, Cc) > 1e5) continue;
        // BG and CH are the bisectors of the angles at B and C, premise or not.
        want("BG", same(G, foot(B, Cc, A), 1e-5), at);
        want("CH", same(H, foot(Cc, B, A), 1e-5), at);
        if (d.kind === "premise") {
          want("A120", near(angle(A, B, Cc), 120, 1e-6), at);
          want("AF bisects A", near(angle(A, B, F), 60) && near(angle(A, F, Cc), 60), at);
          want("CAX", near(angle(A, Cc, X), 60), at);
          want("X beyond A", near(angle(A, B, X), 180), at);
          want("AC external", near(angle(A, F, Cc), angle(A, Cc, X)), at);
          // G is the excentre of ABF opposite B.
          const a = len(B, F), b = len(A, F), f = len(A, B), den = a - b + f;
          const E = { x: (a * A.x - b * B.x + f * F.x) / den, y: (a * A.y - b * B.y + f * F.y) / den };
          want("excentre", same(G, E, 1e-5), at);
          const rad = distToLine(G, A, B);
          want("excircle", near(distToLine(G, B, F), rad, 1e-5 * (1 + rad)) && near(distToLine(G, A, F), rad, 1e-5 * (1 + rad)), at);
          want("FG", near(angle(F, A, G), angle(F, G, Cc), 1e-5), at);
          want("FH", near(angle(F, A, H), angle(F, H, B), 1e-5), at);
          want("supplementary", near(angle(F, A, B) + angle(F, A, Cc), 180, 1e-6), at);
          want("right", d.right && near(angle(F, G, H), 90, 1e-5), `${at} ${d.angleF}`);
        } else {
          want("A60", near(angle(A, B, Cc), 60, 1e-6), at);
          want("AF external when outside", near(angle(A, B, F) + angle(A, F, Cc), 180, 1e-6) &&
            near(Math.max(angle(A, B, F), angle(A, F, Cc)), 120, 1e-6), at);
          want("collinear", distToLine(F, G, H) < 1e-4 * (1 + len(F, G) / 100) || len(G, H) < 1e-6, at);
          want("no right angle", !d.right && (angle(F, G, H) < 1e-3 || angle(F, G, H) > 179.999), `${at} ${angle(F, G, H)}`);
        }
      }
    }
  }
  for (const [name, list] of Object.entries(bad)) {
    check(`grid: ${name}`, list.length === 0, `${list.length} failures, first ${list.slice(0, 3).join("; ")}`);
  }
  check("the grid is thorough", tally.total > 100000 && tally.premise > 5000 && tally.outside > 5000 && tally.flat > 1000,
    JSON.stringify(tally));
}

/* --------------------------- 4. the problem itself, without the applet */
{
  const r = rng(11);
  let worst = 0;
  for (let i = 0; i < 5000; i++) {
    const A = { x: r() * 400, y: r() * 300 }, t = r() * 7, m = 5 + r() * 200, n = 5 + r() * 200;
    const B = { x: A.x + m * Math.cos(t), y: A.y + m * Math.sin(t) };
    const Cc = { x: A.x + n * Math.cos(t + 2 * Math.PI / 3), y: A.y + n * Math.sin(t + 2 * Math.PI / 3) };
    worst = Math.max(worst, Math.abs(angle(foot(A, B, Cc), foot(B, Cc, A), foot(Cc, A, B)) - 90));
  }
  check("page: A = 120 makes GFH right, 5000 triangles", worst < 1e-6, String(worst));

  let below = 0, above = 0, wrong = 0;
  while (below + above < 20000) {
    const P = () => ({ x: r() * 500, y: r() * 500 });
    const A = P(), B = P(), Cc = P();
    const a = angle(A, B, Cc);
    if (a < 2 || a > 176 || angle(B, A, Cc) < 2 || angle(Cc, A, B) < 2 || Math.abs(a - 120) < 0.5) continue;
    const g = angle(foot(A, B, Cc), foot(B, Cc, A), foot(Cc, A, B));
    if (a < 120) { below++; if (!(g < 90)) wrong++; } else { above++; if (!(g > 90)) wrong++; }
  }
  check("converse: GFH < 90 below 120 and > 90 above it", wrong === 0 && above > 500, `${wrong} of ${below + above}`);
}

/* --------------------------------------------------- 5. degenerate cases */
{
  const flat = C.compute({ A: { x: 100, y: 250 }, F: { x: 300, y: 250 } });
  check("A on the base: flat, no G or H, no angles",
    flat.kind === "flat" && !flat.G && !flat.H && flat.angleA === null && !flat.right);
  const coincide = C.compute({ A: { x: 200, y: 250 }, F: { x: 200, y: 250 } });
  check("A = F: nothing drawn at NaN", !coincide.right && [coincide.B, coincide.C, coincide.G, coincide.H].every((p) => p === null || C.finite(p)));
  const A = { x: 270, y: 150 };
  const par = C.compute({ A, F: { x: 270 + 100 / Math.sqrt(3), y: 250 } });
  check("a side level with the base is reported, not drawn", par.kind === "parallel" && (!par.B || !par.C) && !par.right);
  const inside = C.compute({ A, F: { x: 270 + 57.6, y: 250 } });
  const outside = C.compute({ A, F: { x: 270 + 57.9, y: 250 } });
  check("just inside the wedge: right angle, one corner far off the board",
    inside.right && inside.offBoard.length === 1, JSON.stringify(inside));
  check("just outside the wedge: 60 degrees and no right angle",
    outside.kind === "outside" && !outside.right && near(outside.angleA, 60, 1e-6));
  const below = C.compute({ A: { x: 270, y: 290 }, F: { x: 280, y: 250 } });
  check("A below the base works too", below.kind === "premise" && below.right);
  const tiny = C.compute({ A: { x: 270, y: 249.99 }, F: { x: 270, y: 250 } });
  check("a sliver never claims what it cannot compute", tiny.G && tiny.H ? true : !tiny.right);
}

done("sixty-ninety");
