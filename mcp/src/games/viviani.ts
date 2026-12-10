/*
 * run_game_logic actions and saved-position reader for Viviani.
 *
 * Each action calls the game's real core (viviani/ in the site), copied into
 * src/generated/cores/ at build time. See _shared.ts for the shape.
 *
 * Viviani's theorem: while P is inside (or on) the fixed equilateral
 * triangle ABC, its perpendicular distances to BC, CA and AB add up to the
 * altitude. Outside, the signed distances still add up to the altitude, but
 * the ordinary unsigned lengths add up to more. The shifted-copy proof
 * rewrites the altitude as C'Q + PPc = PL + PPc = PbL + PPb + PPc
 * = PPa + PPb + PPc, using the equal pair PbL = PPa.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

/*
 * Cast through a record of the one entry this module needs: the generated
 * cores index is written by the build, and this keeps the module compiling
 * before and after that entry is added, while still reading the real core
 * verbatim through cores["viviani"].
 */
const core = (): any => {
  const entry = (cores as unknown as Record<string, { VivianiCore: any }>)["viviani"];
  if (!entry?.VivianiCore) {
    throw new Error('the viviani core is not available in the generated cores; add "viviani/viviani-core.js" to the build');
  }
  return entry.VivianiCore;
};

const TOL = 1e-6;

type Point = { x: number; y: number };

/** Place P with a real core move, exactly as dragging it on the page does. */
function stateAt(C: any, x: number, y: number): any {
  const moved = C.move(C.start(), { type: "point", name: "P", point: { x, y } });
  if (!moved) throw new Error(`point P (${x}, ${y}) is not a finite board point`);
  return moved;
}

/** The construction at a state, with its residuals; degenerate input is an error here. */
function computeAt(C: any, state: any): { g: any; r: any } {
  const g = C.compute(state);
  if (!g || g.degenerate) {
    throw new Error(`the Viviani construction is degenerate for P (${state?.P?.x}, ${state?.P?.y})`);
  }
  const r = C.residuals(state, g);
  if (!r) throw new Error("the Viviani core gave no residuals for this position");
  return { g, r };
}

const distancesOf = (g: any) => ({ toBC: g.distances.a, toCA: g.distances.b, toAB: g.distances.c });
const signedOf = (g: any) => ({ toBC: g.signed.a, toCA: g.signed.b, toAB: g.signed.c });

/** Read the action arguments x and y (board coordinates) and build the state there. */
function stateFromArgs(C: any, args: Json): any {
  const x = num(args, "x");
  const y = num(args, "y");
  return stateAt(C, x, y);
}

export function actions(): GameActions {
  return {
    distance_sum: {
      describe:
        "Place P at board coordinates x, y and give its perpendicular distances to BC, CA and AB. Inside the triangle the unsigned distances sum to the altitude; outside, the signed distances still sum to the altitude.",
      args: '{ "x": 360, "y": 185 }',
      run: (args) => {
        const C = core();
        const state = stateFromArgs(C, args);
        const { g } = computeAt(C, state);
        return {
          point: state.P as Point,
          inside: g.inside,
          distances: distancesOf(g),
          signedDistances: signedOf(g),
          sum: g.sum,
          signedSum: g.signedSum,
          altitude: g.altitude,
          side: g.side,
          excessOverAltitude: g.sum - g.altitude,
          sumEqualsAltitude: Math.abs(g.sum - g.altitude) < TOL,
          signedSumEqualsAltitude: Math.abs(g.signedSum - g.altitude) < TOL,
          note: g.inside
            ? "P is inside (or on) the triangle, so the three distances add up to exactly the altitude."
            : "P is outside the triangle: a crossed side contributes a negative signed distance, the unsigned sum passes the altitude, and the signed sum is still the altitude.",
        };
      },
    },
    shifted_proof: {
      describe:
        "Place P at board coordinates x, y and build the shifted-copy proof: C'Q + PPc = PL + PPc = PbL + PPb + PPc = PPa + PPb + PPc. It also checks the hint's equal pair PbL = PPa.",
      args: '{ "x": 360, "y": 185 }',
      run: (args) => {
        const C = core();
        const state = stateFromArgs(C, args);
        const { g, r } = computeAt(C, state);
        const L = g.lengths;
        return {
          point: state.P as Point,
          inside: g.inside,
          altitude: g.altitude,
          lengths: {
            CpQ: L.CpQ,
            PL: L.PL,
            PbL: L.PbL,
            PPa: L.Pa,
            PPb: L.Pb,
            PPc: L.Pc,
          },
          chain: {
            CpQPlusPPc: L.CpQ + L.Pc,
            PLPlusPPc: L.PL + L.Pc,
            PbLPlusPPbPlusPPc: L.PbL + L.Pb + L.Pc,
            PPaPlusPPbPlusPPc: L.Pa + L.Pb + L.Pc,
          },
          equalPair: {
            PbL: L.PbL,
            PPa: L.Pa,
            difference: Math.abs(L.PbL - L.Pa),
          },
          equalPairHolds: r.pblMinusPa < TOL,
          CpQEqualsPL: r.cpqMinusPl < TOL,
          proofChainHolds: r.chainInside < TOL,
          errors: {
            equalPair: r.pblMinusPa,
            CpQMinusPL: r.cpqMinusPl,
            chainInside: r.chainInside,
          },
          note: g.inside
            ? "While P is inside, every link of the chain is the altitude, and PbL = PPa is the pair the hint makes thick."
            : "Outside, PbL = PPa and C'Q = PL still hold as lengths, but the signed pieces no longer line up in order, so the inside proof chain can fail.",
        };
      },
    },
  };
}

/** The point P saved by the page, as plain finite board coordinates. */
function savedPoint(state: Json): Point {
  const raw = state.P;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error('saved viviani position must contain point P as { "x": ..., "y": ... }');
  }
  const p = raw as Json;
  const x = Number(p.x);
  const y = Number(p.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(
      `saved viviani position has a missing or non-finite P (got x=${JSON.stringify(p.x)}, y=${JSON.stringify(p.y)})`,
    );
  }
  return { x, y };
}

/**
 * What the core says about the point P saved by the page: its three
 * distances, whether they make the altitude, and the shifted-copy lengths.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported viviani stateVersion ${stateVersion}; this reader handles version 1`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved viviani position must be an object containing point P");
  }
  const C = core();
  const P = savedPoint(state);
  const defaults = C.start({ P });
  const flag = (key: string): boolean =>
    typeof state[key] === "boolean" ? (state[key] as boolean) : defaults[key];
  const moves = Math.max(0, Math.trunc(num(state, "moves", 0)));
  const here = {
    ...C.start({
      P,
      showNames: flag("showNames"),
      showStatement: flag("showStatement"),
      showHint: flag("showHint"),
    }),
    moves,
    explored: state.explored === true,
  };
  const { g, r } = computeAt(C, here);
  return {
    P: here.P as Point,
    inside: g.inside,
    distances: distancesOf(g),
    signedDistances: signedOf(g),
    sum: g.sum,
    signedSum: g.signedSum,
    altitude: g.altitude,
    side: g.side,
    excessOverAltitude: g.sum - g.altitude,
    sumEqualsAltitude: Math.abs(g.sum - g.altitude) < TOL,
    signedSumEqualsAltitude: Math.abs(g.signedSum - g.altitude) < TOL,
    feet: { toBC: g.feet.a, toCA: g.feet.b, toAB: g.feet.c },
    proofLengths: {
      CpQ: g.lengths.CpQ,
      PL: g.lengths.PL,
      PbL: g.lengths.PbL,
      PPa: g.lengths.Pa,
      PPb: g.lengths.Pb,
      PPc: g.lengths.Pc,
    },
    equalPairHolds: r.pblMinusPa < TOL,
    showNames: here.showNames,
    showStatement: here.showStatement,
    showHint: here.showHint,
    moves: here.moves,
    explored: here.explored,
    finished: C.result(here) !== null,
    note: g.inside
      ? "P is inside (or on) the triangle, so its distances to the three sides add up to exactly the altitude."
      : "P is outside the triangle, so the unsigned distances add up to more than the altitude; the signed distances still add up to the altitude.",
  };
}
