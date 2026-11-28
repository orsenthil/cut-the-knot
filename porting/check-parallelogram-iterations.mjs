#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallelogram-iterations/parallelogram-iterations-core.js.
 *
 *   node porting/check-parallelogram-iterations.mjs
 *
 * 1. The applet's rules: opening corners A=(100,250), B=A+(80,50),
 *    D=A+(50,-40), C=B+D-A; only A, B and D drag; a 0..200 spinner step 1.
 * 2. A second, literal transcription of GetC(), Compute() and Iterate() from
 *    the bytecode, compared on a lattice and on 1,500 random parallelograms
 *    for every iteration count in a spread that includes both ends, 0 and 200.
 * 3. Every claim on the cut-the-knot page: the four formulas, iteration on the
 *    newest parallelogram, 200 iterations, the congruent case
 *    (AD = AB/sqrt(2), angle DAB = pi - arctan(sqrt(7))) with a rotation about
 *    the midpoint of CD and three concentric circles, and the affine claim
 *    that all other shapes give ellipses with common axes.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parallelogram-iterations/parallelogram-iterations-core.js", "ParallelogramIterationsCore");
const pt = (x, y) => ({ x, y });
const near = (a, b, eps = 1e-8) => Math.abs(a - b) <= eps;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const len = (p) => Math.hypot(p.x, p.y);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("the opening A is one fifth across, half way down", s.A, pt(100, 250));
  equal("the opening B is A+(80,50)", s.B, pt(180, 300));
  equal("the opening D is A+(50,-40)", s.D, pt(150, 210));
  equal("C is B+D-A, as GetC in the applet", s.C, pt(230, 260));
  check("the spinner starts at zero", s.n === C.MIN_N && C.MIN_N === 0 && C.MAX_N === 200);
  check("the paths view starts off", s.showOrbits === false);
  check("an illustration has no result until explored", C.result(s) === null);
  check("the offered moves match the applet's panel", (() => {
    const m = C.legalMoves();
    return JSON.stringify(m.handles) === JSON.stringify(["A", "B", "D"]) &&
      m.iterations[0] === 0 && m.iterations[1] === 200;
  })());

  const dragged = C.move(s, { type: "point", name: "A", point: pt(120, 260) });
  check("dragging A keeps B and D fixed", dragged.A.x === 120 && dragged.B.x === s.B.x && dragged.D.y === s.D.y);
  equal("dragging A recomputes C", dragged.C, pt(210, 250));
  check("a drag finishes the exploration", C.result(dragged) === "done");
  for (const name of ["A", "B", "D"]) {
    check(`dragging ${name} keeps C = B+D-A`, (() => {
      const t = C.move(s, { type: "point", name, point: pt(200, 100) });
      return t.C.x === t.B.x + t.D.x - t.A.x && t.C.y === t.B.y + t.D.y - t.A.y;
    })());
  }
  check("dragging an unknown or non-finite point is refused",
    C.move(s, { type: "point", name: "C", point: pt(1, 1) }) === null &&
    C.move(s, { type: "point", name: "A", point: pt(NaN, 1) }) === null &&
    C.move(s, { type: "point", name: "A", point: null }) === null);
  check("a pointer off the board is clamped inside it", (() => {
    const t = C.move(s, { type: "point", name: "B", point: pt(-100, 9999) });
    return t.B.x === C.MARGIN && t.B.y === C.HEIGHT - C.MARGIN;
  })());
  check("the spinner clamps and rounds like a JSpinner integer",
    C.move(s, { type: "iterations", n: -7 }).n === 0 &&
    C.move(s, { type: "iterations", n: 201 }).n === 200 &&
    C.move(s, { type: "iterations", n: 8.6 }).n === 9 &&
    C.move(s, { type: "iterations", n: NaN }) === null);
  check("the view toggle flips both ways and finish the exploration", (() => {
    const on = C.move(s, { type: "showOrbits", value: true });
    return on.showOrbits && C.result(on) === "done" &&
      C.move(on, { type: "showOrbits", value: false }).showOrbits === false;
  })());
  check("reset restores the corners but keeps the chosen controls", (() => {
    const t = C.move(C.move(s, { type: "point", name: "D", point: pt(10, 10) }),
      { type: "iterations", n: 12 });
    const r = C.move(t, { type: "reset" });
    return r.A.x === 100 && r.D.y === 210 && r.n === 12 && C.result(r) === null;
  })());
  check("unknown moves are refused", C.move(s, { type: "fly" }) === null && C.move(s, null) === null);
  check("chain() holds the original plus n copies", C.chain(s, 0).length === 1 && C.chain(s, 200).length === 201);
  check("chain() is also capped at the spinner's maximum", C.chain(s, 500).length === 201);
  check("the status line describes the opening picture", /Increase Iterations/.test(C.describe(s)));
  check("the status line names ellipses for the opening shape", /ellipses/.test(C.describe(C.move(s, { type: "iterations", n: 5 }))));
  check("a collapsed parallelogram is reported, not drawn as a NaN", (() => {
    const flat = C.fromCorners({ A: pt(0, 0), B: pt(10, 0), D: pt(20, 0) });
    return C.geometry(flat) === null && /straight line/.test(C.describe(flat));
  })());
}

/* ------------------------- 2. a literal second transcription of the applet */

function appletGetC(A, B, D) {
  return pt(B.x + D.x - A.x, B.y + D.y - A.y);
}
function appletMidpoint(P, Q) {
  return pt((P.x + Q.x) / 2, (P.y + Q.y) / 2);
}
/* Iterate() from the bytecode: next[0], next[1], next[3], next[2]. */
function appletIterate(vertices) {
  const v = vertices[vertices.length - 1];
  const next = [];
  next[0] = appletMidpoint(v[0], v[1]);
  next[1] = pt(next[0].x + v[2].x - v[0].x, next[0].y + v[2].y - v[0].y);
  next[3] = appletMidpoint(v[0], v[3]);
  next[2] = pt(next[3].x + v[2].x - v[0].x, next[3].y + v[2].y - v[0].y);
  return next;
}
function appletCompute(A, B, D, n) {
  const C0 = appletGetC(A, B, D);
  const vertices = [[A, B, C0, D]];
  for (let i = 0; i < n; i++) vertices.push(appletIterate(vertices));
  return vertices;
}
function sameChain(a, b) {
  if (a.length !== b.length) return false;
  for (let k = 0; k < a.length; k++) {
    for (let i = 0; i < 4; i++) {
      if (!near(a[k][i].x, b[k][i].x, 1e-9) || !near(a[k][i].y, b[k][i].y, 1e-9)) return false;
    }
  }
  return true;
}

{
  let bad = 0, cases = 0;
  const ns = [0, 1, 2, 3, 7, 31, 200];
  for (let ux = -120; ux <= 120; ux += 40) {
    for (let uy = -120; uy <= 120; uy += 40) {
      for (let vx = -120; vx <= 120; vx += 40) {
        for (let vy = -120; vy <= 120; vy += 40) {
          if (ux * vy - uy * vx === 0) continue;
          const s = C.fromCorners({ A: pt(-30, 40), B: pt(-30 + ux, 40 + uy), D: pt(-30 + vx, 40 + vy) });
          for (const n of ns) {
            cases++;
            if (!sameChain(C.chain(s, n), appletCompute(s.A, s.B, s.D, n))) bad++;
          }
        }
      }
    }
  }
  check(`the core matches the applet bytecode on all ${cases} lattice cases`, bad === 0, `${bad} mismatches`);

  const r = rng(20261128);
  bad = 0;
  for (let i = 0; i < 1500; i++) {
    const u = pt((r() - 0.5) * 600, (r() - 0.5) * 600);
    const v = pt((r() - 0.5) * 600, (r() - 0.5) * 600);
    if (Math.abs(u.x * v.y - u.y * v.x) < 100) continue;
    const A = pt((r() - 0.5) * 400, (r() - 0.5) * 400);
    const s = C.fromCorners({ A, B: C.add(A, u), D: C.add(A, v), n: Math.floor(r() * 201) });
    if (!sameChain(C.chain(s), appletCompute(s.A, s.B, s.D, s.n))) bad++;
  }
  check("the core matches the bytecode on 1,500 random parallelograms", bad === 0, `${bad} mismatches`);

  const s = C.start({});
  const one = C.chain(s, 1)[1], ref = appletCompute(s.A, s.B, s.D, 1)[1];
  check("the page's four formulas hold exactly on the first copy",
    sameChain([one], [ref]) && one.length === 4);
  check("iteration feeds on the newest copy, never the original", (() => {
    const five = C.chain(s, 5);
    return sameChain([five[5]], [appletIterate(five.slice(0, 5))]) &&
      !sameChain([five[5]], [appletIterate(five.slice(0, 1))]);
  })());
}

/* ------------------------------------------- 3. each claim on the applet's page */

{
  const s = C.specialStart({});
  const u = C.sub(s.B, s.A), v = C.sub(s.D, s.A);
  const angle = Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y);
  check("the page's special shape has AD = AB/sqrt(2)", near(len(v), len(u) / Math.SQRT2, 1e-12));
  check("the page's special shape has angle DAB = pi - arctan(sqrt(7))",
    near(angle, Math.PI - Math.atan(Math.sqrt(7)), 1e-12), `${angle}`);
  const g = C.geometry(s);
  check("the special map is a rotation (Q^T Q = I, det = 1)", (() => {
    const Q = g.Q;
    const Qt = [[Q[0][0], Q[1][0]], [Q[0][1], Q[1][1]]];
    const R = C.mmul(Qt, Q);
    return near(R[0][0], 1, 1e-12) && near(R[1][1], 1, 1e-12) &&
      near(R[0][1], 0, 1e-12) && near(Q[0][0], 3 / 4, 1e-12) &&
      near(Q[1][0], Math.sqrt(7) / 4, 1e-12);
  })());
  check("the rotation centre is the midpoint of the original CD",
    near(g.center.x, (s.C.x + s.D.x) / 2, 1e-12) && near(g.center.y, (s.C.y + s.D.y) / 2, 1e-12));
  check("the quadratic form of the special case is a circle", g.circle &&
    near(g.H[0][0], g.H[1][1], 1e-10) && Math.abs(g.H[0][1]) < 1e-10);

  const chain = C.chain(s, 200);
  let congruent = 0;
  for (let k = 1; k <= 200; k++) {
    const old = chain[k - 1], fresh = chain[k];
    if (near(dist(old[0], old[1]), dist(fresh[0], fresh[1]), 1e-9) &&
        near(dist(old[1], old[2]), dist(fresh[1], fresh[2]), 1e-9) &&
        near(dist(old[0], old[3]), dist(fresh[0], fresh[3]), 1e-9) &&
        near(dist(old[1], old[3]), dist(fresh[1], fresh[3]), 1e-9)) congruent++;
  }
  check("all 200 copies of the special shape are congruent", congruent === 200, `${congruent}/200`);

  let offCircle = 0;
  const radii = [len(C.sub(chain[0][0], g.center)), len(C.sub(chain[0][1], g.center)),
    len(C.sub(chain[0][2], g.center))];
  for (let k = 0; k <= 200; k++) {
    if (!near(len(C.sub(chain[k][0], g.center)), radii[0], 1e-9) ||
        !near(len(C.sub(chain[k][1], g.center)), radii[1], 1e-9) ||
        !near(len(C.sub(chain[k][2], g.center)), radii[2], 1e-9) ||
        !near(len(C.sub(chain[k][3], g.center)), radii[2], 1e-9)) offCircle++;
  }
  check("all 804 corners of the 201 copies lie on exactly three circles", offCircle === 0, `${offCircle} off`);
  check("the three circles are distinct",
    radii.every((r, i) => radii.every((t, j) => i === j || Math.abs(r - t) > 0.05)));
  check("the status line names circles for the special case", /circles/.test(C.describe(C.move(s, { type: "iterations", n: 20 }))));
}

{
  const r = rng(777);
  let badQ = 0, badOrbit = 0, badPos = 0, nonEllipses = 0, tested = 0;
  for (let i = 0; i < 400; i++) {
    const u = pt((r() - 0.5) * 400, (r() - 0.5) * 400);
    const v = pt((r() - 0.5) * 400, (r() - 0.5) * 400);
    if (Math.abs(u.x * v.y - u.y * v.x) < 400) continue;
    const s = C.fromCorners({ A: pt(0, 0), B: u, D: v });
    const g = C.geometry(s);
    tested++;
    if (!g) { badQ++; continue; }
    const Q = g.Q, Qt = [[Q[0][0], Q[1][0]], [Q[0][1], Q[1][1]]];
    const R = C.mmul(C.mmul(Qt, g.H), Q);
    if (!near(R[0][0], g.H[0][0], 1e-8 * Math.max(1, Math.abs(g.H[0][0]))) ||
        !near(R[0][1], g.H[0][1], 1e-8 * Math.max(1, Math.abs(g.H[0][1]))) ||
        !near(R[1][1], g.H[1][1], 1e-8 * Math.max(1, Math.abs(g.H[1][1])))) badQ++;
    const H = g.H;
    if (H[0][0] <= 0 || H[1][1] <= 0 ||
        H[0][0] * H[1][1] - H[0][1] * H[0][1] <= 0) badPos++;
    if (g.circle) nonEllipses++; // a true circle is a special ellipse; count separately
    const chain = C.chain(s, 40);
    for (let k = 0; k <= 40; k++) {
      for (let j = 0; j < 4; j++) {
        const p = C.sub(chain[k][j], g.center);
        const value = C.quad(p, H);
        const group = j === 3 ? 2 : j;
        const first = [C.sub(s.A, g.center), C.sub(s.B, g.center), C.sub(s.C, g.center)][group];
        if (!near(value, C.quad(first, H), 1e-7 * Math.max(1, Math.abs(value)))) badOrbit++;
      }
    }
  }
  check(`an ellipse form Q^T H Q = H exists for all ${tested} random shapes`, badQ === 0, `${badQ} bad`);
  check("that form is positive definite (a real ellipse)", badPos === 0, `${badPos} bad`);
  check("every corner of 41 copies stays on its own ellipse", badOrbit === 0, `${badOrbit} off`);
  check("generic shapes are ellipses rather than the circle case", nonEllipses < tested / 10,
    `${nonEllipses} of ${tested} looked circular`);

  // Affine invariance: any parallelogram is the image of the page's special
  // one under a nonsingular affine map, and the construction commutes with it.
  let badAffine = 0, badImage = 0;
  for (let i = 0; i < 300; i++) {
    const m = [[(r() - 0.5) * 4, (r() - 0.5) * 4], [(r() - 0.5) * 4, (r() - 0.5) * 4]];
    const det = m[0][0] * m[1][1] - m[0][1] * m[1][0];
    if (Math.abs(det) < 0.2) continue;
    const b = pt((r() - 0.5) * 200, (r() - 0.5) * 200);
    const L = (p) => pt(m[0][0] * p.x + m[0][1] * p.y + b.x, m[1][0] * p.x + m[1][1] * p.y + b.y);
    const src = C.specialStart({});
    const dst = C.fromCorners({ A: L(src.A), B: L(src.B), D: L(src.D), n: 12 });
    if (!near(dst.C.x, L(src.C).x, 1e-8) || !near(dst.C.y, L(src.C).y, 1e-8)) badImage++;
    const a = C.chain(src, 12), d = C.chain(dst, 12);
    for (let k = 0; k <= 12; k++) {
      for (let j = 0; j < 4; j++) {
        if (!near(d[k][j].x, L(a[k][j]).x, 1e-7) || !near(d[k][j].y, L(a[k][j]).y, 1e-7)) badAffine++;
      }
    }
  }
  check("C of an affine image is the image of C", badImage === 0, `${badImage} bad`);
  check("the iteration commutes with every affine map (ellipses claim)", badAffine === 0, `${badAffine} bad`);
}

done("parallelogram-iterations");
