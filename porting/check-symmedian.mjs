#!/usr/bin/env node
"use strict";

/*
 * Logic test for symmedian/symmedian-core.js.
 *
 *   node porting/check-symmedian.mjs
 *
 * Checks the opening triangle, then thousands of random acute, right-ish and
 * obtuse triangles against the page's claims: the tangents at A and B meet at
 * S with SA = SB; the parallel to the tangent at C through S is an antiparallel
 * to AB; SU = SA, SV = SB and S is the midpoint of UV; CS is the mirror image
 * of the median CM in the bisector CL (and CL really bisects the angle); the
 * midpoints of all antiparallels to AB lie on CS; CS cuts AB in the ratio
 * CA^2 : CB^2. The core builds each point by intersecting lines, as the applet
 * does; the test uses a second, independent method: closed-form barycentric
 * coordinates, S = (a^2 A + b^2 B - c^2 C) / (a^2 + b^2 - c^2).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const K = loadCore("symmedian/symmedian-core.js", "SymmedianCore");
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-6) => !!p && !!q && K.dist(p, q) <= tol * (1 + K.dist(p, { x: 0, y: 0 }));
const crossv = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const st = (A, B, C) => ({ A, B, C, showNames: true, showHint: true });

/* ------------------------------------------------- 1. the opening figure */

{
  const s = K.start();
  equal("opening points follow the applet's Reset() on a 400 by 300 canvas",
    [s.A, s.B, s.C].map((p) => [Math.round(p.x * 1000) / 1000, Math.round(p.y * 1000) / 1000]),
    [[120, 185], [290, 145], [279.282, 295]]);
}
{
  const s = K.start();
  check("applet default: names shown, hint hidden", s.showNames === true && s.showHint === false);
  const f = K.compute(s);
  check("opening triangle has a circumcircle and tangent point S", !!f.O && !!f.S);
  check("opening circle fits the board",
    f.O.x - f.R >= 0 && f.O.x + f.R <= K.WIDTH && f.O.y - f.R >= 0 && f.O.y + f.R <= K.HEIGHT);
  check("opening U and V exist for the hint", !!f.U && !!f.V);
}

/* ---------------------------------------- 2. the page's claims, by the dozen */

// A random triangle, with every angle kind: C is sometimes obtuse, B or A too.
const rand = rng(20261207);
const pt = () => ({ x: 20 + rand() * 360, y: 20 + rand() * 300 });
let n = 0, acuteC = 0, obtuseC = 0;
const bad = {};
const flag = (k, ok, info) => { if (!ok) bad[k] = (bad[k] || 0) + 1, bad[k + "_info"] = info; };

// Closed-form (independent) barycentric symmedian-related points.
function tangentPoint(A, B, C) {
  const a2 = (B.x - C.x) ** 2 + (B.y - C.y) ** 2;
  const b2 = (A.x - C.x) ** 2 + (A.y - C.y) ** 2;
  const c2 = (A.x - B.x) ** 2 + (A.y - B.y) ** 2;
  const w = a2 + b2 - c2;
  if (Math.abs(w) < 1e-9) return null;
  return { x: (a2 * A.x + b2 * B.x - c2 * C.x) / w, y: (a2 * A.y + b2 * B.y - c2 * C.y) / w, a2, b2, c2 };
}

for (let i = 0; i < 6000; i++) {
  const A = pt(), B = pt(), C = pt();
  const area2 = Math.abs(crossv(A, B, C));
  if (area2 < 400) continue;
  const f = K.compute(st(A, B, C));
  const ref = tangentPoint(A, B, C);
  if (!f.S || !ref) continue;
  n++;
  const cosC = ((A.x - C.x) * (B.x - C.x) + (A.y - C.y) * (B.y - C.y));
  if (cosC > 0) acuteC++; else obtuseC++;
  const scale = 1 + K.dist(f.S, f.C);
  if (scale > 1e4) continue; // nearly right angle at C: S is far away, rounding grows
  flag("S matches the barycentric formula", pnear(f.S, ref, 1e-6), i);
  flag("SA = SB", near(K.dist(f.S, A), K.dist(f.S, B), 1e-7), i);
  flag("L is on the circle", near(K.dist(f.L, f.O), f.R, 1e-9), i);
  flag("T is opposite L", pnear({ x: (f.L.x + f.T.x) / 2, y: (f.L.y + f.T.y) / 2 }, f.O, 1e-9), i);
  flag("U on line CA", Math.abs(crossv(C, A, f.U)) < 1e-6 * scale * 400, i);
  flag("V on line CB", Math.abs(crossv(C, B, f.V)) < 1e-6 * scale * 400, i);
  flag("UV is parallel to the tangent at C",
    Math.abs(crossv({ x: 0, y: 0 }, { x: f.V.x - f.U.x, y: f.V.y - f.U.y },
      { x: -(C.y - f.O.y), y: C.x - f.O.x })) < 1e-6 * scale * 400, i);
  flag("SU = SA", near(K.dist(f.S, f.U), K.dist(f.S, A), 1e-6), i);
  flag("SV = SB", near(K.dist(f.S, f.V), K.dist(f.S, B), 1e-6), i);
  flag("S is the midpoint of UV", pnear({ x: (f.U.x + f.V.x) / 2, y: (f.U.y + f.V.y) / 2 }, f.S, 1e-6), i);
  // Antiparallel means C U * C A = C V * C B (triangle CUV similar to CBA).
  flag("UV is antiparallel to AB: CU.CA = CV.CB", near(
    ((f.U.x - C.x) * (A.x - C.x) + (f.U.y - C.y) * (A.y - C.y)),
    ((f.V.x - C.x) * (B.x - C.x) + (f.V.y - C.y) * (B.y - C.y)), 1e-6), i);

  // Mirror image of the median in the bisector, by line directions.
  const m = K.mirrorAngles(f);
  flag("angle ACS = angle MCB", near(m.ACS, m.MCB, 1e-6), i);
  // The bisector CL: the angles of CL with CA and CB are equal as lines.
  const aL = K.lineAngle(C, f.L);
  const dA = Math.abs(aL - K.lineAngle(C, A)), dB = Math.abs(aL - K.lineAngle(C, B));
  const fold = (d) => { d %= Math.PI; return Math.min(d, Math.PI - d); };
  flag("CL bisects the angle at C", near(fold(dA), fold(dB), 1e-6), i);
  // CS cuts AB at X with AX : XB = CA^2 : CB^2.
  const X = K.intersect(C, f.S, A, B);
  if (X) flag("CS cuts AB in the ratio CA^2 : CB^2",
    near(K.dist(A, X) / K.dist(X, B), ref.b2 / ref.a2, 1e-5), i);
  // The symmedian point K = (a^2 A + b^2 B + c^2 C)/(a^2+b^2+c^2) is on CS.
  const s2 = ref.a2 + ref.b2 + ref.c2;
  const Kp = { x: (ref.a2 * A.x + ref.b2 * B.x + ref.c2 * C.x) / s2, y: (ref.a2 * A.y + ref.b2 * B.y + ref.c2 * C.y) / s2 };
  flag("the symmedian point K lies on CS", Math.abs(crossv(C, f.S, Kp)) < 1e-6 * scale * 400, i);
  // Tangent length SA = c / (2 |cos C|).
  const cosg = Math.abs(cosC) / Math.sqrt(ref.a2 * ref.b2);
  flag("SA = c / (2 |cos C|)", near(K.dist(f.S, A), Math.sqrt(ref.c2) / (2 * cosg), 1e-6), i);

  // The locus of midpoints of antiparallels to AB is the line CS.
  for (const k of [0.13, 0.5, 0.9, 1.7, -0.6]) {
    // an antiparallel has CU'/CB = CV'/CA with U' on CA and V' on CB:
    const Up = { x: C.x + k * (A.x - C.x) * (Math.sqrt(ref.a2) / Math.sqrt(ref.b2)), y: C.y + k * (A.y - C.y) * (Math.sqrt(ref.a2) / Math.sqrt(ref.b2)) };
    const Vp = { x: C.x + k * (B.x - C.x) * (Math.sqrt(ref.b2) / Math.sqrt(ref.a2)), y: C.y + k * (B.y - C.y) * (Math.sqrt(ref.b2) / Math.sqrt(ref.a2)) };
    const mid = { x: (Up.x + Vp.x) / 2, y: (Up.y + Vp.y) / 2 };
    flag("midpoints of antiparallels lie on CS", Math.abs(crossv(C, f.S, mid)) < 1e-6 * scale * 400, i);
  }
}
check("random triangles tested: at least 3000", n >= 3000, String(n));
check("both acute and obtuse angles at C were tested", acuteC > 500 && obtuseC > 500, `${acuteC}/${obtuseC}`);
for (const k of Object.keys(bad)) if (!k.endsWith("_info")) check(k + " (" + bad[k] + " failures, first at " + bad[k + "_info"] + ")", false);
for (const name of ["S matches the barycentric formula", "SA = SB", "SU = SA", "SV = SB", "S is the midpoint of UV",
  "angle ACS = angle MCB", "CL bisects the angle at C", "CS cuts AB in the ratio CA^2 : CB^2",
  "the symmedian point K lies on CS", "midpoints of antiparallels lie on CS", "UV is antiparallel to AB: CU.CA = CV.CB"]) {
  check(name + " on every random triangle", !bad[name]);
}

/* -------------------------------------------- 3. degenerate and special cases */

{
  // Right angle at C: AB is a diameter, the tangents at A and B are parallel.
  const f = K.compute(st({ x: 100, y: 200 }, { x: 300, y: 200 }, { x: 200, y: 100 }));
  check("a right angle at C: no S, no antiparallel", f.O && !f.S && !f.U && !f.V);
  check("the status line says why", /right angle/.test(K.describe(f, st({}, {}, {}))));
  // Isosceles CA = CB: the median, bisector and symmedian coincide.
  const g = K.compute(st({ x: 100, y: 250 }, { x: 300, y: 250 }, { x: 200, y: 100 }));
  const m = K.mirrorAngles(g);
  check("isosceles: median, bisector and symmedian are one line (angle ACS = angle MCB)", near(m.ACS, m.MCB));
  check("isosceles: S lies on the axis", near(g.S.x, 200));
  // Equilateral: S is outside AB at the same distance as C is on the other side.
  const h = 100 * Math.sqrt(3);
  const e = K.compute(st({ x: 100, y: 250 }, { x: 300, y: 250 }, { x: 200, y: 250 - h }));
  check("equilateral: tangent point S is a distance R from AB beyond the arc, SA = AB",
    near(K.dist(e.S, { x: 100, y: 250 }), 200, 1e-9));
  // Collinear corners have no circle.
  const c = K.compute(st({ x: 10, y: 10 }, { x: 50, y: 50 }, { x: 90, y: 90 }));
  check("collinear corners: no circle", c.O === null && /one line/.test(K.describe(c, st({}, {}, {}))));
}

/* ------------------------------------------------- 4. dragging and options */

{
  const s = K.start();
  const t = K.move(s, "A", { x: -50, y: 9999 });
  check("a dragged corner stays on the board", t.A.x === 14 && t.A.y === K.HEIGHT - 14);
  check("moving leaves the old position unchanged", s.A.x === K.start().A.x);
  equal("an option turns on", K.option(s, "showHint", true).showHint, true);
  check("an unknown option or point is ignored", K.option(s, "bogus", true) === s && K.move(s, "Z", { x: 1, y: 1 }) === s);
}

done("symmedian");
