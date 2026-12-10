/*
 * run_game_logic actions and saved-position reader for Viviani in an
 * isosceles triangle.
 *
 * ABC is isosceles with AB = AC and P is on the base BC. S and T are the
 * feet from P to AB and AC, and T' is the foot from B to AC. As P slides,
 * PS and PT trade places but PS + PT stays equal to the altitude BT':
 * the area split AB*PS/2 + AC*PT/2 = AC*BT'/2 becomes that equality once
 * the equal sides AB = AC cancel. The hint construction also gives
 * PS = BS' and PT = S'T'. Every number below comes from the game's real
 * core, copied into src/generated/cores/ at build time. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["viviani-isosceles"].VivianiIsoscelesCore;

type Point = { x: number; y: number };
type Diagram = { A: Point; B: Point; C: Point; P: Point };

const round = (v: number): number => Math.round(v * 1e4) / 1e4;
const roundOrNull = (v: number | null): number | null => (v === null ? null : round(v));
const xy = (p: Point | null) => (p === null ? null : { x: round(p.x), y: round(p.y) });

function finiteCoord(v: unknown): number {
  if (v === null || v === undefined || typeof v === "boolean" || v === "") return NaN;
  return Number(v);
}

/** Accept [x, y] or { x, y }; the page saves objects, JSON args may be either. */
function readPoint(value: unknown, label: string): Point {
  let x: number, y: number;
  if (Array.isArray(value) && value.length === 2) {
    x = finiteCoord(value[0]); y = finiteCoord(value[1]);
  } else if (value && typeof value === "object") {
    const o = value as Json;
    x = finiteCoord(o.x); y = finiteCoord(o.y);
  } else {
    throw new Error(`"${label}" must be a point [x, y] or {x, y}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" must have finite x and y`);
  }
  return { x, y };
}

/** A diagram from args, falling back to the core's starting diagram. */
function readDiagram(args: Json): Diagram {
  const home = core().start();
  return {
    A: args.A === undefined ? home.A : readPoint(args.A, "A"),
    B: args.B === undefined ? home.B : readPoint(args.B, "B"),
    C: args.C === undefined ? home.C : readPoint(args.C, "C"),
    P: args.P === undefined ? home.P : readPoint(args.P, "P"),
  };
}

/** The lengths, angles-free facts and claim checks for one diagram. */
function reading(state: Diagram) {
  const C = core();
  const rebuilt = C.start({ points: state });
  const m = C.measurements(rebuilt);
  const claims = C.claims(rebuilt);
  const sumEqualsAltitude = claims.sumEqualsAltitude;
  const note = m.degenerate
    ? "A, B and C do not make a triangle, so none of the claims is made."
    : sumEqualsAltitude
      ? "PS + PT equals BT', the altitude from B to AC, wherever P sits on the base."
      : !m.isosceles
        ? "AB is not AC, so PS + PT need not stay fixed as P moves."
        : !m.onBase
          ? "P is not on the base segment BC, so the unsigned distances need not add to BT'."
          : "The measured sum does not equal BT' at this position.";
  return {
    sides: { AB: round(m.sides.AB), AC: round(m.sides.AC), BC: round(m.sides.BC) },
    isosceles: m.isosceles,
    onBase: m.onBase,
    degenerate: m.degenerate,
    baseParam: m.baseParam === null ? null : round(m.baseParam),
    PS: round(m.lengths.PS),
    PT: round(m.lengths.PT),
    sum: round(m.lengths.PS + m.lengths.PT),
    altitudeBTp: round(m.lengths.BTp),
    difference: round(m.lengths.PS + m.lengths.PT - m.lengths.BTp),
    feet: { S: xy(m.S), T: xy(m.T), Tp: xy(m.Tp) },
    hint: {
      Ap: xy(m.Ap),
      Sp: xy(m.Sp),
      BSprime: roundOrNull(m.lengths.BSprime),
      SpTp: roundOrNull(m.lengths.SpTp),
    },
    areas: {
      ABC: round(m.areas.ABC),
      ABP: round(m.areas.ABP),
      ACP: round(m.areas.ACP),
    },
    claims,
    allClaimsHold: Object.values(claims).every(Boolean),
    sumEqualsAltitude,
    note,
  };
}

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "For triangle ABC and point P (each a point [x, y] or {x, y}, defaulting to the starting diagram), report the sides, the perpendicular distances PS and PT, their sum, the altitude BT' from B to AC, the feet S, T and T', the hint points A' and S', the areas of ABC, ABP and ACP, and whether every claim the page makes holds.",
      args: '{ "A": {"x":204,"y":42}, "B": {"x":342,"y":258}, "C": {"x":66,"y":258}, "P": {"x":273,"y":258} }',
      run: (args) => {
        const diagram = readDiagram(args);
        return {
          A: xy(diagram.A), B: xy(diagram.B), C: xy(diagram.C), P: xy(diagram.P),
          ...reading(diagram),
        };
      },
    },
    slide_p: {
      describe:
        "Slide P along the base BC of triangle ABC (t from 0 at B to 1 at C, sampled at 0, 0.25, 0.5, 0.75 and 1) and report PS, PT and PS + PT at each sample: when AB = AC the two distances trade places but their sum stays equal to the altitude BT', and when they are unequal the sum changes.",
      args: '{ "A": [200, 42], "B": [338, 258], "C": [62, 258] }',
      run: (args) => {
        const C = core();
        const { A, B, C: Cc } = readDiagram(args);
        const base = C.start({ points: { A, B, C: Cc, P: B } });
        const samples = [0, 0.25, 0.5, 0.75, 1].map((t) => {
          const moved = C.withPoint(base, "P", {
            x: B.x + t * (Cc.x - B.x),
            y: B.y + t * (Cc.y - B.y),
          });
          const m = C.measurements(moved);
          return {
            t,
            P: xy(moved.P),
            PS: round(m.lengths.PS),
            PT: round(m.lengths.PT),
            sum: round(m.lengths.PS + m.lengths.PT),
          };
        });
        const m0 = C.measurements(base);
        const spread = Math.max(...samples.map((s) => s.sum)) - Math.min(...samples.map((s) => s.sum));
        const sumConstant = spread <= 1e-6 * Math.max(1, m0.scale);
        return {
          A: xy(A), B: xy(B), C: xy(Cc),
          isosceles: m0.isosceles,
          degenerate: m0.degenerate,
          altitudeBTp: round(m0.lengths.BTp),
          samples,
          sumSpread: round(spread),
          sumConstant,
          note: m0.degenerate
            ? "A, B and C do not make a triangle."
            : m0.isosceles
              ? `PS grows as PT shrinks (or the reverse), but PS + PT stays at BT' = ${round(m0.lengths.BTp)} all along BC.`
              : "Without AB = AC, PS + PT really does change as P moves, so the Viviani equality no longer holds.",
        };
      },
    },
  };
}

/** What the core says about a saved diagram, rebuilt with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Viviani in an Isosceles Triangle state version ${stateVersion}`);
  }
  const C = core();
  for (const label of ["A", "B", "C", "P"]) {
    if (state[label] === undefined) {
      throw new Error(`saved position is missing "${label}"`);
    }
  }
  const diagram: Diagram = {
    A: readPoint(state.A, "A"),
    B: readPoint(state.B, "B"),
    C: readPoint(state.C, "C"),
    P: readPoint(state.P, "P"),
  };
  // Rebuild through the core, as the page's own state is plain {A, B, C, P}.
  const rebuilt = C.start({ points: diagram });
  return {
    stateVersion,
    A: xy(rebuilt.A), B: xy(rebuilt.B), C: xy(rebuilt.C), P: xy(rebuilt.P),
    ...reading(rebuilt),
  };
}
