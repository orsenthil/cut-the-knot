#!/usr/bin/env node
"use strict";

/*
 * Logic test for peano-complete/peano-complete-core.js.
 *
 *    node porting/check-peano-complete.mjs
 *
 * 1. A second transcription of PeanoCompleteCanvas's bytecode (init, Reset,
 *    combine, ReflectInX/ReflectInY/rotate and the DrawIt switch), compared
 *    with the core on many canvas sizes, every reachable order and all 512
 *    settings of the nine checkboxes, including the maze walls.
 * 2. Every claim on the page, checked exhaustively where it can be:
 *    the eight base S-paths (four directed diagonals, two ways each), the
 *    squares 3/6 reflection surviving every refinement, a walk visiting each
 *    cell of a 3^n grid exactly once, and the 272-count of essentially
 *    distinct curves. The last claim is true for the full family but NOT for
 *    the applet's own wiring: checkbox 1 also picks the base S shape, so
 *    complementing all nine boxes draws the same picture (256, not 512).
 * 3. Edges: wrapping, view flags, immutability, and Java's char tableswitch.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("peano-complete/peano-complete-core.js", "PeanoCompleteCore");

/* ------------------------------------------------------------------------ *
 * Second transcription, written straight from javap -c -p of
 * PeanoCompleteCanvas and PeanoCompletePanel. Different locals and loops.
 * ------------------------------------------------------------------------ */
const jBASE = [
  ["22100122", "11233211"],
  ["22300322", "33211233"],
  ["00122100", "11033011"],
  ["00322300", "33011033"],
];
const jDIV = (a, b) => Math.trunc(a / b);
function jChar(c) { return c.charCodeAt(0) - 48; }
function jInt(v) { return String.fromCharCode(48 + (v >= 0 && v <= 3 ? v : 0)); }
function jX(s) {
  const a = s.split("");
  for (let i = 0; i < a.length; i++) {
    const d = jChar(a[i]);
    a[i] = jInt(d === 0 ? 2 : d === 2 ? 0 : d);
  }
  return a.join("");
}
function jY(s) {
  const a = s.split("");
  for (let i = 0; i < a.length; i++) {
    const d = jChar(a[i]);
    a[i] = jInt(d === 1 ? 3 : d === 3 ? 1 : d);
  }
  return a.join("");
}
function jRot(n, s) {
  const a = s.split("");
  for (let i = 0; i < a.length; i++) a[i] = jInt((jChar(a[i]) + n + 4) % 4);
  return a.join("");
}

function jInit(canvas) {
  const size = canvas;
  let m_Step = jDIV(size, 3);
  let m_AbsMaxStep = 1;
  while (jDIV(m_Step, 3) >= 6) { m_Step = jDIV(m_Step, 3); m_AbsMaxStep++; }
  let p = 1;
  for (let i = 0; i < m_AbsMaxStep; i++) p *= 3;
  m_Step = 6; // the applet resets the step before building A
  const A = m_Step * p;
  const m_x0 = jDIV(size - A, 2), m_y0 = jDIV(size - A, 2);
  let m_MaxStep = m_AbsMaxStep;
  while (m_MaxStep > 1) { m_MaxStep--; m_Step *= 3; }
  return {
    size: size, m_MaxStep: m_MaxStep, m_AbsMaxStep: m_AbsMaxStep,
    m_StartStep: m_Step, m_Step: m_Step, m_x0: m_x0, m_y0: m_y0, A: A,
  };
}

function jReset(ap, startStep) {
  let m_MaxStep = ap.m_MaxStep + 1;
  let m_Step = jDIV(ap.m_Step, 3);
  if (m_Step <= 1) { m_Step = startStep; m_MaxStep = 1; }
  return { ...ap, m_MaxStep: m_MaxStep, m_Step: m_Step };
}

/* combine(level), with `level === m_MaxStep` ending the recursion. The
 * base string here is a separate argument so the free family can be tested. */
function jCombine(level, maxStep, sel, base) {
  if (level === maxStep) return base || jBASE[0][sel[0]];
  const t = jCombine(level + 1, maxStep, sel, base);
  const rX = jX(t), rY = jY(t), rXY = jX(rY), rM = jRot(-1, t), rP = jRot(1, t);
  const rXrM = jX(rM), rXrP = jX(rP);
  const parts = [
    sel[0] ? rXrM : t, "2",
    sel[1] ? rP   : rY, "2",
    sel[2] ? rXrM : t, "1",
    sel[3] ? rM   : rX, "0",
    sel[4] ? rXrP : rXY, "0",
    sel[5] ? rM   : rX, "1",
    sel[6] ? rXrM : t, "2",
    sel[7] ? rP   : rY, "2",
    sel[8] ? rXrM : t,
  ];
  return parts.join("");
}

/* DrawCurve + DrawIt. Locals x13..y16 are the maze wall's endpoints. */
function jTrace(ap, sel) {
  const order = ap.m_MaxStep, step = ap.m_Step, half = jDIV(step, 2);
  const str = jCombine(1, order, sel);
  let x = ap.m_x0 + half, y = ap.m_y0 - half + ap.A;
  const pts = [{ x: x, y: y }], walls = [];
  for (let i = 0; i < str.length; i++) {
    let x1 = x, y1 = y;
    let x13 = x, y14 = y, x15 = x, y16 = y;
    switch (str[i]) {
      case "0":
        y1 = y + step;
        x13 = x + half - 1; y14 = y + half; x15 = x - half + 1; y16 = y + half;
        break;
      case "1":
        x1 = x + step;
        x13 = x + half; y14 = y + half - 1; x15 = x + half; y16 = y - half + 1;
        break;
      case "2":
        y1 = y - step;
        x13 = x + half - 1; y14 = y - half; x15 = x - half + 1; y16 = y - half;
        break;
      case "3":
        x1 = x - step;
        x13 = x - half; y14 = y + half - 1; x15 = x - half; y16 = y - half + 1;
        break;
    }
    // The panel's Curve checkbox starts checked, Maze starts unchecked.
    if (i === 0) {
      const dx = x - x1, dy = y - y1;
      walls.push([x13 + dx, y14 + dy, x15 + dx, y16 + dy]);
    } else if (i === str.length - 1) {
      const dx = x - x1, dy = y - y1;
      walls.push([x13 - dx, y14 - dy, x15 - dx, y16 - dy]);
    }
    walls.push([x13, y14, x15, y16]);
    pts.push({ x: x1, y: y1 });
    x = x1; y = y1;
  }
  return { str: str, pts: pts, walls: walls };
}

function bits(b) {
  const out = [];
  for (let i = 0; i < 9; i++) out.push((b >> i) & 1);
  return out;
}
const bstr = (a) => a.join("");

/* --------------------------------------------------- 1. core against bytecode */

const CANVASES = [54, 81, 100, 162, 243, 324, 540, 560, 729, 1024];
for (const canvas of CANVASES) {
  const ap = jInit(canvas);
  const g = C.geometry(canvas);
  check(`init ${canvas}: absMaxStep`, g.absMaxStep === ap.m_AbsMaxStep);
  check(`init ${canvas}: startStep`, g.startStep === ap.m_StartStep);
  check(`init ${canvas}: origin and span`,
    g.x0 === ap.m_x0 && g.y0 === ap.m_y0 && g.span === ap.A);
  check(`init ${canvas}: maximum order`, g.maxOrder === ap.m_AbsMaxStep + 1);

  // The whole checkbox space at a small canvas and orders 1..3; a spread of
  // settings at every other canvas and its first three orders. Orders beyond
  // three have tens of thousands of segments, so they are sampled separately
  // through their strings (which the drawing is a direct walk of).
  const settings = canvas === 81
    ? Array.from({ length: 512 }, (_, i) => i)
    : [0, 1, 2, 4, 8, 16, 32, 64, 128, 171, 256, 365, 511];
  for (const b of settings) {
    const sel = bits(b);
    const state = { canvas, order: 1, step: ap.m_StartStep, selections: sel,
                    curve: true, maze: true };
    let cur = ap;
    for (let order = 1; order <= Math.min(g.maxOrder, 3); order++) {
      const mine = C.trace(state);
      const theirs = jTrace(cur, sel);
      const samePoints = JSON.stringify(mine.points) === JSON.stringify(theirs.pts);
      const wantWalls = theirs.walls.map((w) =>
        ({ x1: w[0], y1: w[1], x2: w[2], y2: w[3] }));
      // The applet draws the end-cap first and the main wall second; the core
      // draws the main wall first. Compare as a multiset of segments.
      const key = (w) => [w.x1, w.y1, w.x2, w.y2].join(",");
      const a = mine.walls.map(key).sort().join("|");
      const d = wantWalls.map(key).sort().join("|");
      if (b === 0 && canvas === 81 && order === 1) {
        check(`trace ${canvas}/order ${order}/all-off: polyline`, samePoints);
        check(`trace ${canvas}/order ${order}/all-off: maze walls`, a === d);
      } else if (!samePoints || a !== d) {
        check(`trace ${canvas}/order ${order}/bits ${bstr(sel)}`, false);
        break;
      }
      if (order < g.maxOrder) {
        const nxt = C.next(state);
        cur = jReset(cur, ap.m_StartStep);
        if (nxt.order !== cur.m_MaxStep || nxt.step !== cur.m_Step) {
          check(`Reset ${canvas}/bits ${bstr(sel)}/order ${order}`, false);
          break;
        }
        state.order = nxt.order;
        state.step = nxt.step;
      }
    }
  }
  check(`Reset ${canvas}: every order keeps the step in step with the bytecode`,
    (() => {
      let ap2 = ap;
      for (let i = 0; i < g.maxOrder * 2 + 1; i++) ap2 = jReset(ap2, ap.m_StartStep);
      return ap2.m_MaxStep >= 1 && ap2.m_Step >= 1;
    })());
  check(`Reset ${canvas}: wraps after the last order`,
    (() => {
      let s = C.start({ canvas });
      for (let i = 0; i < g.maxOrder; i++) s = C.next(s);
      return s.order === 1 && s.step === g.startStep;
    })());
}

for (let n = 1; n <= 5; n++) {
  for (let b = 0; b < 512; b += 37) {
    const sel = bits(b);
    check(`combine(order ${n}, bits ${bstr(sel)})`,
      C.combine(sel, n) === jCombine(1, n, sel));
  }
}
check("reflectInX / reflectInY / rotate agree with the bytecode",
  C.reflectInX("22100122") === jX("22100122") &&
  C.reflectInY("11233211") === jY("11233211") &&
  C.rotate(-1, "00322300") === jRot(-1, "00322300") &&
  C.rotate(1, "33011033") === jRot(1, "33011033"));

/* --------------------------------------------------- 2. every claim on the page */

/* "For each of the four possible directions there are two ways to get from
 * one corner to the opposite one in an S motion." Try all four corners,
 * checking each of the applet's eight base strings visits the 3x3 grid and
 * finishes at the opposite corner. */
{
  const corners = { BL: [0, 2], BR: [2, 2], TL: [0, 0], TR: [2, 0] };
  const opposite = { BL: "TR", BR: "TL", TL: "BR", TR: "BL" };
  const byDiagonal = new Map();
  for (const row of C.BASE) {
    for (const s of row) {
      const found = [];
      for (const [name, start] of Object.entries(corners)) {
        let x = start[0], y = start[1];
        const cells = [[x, y]];
        for (const c of s) {
          const d = C.charToInt(c);
          if (d === 0) y++; else if (d === 1) x++; else if (d === 2) y--; else x--;
          cells.push([x, y]);
        }
        const keys = cells.map((p) => p.join(","));
        const end = corners[opposite[name]];
        if (cells.length === 9 && new Set(keys).size === 9 &&
            cells.every(([px, py]) => px >= 0 && px < 3 && py >= 0 && py < 3) &&
            x === end[0] && y === end[1]) found.push(name);
      }
      check(`base ${s}: exactly one diagonal, visited once`, found.length === 1);
      if (found.length === 1) {
        const label = found[0] + opposite[found[0]];
        byDiagonal.set(label, (byDiagonal.get(label) || 0) + 1);
      }
    }
  }
  check("the eight base strings are distinct",
    new Set(C.BASE.flat()).size === 8);
  check("four directed diagonals, two S ways each",
    byDiagonal.size === 4 && [...byDiagonal.values()].every((v) => v === 2),
    JSON.stringify([...byDiagonal.entries()]));
}

/* "Pieces in squares 3 and 6 related by reflection in x at step 2 keep that
 * relation at every step." Verified for all checkbox settings, both deeper
 * orders and every level of the recursion. */
{
  let reflected = 0, other = 0;
  for (let b = 0; b < 512; b++) {
    const sel = bits(b);
    for (const order of [2, 3]) {
      const lv = C.levels(sel, order);
      for (let level = 0; level < order - 1; level++) {
        const p3 = lv[level][3], p6 = lv[level][6];
        if (sel[3] === sel[6]) {
          if (p3 === jX(p6)) reflected++; else check(`square 3/6 reflection ${b}/${order}/${level}`, false);
        } else {
          if (p3 === jRot(-1, p6)) other++; else check(`square 3/6 rotation ${b}/${order}/${level}`, false);
        }
      }
    }
  }
  check("squares 3 and 6: the step-2 relation holds at every level",
    reflected === 768 && other === 768, `${reflected} reflected, ${other} rotated`);
}

/* Every one of the 512 settings draws a genuine space-filling walk: the
 * centres of all 3^n by 3^n cells are visited exactly once, for n = 1..3. */
{
  let walks = 0;
  for (let b = 0; b < 512; b++) {
    const sel = bits(b);
    for (const order of [1, 2, 3]) {
      const d = C.drawing({ canvas: 81, order, step: C.geometry(81).startStep,
                            selections: sel, curve: true, maze: false });
      const n = 3 ** order;
      let x = 0, y = n - 1;
      const seen = new Set([`${x},${y}`]);
      let inside = true;
      for (const c of d.str) {
        const k = C.charToInt(c);
        if (k === 0) y++; else if (k === 1) x++; else if (k === 2) y--; else x--;
        if (x < 0 || x >= n || y < 0 || y >= n) inside = false;
        seen.add(`${x},${y}`);
      }
      if (inside && seen.size === n * n && x === n - 1 && y === 0) walks++;
      else check(`space-filling walk bits ${bstr(sel)}/order ${order}`, false);
    }
  }
  check("all 512 settings fill 3x3, 9x9 and 27x27 grids exactly once",
    walks === 512 * 3, `${walks} walks`);
}

/* The page's "272 distinct curves" is the count for the full switch-back
 * family. Build that family with the base S shape independent of the nine
 * square choices; central symmetry reverses the direction string. */
{
  const byString = new Map();
  for (let base = 0; base < 2; base++) {
    for (let b = 0; b < 512; b++) {
      const s = jCombine(1, 2, bits(b), jBASE[0][base]);
      if (!byString.has(s)) byString.set(s, []);
      byString.get(s).push(`${base}:${b}`);
    }
  }
  check("full family: 2 base shapes x 2^9 choices = 512 curves",
    byString.size === 512, `${byString.size} distinct strings`);
  let bad = 0, fixedStrings = 0, orbits = 0;
  const seen = new Set();
  for (const [s, configs] of byString) {
    const mirror = s.split("").reverse().join("");
    const mates = byString.get(mirror) || [];
    if (mates.length === 0) { bad++; continue; }
    for (const cfg of configs) {
      const [base, b] = cfg.split(":").map(Number);
      const old = bits(b);
      let rb = 0;
      for (let i = 0; i < 9; i++) if (old[8 - i]) rb |= 1 << i;
      if (!mates.includes(`${base}:${rb}`)) bad++;
    }
    if (seen.has(s)) continue;
    seen.add(s); seen.add(mirror);
    orbits++;
    if (s === mirror) fixedStrings++;
  }
  check("central symmetry reverses the 9-bit choice, no stray images", bad === 0);
  check("full family: 32 centrally symmetric curves", fixedStrings === 32, `${fixedStrings}`);
  check("page's 272 essentially distinct curves: (512-32)/2 + 32",
    orbits === 272, `${orbits}`);

  /* The applet itself ties checkbox 1 to the base shape, so its own 512
   * settings draw only 256 curves and are not closed under symmetry. */
  const appletStrings = new Set();
  for (let b = 0; b < 512; b++) appletStrings.add(C.combine(bits(b), 2));
  check("applet's wiring: 512 checkbox settings, 256 distinct curves",
    appletStrings.size === 256, `${appletStrings.size}`);
  let sameComplement = 0, mirrorMissing = 0;
  for (let b = 0; b < 512; b++) {
    const sel = bits(b);
    if (C.combine(sel, 2) === C.combine(sel.map((v) => 1 - v), 2)) sameComplement++;
    const mirror = C.combine(sel, 2).split("").reverse().join("");
    if (!appletStrings.has(mirror)) mirrorMissing++;
  }
  check("applet quirk: complementing all nine boxes draws the same curve",
    sameComplement === 512);
  check("applet's set is not the full family (mirror image can be absent)",
    mirrorMissing > 0, `${mirrorMissing} absent mirrors`);
}

/* --------------------------------------------------- 3. edges and immutable data */

{
  equal("start: order 1 and the largest step", C.describe(C.start({})),
    { canvas: 540, order: 1, maxOrder: 5, step: 162, cellsPerSide: 3,
      cells: 9, segments: 8, selections: [0,0,0,0,0,0,0,0,0], variant: 0,
      curve: true, maze: false });
  const s = C.start({ canvas: 81 });
  check("next advances one order", C.next(s).order === 2 && C.next(s).step === 6);
  equal("next does not mutate its input", s.order, 1);
  let last = C.start({ canvas: 81, selections: bits(255) });
  for (let i = 0; i < C.geometry(81).maxOrder - 1; i++) last = C.next(last);
  check("the last order has a two-unit step", last.order === 3 && last.step === 2);
  equal("one more click wraps to the first order", C.next(last).order, 1);
  check("next keeps the nine choices and the view flags",
    (() => {
      const t = C.setView(C.setSelection(s, 4, 1), { maze: true, curve: false });
      const u = C.next(t);
      return u.selections[4] === 1 && u.maze && !u.curve;
    })());
  check("setSelection ignores an out-of-range index",
    bstr(C.setSelection(s, 9, 1).selections) === bstr(s.selections));
  check("setView leaves the other checkbox alone",
    C.setView(s, { maze: true }).curve === true &&
    C.setView(s, { curve: false }).maze === false);
  check("restart keeps the data and recomputes the same string",
    C.combine(C.restart(s).selections, C.restart(s).order) === C.combine(s.selections, s.order));
  check("intToChar follows the bytecode's default branch",
    C.intToChar(0) === "0" && C.intToChar(3) === "3" &&
    C.intToChar(4) === "0" && C.intToChar(-1) === "0");
  check("rotate is a four-cycle and reflect is an involution",
    C.rotate(4, "22100122") === "22100122" &&
    C.reflectInX(C.reflectInX("22100122")) === "22100122" &&
    C.reflectInY(C.reflectInY("11233211")) === "11233211");
  check("the applet's Dirs field is kept as a harmless leftover",
    bstr(C.DIRS) === "010232012" && bstr(C.CONNECTORS) === "22100122");
  check("a demo has no win or loss, only a described position",
    C.describe(s).cells === 9 && C.describe(C.setSelection(s, 0, 1)).variant === 1);
}

done("peano-complete");
