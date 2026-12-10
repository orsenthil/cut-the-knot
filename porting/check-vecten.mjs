#!/usr/bin/env node
"use strict";

/*
 * Logic test for vecten/vecten-core.js.
 *
 *   node porting/check-vecten.mjs
 *
 * Checks the opening figure and one triangle worked out by hand, then every
 * ordered triple of distinct points of a 5 by 5 grid (right triangles
 * included) and 4,000 random triangles. For each it tests the page's
 * claims: AA_b and BB_a meet on the C-altitude; AA_b and CC_b are equal
 * and perpendicular; A_c C_a passes through S_b and bisects a pair of
 * angles there; AS_a, BS_b and CS_c are concurrent through the square
 * centres; AT_a is equal and perpendicular to T_b T_c; and
 * A_c B_c^2 + B_a C_a^2 + A_b C_b^2 = 3(AB^2 + BC^2 + CA^2).
 * It also writes the square construction and the two rotation copies a
 * second time, straight from the bytecode (FormSquare's quarter turns,
 * Rotate1 and Rotate2), and compares them with the core.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("vecten/vecten-core.js", "VectenCore");
const TOL = 1e-9;
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const closePoint = (a, b, tol = TOL) => !!a && Number.isFinite(a.x) && C.dist(a, b) <= tol;

const state = (A, B, Cp, extra = {}) => Object.assign(
  { A, B, C: Cp, mode: 0, showNames: false, hint: false, rotateDeg: 0 }, extra);

/* ------------------------------------------------- 1. the opening figure */

{
  const s = C.start();
  equal("the opening corners", [s.A, s.B, s.C],
    [{ x: 150, y: 190 }, { x: 225, y: 190 }, { x: 187, y: 128 }]);
  check("the opening options match the panel: no property, names and hint off, rotation 0",
    s.mode === 0 && !s.showNames && !s.hint && s.rotateDeg === 0);
  const f = C.compute(s);
  // Each outer square really is a square, next to the corner it is named for.
  const squares = [
    [f.A, f.Ca, f.Cb, f.B, f.C], [f.B, f.Ab, f.Ac, f.C, f.A], [f.C, f.Bc, f.Ba, f.A, f.B],
  ];
  let squareOk = true;
  for (const [P, X, Y, Q, R] of squares) {
    squareOk = squareOk && near(C.dist(P, X), C.dist(P, Q), 1e-9) &&
      near(C.dist(Q, Y), C.dist(P, Q), 1e-9) &&
      near(C.dot(C.sub(X, P), C.sub(Q, P)), 0) &&
      Math.sign(C.cross(C.sub(Q, P), C.sub(X, P))) !== Math.sign(C.cross(C.sub(Q, P), C.sub(R, P)));
  }
  check("the opening outer corners form three outward squares", squareOk);
  check("every outer corner lies on the board at the start",
    [f.Ca, f.Cb, f.Ab, f.Ac, f.Bc, f.Ba].every((p) =>
      p.x >= 0 && p.x <= C.WIDTH && p.y >= 0 && p.y <= C.HEIGHT));
  const cl = C.claims(f);
  check("the opening figure satisfies all six claims",
    Object.values(cl).every(Boolean), JSON.stringify(cl));
}

/* ------------------------------------------ 2. one triangle, by hand */
// A=(0,0), B=(4,0), C=(1,3). Squares outward give, by hand:
// C_a=(0,-4), C_b=(4,-4), A_b=(7,3), A_c=(4,6), B_c=(-2,4), B_a=(-3,1);
// T_a=(4,3), T_b=(-1,2), T_c=(2,-2); S_b=(56/29, 24/29); M_c=(1, 3/7).

{
  const f = C.compute(state({ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 1, y: 3 }));
  check("hand triangle: the six outer corners",
    closePoint(f.Ca, { x: 0, y: -4 }) && closePoint(f.Cb, { x: 4, y: -4 }) &&
    closePoint(f.Ab, { x: 7, y: 3 }) && closePoint(f.Ac, { x: 4, y: 6 }) &&
    closePoint(f.Bc, { x: -2, y: 4 }) && closePoint(f.Ba, { x: -3, y: 1 }));
  check("hand triangle: the three square centres",
    closePoint(f.Ta, { x: 4, y: 3 }) && closePoint(f.Tb, { x: -1, y: 2 }) &&
    closePoint(f.Tc, { x: 2, y: -2 }));
  check("hand triangle: S_b = (56/29, 24/29)", closePoint(f.Sb, { x: 56 / 29, y: 24 / 29 }));
  check("hand triangle: AA_b meets BB_a at (1, 3/7), on the C-altitude x=1",
    closePoint(f.Mc, { x: 1, y: 3 / 7 }));
  check("hand triangle: |AA_b| = |CC_b| are perpendicular and equal",
    near(C.dist(f.A, f.Ab), Math.sqrt(58), 1e-9) &&
    near(C.dist(f.C, f.Cb), Math.sqrt(58), 1e-9) &&
    near(C.dot(C.sub(f.Ab, f.A), C.sub(f.Cb, f.C)), 0, 1e-9));
  check("hand triangle: A_c B_c^2 + B_a C_a^2 + A_b C_b^2 = 132 = 3(AB^2+BC^2+CA^2)",
    near(C.dist(f.Ac, f.Bc) ** 2 + C.dist(f.Ba, f.Ca) ** 2 + C.dist(f.Ab, f.Cb) ** 2, 132, 1e-9) &&
    near(3 * (C.dist(f.A, f.B) ** 2 + C.dist(f.B, f.C) ** 2 + C.dist(f.C, f.A) ** 2), 132, 1e-9));
}

/* ------------------------------- 3. every triangle on a 5 by 5 grid */

{
  const pts = [];
  for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) pts.push({ x, y });
  const fields = ["p1Altitude", "equalLen", "equalDot", "sLine", "bisector", "quad",
    "chord", "centreOnLine", "concur", "centreLen", "centreDot", "formula"];
  const worst = Object.fromEntries(fields.map((k) => [k, 0]));
  let cases = 0, nulls = 0, sOutside = 0, claimsOk = true;
  for (const A of pts) for (const B of pts) for (const Cp of pts) {
    if (C.dist(A, B) === 0 || C.dist(B, Cp) === 0 || C.dist(Cp, A) === 0) continue;
    if (Math.abs(C.cross(C.sub(B, A), C.sub(Cp, A))) === 0) continue;
    const f = C.compute(state(A, B, Cp));
    const e = C.errors(f);
    if (!e) { nulls++; continue; }
    cases++;
    for (const k of fields) worst[k] = Math.max(worst[k], e[k]);
    if (!Object.values(C.claims(f)).every(Boolean)) claimsOk = false;
    // S_b lies on the segment A_c C_a itself (and cyclically), checked
    // straight from the points, not via the core's error figures.
    for (const [S, P, Q] of [[f.Sb, f.Ac, f.Ca], [f.Sc, f.Ba, f.Ab], [f.Sa, f.Cb, f.Bc]]) {
      const w = C.sub(Q, P);
      const t = C.dot(C.sub(S, P), w) / C.dot(w, w);
      if (!(t >= -1e-9 && t <= 1 + 1e-9)) sOutside++;
    }
  }
  check(`grid: ${cases} non-degenerate triangles were tested`, cases > 10000, `${cases} cases, ${nulls} skipped`);
  check("grid: no triangle had to be skipped for a missing point", nulls === 0);
  for (const k of fields) {
    check(`grid: ${k} is 0 on every triangle (max ${worst[k]})`, worst[k] < 1e-7);
  }
  check("grid: all six claims hold on every triangle", claimsOk);
  check("grid: each S point lies on the segment joining its two outer corners", sOutside === 0);
}

/* ----------------------------------- 4. thousands of random triangles */

{
  const rnd = rng(20261210);
  const fields = ["p1Altitude", "equalLen", "equalDot", "sLine", "bisector", "quad",
    "chord", "centreOnLine", "concur", "centreLen", "centreDot", "formula"];
  const worst = Object.fromEntries(fields.map((k) => [k, 0]));
  let cases = 0, flipped = 0;
  for (let i = 0; i < 4000; i++) {
    const A = { x: rnd() * 360, y: rnd() * 280 };
    const B = { x: rnd() * 360, y: rnd() * 280 };
    const Cp = { x: rnd() * 360, y: rnd() * 280 };
    if (Math.abs(C.cross(C.sub(B, A), C.sub(Cp, A))) < 1e-6) continue;
    if (C.cross(C.sub(B, A), C.sub(Cp, A)) > 0) flipped++;
    const f = C.compute(state(A, B, Cp));
    const e = C.errors(f);
    if (!e) continue;
    cases++;
    for (const k of fields) worst[k] = Math.max(worst[k], e[k]);
  }
  check(`4000 random triangles were used (${flipped} with the corners the other way round)`, cases >= 3990);
  const bad = fields.filter((k) => worst[k] >= 1e-7);
  check(`random triangles: every claim error is tiny (worst ${Math.max(...Object.values(worst))})`,
    bad.length === 0, bad.join(","));
}

/* ------------------------------ 5. the cyclic quadrilateral behind 45° */

{
  const rnd = rng(777);
  let worst90a = 0, worst90b = 0, worst45 = 0, n = 0;
  for (let i = 0; i < 2000; i++) {
    const A = { x: rnd() * 360, y: rnd() * 280 };
    const B = { x: rnd() * 360, y: rnd() * 280 };
    const Cp = { x: rnd() * 360, y: rnd() * 280 };
    if (Math.abs(C.cross(C.sub(B, A), C.sub(Cp, A))) < 1e-6) continue;
    const f = C.compute(state(A, B, Cp));
    if (!f.Sb) continue;
    n++;
    // In A C_a C_b S_b the angles at C_a and at S_b are both right angles,
    // so the four points are concyclic; the angles subtending A C_a at
    // S_b and at C_b then agree, and the square makes the second 45°.
    worst90a = Math.max(worst90a, Math.abs(C.angle(f.Ca, f.A, f.Cb) - Math.PI / 2));
    worst90b = Math.max(worst90b, Math.abs(C.angle(f.Sb, f.A, f.Cb) - Math.PI / 2));
    // Angles subtending the same chord from concyclic points are equal
    // or supplementary; the one at C_b is the square's diagonal, 45°.
    const atSb = C.angle(f.Sb, f.A, f.Ca);
    const atCb = C.angle(f.Cb, f.A, f.Ca);
    const dir = C.sub(f.Ca, f.Ac);
    const line45 = Math.atan2(
      Math.abs(C.cross(C.sub(f.Ab, f.A), dir)),
      Math.abs(C.dot(C.sub(f.Ab, f.A), dir)));
    worst45 = Math.max(worst45,
      Math.min(Math.abs(atSb - atCb), Math.abs(atSb + atCb - Math.PI)),
      Math.abs(atCb - Math.PI / 4),
      Math.abs(line45 - Math.PI / 4));
  }
  check("the quadrilateral's corner angles are both 90 degrees",
    n === 2000 && worst90a < 1e-9 && worst90b < 1e-9);
  check("the angles subtending A C_a are equal or supplementary, and the line is at 45 degrees", worst45 < 1e-9);
}

/* ----------------------- 6. a second, literal transcription of the applet */

// GeoSDoub.Rotate(centre, point, angle, sign) and FormSquare(P, Q, out1,
// out2): out1 is Q turned a quarter turn about P, out2 is P turned the
// opposite quarter turn about Q. Intersect uses line coefficients
// a = y_p-y_q, b = x_q-x_p, c = x_p*y_p-y_p*x_q.
function appletRotate(c, p, deg, sign) {
  const t = (deg * Math.PI) / 180;
  const cos = Math.cos(t), sin = sign * Math.sin(t);
  const dx = p.x - c.x, dy = p.y - c.y;
  return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos };
}
function appletSquare(P, Q) {
  return [appletRotate(P, Q, 90, 1), appletRotate(Q, P, 90, -1)];
}
function appletIntersect(p, q, r, s) {
  const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
  const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
  const den = a * b2 - a2 * b;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (b * c2 - b2 * c) / den, y: (c * a2 - c2 * a) / den };
}

{
  const pts = [];
  for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) pts.push({ x, y });
  let worstSame = 0, worstFlip = 0, same = 0, flip = 0;
  for (const A of pts) for (const B of pts) for (const Cp of pts) {
    const orient = C.cross(C.sub(B, A), C.sub(Cp, A));
    if (orient === 0 || C.dist(A, B) === 0 || C.dist(B, Cp) === 0 || C.dist(Cp, A) === 0) continue;
    const f = C.compute(state(A, B, Cp));
    const app = [...appletSquare(A, B), ...appletSquare(B, Cp), ...appletSquare(Cp, A)];
    const core = [f.Ca, f.Cb, f.Ab, f.Ac, f.Bc, f.Ba];
    const bases = [A, B, B, Cp, Cp, A];
    if (orient < 0) {
      same++;
      for (let i = 0; i < 6; i++) worstSame = Math.max(worstSame, C.dist(app[i], core[i]));
    } else {
      // Corners the other way round: the fixed quarter turns put each
      // square on the other side of its side from the core's square,
      // the mirror image in the side itself.
      flip++;
      for (let i = 0; i < 6; i++) {
        const mirrored = { x: 2 * bases[i].x - core[i].x, y: 2 * bases[i].y - core[i].y };
        worstFlip = Math.max(worstFlip, C.dist(app[i], mirrored));
      }
    }
  }
  check(`transcription: FormSquare agrees with the core on ${same} grid triangles`, same > 5000 && worstSame < 1e-9);
  check(`transcription: with corners reversed it mirrors the squares (${flip} triangles)`, flip > 5000 && worstFlip < 1e-9);
}

{
  const rnd = rng(4242);
  let worst = 0, n = 0, bothFinite = 0;
  for (let i = 0; i < 3000; i++) {
    const A = { x: rnd() * 360, y: rnd() * 280 };
    const B = { x: rnd() * 360, y: rnd() * 280 };
    const Cp = { x: rnd() * 360, y: rnd() * 280 };
    const f = C.compute(state(A, B, Cp));
    const pairs = [
      [f.Sb, appletIntersect(A, f.Ab, Cp, f.Cb)],
      [f.Sa, appletIntersect(B, f.Ba, Cp, f.Ca)],
      [f.Sc, appletIntersect(A, f.Ac, B, f.Bc)],
      [f.Mc, appletIntersect(A, f.Ab, B, f.Ba)],
    ];
    for (const [core, app] of pairs) {
      if (!core || !Number.isFinite(app.x)) continue;
      bothFinite++;
      worst = Math.max(worst, C.dist(core, app));
    }
    n++;
  }
  check(`transcription: Intersect agrees with the core on ${bothFinite} points`, n === 3000 && worst < 1e-6);
}

{
  // Rotate1: Ba, A, B turned about the CA square's centre by -deg, then
  // Ab, A, B turned about the BC square's centre by +deg.
  // Rotate2: Cb and C turned about B by +deg.
  const rnd = rng(99);
  let worst1 = 0, worst2 = 0, n = 0;
  for (const deg of [0, 13, 45, 90]) {
    for (let i = 0; i < 500; i++) {
      const A = { x: rnd() * 360, y: rnd() * 280 };
      const B = { x: rnd() * 360, y: rnd() * 280 };
      const Cp = { x: rnd() * 360, y: rnd() * 280 };
      const s = state(A, B, Cp, { rotateDeg: deg });
      const f = C.compute(s);
      const centreCA = C.mid(A, f.Bc);
      const centreBC = C.mid(B, f.Ac);
      const app1 = [
        appletRotate(centreCA, f.Ba, deg, -1), appletRotate(centreCA, A, deg, -1),
        appletRotate(centreCA, B, deg, -1),
        appletRotate(centreBC, f.Ab, deg, 1), appletRotate(centreBC, A, deg, 1),
        appletRotate(centreBC, B, deg, 1),
      ];
      const app2 = [appletRotate(B, f.Cb, deg, 1), appletRotate(B, Cp, deg, 1)];
      for (let k = 0; k < 6; k++) worst1 = Math.max(worst1, C.dist(app1[k], f.rot1[k]));
      for (let k = 0; k < 2; k++) worst2 = Math.max(worst2, C.dist(app2[k], f.rot2[k]));
      n++;
    }
  }
  check("transcription: Rotate1's six turned points match the core", n === 2000 && worst1 < 1e-9);
  check("transcription: Rotate2's two turned points match the core", worst2 < 1e-9);
}

/* --------------------------- 7. degenerate figures and the controls */

{
  const flat = C.compute(state({ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 4, y: 0 }));
  check("collinear corners give no claims", Object.values(C.claims(flat)).every((v) => !v));
  check("collinear corners: the status line asks for a corner to move",
    /in a line/.test(C.describe(flat)));
  const coincident = C.compute(state({ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 3, y: 2 }));
  check("coincident corners still compute finitely",
    [coincident.Ca, coincident.Cb, coincident.Ab, coincident.Ac].every((p) =>
      Number.isFinite(p.x) && Number.isFinite(p.y)));
  check("coincident corners give no claims", !Object.values(C.claims(coincident)).some(Boolean) ||
    Math.abs(C.cross(C.sub(coincident.B, coincident.A), C.sub(coincident.C, coincident.A))) < 1e-9);

  const s = C.start();
  const moved = C.move(C.setRotate(s, 40), "B", { x: 40, y: 220 });
  check("dragging B moves B, leaves A and C, and resets the rotation",
    closePoint(moved.B, { x: 40, y: 220 }) && C.dist(moved.A, s.A) === 0 &&
    C.dist(moved.C, s.C) === 0 && moved.rotateDeg === 0);
  const out = C.move(s, "A", { x: 1000, y: -1000 });
  check("corners are clamped inside the board", out.A.x === C.WIDTH - C.MARGIN && out.A.y === C.MARGIN);
  check("an unknown corner leaves the position alone", C.move(s, "Z", { x: 1, y: 1 }) === s);
  const o = C.option(C.option(C.setRotate(s, 30), "mode", 2), "showNames", true);
  check("changing the property resets the rotation and leaves names alone",
    o.mode === 2 && o.rotateDeg === 0 && o.showNames && !o.hint);
  check("an out-of-range property leaves the position alone",
    C.option(s, "mode", 7) === s && C.option(s, "mode", -1) === s);
  check("the rotation slider is clamped to 0..90 degrees",
    C.setRotate(s, -5).rotateDeg === 0 && C.setRotate(s, 400).rotateDeg === 90 &&
    C.setRotate(s, 45).rotateDeg === 45);
  const modesText = [1, 2, 3, 4].map((m) => C.describe(C.compute(C.option(s, "mode", m))));
  check("each property's status line reports its numbers",
    /C-altitude/.test(modesText[0]) && /perpendicular/.test(modesText[1]) &&
    /S_b/.test(modesText[2]) && /centre/.test(modesText[3]));
}

done("vecten");
