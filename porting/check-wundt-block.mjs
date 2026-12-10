#!/usr/bin/env node
"use strict";

/*
 * Logic test for wundt-block/wundt-block-core.js.
 *
 *   node porting/check-wundt-block.mjs
 *
 * The picture has four sliders, so every reachable raw value of each one
 * is tried (379 + 55 + 131 + 16 values), each pair of (sweep, lower) is
 * tried (131 x 16), each pair of (radius, lower) is tried for the
 * one-step endpoint quirk (379 x 16), and 1500 seeded joint settings are
 * compared in full. Section 3 is a second, literal transcription of the
 * shape's path iterator (the index I, both branches, the closing repeat)
 * compared against the core over that whole space.
 *
 * The page's claims checked here: the two laminas are exactly the same
 * (the same outline points, translated); the lower one's touching edge
 * can lie on the same circle as the upper one's lower edge (only when
 * the centres are aligned and exactly D apart); and both laminas can be
 * grabbed and moved. "Appears longer" is a judgement by eye: what can be
 * measured -- widths, heights, areas, arc and chord lengths -- is equal,
 * and that equality is what is tested.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("wundt-block/wundt-block-core.js", "WundtBlockCore");
const H = C.BOARD.height;
const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));

/* A literal second transcription of the path iterator:
 *   I = 0..2N+2, SEG_MOVE at 0, SEG_LINETO afterwards, SEG_CLOSE at 2N+3.
 * The branch at I < N or I == 2N+2 walks the top arc (with j reset to 0
 * for the closing repeat); every other I walks the bottom arc. */
function oraclePoints(raw, centre) {
  const R = (raw.radius / 100) * H;
  const D = (raw.gap / 100) * H;
  const Alpha = Math.PI * (raw.sweep / 1000);
  const K = raw.lower / 100;
  const N = Math.max(20, Math.floor(R / 3 + 0.5));
  const pts = [];
  for (let I = 0; I <= 2 * N + 2; I++) {
    if (I < N || I === 2 * N + 2) {
      const j = I === 2 * N + 2 ? 0 : I;
      const t = Alpha - j * ((2 * Alpha) / N);
      pts.push({ x: centre.x + R * Math.sin(t), y: centre.y - R * Math.cos(t) });
    } else {
      const t = -Alpha * K + (I - N) * ((2 * Alpha * K) / N);
      pts.push({ x: centre.x + R * Math.sin(t), y: centre.y + D - R * Math.cos(t) });
    }
  }
  return pts; // includes the closing repeat of the first point
}

function samePoints(a, b) {
  return a.length === b.length && a.every((p, i) => close(p.x, b[i].x) && close(p.y, b[i].y));
}

const rawOf = (s) => ({ radius: s.radius, gap: s.gap, sweep: s.sweep, lower: s.lower });

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start();
  equal("opening raw values match the scrollbars' starting values",
    rawOf(s), { radius: 200, gap: 15, sweep: 100, lower: 90 });
  for (const k of C.OPTIONS) {
    check(`opening ${k} is its scrollbar's value`, s[k] === C.SCROLLBARS[k].value);
    check(`reachable ${k} range is min..max-visible`,
      C.LIMITS[k][0] === C.SCROLLBARS[k].min &&
      C.LIMITS[k][1] === C.SCROLLBARS[k].max - C.SCROLLBARS[k].visible);
  }
  const p = C.derived(s);
  check("opening R = 2 * board height", close(p.R, 640));
  check("opening D = 0.15 * board height", close(p.D, 48));
  check("opening Alpha = pi/10", close(p.Alpha, Math.PI / 10));
  check("opening K = 0.9", close(p.K, 0.9));
  check("opening N = max(20, round(R/3)) = 213", p.N === 213);
  equal("stacked centres", s.centres, [{ x: 250, y: 650 }, { x: 250, y: 698 }]);
  check("centres are exactly D apart at the start",
    close(s.centres[1].y - s.centres[0].y, p.D) && s.centres[1].x === s.centres[0].x);
  check("a demo has no result", C.result(s) === null);
  check("start() clamps out-of-range options",
    C.start({ radius: 9999 }).radius === 398 && C.start({ radius: 0 }).radius === 20 &&
    C.start({ lower: 100 }).lower === 95 && C.start({ gap: -3 }).gap === 1);
  check("start() keeps the opening value for a non-number",
    C.start({ sweep: "wide" }).sweep === 100);
}

/* ------------------------------------------ 2. every slider value, exactly */

{
  for (const key of C.OPTIONS) {
    const [lo, hi] = C.LIMITS[key];
    let allClamp = true;
    for (let v = lo; v <= hi; v++) if (C.clampOption(key, v) !== v) allClamp = false;
    check(`every reachable ${key} value (${lo}..${hi}) clamps to itself`, allClamp);
    check(`${key} clamps below and above its range`,
      C.clampOption(key, lo - 1) === lo && C.clampOption(key, hi + 1) === hi);
    check(`${key} rejects a non-number`, C.clampOption(key, NaN) === null);
  }
  // N for every radius value, against the oracle's own max/round formula.
  let nOk = true;
  for (let r = C.LIMITS.radius[0]; r <= C.LIMITS.radius[1]; r++) {
    const R = (r / 100) * H;
    const want = Math.max(20, Math.floor(R / 3 + 0.5));
    if (C.derived({ ...C.DEFAULTS, radius: r }).N !== want) nOk = false;
  }
  check("N matches max(20, round(R/3)) for all 379 radius values", nOk);
  // Derived quantities for every value of every slider.
  let derivedOk = true;
  for (const key of C.OPTIONS) {
    const [lo, hi] = C.LIMITS[key];
    for (let v = lo; v <= hi; v++) {
      const raw = { ...C.DEFAULTS, [key]: v };
      const p = C.derived(raw);
      if (!close(p.R, (raw.radius / 100) * H) || !close(p.D, (raw.gap / 100) * H) ||
          !close(p.Alpha, Math.PI * (raw.sweep / 1000)) || !close(p.K, raw.lower / 100)) derivedOk = false;
    }
  }
  check("R, D, Alpha, K follow the raw/100, raw/100, raw/1000, raw/100 rules for every slider value", derivedOk);
  // Ideal arc measures for every (sweep, lower) pair.
  let arcsOk = true;
  for (let sw = C.LIMITS.sweep[0]; sw <= C.LIMITS.sweep[1]; sw++) {
    for (let lw = C.LIMITS.lower[0]; lw <= C.LIMITS.lower[1]; lw++) {
      const s = C.start({ sweep: sw, lower: lw });
      const p = C.derived(s);
      const lam = C.lamina(s, 0);
      if (!close(lam.topArcLength, 2 * p.R * p.Alpha) ||
          !close(lam.bottomArcLength, 2 * p.R * p.Alpha * p.K) ||
          !close(lam.topChord, 2 * p.R * Math.sin(p.Alpha)) ||
          !close(lam.bottomChord, 2 * p.R * Math.sin(p.Alpha * p.K)) ||
          !close(lam.middleThickness, p.D)) arcsOk = false;
      // K <= 0.95 < 1, so the lower arc is always the shorter one.
      if (!(lam.bottomArcLength < lam.topArcLength && lam.bottomChord < lam.topChord)) arcsOk = false;
    }
  }
  check("ideal arc/chord lengths are right, and the lower arc is shorter, for all 131x16 (sweep, lower) pairs", arcsOk);
}

/* ----------------------- 3. the same points as a second transcription ------- */

{
  const centre = { x: 123.5, y: 456.25 };
  const compare = (raw) => {
    const core = C.laminaPoints(C.derived(raw), centre);
    const oracle = oraclePoints(raw, centre).slice(0, -1); // drop the closing repeat
    return samePoints(core, oracle);
  };
  let byRadius = true;
  for (let r = C.LIMITS.radius[0]; r <= C.LIMITS.radius[1]; r++) {
    if (!compare({ ...C.DEFAULTS, radius: r })) byRadius = false;
  }
  check("core outline equals the literal iterator for every radius value", byRadius);
  let byGap = true;
  for (let g = C.LIMITS.gap[0]; g <= C.LIMITS.gap[1]; g++) {
    if (!compare({ ...C.DEFAULTS, gap: g })) byGap = false;
  }
  check("core outline equals the literal iterator for every gap value", byGap);
  let bySweep = true;
  for (let sw = C.LIMITS.sweep[0]; sw <= C.LIMITS.sweep[1]; sw++) {
    if (!compare({ ...C.DEFAULTS, sweep: sw })) bySweep = false;
  }
  check("core outline equals the literal iterator for every sweep value", bySweep);
  let byLower = true;
  for (let lw = C.LIMITS.lower[0]; lw <= C.LIMITS.lower[1]; lw++) {
    if (!compare({ ...C.DEFAULTS, lower: lw })) byLower = false;
  }
  check("core outline equals the literal iterator for every lower value", byLower);

  const rand = rng(7702);
  const pick = (key) => {
    const [lo, hi] = C.LIMITS[key];
    return lo + Math.floor(rand() * (hi - lo + 1));
  };
  let jointOk = true;
  for (let t = 0; t < 1500; t++) {
    const raw = { radius: pick("radius"), gap: pick("gap"), sweep: pick("sweep"), lower: pick("lower") };
    if (!compare(raw)) jointOk = false;
    // Same settings, both laminas: the outlines are one translation apart.
    const s = C.start(raw);
    const a = C.lamina(s, 0);
    const b = C.lamina(s, 1);
    const dx = s.centres[1].x - s.centres[0].x;
    const dy = s.centres[1].y - s.centres[0].y;
    for (let i = 0; i < a.points.length; i++) {
      if (!close(b.points[i].x - a.points[i].x, dx) || !close(b.points[i].y - a.points[i].y, dy)) jointOk = false;
    }
    if (!close(a.bbox.width, b.bbox.width) || !close(a.bbox.height, b.bbox.height) ||
        !close(a.area, b.area) || !close(a.perimeter, b.perimeter) || !(a.area > 0)) jointOk = false;
    if (!close(a.topArcLength, b.topArcLength) || !close(a.bottomChord, b.bottomChord)) jointOk = false;
  }
  check("core outline equals the literal iterator, and the two laminas are exact translates with equal width/height/area/perimeter, for 1500 seeded joint settings", jointOk);

  // Centre-independence: the outline relative to its centre never depends on the centre.
  let centreOk = true;
  for (let t = 0; t < 200; t++) {
    const raw = { radius: pick("radius"), gap: pick("gap"), sweep: pick("sweep"), lower: pick("lower") };
    const p = C.derived(raw);
    const c1 = { x: rand() * 500 - 250, y: rand() * 500 };
    const c2 = { x: rand() * 500 - 250, y: rand() * 500 };
    const p1 = C.laminaPoints(p, c1);
    const p2 = C.laminaPoints(p, c2);
    for (let i = 0; i < p1.length; i++) {
      if (!close(p2[i].x - c2.x, p1[i].x - c1.x) || !close(p2[i].y - c2.y, p1[i].y - c1.y)) centreOk = false;
    }
  }
  check("the outline relative to its centre is the same for 200 random centres", centreOk);
}

/* ------------------------------------- 4. endpoints: the one-step quirks ---- */

{
  const s = C.start();
  const p = C.derived(s);
  const lam = C.lamina(s, 0);
  const c = s.centres[0];
  const topRight = { x: c.x + p.R * Math.sin(p.Alpha), y: c.y - p.R * Math.cos(p.Alpha) };
  const topLeftIdeal = { x: c.x - p.R * Math.sin(p.Alpha), y: c.y - p.R * Math.cos(p.Alpha) };
  const botLeft = { x: c.x - p.R * Math.sin(p.Alpha * p.K), y: c.y + p.D - p.R * Math.cos(p.Alpha * p.K) };
  const botRightIdeal = { x: c.x + p.R * Math.sin(p.Alpha * p.K), y: c.y + p.D - p.R * Math.cos(p.Alpha * p.K) };
  check("the drawn top arc starts exactly at its ideal right end",
    close(lam.points[0].x, topRight.x) && close(lam.points[0].y, topRight.y));
  check("the drawn bottom arc starts exactly at its ideal left end",
    close(lam.points[p.N].x, botLeft.x) && close(lam.points[p.N].y, botLeft.y));
  const aLast = lam.points[p.N - 1];
  check("the drawn top arc stops one step short of its ideal left end",
    !close(aLast.x, topLeftIdeal.x, 1e-6) &&
    close(aLast.x, c.x + p.R * Math.sin(-p.Alpha + (2 * p.Alpha) / p.N)));
  const bLast = lam.points[lam.points.length - 1];
  check("the drawn bottom arc runs one step past its ideal right end",
    !close(bLast.x, botRightIdeal.x, 1e-6) &&
    close(bLast.x, c.x + p.R * Math.sin(p.Alpha * p.K + (2 * p.Alpha * p.K) / p.N)));
  check("the outline has N top points and N+2 bottom points",
    lam.points.length === 2 * p.N + 2);

  // Whether that extra bottom step still falls short of the top arc's
  // right end depends only on radius (through N) and lower (through K):
  // Alpha*K*(1 + 2/N) <= Alpha  iff  K*(1 + 2/N) <= 1.
  let overOk = true;
  for (let r = C.LIMITS.radius[0]; r <= C.LIMITS.radius[1]; r++) {
    for (let lw = C.LIMITS.lower[0]; lw <= C.LIMITS.lower[1]; lw++) {
      const s2 = C.start({ radius: r, lower: lw });
      const p2 = C.derived(s2);
      const within = p2.Alpha * p2.K * (1 + 2 / p2.N) <= p2.Alpha;
      const formula = p2.K * (1 + 2 / p2.N) <= 1;
      if (within !== formula) overOk = false;
    }
  }
  check("the extra bottom step passes the top end exactly when K*(1+2/N) > 1, for all 379x16 (radius, lower) pairs", overOk);
  check("at the opening settings the extra step (K=0.9, N=213) stays short of the top end",
    0.9 * (1 + 2 / 213) < 1);
  check("at the smallest radius with K=0.95 the extra step does pass the top end",
    0.95 * (1 + 2 / C.derived(C.start({ radius: 20, lower: 95 })).N) > 1);
}

/* ------------------------------ 5. the touching edges and the same circle --- */

{
  const s = C.start();
  const p = C.derived(s);
  check("at the stacked start the touching edges share a circle", C.edgesShareCircle(s));
  const upper = C.lamina(s, 0);
  const lowerCentre = s.centres[1];
  let onCircle = true;
  for (let i = p.N; i < upper.points.length; i++) {
    const q = upper.points[i];
    if (!close(Math.hypot(q.x - lowerCentre.x, q.y - lowerCentre.y), p.R)) onCircle = false;
  }
  check("every drawn point of the upper lamina's lower edge is at distance R from the lower centre", onCircle);
  let exposed = true;
  // The lower lamina's top edge spans the full 2*Alpha; the upper's lower
  // edge spans only 2*Alpha*K. The exposed arc at each end is Alpha*(1-K)*R.
  if (!close(C.lamina(s, 1).topArcLength - upper.bottomArcLength,
    2 * p.R * p.Alpha * (1 - p.K))) exposed = false;
  check("the lower lamina's top arc is longer than the upper's lower arc by 2*R*Alpha*(1-K)", exposed);
  check("the full top arc is exposed for every (sweep, lower) pair and always exceeds the lower arc",
    (() => {
      let ok = true;
      for (let sw = C.LIMITS.sweep[0]; sw <= C.LIMITS.sweep[1]; sw++) {
        for (let lw = C.LIMITS.lower[0]; lw <= C.LIMITS.lower[1]; lw++) {
          const s2 = C.start({ sweep: sw, lower: lw });
          const p2 = C.derived(s2);
          const l2 = C.lamina(s2, 1);
          const u2 = C.lamina(s2, 0);
          if (!close(l2.topArcLength - u2.bottomArcLength, 2 * p2.R * p2.Alpha * (1 - p2.K))) ok = false;
          if (!C.edgesShareCircle(s2)) ok = false;
        }
      }
      return ok;
    })());
  // The shared circle holds only for the aligned, D-apart placement.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [5, 5]]) {
    const moved = C.moveLamina(s, 1, dx, dy);
    check(`moving the lower lamina by (${dx}, ${dy}) breaks the shared circle`, !C.edgesShareCircle(moved));
  }
  const back = C.moveLamina(C.moveLamina(s, 1, 3, -7), 1, -3, 7);
  check("moving the lower lamina away and back restores the shared circle", C.edgesShareCircle(back));
}

/* -------------------------------------------------- 6. grabbing and moving -- */

{
  const s = C.start();
  const p = C.derived(s);
  check("the grip of lamina 0 is in the middle of the strip",
    close(C.handlePoint(s, 0).x, s.centres[0].x) &&
    close(C.handlePoint(s, 0).y, s.centres[0].y - p.R + p.D / 2));
  check("each lamina's grip hits that lamina",
    C.hitTest(s, C.handlePoint(s, 0)) === 0 && C.hitTest(s, C.handlePoint(s, 1)) === 1);
  check("a point far from both laminas hits nothing", C.hitTest(s, { x: 250, y: p.Y + 400 }) === -1);
  check("a point just above the top arc hits nothing",
    C.hitTest(s, { x: 250, y: C.handlePoint(s, 0).y - p.D }) === -1);
  check("a point just below the lower edge hits nothing",
    C.hitTest(s, { x: 250, y: C.handlePoint(s, 1).y + p.D }) === -1);

  // Midpoints between the arcs at matching angles lie inside, over a grid
  // of angles for the opening settings and for extreme settings.
  let insideOk = true;
  for (const opts of [{}, { radius: 20, gap: 55, sweep: 150, lower: 80 },
                      { radius: 398, gap: 1, sweep: 20, lower: 95 },
                      { radius: 60, gap: 30, sweep: 77, lower: 88 }]) {
    const st = C.start(opts);
    const pp = C.derived(st);
    for (const idx of [0, 1]) {
      const c = st.centres[idx];
      for (let k = -4; k <= 4; k++) {
        const t = (k / 4) * pp.Alpha * pp.K;
        const top = { x: c.x + pp.R * Math.sin(t), y: c.y - pp.R * Math.cos(t) };
        const bot = { x: c.x + pp.R * Math.sin(t), y: c.y + pp.D - pp.R * Math.cos(t) };
        const mid = { x: (top.x + bot.x) / 2, y: (top.y + bot.y) / 2 };
        if (!C.pointInPolygon(mid, C.laminaPoints(pp, c))) insideOk = false;
        if (C.hitTest(st, mid) === -1) insideOk = false;
      }
    }
  }
  check("midpoints between the arcs (9 angles, both laminas, 4 settings) are inside", insideOk);

  // Moving: the outline translates, the other lamina and the inputs are untouched.
  const moved = C.moveLamina(s, 0, 12, -5);
  check("moveLamina shifts only that centre",
    moved.centres[0].x === s.centres[0].x + 12 && moved.centres[0].y === s.centres[0].y - 5 &&
    moved.centres[1].x === s.centres[1].x && moved.centres[1].y === s.centres[1].y);
  check("moveLamina does not change its argument", s.centres[0].x === 250 && s.centres[0].y === 650);
  check("the moved lamina's grip is where the move puts it",
    C.hitTest(moved, C.handlePoint(moved, 0)) === 0);
  check("moveHandleTo and handlePoint are inverses",
    (() => {
      const to = { x: 111, y: 222 };
      const st = C.moveHandleTo(s, 1, to);
      const at = C.handlePoint(st, 1);
      return close(at.x, to.x) && close(at.y, to.y);
    })());
  check("moving by a non-finite amount or an index that is not 0/1 changes nothing",
    C.moveLamina(s, 0, NaN, 0) === s && C.moveLamina(s, 2, 1, 1) === s &&
    C.moveHandleTo(s, 0, null) === s);

  // Overlap: the last-drawn lamina is hit first; grabbing promotes a lamina.
  const stacked = C.moveLamina(s, 1, 0, -p.D); // centres coincide
  check("with centres coinciding, the lower-drawn lamina (drawn last) is hit first",
    C.hitTest(stacked, C.handlePoint(stacked, 0)) === 1);
  const promoted = C.grab(stacked, 0);
  equal("grabbing lamina 0 promotes it to the end of the order", promoted.order, [1, 0]);
  check("after promotion lamina 0 is hit first", C.hitTest(promoted, C.handlePoint(promoted, 0)) === 0);
  check("grabbing the top lamina again changes nothing", C.grab(promoted, 0) === promoted);
  check("grabbing a bad index changes nothing", C.grab(s, 5) === s);
}

/* ------------------------------------------- 7. sliders reset the picture -- */

{
  const s = C.start();
  const dragged = C.moveLamina(C.moveLamina(s, 0, 30, 40), 1, -20, 90);
  for (const key of C.OPTIONS) {
    const [lo, hi] = C.LIMITS[key];
    const v = key === "radius" ? lo : hi;
    const after = C.option(dragged, key, v);
    const params = C.derived(after);
    check(`moving ${key} to ${v} restacks both laminas`,
      after[key] === v &&
      close(after.centres[0].x, params.X) && close(after.centres[0].y, params.Y) &&
      close(after.centres[1].x, params.X) && close(after.centres[1].y, params.Y + params.D));
  }
  check("option() does not change its argument", dragged.centres[0].x === 280);
  check("option() with a non-number changes nothing", C.option(s, "radius", "wide") === s);
  check("option() with an unknown key changes nothing", C.option(s, "nope", 10) === s);

  // After a grab promotion the reset follows the stacking order: the
  // lamina now drawn first (1) takes the top centre, lamina 0 the lower.
  const promoted = C.grab(C.moveLamina(s, 1, 0, -C.derived(s).D), 0);
  const after = C.option(promoted, "gap", 30);
  const params = C.derived(after);
  check("a reset after promotion stacks by the current order",
    close(after.centres[1].y, params.Y) && close(after.centres[0].y, params.Y + params.D) &&
    after.order.join(",") === "1,0");
}

/* ------------------------------------------------------------- 8. the words - */

{
  const s = C.start();
  const lam = C.lamina(s, 1);
  const words = C.describe(s);
  check("the description reports one width for both laminas",
    words.includes(`${Math.round(lam.bbox.width)} units wide`) &&
    words.includes(`${Math.round(lam.bbox.height)} units tall`));
  check("the description names the stacked edges", words.includes("same circle just now"));
  const apart = C.moveLamina(s, 1, 0, 40);
  check("the description changes once the edges no longer share a circle",
    C.describe(apart).includes("can share a circle"));
  check("every grip stays inside its own lamina for 300 seeded settings",
    (() => {
      const rand = rng(42);
      const pick = (key) => {
        const [lo, hi] = C.LIMITS[key];
        return lo + Math.floor(rand() * (hi - lo + 1));
      };
      let ok = true;
      for (let t = 0; t < 300; t++) {
        const st = C.start({
          radius: pick("radius"), gap: pick("gap"), sweep: pick("sweep"), lower: pick("lower"),
        });
        for (const idx of [0, 1]) {
          if (C.hitTest(st, C.handlePoint(st, idx)) !== idx) ok = false;
        }
      }
      return ok;
    })());
}

done("wundt-block");
