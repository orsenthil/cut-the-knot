#!/usr/bin/env node
"use strict";

/*
 * Logic test for revolving-circles/revolving-circles-core.js.
 *
 *   node porting/check-revolving-circles.mjs
 *
 * The second transcription below is written straight from the javap output of
 * RevolvingCirclesCanvas.Reset/Rotate/DrawIShape/DrawEShape/FillPoly and
 * java.awt.Scrollbar.setValues, independently of the core's structure. It is
 * compared with the core over the whole slider space (shadeW 4..11, DR 0..38,
 * DF 30..75), over every inner and outer shape count, and over a grid of
 * complete pictures. The page's claims about rhombi on two circles, their
 * opposite slants, the centre dot, the one-ring mode and the slider ranges
 * are checked; the perceptual claim and the 1999 attribution are historical
 * statements, reported on the page rather than proved by code.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("revolving-circles/revolving-circles-core.js", "RevolvingCirclesCore");

const A = 12;
const W = 400, H = 300;
const R0 = Math.floor(Math.min(W, H) * 7 / 20);
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const samePoint = (p, q, tol = 1e-9) =>
  !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const samePoints = (a, b, tol = 1e-9) =>
  a.length === b.length && a.every((p, i) => samePoint(p, b[i], tol));
const key = (points) => points.map((p) => `${p.x},${p.y}`).join(";");

/* ---------------- applet bytecode, transcribed a second time, differently */

/** java.awt.Scrollbar.setValues(value, visible, minimum, maximum). */
function appletScrollbar(value, visible, minimum, maximum) {
  if (maximum <= minimum) maximum = minimum + 1;
  if (visible > maximum - minimum) visible = maximum - minimum;
  if (visible < 1) visible = 1;
  let v = value;
  if (v < minimum) v = minimum;
  if (v > maximum - visible) v = maximum - visible;
  return { min: minimum, max: maximum - visible, visible, initial: v };
}

const APPLET_BARS = {
  niShapes: [30, 5, 20, 50],
  neShapes: [40, 5, 20, 70],
  shadeW: [4, 1, 4, 12],
  dr: [20, 2, 0, 40],
  df: [40, 5, 30, 80],
};

/** Reset()'s doubles: idiv first, then i2d, then * sqrt(3) / 4. */
function appletSizes(shadeW) {
  const half = (n) => Math.trunc(n / 4);
  const slant = (n) => n * Math.sqrt(3) / 4;
  return {
    s1: half(A), s3: slant(A),
    s5: half(A + shadeW), s7: slant(A + shadeW),
    R: Math.floor(Math.min(W, H) * 7 / 20),
  };
}

/** Reset()'s sixteen vertex expressions, grouped as inner/outer, small/big. */
function appletRhombi(state) {
  const { s1, s3, s5, s7, R } = appletSizes(state.shadeW);
  const ci = R + state.dr - state.df;
  const ce = R + state.dr;
  const at = (x, y, c) => ({ x, y: y + c });
  return {
    innerSmall: [at(-3 * s1, s3, ci), at(-s1, -s3, ci),
                 at(3 * s1, -s3, ci), at(s1, s3, ci)],
    innerBig: [at(-3 * s5, s7, ci), at(-s5, -s7, ci),
               at(3 * s5, -s7, ci), at(s5, s7, ci)],
    outerSmall: [at(-3 * s1, -s3, ce), at(s1, -s3, ce),
                 at(3 * s1, s3, ce), at(-s1, s3, ce)],
    outerBig: [at(-3 * s5, -s7, ce), at(s5, -s7, ce),
               at(3 * s5, s7, ce), at(-s5, s7, ce)],
  };
}

/** Rotate(points, cos, sin), writing the matrix out term by term. */
function appletRotate(points, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return points.map((p) => ({
    x: p.x * c + p.y * -s,
    y: p.x * s + p.y * c,
  }));
}

/** FillPoly: Math.round each coordinate and add the picture centre. */
function appletRaster(points, center) {
  return points.map((p) => ({
    x: Math.round(p.x) + center.x,
    y: Math.round(p.y) + center.y,
  }));
}

/** DrawIShape/DrawEShape for every index, in Draw()'s paint order. */
function appletDrawList(state) {
  const r = appletRhombi(state);
  const list = [];
  const ring = (small, big, show, count, light) => {
    if (!show) return;
    for (let i = 0; i < count; i++) {
      const angle = 2 * Math.PI * i / count;
      const bigRot = appletRotate(r[big], angle);
      const smallRot = appletRotate(r[small], angle);
      list.push({
        ring: small.startsWith("inner") ? "inner" : "outer",
        index: i,
        halves: [
          appletRaster([bigRot[0], bigRot[1], bigRot[2]], state.center),
          appletRaster([bigRot[2], bigRot[3], bigRot[0]], state.center),
        ],
        core: appletRaster(smallRot, state.center),
        light,
      });
    }
  };
  ring("innerSmall", "innerBig", state.showI, state.niShapes, state.internal);
  ring("outerSmall", "outerBig", state.showE, state.neShapes, state.external);
  return list;
}

/* ------------------------------------------------------------- 1. constants */

equal("the opening slider values are the applet canvas defaults",
  [C.start().niShapes, C.start().neShapes, C.start().shadeW,
    C.start().dr, C.start().df], [30, 40, 4, 20, 40]);
equal("the opening checkboxes are Inner/light/Outer/light",
  [C.start().showI, C.start().internal, C.start().showE, C.start().external],
  [true, false, true, false]);
equal("the picture starts at the applet centre", C.start().center, { x: 200, y: 150 });
equal("the applet info string is kept", C.APPLET_INFO,
  "Name: RevolvingCircles CTK Applet\r\nAuthor: Alexander Bogomolny");

/* ------------------------------------------------------------ 2. slider ranges */

let barsOK = true;
const rangeDetail = [];
for (const k of C.NUMBERS) {
  const want = appletScrollbar(...APPLET_BARS[k]);
  const got = C.scrollbarRange(k);
  const ok = got.minimum === want.min && got.maximum === want.max &&
    got.visible === want.visible && got.value === want.initial &&
    C.RANGES[k].min === want.min && C.RANGES[k].max === want.max;
  if (!ok) { barsOK = false; rangeDetail.push(k + " " + JSON.stringify(got)); }
}
check("all five slider ranges follow Scrollbar.setValues", barsOK, rangeDetail.join(" "));
check("the slider defaults sit inside their usable ranges", C.NUMBERS.every((k) =>
  C.RANGES[k].min <= C.DEFAULTS[k] && C.DEFAULTS[k] <= C.RANGES[k].max));
check("R is min(width,height)*7/20 by integer division",
  C.radius(C.start()) === R0 && R0 === 105, `${C.radius(C.start())}`);

/* ---------------------------- 3. full sweep of Reset()'s geometry */

let verticesOK = true, rhombusOK = true, separatedOK = true, sizesOK = true;
let vertexDetail = "";
let swept = 0;
for (let shadeW = C.RANGES.shadeW.min; shadeW <= C.RANGES.shadeW.max; shadeW++) {
  for (let dr = C.RANGES.dr.min; dr <= C.RANGES.dr.max; dr++) {
    for (let df = C.RANGES.df.min; df <= C.RANGES.df.max; df++) {
      const state = C.start({ shadeW, dr, df });
      const want = appletRhombi(state);
      const got = {
        innerSmall: C.baseRhombus(state, "inner", false),
        innerBig: C.baseRhombus(state, "inner", true),
        outerSmall: C.baseRhombus(state, "outer", false),
        outerBig: C.baseRhombus(state, "outer", true),
      };
      for (const name of Object.keys(want)) {
        if (!samePoints(got[name], want[name], 1e-10)) {
          verticesOK = false;
          vertexDetail = `${name} at ${shadeW},${dr},${df}`;
        }
      }
      const s = C.sizes(state), a = appletSizes(shadeW);
      if (s.smallU !== a.s1 || !near(s.smallV, a.s3) ||
          s.bigU !== a.s5 || !near(s.bigV, a.s7) || s.R !== a.R) sizesOK = false;

      // The small tiles are true rhombi. The two-tone outer tiles are only
      // rhombi when A + ShadeW divides by 4; otherwise Reset's integer
      // division makes them parallelograms. Both facts are checked here.
      for (const [name, side] of [["innerSmall", A], ["innerBig", A + shadeW],
        ["outerSmall", A], ["outerBig", A + shadeW]]) {
        const p = got[name];
        const lengths = [0, 1, 2, 3].map((i) => {
          const q = p[(i + 1) % 4];
          return Math.hypot(p[i].x - q.x, p[i].y - q.y);
        });
        const isBig = name.endsWith("Big");
        const equalSides = lengths.every((v) => near(v, lengths[0], 1e-9));
        if (!isBig || (A + shadeW) % 4 === 0) {
          if (!equalSides || !lengths.every((v) => near(v, side, 1e-9))) rhombusOK = false;
        } else if (equalSides) {
          rhombusOK = false; // the integer-division quirk should show here
        }
        // Opposite sides match and the diagonals meet at the circle centre.
        if (!near(lengths[0], lengths[2], 1e-9) || !near(lengths[1], lengths[3], 1e-9)) {
          rhombusOK = false;
        }
        const d1 = { x: p[2].x - p[0].x, y: p[2].y - p[0].y };
        const d2 = { x: p[3].x - p[1].x, y: p[3].y - p[1].y };
        if ((!isBig || (A + shadeW) % 4 === 0) &&
            !near(d1.x * d2.x + d1.y * d2.y, 0, 1e-7)) rhombusOK = false;
        const mid = { x: (p[0].x + p[1].x + p[2].x + p[3].x) / 4,
          y: (p[0].y + p[1].y + p[2].y + p[3].y) / 4 };
        const c = name.startsWith("inner") ? R0 + dr - df : R0 + dr;
        if (!samePoint(mid, { x: 0, y: c })) rhombusOK = false;
      }

      const g = C.geometry(state);
      if (g.outerRadius - g.innerRadius !== df || df < 30 ||
          g.innerRadius > g.outerRadius || g.outerRadius !== R0 + dr) separatedOK = false;
      swept++;
    }
  }
}
check(`Reset's 16 vertices match the second transcription on all ${swept} slider settings`,
  verticesOK, vertexDetail);
check("Reset's four half-diagonal formulas match, idiv included", sizesOK);
check("small tiles are rhombi; two-tone tiles are parallelograms (a rhombus only when 4 divides A+ShadeW)", rhombusOK);
check("inner and outer circles stay concentric and DF apart", separatedOK);
check("the ShadeW slider has the applet's integer-division step quirk",
  [4, 5, 6, 7, 8, 9, 10, 11].map((w) => C.sizes(C.start({ shadeW: w })).bigU)
    .join(",") === "4,4,4,4,5,5,5,5");

/* ------------------------------------------- 4. every shape count */

let countsOK = true, orderOK = true, angleOK = true;
for (let ni = C.RANGES.niShapes.min; ni <= C.RANGES.niShapes.max; ni++) {
  for (let ne = C.RANGES.neShapes.min; ne <= C.RANGES.neShapes.max; ne++) {
    const state = C.start({ niShapes: ni, neShapes: ne });
    const list = C.shapes(state);
    if (list.length !== ni + ne) countsOK = false;
    if (!list.slice(0, ni).every((s) => s.ring === "inner") ||
        !list.slice(ni).every((s) => s.ring === "outer")) orderOK = false;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const n = s.ring === "inner" ? ni : ne;
      if (s.index !== (s.ring === "inner" ? i : i - ni) || s.count !== n ||
          !near(s.angle, 2 * Math.PI * s.index / n, 1e-13)) angleOK = false;
    }
  }
}
check("every count from 20 to 45 inner and 20 to 65 outer gives that many tiles", countsOK);
check("Draw paints all inner rhombi before all outer ones", orderOK);
check("each tile is rotated by exactly 2*pi*i/N", angleOK);

/* -------------------------- 5. complete pictures against the transcription */

let picturesOK = true, pictureDetail = "", pictures = 0;
const grid = (lo, hi, n) => Array.from({ length: n },
  (_, i) => Math.round(lo + (hi - lo) * i / (n - 1)));
for (const shadeW of grid(4, 11, 4)) {
  for (const dr of grid(0, 38, 4)) {
    for (const df of grid(30, 75, 4)) {
      for (const niShapes of [20, 30, 45]) {
        for (const neShapes of [20, 40, 65]) {
          for (const flags of [{}, { showI: false }, { showE: false },
            { internal: true }, { external: true },
            { showI: false, showE: false, internal: true, external: true }]) {
            const state = C.start({ shadeW, dr, df, niShapes, neShapes,
              center: { x: 137, y: 197 }, ...flags });
            const got = C.drawList(state);
            const want = appletDrawList(state);
            let same = got.length === want.length;
            for (let i = 0; same && i < got.length; i++) {
              same = got[i].ring === want[i].ring && got[i].index === want[i].index &&
                got[i].light === want[i].light &&
                key(got[i].halves[0]) === key(want[i].halves[0]) &&
                key(got[i].halves[1]) === key(want[i].halves[1]) &&
                key(got[i].core) === key(want[i].core);
            }
            if (!same) { picturesOK = false; pictureDetail = JSON.stringify(state); }
            pictures++;
          }
        }
      }
    }
  }
}
check(`${pictures} complete pictures match the second transcription polygon for polygon`,
  picturesOK, pictureDetail);

/* ------------------------------- 6. page claims about the picture */

let rotationOK = true, concentricOK = true, slantOK = true, singleOK = true;
for (const niShapes of [20, 30, 45]) {
  for (const neShapes of [20, 40, 65]) {
    const state = C.start({ niShapes, neShapes, center: { x: 200, y: 150 } });
    const list = C.shapes(state);
    const firstInner = list[0], firstOuter = list[niShapes];
    for (const s of list) {
      const first = s.ring === "inner" ? firstInner : firstOuter;
      for (let j = 0; j < 3; j++) {
        const rotated = C.rotateBy([first.halves[0][j]], s.angle - first.angle)[0];
        if (!samePoint(rotated, s.halves[0][j], 1e-8)) rotationOK = false;
      }
      const mid = s.core.reduce((a, p) => ({ x: a.x + p.x / s.core.length,
        y: a.y + p.y / s.core.length }), { x: 0, y: 0 });
      const radius = s.ring === "inner" ? C.geometry(state).innerRadius
        : C.geometry(state).outerRadius;
      if (!near(Math.hypot(mid.x, mid.y), radius, 1e-8)) concentricOK = false;
    }
    // The small tiles lean opposite ways about their ring centre, as the
    // Pinna-Brelstaff pattern needs.
    if (!(C.baseRhombus(state, "inner", false)[0].y > C.geometry(state).innerRadius &&
          C.baseRhombus(state, "outer", false)[0].y < C.geometry(state).outerRadius)) {
      slantOK = false;
    }
  }
}
check("every tile is a rotation of the first one in its ring", rotationOK);
check("every tile's centre lies on the inner or outer circle", concentricOK);
check("the two rings have opposite local slants (Pinna-Brelstaff pattern)", slantOK);

let flagsOK = true, enableOK = true, dotOK = true;
for (const showI of [false, true]) {
  for (const showE of [false, true]) {
    for (const internal of [false, true]) {
      for (const external of [false, true]) {
        const state = C.start({ showI, showE, internal, external });
        const e = C.enabled(state);
        if (e.internal !== showI || e.external !== showE) enableOK = false;
        const list = C.shapes(state);
        const inner = list.filter((s) => s.ring === "inner").length;
        const outer = list.filter((s) => s.ring === "outer").length;
        if (inner !== (showI ? state.niShapes : 0) ||
            outer !== (showE ? state.neShapes : 0) ||
            list.some((s) => s.light !== (s.ring === "inner" ? internal : external))) {
          flagsOK = false;
        }
        const dot = C.centerDot(state);
        if (dot.x !== state.center.x - 5 || dot.y !== state.center.y - 5 || dot.size !== 10) {
          dotOK = false;
        }
        if (!showI && !showE) singleOK = singleOK && list.length === 0;
      }
    }
  }
}
check("all 16 checkbox combinations obey Inner/Outer and swap the two shades", flagsOK);
check("the 'light' boxes are enabled exactly when their ring is shown", enableOK);
check("the black 10-by-10 centre dot is always drawn", dotOK);
check("either ring can be hidden on its own, and both can be hidden", singleOK);

/* -------------------------------------- 7. moves, clamps and ended status */

let clampOK = true;
for (const k of C.NUMBERS) {
  const want = appletScrollbar(...APPLET_BARS[k]);
  for (const value of [want.min - 1000, want.min - 1, want.min, want.max,
    want.max + 1, want.max + 1000]) {
    const clipped = Math.min(want.max, Math.max(want.min, value));
    if (C.clampOption(k, value) !== clipped) clampOK = false;
  }
  if (C.clampOption(k, NaN) !== want.initial || C.clampOption(k, Infinity) !== want.initial) {
    clampOK = false;
  }
  const moved = C.move(C.start(), { type: "option", key: k, value: want.min - 3 });
  if (!moved || moved[k] !== want.min || moved.explored !== true) clampOK = false;
}
check("option moves clamp to the scrollbar range and refuse bad numbers", clampOK);

let toggleOK = true;
for (const k of C.FLAGS) {
  const once = C.move(C.start(), { type: "toggle", key: k });
  const twice = C.move(once, { type: "toggle", key: k });
  if (once[k] === C.DEFAULTS[k] || twice[k] !== C.DEFAULTS[k] ||
      C.move(C.start(), { type: "toggle", key: "nonsense" })) toggleOK = false;
}
check("toggling each checkbox twice restores the opening picture", toggleOK);

let centerOK = true;
for (const p of [{ x: -900, y: -900 }, { x: 900, y: 900 }, { x: 137, y: 197 },
  { x: 240, y: 90 }, { x: NaN, y: 4 }]) {
  const moved = C.move(C.start(), { type: "center", point: p });
  const q = moved.center, lim = C.CENTER_LIMIT;
  if (q.x < lim.minX || q.x > lim.maxX || q.y < lim.minY || q.y > lim.maxY ||
      !Number.isInteger(q.x) || !Number.isInteger(q.y)) centerOK = false;
}
check("the centre handle stays on the board and at whole-board coordinates", centerOK);

let radiusOK = true;
for (const dr of [0, 7, 20, 38]) {
  for (const df of [30, 42, 60, 75]) {
    const state = C.start({ dr, df });
    const g = C.geometry(state);
    for (const [ring, r, option, lowEnd, highEnd] of [
      ["inner", g.innerRadius, "df", C.RANGES.df.max, C.RANGES.df.min],
      ["outer", g.outerRadius, "dr", C.RANGES.dr.min, C.RANGES.dr.max],
    ]) {
      const same = C.move(state, { type: "radius", ring, radius: r });
      const low = C.move(state, { type: "radius", ring, radius: -500 });
      const high = C.move(state, { type: "radius", ring, radius: 500 });
      if (!same || C.geometry(same)[ring + "Radius"] !== r ||
          low[option] !== lowEnd || high[option] !== highEnd) radiusOK = false;
    }
  }
}
check("dragging either ring handle updates DR/DF and clamps at the ends", radiusOK);

let resultOK = true;
for (const shadeW of [4, 11]) {
  for (const dr of [0, 38]) {
    for (const df of [30, 75]) {
      const state = C.start({ shadeW, dr, df });
      const r0 = C.result(state);
      const after = C.move(state, { type: "option", key: "niShapes", value: 20 });
      if (r0 !== null || C.result(after) !== "done" ||
          C.result(state) !== null) resultOK = false;
    }
  }
}
check("an illustration is never a win or a loss, and is done once explored", resultOK);

check("the opening status names both rings",
  C.status(C.start()).includes("30 inner rhombi") &&
  C.status(C.start()).includes("40 outer rhombi"));
check("the hidden-picture status asks for a ring back",
  C.status(C.start({ showI: false, showE: false })).includes("Both rings are hidden"));
check("the explored status suggests the head-moving observation",
  C.result(C.move(C.start(), { type: "reset" })) === null
    ? C.status(C.move(C.start(), { type: "option", key: "dr", value: 10 })).includes("seem to turn")
    : false);

const changed = C.move(C.start(), {
  type: "option", key: "neShapes", value: 65,
});
const reset = C.move(changed, { type: "reset" });
check("Reset restores the opening options but keeps the picture explored",
  reset.neShapes === 40 && reset.shadeW === 4 && reset.showI === true &&
  reset.center.x === 200 && reset.explored === true && C.result(reset) === "done");

check("a refused move leaves the player's record alone",
  C.move(C.start(), { type: "unknown" }) === null &&
  C.move(C.start(), { type: "toggle", key: "unknown" }) === null &&
  C.move(C.start(), { type: "radius", ring: "middle", radius: 80 }) === null);

done("revolving-circles");
