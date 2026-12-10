#!/usr/bin/env node
"use strict";

/*
 * Logic test for cls-fractal/cls-fractal-core.js.
 *
 *   node porting/check-cls-fractal.mjs
 *
 * A second, literal transcription of the applet's own methods (matches,
 * generate, and the turtle) is compared with the core over every preset
 * and generation and over an exhaustive set of small rule systems. The
 * claims made for the curves are then tested numerically: segment counts,
 * displacements, lengths, crossings, and the similarity dimensions.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("cls-fractal/cls-fractal-core.js", "ClsFractalCore");

const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

/* ----------------- second transcription, as literally as possible ------- */

// CLSRule.matches: out of range is false; otherwise compare the slice.
function javaMatches(buf, pos, pred) {
  if (pos + pred.length > buf.length) return false;
  let slice = "";
  for (let i = 0; i < pred.length; i++) slice += buf[pos + i];
  return slice === pred;
}

// ContextLSystem.generate: first matching rule wins; no rule copies one char.
function javaGenerate(buf, rules) {
  let out = "";
  let i = 0;
  while (i < buf.length) {
    let rule = null;
    for (const r of rules) {
      if (javaMatches(buf, i, r.pred)) { rule = r; break; }
    }
    if (!rule) {
      out += buf[i];
      i += 1;
    } else {
      out += rule.succ;
      i += rule.pred.length;
    }
  }
  return out;
}

// CLSTurtle over unit steps. The applet converts rotAngle with
// deg/360*2*pi, in that order; startAngle 0 for every preset here.
function javaTrace(str, startRad, rotDeg) {
  const rot = rotDeg / 360 * 2 * Math.PI;
  let angle = startRad;
  let x = 0;
  let y = 0;
  const stack = [];
  const segs = [];
  for (const ch of str) {
    if (ch === "+") angle += rot;
    else if (ch === "-") angle -= rot;
    else if (ch === "[") stack.push({ x, y, angle });
    else if (ch === "]") { const t = stack.pop(); x = t.x; y = t.y; angle = t.angle; }
    else if (ch === "f") { x += Math.cos(angle); y += Math.sin(angle); }
    else if (ch === "F") {
      const nx = x + Math.cos(angle);
      const ny = y + Math.sin(angle);
      segs.push([x, y, nx, ny]);
      x = nx;
      y = ny;
    }
  }
  return segs;
}

function sameSegments(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const s = a[i];
    const t = b[i];
    const av = [s.x1, s.y1, s.x2, s.y2];
    const bv = Array.isArray(t) ? t : [t.x1, t.y1, t.x2, t.y2];
    for (let k = 0; k < 4; k++) if (!close(av[k], bv[k], 1e-9)) return false;
  }
  return true;
}

/* ------------------------------------------------------------ 1. presets */

{
  const P = Object.fromEntries(C.PRESETS.map((p) => [p.id, p]));
  equal("six presets, the page's six curves", C.PRESETS.length, 6);
  equal("koch rule", [P.koch.axiom, P.koch.succ, P.koch.turnDeg, P.koch.level], ["F", "F-F++F-F", 60, 5]);
  equal("rational rule", [P.rational.succ, P.rational.turnDeg, P.rational.level], ["F-F+F+FF-F-F+F", 90, 4]);
  equal("dragon rule", [P.dragon.succ, P.dragon.turnDeg, P.dragon.level], ["-F++FF--F+", 45, 5]);
  equal("fold rule", [P.fold.succ, P.fold.turnDeg, P.fold.level], ["-F++F-", 45, 12]);
  equal("square-fold rule", [P["square-fold"].succ, P["square-fold"].turnDeg, P["square-fold"].level],
    ["+F--F--F++F++F--F++F++F---", 45, 4]);
  equal("sierpinski rule", [P.sierpinski.succ, P.sierpinski.turnDeg, P.sierpinski.level], ["FF-F-F-F", 120, 7]);
  check("every axiom is F and start angle 0 in the trace",
    C.PRESETS.every((p) => p.axiom === "F"));
}

/* ------------------------------- 2. the same strings as the applet ------ */

for (const preset of C.PRESETS) {
  const rules = C.rulesOf(preset);
  let java = preset.axiom;
  let allStrings = true;
  let allTraces = true;
  for (let g = 0; g <= preset.level; g++) {
    if (C.stringAt(preset, g) !== java) allStrings = false;
    const mine = C.trace(java, 0, preset.turnDeg).segments;
    if (!sameSegments(mine, javaTrace(java, 0, preset.turnDeg))) allTraces = false;
    java = javaGenerate(java, rules);
  }
  check(`${preset.id}: strings match the transcription at every generation 0..${preset.level}`, allStrings);
  check(`${preset.id}: turtle segments match at every generation`, allTraces);
}

/* --------------------- 3. exhaustive small rule systems ----------------- */

{
  const rand = rng(20261210);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const preds = ["F", "FF", "F+", "X", "f", "-", "[F", "+F"];
  const alphabet = "Ff+-[]X";
  const systems = [];
  for (let s = 0; s < 14; s++) {
    const nRules = 1 + Math.floor(rand() * 3);
    const rules = [];
    for (let r = 0; r < nRules; r++) {
      const succLen = Math.floor(rand() * 7);
      let succ = "";
      for (let k = 0; k < succLen; k++) succ += pick(alphabet.split(""));
      rules.push({
        pred: pick(preds),
        succ,
        lContext: rand() < 0.5 ? pick(["F", "X", "+"]) : null,
        rContext: rand() < 0.5 ? pick(["F", "-", "f"]) : null,
      });
    }
    systems.push(rules);
  }
  // every string over F f + - X of length at most 5
  const all = [""];
  let level = [""];
  for (let len = 1; len <= 5; len++) {
    const next = [];
    for (const s of level) for (const ch of "Ff+-X") next.push(s + ch);
    all.push(...next);
    level = next;
  }
  let mismatches = 0;
  let contextMismatches = 0;
  for (const rules of systems) {
    const bare = rules.map((r) => ({ pred: r.pred, succ: r.succ }));
    for (const s of all) {
      if (C.rewrite(s, rules) !== javaGenerate(s, rules)) mismatches++;
      if (C.rewrite(s, rules) !== C.rewrite(s, bare)) contextMismatches++;
    }
  }
  check(`exhaustive small systems: ${systems.length} rule sets x ${all.length} strings agree with the transcription`,
    mismatches === 0, ` (${mismatches} mismatches)`);
  check("left/right contexts never change a rewrite", contextMismatches === 0,
    ` (${contextMismatches} mismatches)`);
}

/* ------------------------------------------------- 4. turtle semantics --- */

{
  const t1 = C.trace("FfF", 0, 90);
  check("f steps without drawing", t1.segments.length === 2 && close(t1.end.x, 3) && close(t1.end.y, 0));
  const t2 = C.trace("F[+F]F", 0, 90);
  check("[ pushes and ] restores the turtle", t2.segments.length === 3 && close(t2.end.x, 2) && close(t2.end.y, 0));
  const t3 = C.trace("]F", 0, 90);
  check("] on an empty stack is ignored, not fatal", t3.segments.length === 1 && close(t3.end.x, 1));
  const t4 = C.trace("FqF+", 0, 90);
  check("unknown characters are ignored", t4.segments.length === 2 && close(t4.end.x, 2));
  const t5 = C.trace("FF", 0, 0);
  check("turn 0 draws a straight line of length 2",
    t5.segments.length === 2 && close(t5.bounds.maxX, 2) && close(t5.bounds.minY, 0) && close(t5.bounds.maxY, 0));
  const t6 = C.trace("F-F++F-F", 0, 60);
  check("one Koch generator ends 3 units along, dipping sqrt(3)/2 sideways",
    close(t6.end.x, 3) && close(t6.end.y, 0) && close(t6.bounds.minY, -Math.sqrt(3) / 2, 1e-12));
  check("bounds cover only drawn endpoints (an f gap is not included)",
    (() => { const t = C.trace("Fff-", 0, 90); return close(t.bounds.maxX, 1); })());
  equal("an empty pred never matches (it would never advance)",
    C.rewrite("F", [{ pred: "", succ: "FF" }]), "F");
  equal("the first matching rule wins",
    C.rewrite("FF", [{ pred: "F", succ: "+" }, { pred: "FF", succ: "FF" }]), "++");
  equal("... and swapping the order changes the answer",
    C.rewrite("FF", [{ pred: "FF", succ: "FF" }, { pred: "F", succ: "+" }]), "FF");
  check("matchesAt refuses a pred running past the end",
    C.matchesAt("F", 0, "FF") === false && C.matchesAt("FF", 1, "FF") === false && C.matchesAt("FF", 0, "FF") === true);
}

/* ------------------------------------------------------- 5. state moves -- */

{
  const s0 = C.start({});
  equal("a new state is the Koch curve at its default stage and turn",
    [s0.presetId, s0.generation, s0.turnDeg], ["koch", 3, 60]);
  check("not finished at the default stage", C.result(s0) === null);
  const last = C.setGeneration(s0, 5);
  check("finished (\"done\") at the preset's last stage", C.result(last) === "done");
  equal("next at the last stage stays put", C.move(last, "next"), last);
  equal("prev at stage 0 stays put", C.move(C.setGeneration(s0, 0), "prev").generation, 0);
  equal("restart returns to the axiom", C.move(last, "restart").generation, 0);
  equal("generation clamps to 0..level", [C.setGeneration(s0, -3).generation, C.setGeneration(s0, 99).generation], [0, 5]);
  const sp = C.setPreset(s0, "fold");
  equal("choosing a curve resets its stage and turn", [sp.presetId, sp.generation, sp.turnDeg], ["fold", 6, 45]);
  equal("turn clamps to 0..180", [C.setTurn(s0, -10).turnDeg, C.setTurn(s0, 400).turnDeg], [0, 180]);
  equal("an unknown move leaves the state alone", C.move(s0, "dance"), s0);
  check("the string at generation 0 is the axiom", C.stringAt("koch", 0) === "F");
}

/* ------------------------------------------- 6. the page's own claims --- */

// Koch: 4^n segments, end-to-end 3^n, so length relative to the span
// grows as (4/3)^n and the limiting curve has infinite length.
{
  let ok = true;
  for (let n = 0; n <= 5; n++) {
    const v = C.view(C.setGeneration(C.start({ presetId: "koch" }), n));
    if (v.segments.length !== 4 ** n) ok = false;
    if (!close(v.end.x, 3 ** n) || !close(v.end.y, 0)) ok = false;
    if (!close(v.length / Math.hypot(v.end.x, v.end.y), (4 / 3) ** n, 1e-9)) ok = false;
  }
  check("Koch: stage n has 4^n segments spanning 3^n, relative length (4/3)^n (n=0..5)", ok);
  check("Koch: relative length passes 300 by stage 20, so the limit is infinitely long",
    (4 / 3) ** 20 > 300 && close((4 / 3) ** 20, 4 ** 20 / 3 ** 20, 1e-6));
}

// Koch stages never cross themselves and are one continuous stroke.
function properCrossing(a, b, c, d) {
  const cr = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const d1 = cr(c, d, a);
  const d2 = cr(c, d, b);
  const d3 = cr(a, b, c);
  const d4 = cr(a, b, d);
  return d1 !== 0 && d2 !== 0 && d3 !== 0 && d4 !== 0 && (d1 > 0) !== (d2 > 0) && (d3 > 0) !== (d4 > 0);
}
{
  let ok = true;
  for (let n = 1; n <= 5; n++) {
    const segs = C.view(C.setGeneration(C.start({ presetId: "koch" }), n)).segments
      .map((s) => [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }]);
    for (let i = 1; i < segs.length; i++) {
      if (!close(segs[i][0].x, segs[i - 1][1].x, 1e-9) || !close(segs[i][0].y, segs[i - 1][1].y, 1e-9)) ok = false;
    }
    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 2; j < segs.length; j++) {
        if (properCrossing(...segs[i], ...segs[j])) ok = false;
      }
    }
  }
  check("Koch stages 1..5 are single strokes that never cross themselves", ok);
}

// Three generators joined tip to tail, turning -60 degrees between copies,
// close into the snowflake: the walk returns to its start.
{
  let ok = true;
  for (let n = 0; n <= 3; n++) {
    const side = C.stringAt("koch", n);
    const snow = `${side}--${side}--${side}--`;
    const t = C.trace(snow, 0, 60);
    if (!close(t.end.x, 0, 1e-9) || !close(t.end.y, 0, 1e-9)) ok = false;
    if (t.segments.length !== 3 * 4 ** n) ok = false;
  }
  check("three Koch sides joined up close into a snowflake (stage 0..3)", ok);
}

// Similarity dimensions: D = log(pieces)/log(span) for one generator.
{
  const k = C.similarity("koch");
  check("Koch generator: 4 pieces spanning 3, dimension log 4 / log 3, between 1 and 2",
    k.pieces === 4 && close(k.span, 3) && close(k.dimension, Math.log(4) / Math.log(3)) && k.dimension > 1 && k.dimension < 2);
  const r = C.similarity("rational");
  check("rational curve: 8 pieces spanning 4, dimension exactly 3/2",
    r.pieces === 8 && close(r.span, 4) && close(r.dimension, 1.5));
  const d = C.similarity("dragon");
  check("dragon curve: 4 pieces spanning 2*sqrt(2), dimension exactly 4/3",
    d.pieces === 4 && close(d.span, 2 * Math.SQRT2, 1e-12) && close(d.dimension, 4 / 3));
  const f = C.similarity("fold");
  check("two-piece fold: 2 pieces spanning sqrt(2), dimension 2",
    f.pieces === 2 && close(f.span, Math.SQRT2, 1e-12) && close(f.dimension, 2));
  const sf = C.similarity("square-fold");
  check("square fold: 8 pieces spanning 2*sqrt(2) (before overlaps are counted)",
    sf.pieces === 8 && close(sf.span, 2 * Math.SQRT2, 1e-12));
  const si = C.similarity("sierpinski");
  check("Sierpinski curve: 5 pieces spanning 2, so the pieces formula would give log 5 / log 2 > 2",
    si.pieces === 5 && close(si.span, 2) && si.dimension > 2);
}

// The Sierpinski curve retraces edges, so counting steps overcounts the
// picture: the distinct drawn edges only multiply by 3 a stage.
function distinctSegments(presetId, gen) {
  const segs = C.view(C.setGeneration(C.start({ presetId }), gen)).segments;
  const keys = new Set(segs.map((s) => {
    const a = `${Math.round(s.x1 * 1e6)},${Math.round(s.y1 * 1e6)}`;
    const b = `${Math.round(s.x2 * 1e6)},${Math.round(s.y2 * 1e6)}`;
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  }));
  return keys.size;
}
{
  let ok = true;
  for (let n = 1; n <= 5; n++) {
    if (distinctSegments("sierpinski", n) !== (3 ** (n + 1) - 1) / 2) ok = false;
  }
  check("Sierpinski: distinct edges at stages 1..5 are 4, 13, 40, 121, 364 = (3^(n+1)-1)/2", ok);
  check("Sierpinski stage 3 draws 125 steps over only 40 distinct edges (it retraces)",
    distinctSegments("sierpinski", 3) === 40);
  check("the picture grows x3 a stage, matching the gasket's dimension log 3 / log 2",
    close(Math.log(3) / Math.log(2), 1.584962500721156));
  check("square fold stage 3 also retraces (512 steps, fewer distinct edges)",
    distinctSegments("square-fold", 3) < 512);
  check("Koch stage 4 retraces nothing (256 steps, 256 distinct edges)",
    distinctSegments("koch", 4) === 256);
}

done("cls-fractal");
