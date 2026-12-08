// Logic check for three-equal-circles/three-equal-circles-core.js.
// Independent second transcription (point-wise inversion of three points per
// object + circumcircle, and generalized-circle inversion) plus exhaustive
// verification of every claim on the cut-the-knot page.
// Run with: node porting/check-three-equal-circles.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(
  new URL("../three-equal-circles/three-equal-circles-core.js", import.meta.url),
  "utf8"
);
const Core = new Function(src + "; return ThreeEqualCirclesCore;")();

let checks = 0;
function check(name, fn) {
  fn();
  checks++;
}

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const nearPt = (p, q, tol = 1e-6) => dist(p, q) <= tol;

// --- Independent second transcription ---
// Finds incenter via angle bisector intersection, circumcenter via
// perpendicular bisector intersection, and inverts any line or circle by
// inverting 3 distinct points on it and taking their circumcircle.
function lineIntersect(p, q, r, s) {
  const a1 = q.y - p.y, b1 = p.x - q.x, c1 = a1 * p.x + b1 * p.y;
  const a2 = s.y - r.y, b2 = r.x - s.x, c2 = a2 * r.x + b2 * r.y;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1e-12) return null;
  return { x: (c1 * b2 - c2 * b1) / det, y: (a1 * c2 - a2 * c1) / det };
}

function perpBisector(p, q) {
  const m = mid(p, q);
  return [m, { x: m.x - (q.y - p.y), y: m.y + (q.x - p.x) }];
}

function refCircumcircle(a, b, c) {
  const [p1, p2] = perpBisector(a, b);
  const [q1, q2] = perpBisector(b, c);
  const center = lineIntersect(p1, p2, q1, q2);
  if (!center) return null;
  return { center, radius: dist(center, a) };
}

function refIncircle(a, b, c) {
  const ab = dist(a, b), ac = dist(a, c), bc = dist(b, c);
  // Angle bisector from A meets BC at ratio AB:AC; from B meets AC at BA:BC.
  const dA = { x: (ac * b.x + ab * c.x) / (ab + ac), y: (ac * b.y + ab * c.y) / (ab + ac) };
  const dB = { x: (bc * a.x + ab * c.x) / (ab + bc), y: (bc * a.y + ab * c.y) / (ab + bc) };
  const I = lineIntersect(a, dA, b, dB);
  if (!I) return null;
  const area2 = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  const r = area2 / (ab + ac + bc);
  return { center: I, radius: r };
}

function refInvertPt(p, C, r) {
  const dx = p.x - C.x, dy = p.y - C.y, d2 = dx * dx + dy * dy;
  const s = (r * r) / d2;
  return { x: C.x + dx * s, y: C.y + dy * s };
}

// Invert a line (p, q) by taking C (image of infinity) and two inverted points on pq.
function refInvertLine(p, q, C, r) {
  const m = mid(p, q);
  const p1 = refInvertPt(p, C, r);
  const p2 = refInvertPt(m, C, r);
  return refCircumcircle(C, p1, p2);
}

// Invert a circle (O, R) by inverting three points on it at angles 0, 2pi/3, 4pi/3.
function refInvertCircle(O, R, C, r) {
  const pts = [0, 2.1, 4.2].map((t) =>
    refInvertPt({ x: O.x + R * Math.cos(t), y: O.y + R * Math.sin(t) }, C, r)
  );
  return refCircumcircle(pts[0], pts[1], pts[2]);
}

function refAltitudeFoot(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { x: a.x + t * dx, y: a.y + t * dy };
}

function refOrthocenter(a, b, c) {
  const fa = refAltitudeFoot(a, b, c);
  const fb = refAltitudeFoot(b, a, c);
  return lineIntersect(a, fa, b, fb);
}

// Build a diverse test suite: initial triangle, equilateral, right, obtuse,
// very thin, isosceles, and a systematic grid of triangles.
const triangles = [
  Core.start().V,
  // Equilateral
  [0, 1, 2].map((k) => ({
    x: 200 + 100 * Math.cos((2 * Math.PI * k) / 3),
    y: 150 + 100 * Math.sin((2 * Math.PI * k) / 3),
  })),
  // 3-4-5 right triangle
  [{ x: 60, y: 240 }, { x: 220, y: 240 }, { x: 60, y: 120 }],
  // Wide obtuse triangle
  [{ x: 30, y: 250 }, { x: 370, y: 250 }, { x: 180, y: 205 }],
  // Tall thin isosceles triangle
  [{ x: 170, y: 280 }, { x: 230, y: 280 }, { x: 200, y: 20 }],
  // Asymmetric scalene
  [{ x: 40, y: 60 }, { x: 350, y: 90 }, { x: 120, y: 270 }],
];

// Add a systematic grid of triangles across the 400x300 board.
for (let ax = 30; ax <= 370; ax += 85) {
  for (let by = 40; by <= 260; by += 110) {
    for (let cx = 50; cx <= 350; cx += 100) {
      const A = { x: ax, y: 35 };
      const B = { x: 45, y: by };
      const C = { x: cx, y: 265 };
      const area2 = Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x));
      if (area2 > 2000) triangles.push([A, B, C]);
    }
  }
}

// 1. Initial triangle matches ThreeEqualCirclesCanvas.init() for 400x300.
check("initial triangle matches applet init()", () => {
  const s = Core.start();
  assert.equal(Core.APPLET.width, 400);
  assert.equal(Core.APPLET.height, 300);
  const angles = [-1.6, -4.0, -0.2];
  angles.forEach((a, i) => {
    assert.ok(near(s.V[i].x, 200 + 100 * Math.cos(a), 1e-12));
    assert.ok(near(s.V[i].y, 150 + 100 * Math.sin(a), 1e-12));
  });
  const g = Core.compute(s);
  assert.equal(g.valid, true);
  assert.ok(nearPt(g.circumcircle.center, { x: 200, y: 150 }, 1e-9));
  assert.ok(near(g.circumcircle.radius, 100, 1e-9));
});

// 2. Independent second transcription matches Core across all triangles.
check("independent 3-point inversion matches Core on all triangles", () => {
  for (const V of triangles) {
    const g = Core.compute({ ...Core.start(), V });
    assert.equal(g.valid, true);
    const refIn = refIncircle(V[0], V[1], V[2]);
    const refCirc = refCircumcircle(V[0], V[1], V[2]);
    assert.ok(nearPt(g.incircle.center, refIn.center, 1e-6));
    assert.ok(near(g.incircle.radius, refIn.radius, 1e-6));
    assert.ok(nearPt(g.circumcircle.center, refCirc.center, 1e-6));
    assert.ok(near(g.circumcircle.radius, refCirc.radius, 1e-6));

    const pairs = [[V[0], V[1]], [V[1], V[2]], [V[0], V[2]]];
    pairs.forEach(([p, q], i) => {
      const refSide = refInvertLine(p, q, refIn.center, refIn.radius);
      assert.ok(nearPt(g.sideCircles[i].center, refSide.center, 1e-5));
      assert.ok(near(g.sideCircles[i].radius, refSide.radius, 1e-5));
    });

    const refInvCirc = refInvertCircle(refCirc.center, refCirc.radius, refIn.center, refIn.radius);
    assert.ok(nearPt(g.circumInverse.center, refInvCirc.center, 1e-5));
    assert.ok(near(g.circumInverse.radius, refInvCirc.radius, 1e-5));
  }
});

// 3. Claim 1a: Three inverted side-line circles all have radius r/2 (diameter r).
check("Claim 1a: inverted side lines are three equal circles of diameter r", () => {
  for (const V of triangles) {
    const g = Core.compute({ ...Core.start(), V });
    const r = g.incircle.radius;
    for (const c of g.sideCircles) {
      assert.ok(near(c.radius, r / 2, 1e-6));
    }
  }
});

// 4. Claim 1b: They concur at I, have IC', IA', IB' as diameters, and are tangent to the sides.
check("Claim 1b: side-line circles concur at I with diameters IC', IA', IB'", () => {
  for (const V of triangles) {
    const g = Core.compute({ ...Core.start(), V });
    const I = g.incircle.center;
    const [AP, BP, CP] = g.incircle.touch; // AP on BC, BP on AC, CP on AB
    const touchForSide = [CP, AP, BP]; // sideCircles order is AB, BC, AC
    g.sideCircles.forEach((c, i) => {
      const T = touchForSide[i];
      // Passes through I and T
      assert.ok(near(dist(c.center, I), c.radius, 1e-6));
      assert.ok(near(dist(c.center, T), c.radius, 1e-6));
      // Center is the midpoint of I and T (so IT is a diameter)
      assert.ok(nearPt(c.center, mid(I, T), 1e-6));
    });
  }
});

// 5. Claim 2: Second intersections of the three circles are the vertex inverses A*, B*, C*,
// and also the midpoints of the intouch triangle A'B'C'.
check("Claim 2: second intersections equal vertex inverses and intouch side midpoints", () => {
  for (const V of triangles) {
    const g = Core.compute({ ...Core.start(), V });
    const [ABc, BCc, ACc] = g.sideCircles;
    const [As, Bs, Cs] = g.vertexInverses;
    const [AP, BP, CP] = g.incircle.touch;

    // A* lies on ABc and ACc (and is not I)
    assert.ok(near(dist(ABc.center, As), ABc.radius, 1e-6));
    assert.ok(near(dist(ACc.center, As), ACc.radius, 1e-6));
    assert.ok(dist(As, g.incircle.center) > 1e-6);

    // B* lies on ABc and BCc
    assert.ok(near(dist(ABc.center, Bs), ABc.radius, 1e-6));
    assert.ok(near(dist(BCc.center, Bs), BCc.radius, 1e-6));
    assert.ok(dist(Bs, g.incircle.center) > 1e-6);

    // C* lies on BCc and ACc
    assert.ok(near(dist(BCc.center, Cs), BCc.radius, 1e-6));
    assert.ok(near(dist(ACc.center, Cs), ACc.radius, 1e-6));
    assert.ok(dist(Cs, g.incircle.center) > 1e-6);

    // Bonus geometric identity: A*, B*, C* are midpoints of B'C', C'A', A'B'
    assert.ok(nearPt(As, mid(BP, CP), 1e-6));
    assert.ok(nearPt(Bs, mid(AP, CP), 1e-6));
    assert.ok(nearPt(Cs, mid(AP, BP), 1e-6));
  }
});

// 6. Claim 3a: Inverse of circumcircle passes through A*, B*, C*.
check("Claim 3a: circumcircle inverse passes through A*, B*, C*", () => {
  for (const V of triangles) {
    const g = Core.compute({ ...Core.start(), V });
    for (const P of g.vertexInverses) {
      assert.ok(near(dist(g.circumInverse.center, P), g.circumInverse.radius, 1e-6));
    }
  }
});

// 7. Claim 3b: Four equal circles — circumcircle inverse also has radius r/2 (diameter r).
check("Claim 3b: circumcircle inverse has the same radius r/2 as the three side circles", () => {
  for (const V of triangles) {
    const g = Core.compute({ ...Core.start(), V });
    assert.ok(near(g.circumInverse.radius, g.incircle.radius / 2, 1e-6));
  }
});

// 8. Claim 4a: Euler's formula OI^2 = R^2 - 2Rr and reciprocal form.
check("Claim 4a: Euler's formula OI^2 = R^2 - 2Rr and reciprocal form", () => {
  for (const V of triangles) {
    const g = Core.compute({ ...Core.start(), V });
    const { oi, R, r, lhs, rhs } = g.euler;
    const scale = Math.max(1, R * R);
    assert.ok(near(lhs, rhs, 1e-6 * scale));
    assert.ok(near(1 / (R - oi) + 1 / (R + oi), 1 / r, 1e-7));
  }
});

// 9. Claim 4b: Nathan Bowler's diameter proof (IP' + IQ' = r, P'Q' is diameter of circumInverse).
check("Claim 4b: Bowler's proof: P', Q' form a diameter of circumInverse with IP'+IQ'=r", () => {
  for (const V of triangles) {
    const g = Core.compute({ ...Core.start(), V });
    const I = g.incircle.center, r = g.incircle.radius;
    const O = g.circumcircle.center, R = g.circumcircle.radius;
    const oi = dist(O, I);
    // Unit direction along OI (for equilateral where O = I, any unit direction works).
    const ux = oi > 1e-9 ? (O.x - I.x) / oi : 1;
    const uy = oi > 1e-9 ? (O.y - I.y) / oi : 0;
    // P is the nearer intersection of line OI with circumcircle, Q the farther.
    const P = { x: O.x - R * ux, y: O.y - R * uy };
    const Q = { x: O.x + R * ux, y: O.y + R * uy };
    assert.ok(near(dist(I, P), R - oi, 1e-6));
    assert.ok(near(dist(I, Q), R + oi, 1e-6));

    const Pp = Core.invertPoint(P, g.incircle);
    const Qp = Core.invertPoint(Q, g.incircle);
    assert.ok(near(dist(I, Pp) + dist(I, Qp), r, 1e-6));
    // P' and Q' are opposite ends of a diameter of circumInverse.
    assert.ok(nearPt(mid(Pp, Qp), g.circumInverse.center, 1e-6));
    assert.ok(near(dist(Pp, Qp), 2 * g.circumInverse.radius, 1e-6));
  }
});

// 10. Claim 5: Inverse of circumcircle is the 9-point circle of the intouch triangle A'B'C'.
check("Claim 5: circumcircle inverse is the 9-point circle of A'B'C'", () => {
  for (const V of triangles) {
    const g = Core.compute({ ...Core.start(), V });
    const [AP, BP, CP] = g.incircle.touch;
    const I = g.incircle.center; // circumcenter of A'B'C'
    const H = refOrthocenter(AP, BP, CP);
    assert.ok(H !== null);

    const nineCenter = mid(I, H);
    assert.ok(nearPt(g.circumInverse.center, nineCenter, 1e-5));
    assert.ok(near(g.circumInverse.radius, g.incircle.radius / 2, 1e-6));

    // Check all 9 points lie on circumInverse:
    // 3 midpoints, 3 altitude feet, 3 Euler midpoints.
    const ninePoints = [
      mid(BP, CP), mid(AP, CP), mid(AP, BP),
      refAltitudeFoot(AP, BP, CP), refAltitudeFoot(BP, AP, CP), refAltitudeFoot(CP, AP, BP),
      mid(AP, H), mid(BP, H), mid(CP, H),
    ];
    for (const pt of ninePoints) {
      assert.ok(near(dist(g.circumInverse.center, pt), g.circumInverse.radius, 1e-5));
    }
  }
});

// 11. Degenerate (collinear and coincident) triangles fail cleanly without NaN.
check("degenerate triangles return valid: false with no NaN", () => {
  const flat = [{ x: 40, y: 150 }, { x: 200, y: 150 }, { x: 360, y: 150 }];
  const g1 = Core.compute({ ...Core.start(), V: flat });
  assert.equal(g1.valid, false);
  assert.equal(g1.incircle, null);
  assert.equal(g1.circumInverse, null);

  const same = [{ x: 100, y: 100 }, { x: 100, y: 100 }, { x: 250, y: 200 }];
  const g2 = Core.compute({ ...Core.start(), V: same });
  assert.equal(g2.valid, false);
});

// 12. withPoint clamps to margin and withFlag only toggles valid show* flags immutably.
check("withPoint clamps to board margin and withFlag is immutable", () => {
  const s0 = Core.start();
  const s1 = Core.withPoint(s0, "A", { x: -50, y: 999 });
  assert.equal(s1.V[0].x, Core.APPLET.margin);
  assert.equal(s1.V[0].y, Core.APPLET.height - Core.APPLET.margin);
  assert.notEqual(s0.V[0].x, s1.V[0].x); // original untouched

  const s2 = Core.withFlag(s1, "showNames", false);
  assert.equal(s2.showNames, false);
  assert.equal(s1.showNames, true);

  const s3 = Core.withFlag(s2, "unknownFlag", true);
  assert.strictEqual(s3, s2);
});

console.log(`ok (${checks} checks, ${triangles.length} triangles)`);
