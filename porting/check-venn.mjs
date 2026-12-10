#!/usr/bin/env node
"use strict";

/*
 * Logic test for venn/venn-core.js.
 *
 *   node porting/check-venn.mjs
 *
 * Checked exhaustively over the small spaces: every circle count, every
 * On/Off/neutral combination for the circles present, and every operation
 * (AND, OR, and the third value the drawing code accepts but no control
 * offers), on three different layouts (the starting layout, disjoint
 * circles, and nested circles), over a grid of board points. A second,
 * independent transcription of the drawing steps is compared with the
 * core at every one of those points.
 *
 * The page's claims are tested too. "On paints the interior, Off paints
 * the exterior" is checked circle by circle in OR mode and for a single
 * circle, and the AND counterexamples are exhibited explicitly: in AND
 * mode an On circle's own interior is not painted unless the other
 * choices also hold at that point.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("venn/venn-core.js", "VennCore");
const MODES = ["on", "off", "irr"];
const OPS = ["and", "or", "xor"];

/* ----------------- a second transcription of the drawing steps ----------------- */
/*
 * Written as the applet's Draw1/Draw2/Draw3 read literally: start with a
 * boolean "in U" over the whole board rectangle, subtract a disc for Off
 * and intersect with a disc for On (step by step), then paint the result
 * in each non-neutral colour (AND); or paint each disc / each exterior
 * on its own (OR); anything else paints nothing.
 */
function refInside(circle, p) {
  const dx = p.x - circle.centre.x;
  const dy = p.y - circle.centre.y;
  const r = Math.hypot(circle.rim.x - circle.centre.x, circle.rim.y - circle.centre.y);
  return dx * dx + dy * dy < r * r;
}

function applyMode(inU, insideDisc, mode) {
  if (mode === "off") return inU && !insideDisc;
  if (mode === "on") return inU && insideDisc;
  return inU; // neutral: the region is unchanged
}

function refLayers(state, p) {
  if (p.x < 0 || p.x > state.width || p.y < 0 || p.y > state.height) return [];
  const names = ["red", "green", "blue"].slice(0, state.count);
  const ins = state.circles.map((c) => refInside(c, p));
  const mode = (i) => state.modes[names[i]];

  if (state.count === 1) {
    const u = applyMode(true, ins[0], mode(0));
    return mode(0) !== "irr" && u ? ["red"] : [];
  }
  if (state.operation === "and") {
    let u = true;
    for (let i = 0; i < names.length; i++) u = applyMode(u, ins[i], mode(i));
    const out = [];
    for (let i = 0; i < names.length; i++) if (mode(i) !== "irr" && u) out.push(names[i]);
    return out;
  }
  if (state.operation === "or") {
    const out = [];
    for (let i = 0; i < names.length; i++) {
      const u = applyMode(true, ins[i], mode(i));
      if (mode(i) !== "irr" && u) out.push(names[i]);
    }
    return out;
  }
  return [];
}

/* ------------------------------------------------------------ helpers */

function allModes(count) {
  let combos = [[]];
  for (let i = 0; i < count; i++) {
    const next = [];
    for (const prefix of combos) for (const m of MODES) next.push([...prefix, m]);
    combos = next;
  }
  return combos;
}

function grid(stepX, stepY, offX = 3, offY = 5) {
  const pts = [];
  for (let x = offX; x <= 400; x += stepX) {
    for (let y = offY; y <= 300; y += stepY) pts.push({ x, y });
  }
  return pts;
}

function patternSet(state, step) {
  const seen = new Set();
  for (const p of grid(step, step, 2, 2)) seen.add(C.membership(state, p).join(","));
  return seen;
}

function customCircles(kind, count) {
  const mk = (x, y, r) => ({ centre: { x, y }, rim: { x: x + r, y } });
  if (kind === "disjoint") {
    return [
      mk(90, 150, 55),
      mk(310, 150, 55),
      mk(200, 65, 45),
    ].slice(0, count);
  }
  // nested: same centre, shrinking radii
  return [mk(200, 150, 125), mk(200, 150, 85), mk(200, 150, 45)].slice(0, count);
}

/* ------------------------------------------------ 1. the starting position */

{
  const s = C.start({});
  equal("default is one circle", s.count, 1);
  equal("default modes are all neutral", s.modes, { red: "irr", green: "irr", blue: "irr" });
  equal("default operation is OR", s.operation, "or");
  equal("default circle is centred with radius 100", s.circles, [
    { centre: { x: 200, y: 150 }, rim: { x: 300, y: 150 } },
  ]);
  check("a one-circle start gives radius 100", C.radiusOf(s.circles[0]) === 100);
  check("a demonstration never ends", C.result(s) === null && C.result(C.start({ count: 3 })) === null);
  equal("summary mentions neutral", /Neutral/.test(C.summary(s)), true);
}

{
  const two = C.layout(2);
  equal("two-circle layout centres and rims", two, [
    { centre: { x: 167, y: 150 }, rim: { x: 267, y: 150 } },
    { centre: { x: 233, y: 150 }, rim: { x: 333, y: 150 } },
  ]);
  const three = C.layout(3);
  equal("three-circle layout centres and rims", three, [
    { centre: { x: 150, y: 100 }, rim: { x: 228, y: 100 } },
    { centre: { x: 250, y: 100 }, rim: { x: 328, y: 100 } },
    { centre: { x: 200, y: 200 }, rim: { x: 278, y: 200 } },
  ]);
  check("three-circle radius is 78", three.every((c) => C.radiusOf(c) === 78));
}

/* ------------------------------------------------------- 2. the controls */

{
  equal("enabled with 1 circle", C.enabledFor(1), { red: true, green: false, blue: false, operation: false });
  equal("enabled with 2 circles", C.enabledFor(2), { red: true, green: true, blue: false, operation: true });
  equal("enabled with 3 circles", C.enabledFor(3), { red: true, green: true, blue: true, operation: true });
}

{
  const s = C.start({ count: 2 });
  const on = C.setMode(s, "red", "on");
  check("setMode On applies", on !== null && on.modes.red === "on");
  check("setMode does not change the original", s.modes.red === "irr");
  check("setMode Off applies", C.setMode(s, "green", "off").modes.green === "off");
  check("setMode neutral applies", C.setMode(on, "red", "irr").modes.red === "irr");
  check("absent blue circle refuses a mode", C.setMode(s, "blue", "on") === null);
  check("absent green circle refuses a mode", C.setMode(C.start({ count: 1 }), "green", "on") === null);
  check("unknown colour refuses", C.setMode(s, "purple", "on") === null);
  check("unknown mode refuses", C.setMode(s, "red", "maybe") === null);
}

{
  const s = C.start({ count: 2 });
  check("AND can be chosen with two circles", C.setOperation(s, "and").operation === "and");
  check("OR can be chosen with two circles", C.setOperation(s, "or").operation === "or");
  check("operation refuses with one circle", C.setOperation(C.start({ count: 1 }), "and") === null);
  check("unknown operation refuses", C.setOperation(s, "nand") === null);
  check("setOperation does not change the original", s.operation === "or");
}

{
  let s = C.start({ count: 2, operation: "and", modes: { red: "on", green: "off" } });
  s = C.moveCentre(s, 0, { x: 80, y: 80 });
  const three = C.setCount(s, 3);
  equal("setCount to 3 resets to the three-circle layout", three.circles, C.layout(3));
  check("setCount keeps modes and operation", three.modes.red === "on" && three.operation === "and");
  equal("setCount back to 1 resets too", C.setCount(three, 1).circles, C.layout(1));
  check("setCount refuses 0 and 4", C.setCount(s, 0) === null && C.setCount(s, 4) === null);
  const reset = C.resetCircles(s);
  equal("resetCircles restores the layout for the current count", reset.circles, C.layout(2));
}

/* --------------------------------------------------- 3. dragging circles */

{
  const s = C.start({ count: 2 });
  const moved = C.moveCentre(s, 0, { x: 100, y: 90 });
  equal("moving the centre moves the rim with it", moved.circles[0], {
    centre: { x: 100, y: 90 }, rim: { x: 200, y: 90 },
  });
  check("moving the centre keeps the radius", C.radiusOf(moved.circles[0]) === 100);
  check("moving one circle leaves the other alone", JSON.stringify(moved.circles[1]) === JSON.stringify(s.circles[1]));
  check("moveCentre does not change the original", s.circles[0].centre.x === 167);

  const resized = C.moveRim(s, 1, { x: s.circles[1].centre.x, y: s.circles[1].centre.y + 30 });
  check("moving the rim resizes", C.radiusOf(resized.circles[1]) === 30);
  equal("moving the rim keeps the centre", resized.circles[1].centre, s.circles[1].centre);
  check("moveCentre refuses a bad index", C.moveCentre(s, 2, { x: 1, y: 1 }) === null);
  check("moveRim refuses a non-point", C.moveRim(s, 0, { x: NaN, y: 1 }) === null);
  check("moveCentre refuses an absent circle", C.moveCentre(C.start({ count: 1 }), 1, { x: 1, y: 1 }) === null);
}

/* ------------------------------------- 4. one circle: On, Off, neutral */

{
  const base = C.start({ count: 1 });
  const insidePt = { x: 200, y: 150 };
  const outsidePt = { x: 60, y: 60 };
  const rimPt = { x: 300, y: 150 };

  equal("single On paints the interior", C.layersAt(C.setMode(base, "red", "on"), insidePt), ["red"]);
  equal("single On leaves the exterior bare", C.layersAt(C.setMode(base, "red", "on"), outsidePt), []);
  equal("single Off paints the exterior", C.layersAt(C.setMode(base, "red", "off"), outsidePt), ["red"]);
  equal("single Off leaves the interior bare", C.layersAt(C.setMode(base, "red", "off"), insidePt), []);
  equal("single neutral paints nothing inside", C.layersAt(base, insidePt), []);
  equal("single neutral paints nothing outside", C.layersAt(base, outsidePt), []);
  equal("nothing is painted off the board", C.layersAt(C.setMode(base, "red", "off"), { x: -5, y: 150 }), []);
  check("the rim point itself is not inside (strict)", C.inside(base.circles[0], rimPt) === false);
  equal("contour is drawn even when neutral", C.contours(base), ["red"]);
}

/* --------------------------- 5. the whole space against the second pass */

{
  const pts = grid(23, 19, 7, 11);
  for (const layoutName of ["default", "disjoint", "nested"]) {
    for (let count = 1; count <= 3; count++) {
      for (const combo of allModes(count)) {
        for (const op of OPS) {
          const modes = { red: combo[0] || "irr", green: combo[1] || "irr", blue: combo[2] || "irr" };
          const circles = layoutName === "default" ? C.layout(count) : customCircles(layoutName, count);
          const state = C.start({ count, operation: op, modes, circles });
          let bad = "";
          for (const p of pts) {
            const a = C.layersAt(state, p);
            const b = refLayers(state, p);
            if (JSON.stringify(a) !== JSON.stringify(b)) {
              bad = `at (${p.x},${p.y}) core ${JSON.stringify(a)} vs ref ${JSON.stringify(b)}`;
              break;
            }
          }
          check(
            `${layoutName} count=${count} modes=${combo.join("/") || "-"} op=${op}`,
            bad === "", bad,
          );
        }
      }
    }
  }
}

/* ------------------------------ 6. what AND and OR mean, point by point */

{
  // AND: some colour is painted exactly where every On/Off choice holds
  // (and at least one circle is not neutral).
  const pts = grid(17, 15, 4, 6);
  let badAnd = "", badOr = "";
  for (let count = 2; count <= 3; count++) {
    for (const combo of allModes(count)) {
      for (const op of ["and", "or"]) {
        const modes = { red: combo[0], green: combo[1], blue: combo[2] || "irr" };
        const state = C.start({ count, operation: op, modes });
        const names = ["red", "green", "blue"].slice(0, count);
        for (const p of pts) {
          const ins = C.membership(state, p);
          const layers = C.layersAt(state, p);
          const holds = (i) => combo[i] === "on" ? ins[i] : combo[i] === "off" ? !ins[i] : true;
          if (op === "and") {
            const expectAny = combo.some((m) => m !== "irr") && combo.every((_, i) => holds(i));
            if ((layers.length > 0) !== expectAny) { badAnd = `${count} ${combo} op=and at ${p.x},${p.y}`; break; }
          } else {
            const expect = names.filter((_, i) => combo[i] !== "irr" && holds(i));
            if (JSON.stringify(layers) !== JSON.stringify(expect)) { badOr = `${count} ${combo} op=or at ${p.x},${p.y}`; break; }
          }
        }
        if (badAnd || badOr) break;
      }
      if (badAnd || badOr) break;
    }
    if (badAnd || badOr) break;
  }
  check("AND painted exactly on the combined region", badAnd === "", badAnd);
  check("OR paints each colour exactly on its own side", badOr === "", badOr);
}

/* --------------------------------- 7. the page's claims, and corrections */

{
  // "On, with its interior painted" -- true for one circle and, in OR
  // mode, circle by circle. Exhibit both, then the AND counterexample.
  let s = C.start({ count: 2, operation: "or", modes: { red: "on", green: "on" } });
  const inRedOnly = { x: 110, y: 150 };   // inside red (centre 167), outside green (233)
  const inBoth2 = { x: 200, y: 150 };
  equal("OR: inside red only is painted red", C.layersAt(s, inRedOnly), ["red"]);
  equal("OR: inside both is painted red then green", C.layersAt(s, inBoth2), ["red", "green"]);

  s = C.start({ count: 2, operation: "and", modes: { red: "on", green: "on" } });
  equal("AND counterexample: inside red only is NOT painted", C.layersAt(s, inRedOnly), []);
  equal("AND: inside both is painted in both colours", C.layersAt(s, inBoth2), ["red", "green"]);

  // Off in AND is likewise conditional on the other choices.
  s = C.start({ count: 2, operation: "and", modes: { red: "off", green: "on" } });
  equal("AND Off+On: outside red, inside green is painted", C.layersAt(s, { x: 300, y: 150 }), ["red", "green"]);
  equal("AND Off+On: inside both is bare", C.layersAt(s, inBoth2), []);

  // Neutral itself paints nothing, but in AND it does not block others:
  // the green paint crosses the neutral red contour.
  s = C.start({ count: 2, operation: "and", modes: { red: "irr", green: "on" } });
  equal("AND with red neutral: inside green is painted green, even inside red", C.layersAt(s, inBoth2), ["green"]);
  s = C.start({ count: 2, operation: "or", modes: { red: "irr", green: "on" } });
  equal("OR with red neutral: inside green is painted green", C.layersAt(s, inBoth2), ["green"]);
  equal("contours ignore modes entirely", C.contours(C.start({ count: 3 })), ["red", "green", "blue"]);
}

{
  // The third operation value accepted by the drawing code (no control
  // offers it) paints nothing at all with two or three circles.
  const s = C.start({ count: 3, operation: "xor", modes: { red: "on", green: "on", blue: "on" } });
  equal("xor value: inside all three is still bare", C.layersAt(s, { x: 200, y: 155 }), []);
  const one = C.start({ count: 1, operation: "xor", modes: { red: "on" } });
  equal("with one circle the operation value is ignored", C.layersAt(one, { x: 200, y: 150 }), ["red"]);
}

/* ------------------------------ 8. regions: all patterns, only sometimes */

{
  equal("one default circle realises 2 patterns", patternSet(C.start({ count: 1 }), 5).size, 2);
  equal("two default circles realise 4 patterns", patternSet(C.start({ count: 2 }), 5).size, 4);
  equal("three default circles realise 8 patterns", patternSet(C.start({ count: 3 }), 4).size, 8);

  const disjoint = C.start({ count: 2, circles: customCircles("disjoint", 2) });
  check("disjoint circles: the inside-both pattern is empty",
    !patternSet(disjoint, 5).has("true,true"));
  const nested = C.start({ count: 2, circles: customCircles("nested", 2) });
  check("nested circles: inside the small one is always inside the big one",
    !patternSet(nested, 5).has("false,true"));
  const nested3 = C.start({ count: 3, circles: customCircles("nested", 3) });
  check("nested circles: several patterns are empty",
    patternSet(nested3, 5).size < 8);
}

/* ------------------------------------------------------- 9. status wording */

{
  const and = C.summary(C.start({ count: 3, operation: "and", modes: { red: "on", green: "off" } }));
  check("AND summary names the rule", /AND:/.test(and) && /Red On/.test(and) && /Green Off/.test(and));
  const or = C.summary(C.start({ count: 2, operation: "or", modes: { red: "off", green: "on" } }));
  check("OR summary names the rule", /OR:/.test(or) && /own colour/.test(or));
  check("every combo summarises without throwing", (() => {
    for (let count = 1; count <= 3; count++) {
      for (const combo of allModes(count)) {
        const modes = { red: combo[0], green: combo[1] || "irr", blue: combo[2] || "irr" };
        for (const op of OPS) {
          if (typeof C.summary(C.start({ count, operation: op, modes })) !== "string") return false;
        }
      }
    }
    return true;
  })());
}

done("venn");
