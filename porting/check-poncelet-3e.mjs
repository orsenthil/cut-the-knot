#!/usr/bin/env node
"use strict";

/*
 * Logic test for poncelet-3e/poncelet-3e-core.js.
 *
 *   node porting/check-poncelet-3e.mjs
 *
 * The construction is checked against an independent transcription of the
 * geometry (tangent lengths rather than the applet's circle-circle formulas)
 * on a full grid of slider values and 720 positions of A per value, plus every
 * claim on the cut-the-knot page: the circle formula, the continuum of
 * triangles, the fixed intouch/extouch triangle centres, the Euler relation,
 * the nine-point centre, and the applet's quirks at the ends of the slider.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("poncelet-3e/poncelet-3e-core.js", "Poncelet3ECore");

const { O, R, D_MIN, D_START, D_MAX, D_BAR_MAX } = C;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const hypot = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => hypot(sub(p, q));
const foot = (p, a, b) => {
  const d = sub(b, a);
  return add(a, mul(d, dot(sub(p, a), d) / dot(d, d)));
};

/* ------------------------------------------------- 1. the opening picture */

{
  const s = C.start({});
  equal("canvas is the applet's 500 by 450", [C.WIDTH, C.HEIGHT], [500, 450]);
  equal("circumcentre is (width/2 - 100, height/2)", O, { x: 150, y: 225 });
  equal("radius is min(width,height)/4", R, 112);
  equal("scrollbar starts at 200 but Compute caps it at 2.5R", [D_START, D_BAR_MAX, D_MAX], [200, 360, 280]);
  equal("all three display flags start off", s.flags, { names: false, altitudes: false, medians: false });
  check("A starts on the circumcircle", Math.abs(dist(s.A, O) - R) < 1e-9);
  check("the random starting angle lies in [PI, 4PI/3]",
    s.angle >= Math.PI && s.angle <= (4 * Math.PI) / 3);
  check("a fresh illustration is not yet explored", C.result(s) === null);
  check("the initial triangle really is constructed", dist(s.B, s.A) > 1 && dist(s.C, s.A) > 1);
  check("the initial triangle is inscribed", Math.abs(dist(s.B, O) - R) < 1e-8 && Math.abs(dist(s.C, O) - R) < 1e-8);
}

/* ---------------------- 2. the page's circle formula, over the whole slider */

{
  let worst = 0, signs = 0, tested = 0;
  for (let d = D_MIN; d <= D_MAX; d++) {
    const r = Math.abs((d * d - R * R) / (2 * R));
    if (r <= 1) continue; // Compute() returns before doing anything here
    tested++;
    const residual = C.pageFormula(d, r);
    worst = Math.max(worst, Math.abs(residual));
    if (d > R) check(`page formula holds at d=${d}`, Math.abs(residual) < 1e-10);
    else {
      // The applet takes abs(), so below d = R the *signed* formula from the
      // page has the opposite sign. The page's excircle needs d > R; the test
      // records this rather than claiming the formula holds for every slider value.
      signs++;
      check(`page formula flips sign below d=R at d=${d}`, residual < -1e-10);
    }
  }
  check("every usable slider value was checked", tested === D_MAX - D_MIN + 1 - 2);
  check("the signed formula fails for the small-d slider positions", signs === 106);
  check("the exact Fuss relation holds", Math.abs((200 * 200 - R * R) / (2 * R) - 122.57142857142857) < 1e-9);
}

/* ---------------- 3. every slider value: independent tangent transcription */

/** Reference construction: tangent length and perpendicularity, no circle-circle code. */
function reference(A, d) {
  const I = { x: O.x + d, y: O.y };
  const r = Math.abs((d * d - R * R) / (2 * R));
  const v = sub(I, A), D = hypot(v);
  if (r <= 1 || D <= r || D === 0) return null;
  const t = Math.sqrt(D * D - r * r);
  const u = { x: v.x / D, y: v.y / D };
  const perp = { x: -u.y, y: u.x };
  const cos = t / D, sin = r / D;
  const directions = [
    add(mul(u, cos), mul(perp, sin)),
    add(mul(u, cos), mul(perp, -sin)),
  ];
  const hits = directions.map((w) => {
    const ray = mul(w, t);
    // The other intersection of A + s*ray with the circumcircle.
    const s = -2 * dot(sub(A, O), ray) / dot(ray, ray);
    return add(A, mul(ray, s));
  });
  // The Java's axis-switched circle intersection can list the two tangents
  // in either order, so keep both labellings of B and C.
  const variants = [0, 1].map((flip) => {
    const B = hits[flip], Cc = hits[1 - flip];
    const K = foot(I, B, Cc);
    const L = foot(I, Cc, A);
    const M = foot(I, A, B);
    const G = { x: (K.x + L.x + M.x) / 3, y: (K.y + L.y + M.y) / 3 };
    const H = sub(mul(G, 3), mul(I, 2));
    return { B, C: Cc, K, L, M, G, H };
  });
  return { I, r, t, hits, variants };
}

{
  let compared = 0, degenerate = 0, strict = 0, worstTangent = 0, worstTouch = 0, worstEuler = 0;
  let touchAt = "";
  for (let d = D_MIN; d <= D_MAX; d++) {
    for (let i = 0; i < 720; i++) {
      const angle = (2 * Math.PI * i) / 720;
      const state = C.rebuild({ d, angle, flags: {} }, null);
      const ref = reference(state.A, d);
      if (!ref) {
        check(`A inside the excircle is reported at d=${d}, i=${i}`, state.noDraw || state.tiny);
        continue;
      }
      if (state.noDraw || state.tiny) {
        // The Java uses one-pixel tests in its circle and line intersections;
        // a tangent shorter than a pixel fails there even when A is outside.
        check(`a tangent within a pixel of the excircle is refused at d=${d}, i=${i}`,
          C.dist(state.A, ref.I) - ref.r < 1);
        continue;
      }
      if (!state.H || !state.K || !state.L || !state.M || !state.G ||
          !Number.isFinite(state.H.x) || !Number.isFinite(state.K.x)) {
        degenerate++; // a nearly flat extouch triangle gives NaN altitudes in Java
        continue;
      }
      const errors = ref.variants.map((v) => ({
        tangent: Math.max(dist(state.B, v.B), dist(state.C, v.C)),
        touch: Math.max(dist(state.K, v.K), dist(state.L, v.L), dist(state.M, v.M)),
        euler: Math.max(dist(state.H, v.H), dist(state.G, v.G)),
      }));
      const best = errors.reduce((a, b) => (a.tangent <= b.tangent ? a : b));
      if (best.tangent < 1e-6) strict++;
      worstTangent = Math.max(worstTangent, best.tangent);
      const touchErr = Math.min(...errors.map((e) => e.touch));
      if (touchErr > worstTouch) touchAt = `d=${d} i=${i} err=${touchErr}`;
      worstTouch = Math.max(worstTouch, touchErr);
      worstEuler = Math.max(worstEuler, Math.min(...errors.map((e) => e.euler)));
      compared++;
    }
  }
  check("the second transcription was compared on a full grid", compared > 100000,
    `compared ${compared}, skipped ${degenerate}`);
  check("figures with undefined altitudes are a minority", degenerate < compared / 8, `${degenerate} of ${compared}`);
  check("almost every B and C agrees to a millionth", strict > compared * 0.99, `${strict} of ${compared}`);
  check("B and C agree with the tangent-length construction", worstTangent < 0.25, `worst ${worstTangent}`);
  check("K, L and M agree with independent perpendicular feet", worstTouch < 0.25, `worst ${worstTouch} at ${touchAt}`);
  check("G and H agree with 3G - 2I", worstEuler < 1e-6, `worst ${worstEuler}`);
}

/* ----------------------- 3b. a literal second transcription of the bytecode */

{
  // Written straight from javap of GeoSDoub and Poncelet3ECanvas, with the
  // same axis switches and one-pixel cut-offs. Unlike the analytic reference
  // above, this one is expected to agree digit for digit with the core.
  const circleHits = (c1, c2) => {
    if (Math.abs(c1.x - c2.x) > 1) {
      const k = (c2.y - c1.y) / (c1.x - c2.x);
      const b = (c1.x ** 2 - c2.x ** 2 + c1.y ** 2 - c2.y ** 2
        - c1.r ** 2 + c2.r ** 2) / (2 * (c1.x - c2.x));
      const q = b - c1.x, A = k * k + 1, B = k * q - c1.y;
      const disc = B * B - A * (q * q + c1.y ** 2 - c1.r ** 2);
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      return [{ x: k * ((root - B) / A) + b, y: (root - B) / A },
        { x: k * ((-root - B) / A) + b, y: (-root - B) / A }];
    }
    if (Math.abs(c1.y - c2.y) > 1) {
      const k = (c2.x - c1.x) / (c1.y - c2.y);
      const b = (c1.y ** 2 - c2.y ** 2 + c1.x ** 2 - c2.x ** 2
        - c1.r ** 2 + c2.r ** 2) / (2 * (c1.y - c2.y));
      const q = b - c1.y, A = k * k + 1, B = k * q - c1.x;
      const disc = B * B - A * (q * q + c1.x ** 2 - c1.r ** 2);
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      return [{ x: (root - B) / A, y: k * ((root - B) / A) + b },
        { x: (-root - B) / A, y: k * ((-root - B) / A) + b }];
    }
    return [{ x: c1.x, y: c1.y }, { x: c1.x, y: c1.y }];
  };
  const lineHits = (p, q, c) => {
    if (Math.abs(p.y - q.y) > 1) {
      const m = (p.x - q.x) / (p.y - q.y), b = q.x - m * q.y;
      const off = b - c.x, A = m * m + 1, B = m * off - c.y;
      const disc = B * B - A * (off * off + c.y ** 2 - c.r ** 2);
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      return [{ x: m * ((root - B) / A) + b, y: (root - B) / A },
        { x: m * ((-root - B) / A) + b, y: (-root - B) / A }];
    }
    if (Math.abs(p.x - q.x) > 1) {
      const m = (p.y - q.y) / (p.x - q.x), b = q.y - m * q.x;
      const off = b - c.y, A = m * m + 1, B = m * off - c.x;
      const disc = B * B - A * (off * off + c.x ** 2 - c.r ** 2);
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      return [{ x: (root - B) / A, y: m * ((root - B) / A) + b },
        { x: (-root - B) / A, y: m * ((-root - B) / A) + b }];
    }
    return null;
  };
  const nearest = (p, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y;
    if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return { x: p.x, y: p.y };
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  };
  const crossIntersect = (a, b, c, d) => {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  };
  const pickOther = (pts, a) => (dist(pts[0], a) >= 1 || !pts[1] ? pts[0] : pts[1]);

  const rand = rng(913);
  let compared = 0, worst = 0;
  for (let i = 0; i < 5000; i++) {
    const d = D_MIN + Math.floor(rand() * (D_MAX - D_MIN + 1));
    const angle = rand() * 2 * Math.PI;
    const core = C.rebuild({ d, angle, flags: {} }, null);
    const r = Math.abs((d * d - R * R) / (2 * R));
    if (r <= 1 || core.noDraw || core.tiny) continue;
    const A = { x: core.A.x, y: core.A.y };
    const small = { x: O.x + d, y: O.y, r };
    const tangentR = Math.sqrt((A.x - small.x) ** 2 + (A.y - small.y) ** 2 - r * r);
    const touches = circleHits({ x: A.x, y: A.y, r: tangentR }, small);
    if (!touches) continue;
    const big = { x: O.x, y: O.y, r: R };
    const B = pickOther(lineHits(A, touches[0], big), A);
    const Cpoint = pickOther(lineHits(A, touches[1], big), A);
    const K = nearest(small, B, Cpoint), L = nearest(small, Cpoint, A), M = nearest(small, A, B);
    const G = C.barycenter(K, L, M);
    const Hs = [
      crossIntersect(K, nearest(K, L, M), L, nearest(L, M, K)),
      crossIntersect(L, nearest(L, M, K), M, nearest(M, K, L)),
      crossIntersect(M, nearest(M, K, L), K, nearest(K, L, M)),
    ];
    if (!Hs.every((p) => Number.isFinite(p.x)) || !core.H) continue;
    const H = C.barycenter(Hs[0], Hs[1], Hs[2]);
    worst = Math.max(worst, dist(core.B, B), dist(core.C, Cpoint), dist(core.K, K),
      dist(core.L, L), dist(core.M, M), dist(core.G, G), dist(core.H, H));
    compared++;
  }
  check("the literal bytecode transcription was compared on 1000+ pictures", compared > 1000);
  check("the core matches the second transcription exactly", worst < 1e-9, `worst ${worst}`);
}

/* ------------------------------------------- 4. the page's invariance claims */

{
  const chosen = [150, 175, 200, 240, 280];
  let worstG = 0, worstH = 0, worstTouchRadius = 0, worstSide = 0, worstNine = 0;
  let worstCollinear = 0;
  for (const d of chosen) {
    let first = null;
    for (let i = 0; i < 720; i++) {
      const s = C.rebuild({ d, angle: (2 * Math.PI * i) / 720, flags: {} }, null);
      if (s.tiny || s.noDraw || !s.H || !Number.isFinite(s.H.x)) continue;
      const m = C.residuals(s);
      worstTouchRadius = Math.max(worstTouchRadius, m.touchError);
      worstSide = Math.max(worstSide, m.sideError);
      worstCollinear = Math.max(worstCollinear, m.collinearity);
      if (first) {
        worstG = Math.max(worstG, dist(s.G, first.G));
        worstH = Math.max(worstH, dist(s.H, first.H));
        worstNine = Math.max(worstNine, dist(m.ninePoint, first.ninePoint));
      } else first = { G: s.G, H: s.H, ninePoint: m.ninePoint };
    }
    check(`a continuum of triangles exists for d=${d}`, !!first);
  }
  check("G is fixed as A travels round the circle", worstG < 1e-5, `spread ${worstG}`);
  check("H is fixed as A travels round the circle", worstH < 1e-5, `spread ${worstH}`);
  check("the nine-point centre is fixed too", worstNine < 1e-5, `spread ${worstNine}`);
  check("K, L, M all lie on the excircle", worstTouchRadius < 1e-8);
  check("the three sides touch the excircle", worstSide < 1e-8);
  check("I, G and H stay collinear", worstCollinear < 1e-8);
}

/* ------------------------------------------ 5. input, options and the quirks */

{
  const s = C.start({});
  for (let i = 0; i < 64; i++) {
    const p = { x: 30 + ((i * 97) % 440), y: 20 + ((i * 53) % 400) };
    const t = C.move(s, { type: "point", point: p });
    check(`dragging A ${i} keeps it on the circle`, Math.abs(dist(t.A, O) - R) < 1e-9);
  }
  check("the arrow-like angle move is accepted", !!C.move(s, { type: "angle", delta: Math.PI / 36 }));
  check("a distance below the minimum is clamped", C.move(s, { type: "distance", value: 4 }).d === D_MIN);
  check("a distance above the maximum is clamped", C.move(s, { type: "distance", value: 999 }).d === D_MAX);
  check("a non-numeric distance is refused", C.move(s, { type: "distance", value: NaN }) === null);
  check("a point at the centre is refused", C.move(s, { type: "point", point: O }) === null);
  check("an unknown option is refused", C.move(s, { type: "flag", name: "spokes", value: true }) === null);
  check("an unknown move is refused", C.move(s, { type: "flip" }) === null);

  let flags = s;
  for (const name of C.FLAGS) flags = C.move(flags, { type: "flag", name, value: true });
  equal("all three checkboxes can be switched on", flags.flags, { names: true, altitudes: true, medians: true });
  check("display flags do not change the geometry",
    dist(flags.G, s.G) < 1e-9 && dist(flags.H, s.H) < 1e-9);
  for (const name of C.FLAGS) flags = C.move(flags, { type: "flag", name, value: false });
  equal("all three can be switched off again", flags.flags, { names: false, altitudes: false, medians: false });

  const reset = C.move(flags, { type: "reset" });
  check("Reset restores d, A and the flags", reset.d === D_START && Math.abs(reset.angle - C.ANGLE_START) < 1e-12
    && !reset.flags.names && !reset.flags.altitudes && !reset.flags.medians);
  check("an explored illustration reports done", C.result(reset) === "done");
  check("every legal move is accepted", C.legalMoves(s).every((m) => !!C.move(s, m)));
}

/* ------------------------ 6. Java quirks that the port deliberately keeps */

{
  // Compute() returns early when abs(r) <= 1; only d = 111 and 112 land in
  // that band (r = 0.9955 and 0). d = 113 already gives r = 1.0045.
  let before = C.start({});
  for (const d of [111, 112, 111, 112]) {
    const s = C.move(before, { type: "distance", value: d });
    check(`r <= 1 leaves the old figure at d=${d}`, s.tiny && s.noDraw && dist(s.B, before.B) < 1e-9);
    before = s;
  }
  const good = C.move(before, { type: "distance", value: 200 });
  check("the figure returns after the small-r gap", !good.tiny && !good.noDraw);

  // With the slider at 280 the excircle covers the right half of O(R): A on
  // the right of its circle lies inside it, ComputeTangents is skipped and the
  // old B and C stay on screen.
  const inside = C.move(good, { type: "distance", value: 280 });
  const bad = C.move(inside, { type: "point", point: { x: O.x + R, y: O.y } });
  check("A inside the excircle sets NoDraw", bad.noDraw && !bad.tiny);
  check("NoDraw leaves the last good B and C in place",
    dist(bad.B, inside.B) < 1e-9 && dist(bad.C, inside.C) < 1e-9);

  // Other(points,A) uses a one-pixel test, not an identity test.
  const a = { x: 10, y: 10 }, near = { x: 10.5, y: 10 }, far = { x: 80, y: 10 };
  equal("Other takes the far point when the first is close to A", C.other([near, far], a), far);
  equal("Other takes the first point when it is far from A", C.other([far, near], a), far);

  // GeoSDoub returns NaN coordinates below |det| = 1 rather than null.
  const nan = C.intersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.5 }, { x: 1, y: 0.6 });
  check("the Java parallel test returns NaN coordinates", !Number.isFinite(nan.x) && !Number.isFinite(nan.y));

  // Two circles whose centres are within one pixel return two copies of c1.
  const copies = C.intersectCircles({ x: 3, y: 4, r: 7 }, { x: 3.4, y: 4.2, r: 2 });
  equal("near-equal centres return two copies of the first", copies,
    [{ x: 3, y: 4 }, { x: 3, y: 4 }]);

  const rnd = rng(7);
  let worstProjection = 0;
  for (let i = 0; i < 1000; i++) {
    const q = { x: 10 + rnd() * 480, y: 10 + rnd() * 430 };
    const moved = C.move(good, { type: "point", point: q });
    worstProjection = Math.max(worstProjection, Math.abs(dist(moved.A, O) - R));
  }
  check("1000 random pointer positions all project onto O(R)", worstProjection < 1e-9);
}

done("poncelet-3e");
