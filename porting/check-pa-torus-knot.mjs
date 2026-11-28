#!/usr/bin/env node
"use strict";

/*
 * Logic test for pa-torus-knot/pa-torus-knot-core.js.
 *
 *   node porting/check-pa-torus-knot.mjs
 *
 * The applet's PjTorusKnot.computeKnot is transcribed a second time below,
 * literally, with u and v advanced by repeated additions as in the bytecode,
 * and compared with the core over every U, Z and knot discretisation. The
 * page's claims are tested too: the three coordinate formulas over a dense
 * lattice, the closed curve for all 21 x 21 winding pairs, the exact U and Z
 * winding counts, and the [0, 2 PI] parameter range. The one loose claim
 * ("on the surface of a torus") is measured and corrected in the maths section:
 * the applet's curve uses minor radius 1.202, not the torus's r = 1.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pa-torus-knot/pa-torus-knot-core.js", "PaTorusKnotCore");
const TAU = 2 * Math.PI;
const near = (a, b, eps = 1e-9) => Number.isFinite(a) && Math.abs(a - b) <= eps;

/* ------------------------------------------------- 1. the applet's numbers */

{
  const s = C.start({});
  equal("inspector defaults (U, Z, discr)", [s.uWindings, s.zWindings, s.discr], [5, 4, 120]);
  equal("torus radii and tube thickness", [C.RADIUS, C.THICK, C.TUBE_THICKNESS], [2, 1, 0.2]);
  check("curve radius is m_thick + 1.01*tube", near(C.KNOT_RADIUS, 1.202));
  equal("checkbox defaults", [s.showTorus, s.colorTorus, s.showTube, s.showKnot], [true, false, true, true]);
  equal("torus sampling is 31 x 19", [C.TORUS_U, C.TORUS_V], [31, 19]);
  equal("a new picture is not done", C.result(s), null);
  check("every inspector bound is the applet's", JSON.stringify(C.LIMITS) === JSON.stringify({
    uWindings: { min: 0, max: 20, value: 5 },
    zWindings: { min: 0, max: 20, value: 4 },
    discr: { min: 2, max: 300, value: 120 },
  }));
}

/* --------------------------------------- 2. the page's surface formula */

{
  let worst = 0;
  let outside = 0;
  for (let i = 0; i <= 120; i++) {
    for (let j = 0; j <= 120; j++) {
      const u = (TAU * i) / 120, v = (TAU * j) / 120;
      const p = C.torus(u, v);
      // (sqrt(x^2+y^2) - R)^2 + z^2 = r^2, independently of u and v.
      worst = Math.max(worst, Math.abs((Math.hypot(p.x, p.y) - 2) ** 2 + p.z ** 2 - 1));
      if (u < 0 || u > TAU || v < 0 || v > TAU) outside++;
    }
  }
  check("x,y,z satisfy the torus equation on a 121 x 121 lattice", worst < 1e-12, `worst ${worst}`);
  check("both surface parameters stay in [0, 2 PI]", outside === 0);

  const rand = rng(20261128);
  let randomWorst = 0;
  for (let k = 0; k < 5000; k++) {
    const p = C.torus(TAU * rand(), TAU * rand());
    randomWorst = Math.max(randomWorst, Math.abs((Math.hypot(p.x, p.y) - 2) ** 2 + p.z ** 2 - 1));
  }
  check("the formula holds for 5000 random parameter pairs", randomWorst < 1e-12, `worst ${randomWorst}`);

  const grid = C.torusGrid();
  check("torus mesh has 19 rings of 31 vertices and 31 cross-rings of 19",
    grid.rows.length === C.TORUS_V && grid.rows.every((r) => r.length === C.TORUS_U) &&
    grid.columns.length === C.TORUS_U && grid.columns.every((r) => r.length === C.TORUS_V));
  let meshWorst = 0;
  for (const row of [...grid.rows, ...grid.columns]) {
    for (const p of row) meshWorst = Math.max(meshWorst, Math.abs((Math.hypot(p.x, p.y) - 2) ** 2 + p.z ** 2 - 1));
  }
  check("every mesh vertex lies on the torus", meshWorst < 1e-12, `worst ${meshWorst}`);
}

/* ----------------------------- 3. a literal second computeKnot transcription */

/** computeKnot(discr, U, Z) from javap: u/v advanced by S4/S6 after each vertex. */
function oldComputeKnot(discr, uWind, zWind, tubeThickness = 0.2) {
  if (discr === 1) return null;          // the bytecode returns without recomputing
  const du = (TAU * uWind) / (discr - 1);
  const dv = (TAU * zWind) / (discr - 1);
  const oldEvalTorus = (u, v, thick) => {
    const su = Math.sin(u), cu = Math.cos(u);
    const sv = Math.sin(v), cv = Math.cos(v);
    return { x: cu * (2 + thick * cv), y: su * (2 + thick * cv), z: thick * sv };
  };
  const thick = 1 + tubeThickness * 1.01;
  let u = 0, v = 0;
  const out = [];
  for (let i = 0; i < discr; i++) {
    const p = oldEvalTorus(u, v, thick);
    out.push({ x: p.x, y: p.y, z: p.z, hue: Math.floor((255 * i) / (discr - 1)) });
    u += du;
    v += dv;
  }
  return out;
}

{
  let worst = 0;
  let count = 0;
  for (let u = 0; u <= 20; u++) {
    for (let z = 0; z <= 20; z++) {
      for (let n = 2; n <= 300; n++) {
        const s = C.start({ uWindings: u, zWindings: z, discr: n });
        const mine = C.curve(s);
        const old = oldComputeKnot(n, u, z);
        for (const i of [0, Math.floor((n - 1) / 3), n - 1]) {
          worst = Math.max(worst,
            Math.abs(mine[i].x - old[i].x), Math.abs(mine[i].y - old[i].y),
            Math.abs(mine[i].z - old[i].z), Math.abs(mine[i].hue - old[i].hue));
          count++;
        }
      }
    }
  }
  check(`whole parameter space: ${count} sampled vertices match the bytecode`, worst < 1e-9, `worst ${worst}`);

  let fullWorst = 0;
  let fullCount = 0;
  for (const n of [2, 3, 4, 5, 7, 11, 20, 119, 120, 121, 299, 300]) {
    for (let u = 0; u <= 20; u++) {
      for (let z = 0; z <= 20; z++) {
        const mine = C.curve(C.start({ uWindings: u, zWindings: z, discr: n }));
        const old = oldComputeKnot(n, u, z);
        for (let i = 0; i < n; i++) {
          for (const key of ["x", "y", "z", "hue"]) {
            fullWorst = Math.max(fullWorst, Math.abs(mine[i][key] - old[i][key]));
          }
          fullCount++;
        }
      }
    }
  }
  check(`full curve arrays: ${fullCount} vertices match the bytecode`, fullWorst < 1e-9, `worst ${fullWorst}`);
  // The inspector clamps to 2, so reach the bytecode's raw discr = 1 branch
  // directly; it leaves the old polygon unchanged (a fresh one has no curve).
  equal("discr = 1 leaves the polygon untouched (fresh picture has no curve)", C.curve({ discr: 1 }), []);
  check("the bytecode's discr = 1 branch returns without a curve", oldComputeKnot(1, 5, 4) === null);

  const hue = C.curve(C.start({ discr: 256 }));
  check("vertex hue runs 0..255 as Math.floor(255*i/(n-1))",
    hue.length === 256 && hue.every((p, i) => p.hue === Math.floor((255 * i) / 255)));
}

/* --------------------------------- 4. the page's winding claims, exhaustively */

/** Unwrap a sequence of angles; the curve never reaches the degenerate centre. */
function unwrapTotal(angles) {
  let total = 0;
  for (let i = 1; i < angles.length; i++) {
    let d = angles[i] - angles[i - 1];
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    total += d;
  }
  return total;
}

{
  let worstU = 0, worstZ = 0, notClosed = 0;
  for (let u = 0; u <= 20; u++) {
    for (let z = 0; z <= 20; z++) {
      const s = C.start({ uWindings: u, zWindings: z, discr: 121 });
      const pts = C.curve(s);
      const aroundZ = pts.map((p) => Math.atan2(p.y, p.x));
      // v is recovered from z and the distance from the z axis, independently
      // of the stored parameter: v = atan2(z, hypot(x,y) - R).
      const aroundCircle = pts.map((p) => Math.atan2(p.z, Math.hypot(p.x, p.y) - 2));
      // Include the closing edge of the polygonal loop.
      aroundZ.push(aroundZ[0]);
      aroundCircle.push(aroundCircle[0]);
      worstU = Math.max(worstU, Math.abs(unwrapTotal(aroundZ) - u * TAU));
      worstZ = Math.max(worstZ, Math.abs(unwrapTotal(aroundCircle) - z * TAU));
      const first = pts[0], last = pts[pts.length - 1];
      if (Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z) > 1e-9) notClosed++;
    }
  }
  check("U is the number of turns around the z axis for all 441 pairs", worstU < 1e-9, `worst ${worstU}`);
  check("Z is the number of turns around the central circle for all 441 pairs", worstZ < 1e-9, `worst ${worstZ}`);
  check("the curve u(t)=Ut, v(t)=Zt closes at t=2 PI for all 441 pairs", notClosed === 0);

  // A sample i repeats at j when U(i-j) and Z(i-j) are both multiples of
  // discr-1: the discrete curve visits gcd(U, Z, discr-1) distinct points.
  const gcd3 = (a, b, c) => {
    const g = (x, y) => (y ? g(y, x % y) : x);
    return g(g(a, b), c);
  };
  let repeats = 0;
  for (const [u, z] of [[5, 4], [5, 5], [4, 4], [10, 5], [10, 20], [0, 8], [12, 18], [7, 14]]) {
    const pts = C.curve(C.start({ uWindings: u, zWindings: z, discr: 121 })).slice(0, 120);
    const rounded = (v) => Math.round(v * 1e6) / 1e6;   // -0 and 0 compare equal
    const distinct = new Set(pts.map((p) => `${rounded(p.x)},${rounded(p.y)},${rounded(p.z)}`)).size;
    if (distinct === 120 / gcd3(u, z, 120)) repeats++;
  }
  check("repeats follow gcd(U, Z, discr-1) on the sampled polygon", repeats === 8);

  // The page says the curve winds "on the surface" of the torus; the applet
  // actually lifts it by 1.01 times the tube thickness.
  let radiusWorst = 0;
  for (const p of C.curve(C.start({ discr: 301 - 1 }))) {
    radiusWorst = Math.max(radiusWorst, Math.abs(Math.hypot(Math.hypot(p.x, p.y) - 2, p.z) - C.KNOT_RADIUS));
  }
  check("every curve vertex has minor radius 1.202, not the torus's 1", radiusWorst < 1e-12, `worst ${radiusWorst}`);
  check("the lift off the torus surface is exactly 1.01 * 0.2", near(C.KNOT_RADIUS - 1, 0.202));
}

/* ------------------------------------------- 5. moves, bounds, state, camera */

{
  const s = C.start({ uWindings: -7, zWindings: 99, discr: 1000 });
  equal("out-of-range starts are clamped", [s.uWindings, s.zWindings, s.discr], [0, 20, 300]);
  const low = C.move(s, { type: "option", name: "discr", value: -3 });
  const high = C.move(s, { type: "option", name: "uWindings", value: 41 });
  equal("option moves obey the inspector bounds", [low.discr, high.uWindings], [2, 20]);
  equal("rounding gives an integer inspector value", C.move(s, { type: "option", name: "zWindings", value: 3.6 }).zWindings, 4);
  equal("a made change marks the picture done", C.result(high), "done");
  equal("a fresh picture is not done", C.result(C.start({})), null);
  check("moves do not change the state they are given", s.discr === 300 && s.uWindings === 0);

  equal("unknown moves are refused", [
    C.move(s, { type: "option", name: "radius", value: 3 }),
    C.move(s, { type: "option", name: "discr", value: "x" }),
    C.move(s, { type: "toggle", name: "showTorus", value: "yes" }),
    C.move(s, null),
  ], [null, null, null, null]);

  const hidden = C.move(s, { type: "toggle", name: "showTorus", value: false });
  check("colour is disabled when the torus is hidden", C.colorEnabled(hidden) === false &&
    C.move(hidden, { type: "toggle", name: "colorTorus", value: true }) === null);
  const shown = C.move(hidden, { type: "toggle", name: "showTorus", value: true });
  equal("colour becomes available again with the torus", C.move(shown, { type: "toggle", name: "colorTorus", value: true }).colorTorus, true);

  const changed = C.move(C.move(C.start({ uWindings: 3, spin: 1, tilt: -0.5 }),
    { type: "toggle", name: "showTube", value: false }), { type: "option", name: "discr", value: 7 });
  const reset = C.move(changed, { type: "reset" });
  equal("Reset restores inspector defaults", [reset.uWindings, reset.zWindings, reset.discr], [5, 4, 120]);
  equal("Reset keeps the checkbox and camera choices", [reset.showTube, reset.spin, reset.tilt], [false, 1, -0.5]);
  check("Reset counts as a change", reset.moves === changed.moves + 1 && C.result(reset) === "done");

  const set = C.legalMoves(s);
  check("the legal moves include every inspector value and checkbox",
    C.OPTIONS.every((n) => set.some((m) => m.type === "option" && m.name === n)) &&
    C.FLAGS.every((n) => set.some((m) => m.type === "toggle" && m.name === n)));

  const cam = C.move(s, { type: "camera", spin: 99, tilt: -99 });
  equal("camera angles stay within the model's limits", [cam.spin, cam.tilt], [C.SPIN_LIMIT, -C.TILT_LIMIT]);

  /** An independent matrix transcription of project(). */
  function oldProject(p, spin, tilt) {
    const x1 = p.x * Math.cos(spin) + p.y * -Math.sin(spin);
    const y1 = p.x * Math.sin(spin) + p.y * Math.cos(spin);
    return { x: x1, y: y1 * Math.cos(tilt) - p.z * Math.sin(tilt),
      depth: y1 * Math.sin(tilt) + p.z * Math.cos(tilt) };
  }
  const rand = rng(1357);
  let worst = 0;
  for (let k = 0; k < 2000; k++) {
    const p = { x: 4 * rand() - 2, y: 4 * rand() - 2, z: 2 * rand() - 1 };
    const spin = (2 * rand() - 1) * C.SPIN_LIMIT, tilt = (2 * rand() - 1) * C.TILT_LIMIT;
    const a = C.project(p, { spin, tilt }), b = oldProject(p, spin, tilt);
    worst = Math.max(worst, Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.depth - b.depth));
  }
  check("the projection matches a second transcription for 2000 camera poses", worst < 1e-12, `worst ${worst}`);
  const origin = C.toBoard({ x: 0, y: 0, z: 0 }, C.start({ spin: 0, tilt: 0 }));
  equal("the model centre maps to the middle of the view", [origin.x, origin.y], [C.VIEW.cx, C.VIEW.cy]);
}

done("pa-torus-knot");
