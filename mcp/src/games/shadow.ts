/*
 * Shadow (Balls and Shadows Illusion): four balls are painted at fixed heights
 * while a 0..50 slider moves only their shadows; a perspective floor with row
 * ratio Q (a two-step Newton approximation to t^8-10t+9) makes a growing
 * ball-shadow gap read as height. All answers use the page's real core
 * (shadow/shadow-core.js); see _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Board = { move: number; width: number; height: number };
type Picture = { ratio: number; ballStep: number; rowStep: number; vanishing: { x: number; y: number };
  rows: { row: number; y: number; nextY: number; nearSpan: number; farSpan: number }[];
  balls: { base: number; shadowBase: number; separation: number }[] };
interface ShadowCore {
  MIN_MOVE: number; MAX_MOVE: number; GROUND_MOVE: number; WIDTH: number; HEIGHT: number; BALLS: number;
  solve(x: number): number; f(t: number, x: number): number; fp(t: number, x: number): number;
  start(o?: { move?: number }): Board & { visited: number[] };
  picture(s: Board): Picture; result(s: { visited: number[] }): string | null;
}
const core = (): ShadowCore => cores["shadow"].ShadowCore as unknown as ShadowCore;
const pictureAt = (m: number): Picture => { const C = core(); return C.picture(C.start({ move: m })); };
const intIn = (v: unknown, label: string, lo: number, hi: number): number => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi)
    throw new Error(`saved "${label}" must be an integer in ${lo}..${hi}, got ${JSON.stringify(v)}`);
  return v;
};

export function actions(): GameActions {
  return {
    floor: {
      describe: "The perspective floor: the shrink ratio Q, the row step d*Q^5, the vanishing point where the guide lines meet, and the nine rows' y-positions and spans.",
      args: '{ "width": 400, "height": 300 }',
      run: (args) => {
        const C = core(), w = Math.trunc(num(args, "width", C.WIDTH)), h = Math.trunc(num(args, "height", C.HEIGHT));
        if (w < 100 || h < 100) throw new Error('"width" and "height" must each be at least 100');
        const p = C.picture({ move: 0, width: w, height: h });
        return { ratioQ: p.ratio, ballWidthD: p.ballStep, rowStep: p.rowStep, vanishingPoint: p.vanishing,
          rows: p.rows.map((r) => ({ row: r.row, y: r.y, nextY: r.nextY, height: r.y - r.nextY, nearSpan: r.nearSpan, farSpan: r.farSpan })),
          note: "Each row is Q times the one in front; the slanted guide lines meet at the vanishing point." };
      },
    },
    gaps: {
      describe: "The four ball-shadow gaps (separations in board units) at a Move in 0..50, driven by the lift 1 - Move/30.",
      args: '{ "move": 30 }',
      run: (args) => {
        const move = num(args, "move");
        if (!Number.isInteger(move) || move < 0 || move > 50) throw new Error(`"move" must be an integer in 0..50, got ${move}`);
        const p = pictureAt(move), C = core();
        return { move, lift: 1 - move / C.GROUND_MOVE, gaps: p.balls.map((b) => b.separation),
          bases: p.balls.map((b) => b.base), shadowBases: p.balls.map((b) => b.shadowBase),
          note: move === 0 ? "At 0 every ball sits on its shadow: all four gaps equal d/2+6."
            : move === C.GROUND_MOVE ? "At 30 the lift is 0 and all four shadows share one horizontal line."
            : move > C.GROUND_MOVE ? "Past 30 the lift is negative: higher shadows sink below that line and their gaps grow."
            : "Between 0 and 30 the gaps grow with the slider, so the higher balls look higher." };
      },
    },
    ratio: {
      describe: "The Q Newton approximation: solve f(t)=t^8-x*t+x-1 (x=10 on the page) from t=1/2, stopping when a step is <0.1 without taking it. Q~0.9029 is NOT the exact root 1; f(Q)~0.41.",
      args: '{ "x": 10 }',
      run: (args) => {
        const C = core(), x = num(args, "x", 10), Q = C.solve(x);
        return { x, Q, fQ: C.f(Q, x), fpQ: C.fp(Q, x), fAtRoot: C.f(1, x), exactRoot: 1,
          note: "f(Q) is not 0, so Q is only a two-step approximation; t=1 is the exact root. Stopping early leaves Q<1, making the floor rows shrink." };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Shadow state version ${stateVersion}`);
  const C = core(), move = intIn(state.move, "move", C.MIN_MOVE, C.MAX_MOVE);
  if (!Array.isArray(state.visited) || !Array.isArray(state.gaps) || state.gaps.length !== C.BALLS)
    throw new Error(`saved state needs a "visited" array and "gaps" of ${C.BALLS} numbers`);
  const visited = (state.visited as unknown[]).map((v, i) => intIn(v, `visited[${i}]`, C.MIN_MOVE, C.MAX_MOVE));
  const gaps = (state.gaps as unknown[]).map((g, i) => intIn(g, `gaps[${i}]`, -10000, 10000));
  if (visited.indexOf(move) < 0) throw new Error('saved "visited" does not include the saved "move"');
  const expectedGaps = pictureAt(move).balls.map((b) => b.separation), lift = 1 - move / C.GROUND_MOVE;
  const finished = C.result({ visited }) === "done";
  const scene = move === 0 ? "every ball sits exactly on its shadow"
    : move === C.GROUND_MOVE ? "all four shadows share one horizontal line and the balls look suspended"
    : move > C.GROUND_MOVE ? "the higher shadows have sunk past that line and their gaps keep growing"
    : "the gaps grow with the slider, so the higher balls look higher";
  return { stateVersion, move, visited, gaps, lift, expectedGaps,
    gapsAgree: gaps.every((g, i) => g === expectedGaps[i]), finished,
    endsAndMiddleSeen: { start: visited.indexOf(C.MIN_MOVE) >= 0, middle: visited.indexOf(C.GROUND_MOVE) >= 0, end: visited.indexOf(C.MAX_MOVE) >= 0 },
    note: `Move ${move} of 50 (lift ${lift.toFixed(3)}): ${scene}; the ball-shadow gap makes the unmoving balls look suspended. ` +
      (finished ? "Both ends and the middle (30) have been seen, so the exploration is complete."
        : `Visited ${JSON.stringify(visited)}; it is complete once 0, 30 and 50 have all been tried.`) };
}
