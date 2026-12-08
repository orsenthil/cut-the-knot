#!/usr/bin/env node
// Logic test for Three Tangent Circles.
// Verifies ThreeTangentCirclesCore against an independent direct-construction
// transcription (intersecting line P_i P_j with circles (O_i) and (O_j), then
// intersecting lines O_i Q_k and O_j R_k) across a broad grid of triangles, and
// checks every mathematical claim from the cut-the-knot page.

import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(
  new URL("../three-tangent-circles/three-tangent-circles-core.js", import.meta.url),
  "utf8",
);
const Core = new Function(src + "; return ThreeTangentCirclesCore;")();

let checks = 0;
function check(name, fn) {
  fn();
  checks++;
  console.log("ok -", name);
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const ptNear = (p, q, tol = 1e-7) => dist(p, q) <= tol;

/** Cross product of vectors (b - a) and (c - a). */
function cross(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/** Distance from point p to the infinite line through a and b. */
function pointLineDist(p, a, b) {
  const len = dist(a, b);
  return len < 1e-12 ? dist(p, a) : Math.abs(cross(a, b, p)) / len;
}

/**
 * Independent construction directly from the problem statement:
 * Given circle (center, r) and a point `onCircle` on it, plus another point
 * `other` defining line(onCircle, other), find the second intersection of
 * that line with the circle by reflecting `onCircle` across the foot of the
 * perpendicular from `center` to the line.
 */
function secondCircleLineHit(center, onCircle, other) {
  const dx = other.x - onCircle.x;
  const dy = other.y - onCircle.y;
  const len2 = dx * dx + dy * dy;
  const t = ((center.x - onCircle.x) * dx + (center.y - onCircle.y) * dy) / len2;
  const foot = { x: onCircle.x + dx * t, y: onCircle.y + dy * t };
  return { x: 2 * foot.x - onCircle.x, y: 2 * foot.y - onCircle.y };
}

/** Independent line-line intersection. */
function intersectLines(a, b, c, d) {
  const a1 = b.y - a.y;
  const b1 = a.x - b.x;
  const c1 = a1 * a.x + b1 * a.y;
  const a2 = d.y - c.y;
  const b2 = c.x - d.x;
  const c2 = a2 * c.x + b2 * c.y;
  const det = a1 * b2 - a2 * b1;
  assert.ok(Math.abs(det) > 1e-9, "lines must not be parallel");
  return { x: (b2 * c1 - b1 * c2) / det, y: (a1 * c2 - a2 * c1) / det };
}

/**
 * Independent second transcription of the geometric problem:
 * 1. Solve r1 + r2 = d3, r2 + r3 = d1, r3 + r1 = d2.
 * 2. P_k = point on segment O_i O_j at distance r_i from O_i.
 * 3. Q_k = second intersection of line P_i P_j with circle (O_i).
 * 4. R_k = second intersection of line P_i P_j with circle (O_j).
 * 5. A_k = intersection of lines O_i Q_k and O_j R_k.
 * 6. Radius of (A_k) = |A_k Q_k|.
 */
function independentConstruct(O) {
  const d0 = dist(O[1], O[2]);
  const d1 = dist(O[2], O[0]);
  const d2 = dist(O[0], O[1]);
  const r = [
    (d1 + d2 - d0) / 2,
    (d0 + d2 - d1) / 2,
    (d0 + d1 - d2) / 2,
  ];
  const P = Core.CYCLIC.map(([, i, j]) => {
    const t = r[i] / (r[i] + r[j]);
    return {
      x: O[i].x + t * (O[j].x - O[i].x),
      y: O[i].y + t * (O[j].y - O[i].y),
    };
  });
  const Q = [];
  const Rpts = [];
  const A = [];
  for (const [k, i, j] of Core.CYCLIC) {
    // P_j is on (O_i) and (O_k); P_i is on (O_j) and (O_k).
    const qk = secondCircleLineHit(O[i], P[j], P[i]);
    const rk = secondCircleLineHit(O[j], P[i], P[j]);
    const ak = intersectLines(O[i], qk, O[j], rk);
    const radQ = dist(ak, qk);
    const radR = dist(ak, rk);
    Q.push(qk);
    Rpts.push(rk);
    A.push({ center: ak, r: radQ, radR });
  }
  return { r, P, Q, Rpts, A };
}

// Generate a diverse suite of non-degenerate triangles (acute, obtuse, right,
// equilateral, skinny, both orientations).
function buildTriangles() {
  const list = [Core.start().O];
  const x3s = [130, 210, 260, 320, 390];
  const y3s = [80, 145, 290, 355];
  const x2s = [290, 350, 410];
  for (const x2 of x2s) {
    for (const x3 of x3s) {
      for (const y3 of y3s) {
        list.push([
          { x: 160, y: 220 },
          { x: x2, y: 220 },
          { x: x3, y: y3 },
        ]);
      }
    }
  }
  // Equilateral and right triangles explicitly.
  list.push([
    { x: 200, y: 260 },
    { x: 320, y: 260 },
    { x: 260, y: 260 - 60 * Math.sqrt(3) },
  ]);
  list.push([
    { x: 180, y: 270 },
    { x: 300, y: 270 },
    { x: 180, y: 180 },
  ]);
  return list;
}

const TRIANGLES = buildTriangles();

check("initial configuration is valid and keeps all three A circles in the viewBox", () => {
  const s = Core.start();
  assert.equal(s.showNames, true);
  assert.equal(s.showA1, true);
  assert.equal(s.showA2, false);
  assert.equal(s.showA3, false);
  const g = Core.compute(s);
  assert.equal(g.valid, true);
  for (let k = 0; k < 3; k++) {
    const a = g.A[k];
    assert.ok(a.center.x - a.r >= 0 && a.center.x + a.r <= Core.APPLET.width, `A${k + 1} x in bounds`);
    assert.ok(a.center.y - a.r >= 0 && a.center.y + a.r <= Core.APPLET.height, `A${k + 1} y in bounds`);
  }
});

check("three circles C1, C2, C3 are pairwise externally tangent at P1, P2, P3 across all triangles", () => {
  for (const O of TRIANGLES) {
    const g = Core.compute({ ...Core.start(), O });
    assert.equal(g.valid, true);
    for (const [k, i, j] of Core.CYCLIC) {
      assert.ok(near(dist(g.O[i], g.O[j]), g.r[i] + g.r[j]), "external tangency distance");
      assert.ok(near(dist(g.O[i], g.P[k]), g.r[i]), "P_k on C_i");
      assert.ok(near(dist(g.O[j], g.P[k]), g.r[j]), "P_k on C_j");
      assert.ok(pointLineDist(g.P[k], g.O[i], g.O[j]) < 1e-7, "P_k on segment O_i O_j");
    }
  }
});

check("Core agrees exactly with independent direct construction across all 63 triangles", () => {
  for (const O of TRIANGLES) {
    const g = Core.compute({ ...Core.start(), O });
    const ind = independentConstruct(O);
    for (let k = 0; k < 3; k++) {
      assert.ok(near(g.r[k], ind.r[k]), "r_k matches");
      assert.ok(ptNear(g.P[k], ind.P[k]), "P_k matches");
      assert.ok(ptNear(g.Q[k], ind.Q[k]), "Q_k matches");
      assert.ok(ptNear(g.Rpts[k], ind.Rpts[k]), "R_k matches");
      assert.ok(ptNear(g.A[k].center, ind.A[k].center), "A_k center matches");
      assert.ok(near(g.A[k].r, ind.A[k].r), "A_k radius matches |A_k Q_k|");
      assert.ok(near(ind.A[k].r, ind.A[k].radR), "|A_k Q_k| == |A_k R_k|");
    }
  }
});

check("line P_i P_j extended crosses (O_i) again at Q_k and (O_j) again at R_k (all four collinear)", () => {
  for (const O of TRIANGLES) {
    const g = Core.compute({ ...Core.start(), O });
    for (const [k, i, j] of Core.CYCLIC) {
      assert.ok(pointLineDist(g.Q[k], g.P[i], g.P[j]) < 1e-7, "Q_k collinear with P_i P_j");
      assert.ok(pointLineDist(g.Rpts[k], g.P[i], g.P[j]) < 1e-7, "R_k collinear with P_i P_j");
      assert.ok(near(dist(g.O[i], g.Q[k]), g.r[i]), "Q_k lies on C_i");
      assert.ok(near(dist(g.O[j], g.Rpts[k]), g.r[j]), "R_k lies on C_j");
      assert.ok(dist(g.Q[k], g.P[j]) > 1e-5, "Q_k is distinct from P_j");
      assert.ok(dist(g.Rpts[k], g.P[i]) > 1e-5, "R_k is distinct from P_i");
    }
  }
});

check("each circle (A_k) is internally tangent to (O_i) at Q_k and to (O_j) at R_k", () => {
  for (const O of TRIANGLES) {
    const g = Core.compute({ ...Core.start(), O });
    for (const [k, i, j] of Core.CYCLIC) {
      const ak = g.A[k].center;
      const R = g.A[k].r;
      // Internal tangency: |A_k O_i| = R - r_i and A_k, O_i, Q_k collinear in that order.
      assert.ok(near(dist(ak, g.O[i]), R - g.r[i]), "|A_k O_i| = R - r_i");
      assert.ok(near(dist(ak, g.O[j]), R - g.r[j]), "|A_k O_j| = R - r_j");
      assert.ok(near(dist(ak, g.Q[k]), R), "Q_k on (A_k)");
      assert.ok(near(dist(ak, g.Rpts[k]), R), "R_k on (A_k)");
      assert.ok(near(dist(ak, g.O[i]) + dist(g.O[i], g.Q[k]), dist(ak, g.Q[k])), "A_k-O_i-Q_k in order");
      assert.ok(near(dist(ak, g.O[j]) + dist(g.O[j], g.Rpts[k]), dist(ak, g.Rpts[k])), "A_k-O_j-R_k in order");
    }
  }
});

check("quadrilateral O_i O_k O_j A_k is a parallelogram with O_k O_j || O_i A_k and O_k O_i || O_j A_k", () => {
  for (const O of TRIANGLES) {
    const g = Core.compute({ ...Core.start(), O });
    for (const [k, i, j] of Core.CYCLIC) {
      const ak = g.A[k].center;
      // Vector O_k -> O_j equals vector O_i -> A_k (same direction and length).
      assert.ok(near(ak.x - g.O[i].x, g.O[j].x - g.O[k].x), "x parallel");
      assert.ok(near(ak.y - g.O[i].y, g.O[j].y - g.O[k].y), "y parallel");
      // Opposite sides equal r_j + r_k and r_i + r_k.
      assert.ok(near(dist(ak, g.O[i]), g.r[j] + g.r[k]), "A_k O_i = r_j + r_k");
      assert.ok(near(dist(ak, g.O[j]), g.r[i] + g.r[k]), "A_k O_j = r_i + r_k");
    }
  }
});

check("all three circles (A_1), (A_2), (A_3) have the same radius r_1 + r_2 + r_3 (semiperimeter)", () => {
  for (const O of TRIANGLES) {
    const g = Core.compute({ ...Core.start(), O });
    const s = (g.d[0] + g.d[1] + g.d[2]) / 2;
    const sumR = g.r[0] + g.r[1] + g.r[2];
    assert.ok(near(sumR, s), "r1 + r2 + r3 equals semiperimeter");
    for (let k = 0; k < 3; k++) {
      assert.ok(near(g.A[k].r, sumR), "A_k radius equals r1 + r2 + r3");
    }
  }
});

check("similarity of triangles P_j O_k P_i and P_j O_i Q_k (homothety at P_j)", () => {
  for (const O of TRIANGLES) {
    const g = Core.compute({ ...Core.start(), O });
    for (const [k, i, j] of Core.CYCLIC) {
      const ratio = g.r[i] / g.r[k];
      assert.ok(near(dist(g.P[j], g.O[i]) / dist(g.P[j], g.O[k]), ratio), "P_j O_i / P_j O_k = r_i / r_k");
      assert.ok(near(dist(g.P[j], g.Q[k]) / dist(g.P[j], g.P[i]), ratio), "P_j Q_k / P_j P_i = r_i / r_k");
      assert.ok(near(dist(g.O[i], g.Q[k]) / dist(g.O[k], g.P[i]), ratio), "O_i Q_k / O_k P_i = r_i / r_k");
    }
  }
});

check("anticomplementary property: O_k is the midpoint of A_i A_j (lines A_i A_j pass through O_k)", () => {
  for (const O of TRIANGLES) {
    const g = Core.compute({ ...Core.start(), O });
    for (const [k, i, j] of Core.CYCLIC) {
      const mid = {
        x: (g.A[i].center.x + g.A[j].center.x) / 2,
        y: (g.A[i].center.y + g.A[j].center.y) / 2,
      };
      assert.ok(ptNear(mid, g.O[k]), "O_k is midpoint of A_i A_j");
      // And R_i, Q_j both lie on line A_i A_j (explaining the applet's Draw segments).
      assert.ok(pointLineDist(g.Rpts[i], g.A[i].center, g.A[j].center) < 1e-7, "R_i on line A_i A_j");
      assert.ok(pointLineDist(g.Q[j], g.A[i].center, g.A[j].center) < 1e-7, "Q_j on line A_i A_j");
    }
  }
});

check("page slip check: lines O_i Q_k and O_j R_k do NOT pass through P_j or P_i", () => {
  // The cut-the-knot page writes "The center A_k lies at the intersection of
  // lines C_i Q_k and C_j R_k. One passes through P_j, the other through P_i."
  // In fact O_i Q_k is parallel to O_k O_j (so it never meets P_i or P_j in a
  // non-degenerate triangle), and O_j R_k is parallel to O_k O_i. It is the
  // chord Q_k R_k that passes through both P_i and P_j.
  for (const O of TRIANGLES) {
    const g = Core.compute({ ...Core.start(), O });
    for (const [k, i, j] of Core.CYCLIC) {
      assert.ok(pointLineDist(g.P[j], g.O[i], g.Q[k]) > 1e-3, "P_j is NOT on line O_i Q_k");
      assert.ok(pointLineDist(g.P[i], g.O[i], g.Q[k]) > 1e-3, "P_i is NOT on line O_i Q_k");
      assert.ok(pointLineDist(g.P[i], g.O[j], g.Rpts[k]) > 1e-3, "P_i is NOT on line O_j R_k");
      assert.ok(pointLineDist(g.P[j], g.O[j], g.Rpts[k]) > 1e-3, "P_j is NOT on line O_j R_k");
    }
  }
});

check("degenerate (collinear or coincident) centers return valid: false", () => {
  const collinear = [
    { x: 150, y: 200 },
    { x: 250, y: 200 },
    { x: 350, y: 200 },
  ];
  assert.equal(Core.compute({ ...Core.start(), O: collinear }).valid, false);

  const coincident = [
    { x: 200, y: 200 },
    { x: 200, y: 200 },
    { x: 300, y: 150 },
  ];
  assert.equal(Core.compute({ ...Core.start(), O: coincident }).valid, false);
});

check("withPoint clamps coordinates to viewBox margin and withFlag toggles checkboxes", () => {
  let s = Core.start();
  s = Core.withPoint(s, 0, { x: -50, y: 999 });
  assert.equal(s.O[0].x, Core.APPLET.margin);
  assert.equal(s.O[0].y, Core.APPLET.height - Core.APPLET.margin);
  s = Core.withFlag(s, "showA2", true);
  assert.equal(s.showA2, true);
  s = Core.withFlag(s, "showNames", false);
  assert.equal(s.showNames, false);
});

console.log(`All ${checks} checks passed (${TRIANGLES.length} triangle configurations).`);
