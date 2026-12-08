#!/usr/bin/env node
"use strict";

/*
 * Logic test for sum-of-arctangents/sum-of-arctangents-core.js.
 *
 *   node porting/check-sum-of-arctangents.mjs
 *
 * Checked: the starting position and option range; the right-angle test over
 * EVERY triple of grid points for small grids against a second transcription
 * of the applet's own pixel method (squared pixel distances, tolerance 1,
 * Grid with Side, XMargin, YMargin); snapping; and every claim on the page:
 * the nine named identities, arctan a + arctan 1/a = 90 degrees (true only for
 * a > 0), the right isosceles construction and its extension by integer
 * multiples, the grid points on an extended leg, Vakil's formula, and
 * cot x = tan(90 - x).
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("sum-of-arctangents/sum-of-arctangents-core.js", "SumOfArctangentsCore");
const deg = (r) => (r * 180) / Math.PI;
const close = (a, b, e = 1e-9) => Math.abs(a - b) < e;

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("a new grid has 10 squares", s.n, 10);
  equal("A, B, C start at (3,7), (8,1), (1,2)", JSON.stringify(s.pts), "[[3,7],[8,1],[1,2]]");
  check("the demo has no result", C.result(s) === null);
  equal("N below 3 becomes 3", C.setN(s, 1).n, 3);
  equal("N above 100 becomes 100", C.setN(s, 500).n, 100);
  equal("changing N keeps the corners", JSON.stringify(C.setN(s, 3).pts), JSON.stringify(s.pts));
  check("a move is returned as a new position", C.move(s, { i: 0, x: 4, y: 4 }) !== s && s.pts[0][0] === 3);
  check("a move off the grid's lower left is refused", C.move(s, { i: 0, x: -1, y: 2 }) === null);
  check("a fourth corner is refused", C.move(s, { i: 3, x: 1, y: 1 }) === null);
  equal("snapping rounds to the nearest point", [0.4, 0.5, 2.49, 2.5, -3].map(C.snap).join(), "0,1,2,3,0");
}

/* ------------- 2. every triple of grid points, against the applet's method */

// The applet works in pixels: Grid(N) has Side = floor(min(W - 40, H - 20 ...)/N)
// pixels per square; Compute() takes squared pixel distances d1, d2, d3 and
// calls a corner right when |sum of the two adjacent - the opposite| < 1.
function appletFlags(pts, side) {
  const px = pts.map(([x, y]) => [x * side + 20, 400 - y * side]);
  const d = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
  const d1 = d(px[0], px[1]), d2 = d(px[1], px[2]), d3 = d(px[2], px[0]);
  return {
    ABC: Math.abs(d1 + d2 - d3) < 1, // right at B
    BCA: Math.abs(d2 + d3 - d1) < 1, // right at C
    CAB: Math.abs(d1 + d3 - d2) < 1, // right at A
  };
}
{
  let triples = 0, mismatches = 0, rights = 0;
  for (const n of [3, 4, 5, 6]) {
    const pts = [];
    for (let x = 0; x <= n; x++) for (let y = 0; y <= n; y++) pts.push([x, y]);
    for (const a of pts) for (const b of pts) for (const c of pts) {
      const s = { n, pts: [a, b, c] };
      const f = appletFlags(s.pts, Math.floor(360 / n));
      // The applet also flags two coincident corners; the port does not.
      const degenerate = a + "" === b + "" || b + "" === c + "" || c + "" === a + "";
      const want = [];
      if (!degenerate) { if (f.CAB) want.push(0); if (f.ABC) want.push(1); if (f.BCA) want.push(2); }
      const got = C.rightCorners(s);
      triples++;
      if (got.length) rights++;
      if (got.join() !== want.join()) mismatches++;
    }
  }
  equal("right corners agree with the applet's pixel test on " + triples + " triples", mismatches, 0);
  check("some of those triples are right", rights > 1000, rights);
}
{
  // A right angle is at most one corner, and a triangle with one is not degenerate.
  let bad = 0, n = 8;
  const pts = [];
  for (let x = 0; x <= n; x++) for (let y = 0; y <= n; y++) pts.push([x, y]);
  for (const a of pts) for (const b of pts) for (const c of pts) {
    const s = { n, pts: [a, b, c] };
    const r = C.rightCorners(s);
    if (r.length > 1 || (r.length && !C.isTriangle(s))) bad++;
    // The angle test agrees with the angle itself.
    for (let i = 0; i < 3; i++) {
      const ang = C.angle(s, i);
      if (r.includes(i) !== (ang !== null && close(ang, 90, 1e-7) && C.isTriangle(s))) bad++;
    }
    // The angles of a triangle add to 180.
    if (C.isTriangle(s) && !close(C.angle(s, 0) + C.angle(s, 1) + C.angle(s, 2), 180, 1e-7)) bad++;
  }
  equal("on a 9 x 9 grid: one right corner at most, and it measures 90 degrees", bad, 0);
}

/* ---------------------------------------------- 3. the page's claims */

{
  const at = (r) => Math.atan(r);
  const ident = (label, lhs, rhs) => check(label, close(lhs, rhs), lhs - rhs);
  ident("arctan(2/5) + arctan(5/2) = 90 degrees", deg(at(2 / 5) + at(5 / 2)), 90);
  ident("arctan(2/5) + arctan(3/7) = 45 degrees = arctan(1)", deg(at(2 / 5) + at(3 / 7)), deg(at(1)));
  ident("arctan(1/2) + arctan(1/3) = arctan(1)", at(1 / 2) + at(1 / 3), at(1));
  ident("arctan(1/3) + arctan(1/7) = arctan(1/2)", at(1 / 3) + at(1 / 7), at(1 / 2));
  ident("arctan(2) + arctan(2/9) = arctan(4)", at(2) + at(2 / 9), at(4));
  ident("arctan(3) + arctan(1/13) = arctan(4)", at(3) + at(1 / 13), at(4));
  ident("arctan(1/4) + arctan(1/13) = arctan(1/3)", at(1 / 4) + at(1 / 13), at(1 / 3));
  ident("arctan(1/4) + arctan(5/14) = arctan(2/3)", at(1 / 4) + at(5 / 14), at(2 / 3));

  // arctan a + arctan 1/a = 90 for every positive a; for a < 0 it is -90.
  let pos = 0, neg = 0;
  for (let k = 1; k <= 2000; k++) {
    const a = k / 40;
    if (!close(deg(at(a) + at(1 / a)), 90)) pos++;
    if (!close(deg(at(-a) + at(-1 / a)), -90)) neg++;
  }
  equal("arctan a + arctan 1/a = 90 for 2000 positive a", pos, 0);
  equal("for negative a the sum is -90, not 90 (the page says 'for any a')", neg, 0);

  // Vakil: arctan(1/(a-b)) = arctan(1/a) + arctan(b/(a^2 - ab + 1)), a > b > 0.
  let vak = 0, cnt = 0;
  for (let a = 2; a <= 80; a++) for (let b = 1; b < a; b++) {
    cnt++;
    if (!close(at(1 / (a - b)), at(1 / a) + at(b / (a * a - a * b + 1)), 1e-12)) vak++;
  }
  equal("Vakil's formula holds for all integer 0 < b < a <= 80 (" + cnt + " pairs)", vak, 0);
  // It is exact in fractions too: tan of the sum is 1/(a-b).
  let ex = 0;
  for (let a = 2; a <= 60; a++) for (let b = 1; b < a; b++) {
    const d = a * a - a * b + 1;
    // (1/a + b/d) / (1 - b/(a d)) = (d + a b) / (a d - b) = (a^2 + 1) / (a (a^2 - a b + 1) - b)
    const num = d + a * b, den = a * d - b;
    if (num * (a - b) !== den) ex++;
  }
  equal("and in exact integers: tan of the sum = 1/(a - b)", ex, 0);

  // The 'further examples' are all one rule: tan x = p, tan y = q => x+y = arctan((p+q)/(1-pq)).
  let cot = 0;
  for (let x = 1; x < 90; x += 0.5) if (!close(1 / Math.tan((x * Math.PI) / 180), Math.tan(((90 - x) * Math.PI) / 180), 1e-9 * (1 + 1 / Math.tan((x * Math.PI) / 180)))) cot++;
  equal("cot x = tan(90 - x) for x = 1, 1.5 ... 89.5", cot, 0);
}

/* ----- the right isosceles construction: C, (u, v), A = C + (u, v), B = C + (v, -u) */
{
  let bad = 0, scaled = 0, extra = 0, count = 0;
  for (let u = 1; u <= 12; u++) for (let v = 1; v <= 12; v++) {
    const t = C.isoscelesRight([20, 20], u, v);
    const s = { n: 100, pts: [t.A, t.B, t.C] };
    const sd = C.sides(s);
    count++;
    if (!C.rightCorners(s).includes(2) || sd.ca !== sd.bc) bad++;
    // Extending BC to k times its length keeps the right angle at C.
    for (let k = 2; k <= 5; k++) {
      const B2 = [20 + k * v, 20 - k * u];
      if (!C.rightCorners({ n: 100, pts: [t.A, B2, t.C] }).includes(2)) scaled++;
      // Grid points strictly inside the leg C..B2, counted one by one: k*gcd(u,v) - 1.
      let inner = 0;
      for (let x = Math.min(20, B2[0]); x <= Math.max(20, B2[0]); x++) for (let y = B2[1]; y <= 20; y++) {
        const cr = (x - 20) * (B2[1] - 20) - (y - 20) * (B2[0] - 20);
        if (cr === 0 && !(x === 20 && y === 20) && !(x === B2[0] && y === B2[1])) inner++;
      }
      if (inner !== k * C.gcd(u, v) - 1) extra++;
    }
  }
  equal("C, (u,v), (v,-u) is right and isosceles for all " + count + " vectors up to 12", bad, 0);
  equal("stretching leg BC by 2, 3, 4 or 5 keeps the right angle", scaled, 0);
  equal("a leg stretched k times has k*gcd(u,v) - 1 inner grid points", extra, 0);
  // For the page's coprime (u, v) = (2, 5): the doubled leg has exactly 1 inner grid point.
  equal("for (2,5) doubled, leg BC passes through exactly 1 more grid point", 2 * C.gcd(2, 5) - 1, 1);
}

/* -------- the example triangle: angles at A split into arctan(2/5), arctan(3/7) */
{
  // C = (1,2), A = C + (2,5)=(3,7), B = C + (5,-2) = (6,0): right isosceles at C.
  const t = C.isoscelesRight([1, 2], 2, 5);
  const s = { n: 10, pts: [t.A, t.B, t.C] };
  equal("the page's triangle has its right angle at C", C.rightCorners(s).join(), "2");
  check("angle at A is 45 degrees", close(C.angle(s, 0), 45, 1e-9));
  equal("tan of the angle at A is 1", C.fraction(C.tangent(s, 0)), "1");
  // Tangents at acute corners are reduced fractions, and a right angle has den 0.
  equal("tan of a right angle has denominator 0", C.tangent(s, 2).den, 0);
  equal("a 2:5 leg gives tan 2/5", C.fraction(C.tangent({ n: 10, pts: [[0, 0], [5, 0], [5, 2]] }, 0)), "2/5");
  equal("an obtuse angle has a negative tangent", C.fraction(C.tangent({ n: 10, pts: [[0, 0], [1, 0], [-1, 1]] }, 0)), "-1");
}

done("sum-of-arctangents");
