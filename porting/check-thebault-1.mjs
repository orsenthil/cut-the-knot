#!/usr/bin/env node
"use strict";

/*
 * Logic test for thebault-1/thebault-1-core.js.
 *
 *   node porting/check-thebault-1.mjs
 *
 * The applet has no win or loss and no opponent. Its whole behaviour is:
 * init() places A, B, C, D on a 400x300 canvas with names hidden; dragging a
 * corner translates the next corner so A+C = B+D; DrawSquare rotates the far
 * endpoint about the near one by -pi/2 and returns the midpoint of a diagonal
 * of that square; the four
 * centres are joined with blue lines. This test transcribes those four methods
 * a second time, byte for byte, and compares them with the core on the opening
 * figure, a grid of parallelograms and reproducible random figures.
 *
 * The cut-the-knot page claims: (1) centres of squares erected all outside or
 * all inside form a square; (2) triangles AEH, BFE, CGF, DHG are equal, EFGH is
 * a rhombus, and angle GHE = angle DHA = 90 degrees; (3) OH = (u+v)/2 + i(v-u)/2
 * and OE = (v-u)/2 - i(u+v)/2, so EH = u+iv outside and u-iv inside, while
 * GH = v-iu outside; (4) the two centre-squares' areas add to |u-v|^2+|u+v|^2;
 * (5) the square with diagonal EH has O as a vertex and angle EOH = 90 degrees;
 * (6), from Nicollier's spectral proof, T(q+b conj(q)) = T(q) = sqrt(2) e^(i pi/4) q
 * for right-hand ears. All of them are checked below; none needed correcting.
 * What the page does *not* say is that the applet itself draws only the outside
 * squares, and its page no longer embeds the applet. The port's Inside choice
 * and Show both box let a player see both cases the theorem covers.
 */

import { loadCore, check, rng, done } from "./lib/load-core.mjs";

const C = loadCore("thebault-1/thebault-1-core.js", "Thebault1Core");

/* ------------------------------------------------- the applet, transcribed again */

// GeoSDoub.Rotate(A, B, angle, dir) from the class file.
function jRotate(a, b, angle, dir) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return {
    x: a.x + cos * (b.x - a.x) - dir * sin * (b.y - a.y),
    y: a.y + dir * sin * (b.x - a.x) + cos * (b.y - a.y),
  };
}

// Thebault1Canvas.Translate(P, Q, R): P + R - Q.
function jTranslate(p, q, r) {
  return { x: p.x + r.x - q.x, y: p.y + r.y - q.y };
}

// Thebault1Canvas.DrawSquare(g, P, V), with the sign of GeoSDoub.Rotate's dir.
function jSquareCentre(p, v, dir) {
  const u = jRotate(p, v, Math.PI / 2, dir); // Rotate(P, V, pi/2, dir)
  const t = jTranslate(u, p, v); // Translate(U, P, V) = U + V - P
  return { x: (p.x + t.x) / 2, y: (p.y + t.y) / 2 };
}

// Thebault1Canvas.TranslateT(P, Q, R, S): Q = P + R - S.
function jTranslateT(p, q, r, s) {
  return { x: p.x + r.x - s.x, y: p.y + r.y - s.y };
}

/* ---------------------------------------------------------------- math helpers */

const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const sq = (p) => dot(p, p);
const dist = (p, q) => Math.sqrt(sq(sub(p, q)));
const near = (a, b, tol = 1e-6) => Number.isFinite(a) && Math.abs(a - b) <= tol;
const pointNear = (p, q, tol = 1e-6) => p && q && near(p.x, q.x, tol) && near(p.y, q.y, tol);

// Complex numbers written as { re, im }, with im pointing up (SVG y points down).
const cAdd = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
const cSub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
const cMul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cScale = (a, k) => ({ re: a.re * k, im: a.im * k });
const cConj = (a) => ({ re: a.re, im: -a.im });
const cTimesI = (a) => ({ re: -a.im, im: a.re }); // i*a
const cDivI = (a) => ({ re: a.im, im: -a.re }); // -i*a, a right-hand quarter turn
const cAbs = (a) => Math.hypot(a.re, a.im);
const cSq = (a) => a.re * a.re + a.im * a.im;
const z = (p, O) => ({ re: p.x - O.x, im: O.y - p.y });
const fromZ = (a, O) => ({ x: O.x + a.re, y: O.y - a.im });

const angle = (v, p, q) => {
  const a = sub(p, v), b = sub(q, v);
  const den = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
  if (!den) return NaN;
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / den)));
};

// The sorted squared side lengths of a triangle, for SSS congruence.
const triangleSides = (a, b, c) => [sq(sub(a, b)), sq(sub(b, c)), sq(sub(c, a))].sort((x, y) => x - y);

/* ------------------------------------------------------------- 1. the starting figure */

{
  const s = C.start();
  const w = C.WIDTH, h = C.HEIGHT;
  const A = { x: w / 2 - w / 4 + w / 9, y: h / 2 - h / 10 };
  const B = { x: w / 2 + w / 4 + w / 9, y: h / 2 - h / 10 };
  const Cc = { x: w / 2 + w / 4 - w / 9, y: h / 2 + h / 10 };
  const D = { x: w / 2 - w / 4 - w / 9, y: h / 2 + h / 10 };
  check("init() places A exactly", pointNear(s.A, A, 0));
  check("init() places B exactly", pointNear(s.B, B, 0));
  check("init() places C exactly", pointNear(s.C, Cc, 0));
  check("init() places D exactly", pointNear(s.D, D, 0));
  check("the opening figure is a parallelogram", pointNear(add(s.A, s.C), add(s.B, s.D), 1e-9));
  check("names are hidden, squares point outside, both families hidden",
    s.showNames === false && s.side === "out" && s.both === false);
  check("an illustration has no result", C.result(s) === null);
  check("the four corners are the legal handles",
    JSON.stringify(C.legalMoves(s)) === JSON.stringify(["A", "B", "C", "D"]));

  const f = C.compute(s);
  check("the opening figure computes", f.valid && f.inside.isSquare && f.outside.isSquare);
  check("the opening status describes the shown (outside) family",
    C.describe(f, s).startsWith("Outside squares: their four centres still make a square"));
  check("unknown moves and options change nothing",
    C.move(s, "X", { x: 3, y: 4 }) === s && C.option(s, "side", "sideways").side === "in");

  for (const [p, v, name] of [["A", "B", "E"], ["B", "C", "F"], ["C", "D", "G"], ["D", "A", "H"]]) {
    const core = C.square(s[p], s[v], "out").centre;
    const java = jSquareCentre(s[p], s[v], -1); // the applet's dir = -1
    check(`opening ${name} is DrawSquare's centre`, pointNear(core, java, 1e-9));
  }
}

/* ------------------------------------------------------------- 2. dragging a corner */

{
  const s = C.start();
  const targets = [
    { x: 150, y: 90 }, { x: 300, y: 210 }, { x: 20, y: 270 },
    { x: 386, y: 14 }, { x: -50, y: 400 },
  ];
  let sameAsJava = true, parallelogram = true, untouched = true, inBounds = true;
  for (const name of C.NAMES) {
    const i = C.NAMES.indexOf(name);
    const nxt = C.NAMES[(i + 1) % 4], other = C.NAMES[(i + 2) % 4], last = C.NAMES[(i + 3) % 4];
    for (const target of targets) {
      const next = C.move(s, name, target);
      const clamped = C.clampPoint(target);
      const javaNext = jTranslateT(clamped, s[nxt], s[other], s[last]);
      sameAsJava = sameAsJava && pointNear(next[name], clamped, 1e-9) &&
        pointNear(next[nxt], javaNext, 1e-9);
      parallelogram = parallelogram && pointNear(add(next.A, next.C), add(next.B, next.D), 1e-9);
      untouched = untouched && pointNear(next[other], s[other], 0) && pointNear(next[last], s[last], 0);
      inBounds = inBounds && next[name].x >= C.MARGIN && next[name].x <= C.WIDTH - C.MARGIN &&
        next[name].y >= C.MARGIN && next[name].y <= C.HEIGHT - C.MARGIN;
    }
  }
  check("all 20 drags reproduce TranslateT exactly", sameAsJava);
  check("all 20 drags keep A+C = B+D", parallelogram);
  check("all 20 drags leave the other two corners where they were", untouched);
  check("all 20 drags clamp the held corner to the canvas", inBounds);

  // Dragging A onto C flattens the parallelogram: the status must say so.
  const flat = C.move(s, "A", s.C);
  check("a flattened parallelogram is reported, not drawn as a square",
    !C.compute(flat).valid && C.describe(C.compute(flat), flat).includes("straight line"));
}

/* ------------------------------------------------- 3. grid + random parallelograms */

const figures = [];
for (const x of [-120, -60, 0, 60, 120]) {
  for (const y of [-100, -50, 0, 50, 100]) {
    for (const x2 of [-120, -60, 0, 60, 120]) {
      for (const y2 of [-100, -50, 0, 50, 100]) {
        const u = { x, y }, v = { x: x2, y: y2 };
        if (sq(u) < 100 || sq(v) < 100 || Math.abs(cross(u, v)) < 1000) continue;
        figures.push(C.start({
          A: { x: 200 + v.x, y: 150 - v.y }, B: { x: 200 - u.x, y: 150 + u.y },
          C: { x: 200 - v.x, y: 150 + v.y }, D: { x: 200 + u.x, y: 150 - u.y },
        }));
      }
    }
  }
}
const random = rng(1937);
for (let i = 0; i < 120; i++) {
  const u = { x: (random() - 0.5) * 240, y: (random() - 0.5) * 180 };
  const v = { x: (random() - 0.5) * 240, y: (random() - 0.5) * 180 };
  if (sq(u) < 100 || sq(v) < 100 || Math.abs(cross(u, v)) < 1000) continue;
  figures.push(C.start({
    A: { x: 200 + v.x, y: 150 - v.y }, B: { x: 200 - u.x, y: 150 + u.y },
    C: { x: 200 - v.x, y: 150 + v.y }, D: { x: 200 + u.x, y: 150 - u.y },
  }));
}

{
  let centres = true, squareClaim = true, rhombus = true, triangles = true;
  let rightAngles = true, diagonalClaim = true, complexClaim = true, areaClaim = true;
  let worstArea = 0, worstComplex = 0;
  for (const s of figures) {
    const f = C.compute(s);
    const O = f.O;
    for (const side of ["in", "out"]) {
      const fam = side === "in" ? f.inside : f.outside;
      const pts = s;
      // Page claim 1: all four centres agree with DrawSquare's own rotation.
      const dir = side === "out" ? -1 : 1;
      centres = centres &&
        pointNear(fam.E, jSquareCentre(pts.A, pts.B, dir), 1e-9) &&
        pointNear(fam.F, jSquareCentre(pts.B, pts.C, dir), 1e-9) &&
        pointNear(fam.G, jSquareCentre(pts.C, pts.D, dir), 1e-9) &&
        pointNear(fam.H, jSquareCentre(pts.D, pts.A, dir), 1e-9);

      // Page claim 1: EFGH is a square, so certainly a rhombus.
      const ef = sub(fam.F, fam.E), fg = sub(fam.G, fam.F), gh = sub(fam.H, fam.G), he = sub(fam.E, fam.H);
      squareClaim = squareClaim && fam.isSquare &&
        near(sq(ef), sq(fg), 1e-6) && near(sq(fg), sq(gh), 1e-6) && near(sq(gh), sq(he), 1e-6) &&
        near(dot(ef, fg), 0, 1e-6) && near(dot(fg, gh), 0, 1e-6) &&
        near(dist(fam.E, fam.G), dist(fam.F, fam.H), 1e-6);
      rhombus = rhombus && near(sq(ef), sq(he), 1e-6);

      // Page claim 2: the four corner triangles are congruent.
      const t1 = triangleSides(pts.A, fam.E, fam.H);
      const t2 = triangleSides(pts.B, fam.F, fam.E);
      const t3 = triangleSides(pts.C, fam.G, fam.F);
      const t4 = triangleSides(pts.D, fam.H, fam.G);
      triangles = triangles && [t2, t3, t4].every((t) => t.every((x, i) => near(x, t1[i], 1e-6)));

      // Page claims 2 and 5: angle GHE = angle DHA = angle EOH = 90 degrees,
      // and angle DHG = angle AHE. O is the midpoint of BD.
      rightAngles = rightAngles &&
        near(dot(sub(fam.G, fam.H), sub(fam.E, fam.H)), 0, 1e-6) &&
        near(dot(sub(pts.D, fam.H), sub(pts.A, fam.H)), 0, 1e-6) &&
        near(dot(sub(fam.E, O), sub(fam.H, O)), 0, 1e-6) &&
        near(sq(sub(fam.E, O)), sq(sub(fam.H, O)), 1e-6) &&
        near(angle(fam.H, pts.D, fam.G), angle(fam.H, pts.A, fam.E), 1e-6) &&
        pointNear(O, { x: (pts.B.x + pts.D.x) / 2, y: (pts.B.y + pts.D.y) / 2 }, 1e-9);

      // Page claim 3, with u = D and v = A in the complex plane.
      const u = z(pts.D, O), v = z(pts.A, O);
      const EH = cSub(z(fam.H, O), z(fam.E, O));
      const GH = cSub(z(fam.H, O), z(fam.G, O));
      const wantEH = side === "out" ? cAdd(u, cTimesI(v)) : cSub(u, cTimesI(v));
      const wantGH = side === "out" ? cSub(v, cTimesI(u)) : cAdd(v, cTimesI(u));
      const err = Math.max(cAbs(cSub(EH, wantEH)), cAbs(cSub(GH, wantGH)),
        Math.abs(cAbs(wantGH) - cAbs(wantEH)));
      worstComplex = Math.max(worstComplex, err);
      complexClaim = complexClaim && err < 1e-6;
    }
    // Page claim 4: the two centre-square areas add to the squares on DA and AB.
    const areaError = Math.abs(f.inside.area + f.outside.area - f.sideArea);
    worstArea = Math.max(worstArea, areaError);
    areaClaim = areaClaim && areaError < 1e-6;
  }
  check(`${figures.length} figures: E, F, G, H are DrawSquare's four centres`, centres);
  check(`${figures.length} figures x 2 sides: the four centres form a square`, squareClaim);
  check(`${figures.length} figures x 2 sides: EFGH is a rhombus`, rhombus);
  check(`${figures.length} figures x 2 sides: AEH, BFE, CGF, DHG are congruent`, triangles);
  check(`${figures.length} figures x 2 sides: GHE, DHA, EOH are right angles and DHG = AHE`, rightAngles);
  check(`${figures.length} figures x 2 sides: EH = u +/- iv and GH = v -/+ iu`, complexClaim);
  check(`${figures.length} figures: inner and outer centre-square areas add to DA^2+AB^2`,
    areaClaim, `worst error ${worstArea}`);
  check(`complex formulas hold to ${worstComplex.toExponential(2)} screen pixels`, worstComplex < 1e-6);

  // The area identity is the parallelogram law: |u+iv|^2 + |u-iv|^2 = |u-v|^2 + |u+v|^2.
  let law = true;
  for (const s of figures) {
    const O = C.compute(s).O;
    const u = z(s.D, O), v = z(s.A, O);
    law = law && near(cSq(cAdd(u, cTimesI(v))) + cSq(cSub(u, cTimesI(v))),
      cSq(cSub(u, v)) + cSq(cAdd(u, v)), 1e-6);
  }
  check(`${figures.length} figures: the parallelogram law behind the area sum`, law);

  // A square's area side is |EH|^2; the two families really have the areas above.
  let areas = true;
  for (const s of figures) {
    const f = C.compute(s);
    areas = areas && near(f.inside.area, cSq(cSub(z(f.inside.H, f.O), z(f.inside.E, f.O))), 1e-6) &&
      near(f.outside.area, cSq(cSub(z(f.outside.H, f.O), z(f.outside.E, f.O))), 1e-6);
  }
  check(`${figures.length} figures: a centre-square's area is |EH|^2`, areas);
}

/* ------------------------------------------- 4. Nicollier's spectral proof (claim 6) */

{
  // q is the positively oriented unit square. A right-hand ear turns its side
  // by -i; that is the same quarter turn as the applet's dir = -1 after
  // converting SVG's downward y to the complex plane's upward y.
  const q = [{ re: 1, im: 0 }, { re: 0, im: 1 }, { re: -1, im: 0 }, { re: 0, im: -1 }];
  const T = (poly) => poly.map((p, i) => {
    const nxt = poly[(i + 1) % 4];
    const earCentre = cScale(cAdd(cAdd(p, nxt), cDivI(cSub(nxt, p))), 0.5);
    // Compare the same ear with the port's own square() routine.
    const viaCore = C.square(fromZ(p, { x: 0, y: 0 }), fromZ(nxt, { x: 0, y: 0 }), "in").centre;
    const asComplex = z(viaCore, { x: 0, y: 0 });
    if (cAbs(cSub(earCentre, asComplex)) > 1e-9) throw new Error("ear transcription differs from core.square");
    return earCentre;
  });
  const factor = cScale({ re: Math.cos(Math.PI / 4), im: Math.sin(Math.PI / 4) }, Math.SQRT2);
  const expected = q.map((p) => cMul(factor, p));

  let squareReady = true;
  for (let i = 0; i < 4; i++) squareReady = squareReady && cAbs(cSub(T(q)[i], expected[i])) < 1e-9;
  check("T(q) = sqrt(2) e^(i pi/4) q for the unit square", squareReady);

  let conjugateDeleted = true;
  for (const p of T(q.map(cConj))) conjugateDeleted = conjugateDeleted && cAbs(p) < 1e-9;
  check("T deletes conj(q): the right-hand ears of the reversed square meet at 0", conjugateDeleted);

  let linearity = true;
  for (const bx of [-0.8, -0.3, 0, 0.3, 0.8]) {
    for (const by of [-0.6, 0.2, 0.6]) {
      const b = { re: bx, im: by };
      const Q = q.map((p) => cAdd(p, cMul(b, cConj(p))));
      const got = T(Q), want = T(q);
      for (let i = 0; i < 4; i++) linearity = linearity && cAbs(cSub(got[i], want[i])) < 1e-9;
    }
  }
  check("T(q + b conj(q)) = T(q) on a 5x3 grid of b", linearity);

  // Any centred parallelogram (a, c, -a, -c) except the reversed square is
  // q + b conj(q) up to a spiral similarity: c/(i a) = (1-b)/(1+b).
  let representable = true, tested = 0;
  const rnd = rng(211);
  for (let i = 0; i < 60; i++) {
    const a = { re: (rnd() - 0.5) * 8, im: (rnd() - 0.5) * 8 };
    const c = { re: (rnd() - 0.5) * 8, im: (rnd() - 0.5) * 8 };
    if (cAbs(a) < 0.2 || cAbs(c) < 0.2) continue;
    const ratio = cMul(c, { re: a.re / cSq(a), im: -a.im / cSq(a) }); // c/a
    const tt = cDivI(ratio); // c/(i a) = (1-b)/(1+b)
    const den = cAdd({ re: 1, im: 0 }, tt);
    if (cAbs(den) < 0.05) continue; // the conj(q) case the page lists separately
    const b = cMul(cSub({ re: 1, im: 0 }, tt), { re: den.re / cSq(den), im: -den.im / cSq(den) });
    const denb = cAdd({ re: 1, im: 0 }, b); // lambda = a/(1+b)
    const lam = cMul(a, { re: denb.re / cSq(denb), im: -denb.im / cSq(denb) });
    const rebuiltA = cMul(lam, cAdd({ re: 1, im: 0 }, b));
    const rebuiltC = cMul(lam, cTimesI(cSub({ re: 1, im: 0 }, b)));
    representable = representable && cAbs(cSub(rebuiltA, a)) < 1e-9 && cAbs(cSub(rebuiltC, c)) < 1e-9;
    tested++;
  }
  check(`${tested} centred parallelograms are q+b conj(q) up to spiral similarity`, representable && tested > 40);

  // The page's last proof is about ears, not about names or clicks: check that
  // the recorded rules have no hidden option to change any of these results.
  const s = C.start({ side: "out", both: true, showNames: true });
  const f = C.compute(s);
  check("options do not change the geometry: both families still square",
    f.both && f.side === "out" && f.showNames && f.inside.isSquare && f.outside.isSquare);
  check("the status names both families when both are shown", C.describe(f, s).startsWith("Both sets of centres"));
}

done("thebault-1");
