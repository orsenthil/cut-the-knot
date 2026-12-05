/*
 * run_game_logic actions and saved-position reader for Six Concyclic Points.
 * Real core: six-concyclic-points/six-concyclic-points-core.js (copied into
 * src/generated at build time). Circles, crossings and the big circle all come
 * from SixConcyclicPointsCore; this file validates input and measures what the
 * core returns. Saved derived fields (status, points, common, offBoard) are
 * ignored and recomputed. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Name = "A" | "B" | "C" | "P" | "Ap" | "Bp" | "Cp";
type S = Record<Name, Pt> & { t: number[]; showNames: boolean; moves: number; explored: boolean };
type Circle = { x: number; y: number; r: number };
type Computed = {
  circles: (Circle | null)[]; crossings: (Pt[] | null)[]; status: string[]; common: Circle | null;
  points: (Pt & { name: string })[]; error: number | null; offBoard: number;
};
type Core = {
  VIEW: { width: number; height: number }; EDGE: number; FLAT: number;
  CORNERS: Name[]; CEVIAN: Name[]; NAMES: Name[];
  CIRCLES: { name: string; cevians: number[]; side: number[]; points: string }[];
  start(o?: Json): S; compute(s: S): Computed; withPoint(s: S, name: string, q: Pt): S;
  result(s: S): string | null; dist(p: Pt, q: Pt): number; along(a: Pt, p: Pt, t: number): Pt;
  circumcircle(a: Pt, b: Pt, c: Pt): Circle | null;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SixConcyclicPointsCore: Core }>)["six-concyclic-points"].SixConcyclicPointsCore;

const TITLE: Record<Name, string> = { A: "A", B: "B", C: "C", P: "P", Ap: "A'", Bp: "B'", Cp: "C'" };
/* A dragged cevian point within sqrt(0.1) of P is left where it was put. */
const SLACK = 0.5;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const circ = (o: Circle | null) => (o ? { centre: pt(o), radius: r6(o.r) } : null);
const doubledArea = (a: Pt, b: Pt, c: Pt): number => Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
const dotFrom = (v: Pt, p: Pt, q: Pt): number => (p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y);

function point(v: unknown, label: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || !Number.isFinite(v.x) || typeof v.y !== "number" || !Number.isFinite(v.y)) {
    throw new Error(`${label} must be {x, y} with finite numbers`);
  }
  return { x: v.x, y: v.y };
}
function onPage(C: Core, p: Pt, label: string, slack = 1e-6): Pt {
  const lo = C.EDGE - slack;
  if (p.x < lo || p.y < lo || p.x > C.VIEW.width - C.EDGE + slack || p.y > C.VIEW.height - C.EDGE + slack) {
    throw new Error(`${label} is outside the part of the board a dot can reach (x ${C.EDGE}..${C.VIEW.width - C.EDGE}, y ${C.EDGE}..${C.VIEW.height - C.EDGE})`);
  }
  return p;
}
function fractions(v: unknown, label: string, lo: number, hi: number): number[] {
  if (!Array.isArray(v) || v.length !== 3) throw new Error(`${label} must be three numbers`);
  return [0, 1, 2].map((i) => {
    const x: unknown = v[i];
    if (typeof x !== "number" || !Number.isFinite(x) || x < lo || x > hi) throw new Error(`${label}[${i}] must be a number in ${lo}..${hi}`);
    return x;
  });
}

/** The opening picture with any of A, B, C, P and the three fractions replaced. */
function build(C: Core, a: Json): S {
  const s = C.start();
  for (const k of [...C.CORNERS, "P" as Name]) {
    if (a[k] !== undefined) s[k] = onPage(C, point(a[k], `argument "${k}"`), `argument "${k}"`);
  }
  if (a.t !== undefined) s.t = fractions(a.t, 'argument "t"', -100, 100);
  C.CEVIAN.forEach((n, i) => {
    s[n] = onPage(C, C.along(s[C.CORNERS[i]], s.P, s.t[i]), `${TITLE[n]} (from t[${i}])`);
  });
  s.t = s.t.map((x) => Math.max(0, Math.min(1, x)));
  return s;
}

/**
 * Do the crossing points that exist lie on one circle? The circle is fixed by
 * the three of them that make the largest triangle, and the rest are measured.
 */
function fit(C: Core, points: Pt[]) {
  if (points.length < 4) return null;
  let best: Pt[] | null = null, area = 0;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) for (let k = j + 1; k < points.length; k++) {
    const a = doubledArea(points[i], points[j], points[k]);
    if (a > area) { area = a; best = [points[i], points[j], points[k]]; }
  }
  const o = best ? C.circumcircle(best[0], best[1], best[2]) : null;
  if (!o) return { circle: null, worstDistanceFromIt: null, confirmed: false };
  const worst = Math.max(...points.map((p) => Math.abs(C.dist(p, o) - o.r)));
  return { circle: circ(o), worstDistanceFromIt: r6(worst), confirmed: worst <= 1e-6 * Math.max(1, o.r) };
}

function report(C: Core, s: S) {
  const d = C.compute(s);
  const flatTriangle = doubledArea(s.A, s.B, s.C) < 1e-6;
  const smallCircles = C.CIRCLES.map((c, i) => {
    const through = `P, ${c.cevians.map((k) => TITLE[C.CEVIAN[k]]).join(", ")}`;
    const line = c.side.map((k) => C.CORNERS[k]).sort().join("");
    const state = d.status[i];
    const means = state === "ok" ? `crosses line ${line} in ${c.points}1 and ${c.points}2`
      : state === "miss" ? `does not reach line ${line}`
      : state === "flat" ? `not drawn: ${through} are in a line, on top of each other, or nearly so (twice their triangle's area is under ${C.FLAT} square unit)`
      : `drawn, but its two corners are within one unit of each other across and down, so the page takes no line ${line}`;
    return { through, sideLine: line, circle: circ(d.circles[i]), status: state, means };
  });
  const found = fit(C, d.points);
  let verdict: string;
  if (flatTriangle) {
    verdict = "The corners A, B, C are in one straight line (or coincide), so the side lines are not three different lines. A circle meets a line at most twice, so crossing points spread along that one line cannot all share a circle; the theorem needs a real triangle.";
  } else if (d.common) {
    verdict = (d.error ?? 0) > 0.5
      ? "All six points exist, but the circles are so large and flat that the page's dashed circle is numerically inaccurate and misses a point."
      : `All six crossing points exist and lie on one circle, the dashed one.${d.offBoard ? ` ${d.offBoard} of them are off the board.` : ""}`;
  } else if (d.points.length === 6) {
    verdict = "All six crossing points exist, but the three the page uses to draw the big circle (the first on each side line) are too close to a line or to each other, so it draws none. See fittedCircle for a circle through the points measured another way.";
  } else if (d.points.length === 4) {
    verdict = `Only four crossing points are found, so the page draws no big circle.${found?.confirmed ? " The four that are there still lie on one circle (fittedCircle)." : " fittedCircle could not confirm numerically that they share a circle."}`;
  } else {
    verdict = `Only ${d.points.length} crossing points are found, so there is no big circle to draw.`;
  }
  return {
    triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) }, P: pt(s.P),
    cevianPoints: { A_prime: pt(s.Ap), B_prime: pt(s.Bp), C_prime: pt(s.Cp) },
    rememberedFractionsFromCornerToP: s.t.map(r6),
    smallCircles,
    crossingPoints: d.points.map((p) => ({ name: p.name, ...pt(p), onBoard: p.x >= 0 && p.x <= C.VIEW.width && p.y >= 0 && p.y <= C.VIEW.height })),
    dashedCircle: circ(d.common), dashedCircleWorstError: d.error === null ? null : r6(d.error),
    offBoard: d.offBoard, fittedCircle: found, verdict,
  };
}

/** For each corner: its signed power along the line to P and along both sides. */
function powers(C: Core, s: S) {
  const d = C.compute(s);
  return C.CORNERS.map((name, v) => {
    const V = s[name];
    const sides = C.CIRCLES.map((c, i) => ({ c, i })).filter(({ c }) => c.cevians.includes(v)).map(({ c, i }) => {
      const x = d.crossings[i];
      return {
        sideLine: c.side.map((k) => C.CORNERS[k]).sort().join(""), points: `${c.points}1, ${c.points}2`,
        product: x ? r6(dotFrom(V, x[0], x[1])) : null, circleStatus: d.status[i],
      };
    });
    return { corner: name, alongLineToP: { segments: `${name}P times ${name}${name}'`, product: r6(dotFrom(V, s.P, s[C.CEVIAN[v]])) }, alongSides: sides };
  });
}

export function actions(): GameActions {
  const pictureText = "Give any of A, B, C, P as {x,y} on the 500x418 board (y grows downwards) and t = three fractions placing A', B', C' from the corner (0) towards P (1); values outside 0..1 slide past an end if the dot stays on the board. Anything omitted is the opening picture's.";
  return {
    picture: {
      describe: `Build a drawing and report the three small circles through P, where each crosses its side line (extended), the dashed big circle, and a measured check of whether the crossing points share a circle. ${pictureText}`,
      args: '{"P":{"x":230,"y":250},"t":[0.2,0.5,0.6]}',
      run: (args) => report(core(), build(core(), args)),
    },
    drag: {
      describe: `Play drags on the page from its opening picture: moves is a list of {point, x, y} with point one of A, B, C, P, Ap, Bp, Cp. Corners and P are kept on the board; Ap, Bp, Cp slide along the line from P to their corner, and the fraction they remember is cut to 0..1. Up to 50 moves.`,
      args: '{"moves":[{"point":"P","x":250,"y":100}]}',
      run: (args) => {
        const C = core(), moves = args.moves;
        if (!Array.isArray(moves) || moves.length < 1 || moves.length > 50) throw new Error('"moves" must be a list of 1..50 drags');
        let s = C.start();
        for (let i = 0; i < moves.length; i++) {
          const m: unknown = moves[i];
          if (!isPlain(m) || !C.NAMES.includes(m.point as Name)) throw new Error(`moves[${i}].point must be one of ${C.NAMES.join(", ")}`);
          s = C.withPoint(s, m.point as string, point(m, `moves[${i}]`));
        }
        return { moves: s.moves, ...report(C, s) };
      },
    },
    corner_powers: {
      describe: `The step behind the theorem, measured: for each corner V, the signed product along its line to P (VP times VV') and the products VX1 times VX2 along the two side lines through V. A side whose circle does not cross gives null. ${pictureText}`,
      args: "{}",
      run: (args) => {
        const C = core(), s = build(C, args);
        return {
          corners: powers(C, s),
          note: "These are signed products (dot products along one line). Where a small circle exists and crosses its side line, that side's product equals the product along the corner's line to P, because both measure the corner's power in that circle.",
        };
      },
    },
  };
}

/** The page's saved position, refused if the page could not have made it. */
function readSaved(C: Core, state: Json): S {
  if (!isPlain(state)) throw new Error("saved Six Concyclic Points position must be an object");
  const t = fractions(state.t, "saved t", 0, 1);
  for (const k of ["showNames", "explored"]) {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
  }
  const moves = state.moves;
  if (typeof moves !== "number" || !Number.isInteger(moves) || moves < 0) throw new Error("saved moves must be a whole number, 0 or more");
  if (state.explored !== moves > 0) throw new Error("saved explored does not match the number of moves");
  const s = { t, showNames: state.showNames as boolean, explored: state.explored as boolean, moves } as S;
  for (const k of C.NAMES) {
    const cevian = C.CEVIAN.includes(k);
    s[k] = onPage(C, point(state[k], `saved ${k}`), `saved ${k}`, cevian ? SLACK : 1e-6);
  }
  C.CEVIAN.forEach((n, i) => {
    const A = s[C.CORNERS[i]], q = s[n], len = C.dist(A, s.P);
    if (len === 0) {
      if (C.dist(q, s.P) > SLACK) throw new Error(`saved ${n} must be at P when its corner is on P`);
      return;
    }
    // P a rounding error away from the corner: the line has no meaningful
    // direction, and a slid dot may be anywhere on the board.
    if (len < 1e-6) return;
    const along = dotFrom(A, s.P, q) / (len * len);
    if (doubledArea(A, s.P, q) / len > SLACK) throw new Error(`saved ${n} is not on the line through P and ${C.CORNERS[i]}`);
    if (Math.abs(Math.max(0, Math.min(1, along)) - t[i]) * len > SLACK) throw new Error(`saved t[${i}] does not match where ${n} is`);
  });
  if (moves === 0) {
    const o = C.start();
    if (s.showNames || C.NAMES.some((k) => C.dist(s[k], o[k]) > 1e-6) || t.some((x, i) => Math.abs(x - o.t[i]) > 1e-9)) {
      throw new Error("saved position has no moves but is not the opening picture");
    }
  }
  return s;
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Six Concyclic Points state version ${stateVersion}`);
  const C = core(), s = readSaved(C, state);
  return {
    stateVersion, moves: s.moves, showNames: s.showNames, explored: s.explored, result: C.result(s),
    ...report(C, s), cornerPowers: powers(C, s),
    note: "A picture to explore, with no win or loss. Side lines are the whole lines BC, CA, AB, so crossings may lie on an extension. Not every P gives six points: a small circle can miss its line, or not exist when three of its defining points are in a line. Let the learner drag and compare the corner products before explaining why the circle appears.",
  };
}
