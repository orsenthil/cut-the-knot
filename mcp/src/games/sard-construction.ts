/*
 * run_game_logic actions and saved-position reader for the SaRD Construction.
 *
 * The real core is sard-construction/sard-construction-core.js (global
 * SardConstructionCore), copied into src/generated/cores/ at build time.
 * Through C goes the parallel to AB; N copies of AB are laid off on it from C,
 * away from A's side of BC, ending at Q. The line AQ crosses BC at M, and
 * BM = BC / (N + 1): N copies give N + 1 parts. B and C are always level, and
 * the points are whole board units. A level with BC, or B on C, gives no
 * single crossing point.
 *
 * The page's own status line states the fraction, so position() does too; what
 * it leaves to the learner is why. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { A: Pt; B: Pt; C: Pt; n: number; names: boolean; hint: boolean };
type Drawing = {
  A: Pt; B: Pt; C: Pt; n: number; chain: Pt[]; Q: Pt; M: Pt | null; marks: Pt[]; cuts: Pt[];
  problem: "no-segment" | "level" | null; parts: number; offBoard: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; MIN_N: number; MAX_N: number; DEFAULT_N: number;
  START: { A: Pt; B: Pt; C: Pt };
  start(options?: Json): State;
  construct(state: State): Drawing;
  intersect(p: Pt, q: Pt, r: Pt, s: Pt): Pt | null;
  onBoard(p: Pt): boolean;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORE_GLOBALS line is in. */
const core = (): Core =>
  (cores as unknown as Record<string, { SardConstructionCore: Core }>)["sard-construction"]
    .SardConstructionCore;

const MIN_RATIO = 0.05;
const MAX_RATIO = 20;

const r6 = (v: number): number => {
  const n = Math.round(v * 1e6) / 1e6;
  return n === 0 ? 0 : n;
};
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const given = (v: unknown): boolean => v !== undefined && v !== null;

function object(args: Json): Json {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  return args;
}

/** A point the page can hold: whole board units, inside the margin. */
function boardPoint(C: Core, v: unknown, name: string): Pt {
  const maxX = C.WIDTH - C.MARGIN, maxY = C.HEIGHT - C.MARGIN;
  if (!isPlain(v) || !isNumber(v.x) || !isNumber(v.y) || !Number.isInteger(v.x) || !Number.isInteger(v.y) ||
      v.x < C.MARGIN || v.x > maxX || v.y < C.MARGIN || v.y > maxY) {
    throw new Error(
      `${name} must be { x, y } in whole board units, x from ${C.MARGIN} to ${maxX} and y from ${C.MARGIN} to ${maxY}`,
    );
  }
  return { x: v.x, y: v.y };
}

/** B and C from the arguments: the opening ones unless given; a lone one takes the other to its height. */
function segmentArg(C: Core, args: Json): { B: Pt; C: Pt } {
  const B = given(args.B) ? boardPoint(C, args.B, 'argument "B"') : null;
  const Cp = given(args.C) ? boardPoint(C, args.C, 'argument "C"') : null;
  if (B && Cp && B.y !== Cp.y) throw new Error("B and C are always level on this page: give them the same y");
  return {
    B: B ?? { x: C.START.B.x, y: Cp ? Cp.y : C.START.B.y },
    C: Cp ?? { x: C.START.C.x, y: B ? B.y : C.START.C.y },
  };
}

const apexArg = (C: Core, args: Json): Pt =>
  given(args.A) ? boardPoint(C, args.A, 'argument "A"') : { x: C.START.A.x, y: C.START.A.y };

function whole(v: unknown, name: string, lo: number, hi: number): number {
  if (!isNumber(v) || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`${name} must be a whole number from ${lo} to ${hi}`);
  }
  return v;
}

const copiesArg = (C: Core, args: Json): number =>
  given(args.n) ? whole(args.n, 'argument "n"', C.MIN_N, C.MAX_N) : C.DEFAULT_N;

function problemText(problem: Drawing["problem"]): string | null {
  if (problem === "no-segment") return "B and C are on the same spot, so there is no segment to divide.";
  if (problem === "level") {
    return "A is level with B and C, so the line AQ runs along BC and there is no single crossing point M.";
  }
  return null;
}

/** BM measured against BC, and the two similar triangles, on the core's own points. */
function measure(g: Drawing) {
  const M = g.M;
  if (!M) return null;
  return {
    BC: r6(dist(g.B, g.C)),
    BM: r6(dist(g.B, M)),
    MC: r6(dist(M, g.C)),
    BMoverBC: r6(dist(g.B, M) / dist(g.B, g.C)),
    MCoverBM: r6(dist(M, g.C) / dist(g.B, M)),
    triangleABM: { AB: r6(dist(g.A, g.B)), BM: r6(dist(g.B, M)), AM: r6(dist(g.A, M)) },
    triangleQCM: { QC: r6(dist(g.Q, g.C)), CM: r6(dist(g.C, M)), QM: r6(dist(g.Q, M)) },
  };
}

function picture(C: Core, s: State) {
  const g = C.construct(s);
  return {
    A: pt(g.A), B: pt(g.B), C: pt(g.C), N: g.n,
    copyEnds: g.chain.slice(1).map(pt),
    Q: pt(g.Q),
    M: g.M ? pt(g.M) : null,
    problem: g.problem,
    problemText: problemText(g.problem),
    fraction: g.M ? `BM = BC/${g.parts}` : null,
    parts: g.M ? g.parts : null,
    cutsOfBC: g.cuts.map(pt),
    copiesOffBoard: g.offBoard,
    measured: measure(g),
  };
}

export function actions(): GameActions {
  return {
    construct: {
      describe:
        "Run the SaRD construction with the real core: N copies of AB (n, 1 to 20, default 3) laid off from C on the parallel to AB, the end Q, where AQ crosses BC (M), and the measured lengths. A, B, C are optional whole-unit points on the 400 x 350 board (y down, 8 to 392 across, 8 to 342 down; defaults are the opening ones; B and C must share y). This states the fraction BM/BC.",
      args: '{"n":3,"A":{"x":122,"y":291}}',
      run: (raw) => {
        const C = core();
        const args = object(raw);
        const seg = segmentArg(C, args);
        return picture(C, C.start({ A: apexArg(C, args), B: seg.B, C: seg.C, n: copiesArg(C, args) }));
      },
    },

    move_apex: {
      describe:
        "Keep B, C and N fixed and try several positions of A (apexes: 1 to 20 whole-unit board points; default a few above and below the opening segment), to compare where M and Q land. Good for asking the learner what depends on A.",
      args: '{"n":4,"apexes":[{"x":122,"y":291},{"x":300,"y":60}]}',
      run: (raw) => {
        const C = core();
        const args = object(raw);
        const seg = segmentArg(C, args);
        const n = copiesArg(C, args);
        let apexes: Pt[] = [C.START.A, { x: 40, y: 330 }, { x: 200, y: 245 }, { x: 150, y: 120 }, { x: 380, y: 20 }];
        if (given(args.apexes)) {
          const v = args.apexes;
          if (!Array.isArray(v) || v.length < 1 || v.length > 20) {
            throw new Error('argument "apexes" must be an array of 1 to 20 points');
          }
          apexes = v.map((p, i) => boardPoint(C, p, `apexes[${i}]`));
        }
        const rows = apexes.map((A) => {
          const g = C.construct(C.start({ A, B: seg.B, C: seg.C, n }));
          return {
            A: pt(g.A), Q: pt(g.Q), M: g.M ? pt(g.M) : null,
            BMoverBC: g.M ? r6(dist(g.B, g.M) / dist(g.B, g.C)) : null,
            copiesOffBoard: g.offBoard, problem: g.problem,
          };
        });
        return {
          B: seg.B, C: seg.C, N: n, rows,
          note: seg.B.x === seg.C.x
            ? "B and C are on the same spot here, so no row has a crossing point."
            : "Every A off the line BC, above or below, gives the same M. An A level with BC gives no single crossing point.",
        };
      },
    },

    divide_into: {
      describe:
        "Find the number N to set for BM to be one of a wanted number of equal parts of BC (parts: 2 to 21), and run the construction: one line finds the first cut, and stepping BM along MC gives the others. A, B, C optional as in construct. This gives away how N relates to the number of parts.",
      args: '{"parts":5}',
      run: (raw) => {
        const C = core();
        const args = object(raw);
        const parts = whole(args.parts, 'argument "parts"', C.MIN_N + 1, C.MAX_N + 1);
        const seg = segmentArg(C, args);
        return {
          wantedParts: parts,
          setN: parts - 1,
          ...picture(C, C.start({ A: apexArg(C, args), B: seg.B, C: seg.C, n: parts - 1 })),
          note: "The line AQ itself finds only M. The other cuts come from splitting MC into N pieces of length BM, as the page's hint shows.",
        };
      },
    },

    other_length: {
      describe:
        `Beyond what the page can draw (from the explanation its maths section links to): make CQ = r times AB for any r from ${MIN_RATIO} to ${MAX_RATIO}, with Q on the far side of BC from A (side "opposite", the default) or on A's side (side "same"), and see where line AQ meets line BC. position is BM/BC measured from B towards C (negative means past B).`,
      args: '{"r":1.5,"side":"opposite"}',
      run: (raw) => {
        const C = core();
        const args = object(raw);
        const r = args.r;
        if (!isNumber(r) || r < MIN_RATIO || r > MAX_RATIO) {
          throw new Error(`argument "r" must be a number from ${MIN_RATIO} to ${MAX_RATIO}`);
        }
        const side = given(args.side) ? args.side : "opposite";
        if (side !== "opposite" && side !== "same") throw new Error('argument "side" must be "opposite" or "same"');
        const seg = segmentArg(C, args);
        const A = apexArg(C, args);
        const B = seg.B, Cp = seg.C;
        if (B.x === Cp.x) throw new Error("B and C are on the same spot, so there is no segment");
        if (A.y === B.y) throw new Error("A must not be level with B and C");
        const k = side === "opposite" ? r : -r;
        const Q = { x: Cp.x + k * (B.x - A.x), y: Cp.y + k * (B.y - A.y) };
        const M = C.intersect(A, Q, B, Cp);
        const parallel = side === "same" && Math.abs(r - 1) < 1e-12;
        const position = M ? (M.x - B.x) / (Cp.x - B.x) : null;
        return {
          r, side, A, B, C: Cp, Q: pt(Q), QOnBoard: C.onBoard(Q),
          M: M ? pt(M) : null,
          position: position === null ? null : r6(position),
          meaning: M
            ? side === "opposite"
              ? "M is between B and C, with BM/BC = 1/(1 + r)."
              : r < 1
                ? "M is on line BC past C, with BM/BC = 1/(1 - r)."
                : "M is on line BC past B (away from C); the distance BM/BC is 1/(r - 1)."
            : parallel
              ? "With r = 1 on A's side, AQ is parallel to BC and never meets it."
              : "AQ is so nearly parallel to BC that the core's intersection test gives no point.",
        };
      },
    },
  };
}

/** What the page draws for the hint and the names, in this position. */
function onScreen(s: State, g: Drawing) {
  let hint: string | null = null;
  if (s.hint) {
    if (g.M) {
      hint = "The hint is on: two short strokes mark AB and each of its copies as equal, three strokes mark the pieces of BC as equal" +
        (g.marks.length ? ", and green dots split MC into N pieces." : ".");
    } else {
      hint = "The hint is ticked, but with no point M it can mark no pieces of BC" +
        (dist(g.A, g.B) > 0 ? "; AB and its copies still carry two strokes each." : ", and AB has no length to mark.");
    }
  }
  return {
    hintOnScreen: hint,
    namesOnScreen: s.names
      ? "Names are on: points that are on the board are labelled A, B, C, Q and (when it exists) M."
      : "Names are off: A, B and C are the three draggable dots, and M, when it exists, is the red dot.",
  };
}

/** The saved picture, checked against what the core builds from its points. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported SaRD Construction state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const C = core();
  const A = boardPoint(C, state.A, "saved A");
  const B = boardPoint(C, state.B, "saved B");
  const Cp = boardPoint(C, state.C, "saved C");
  if (B.y !== Cp.y) throw new Error("saved B and C must be level");
  const n = whole(state.n, "saved n", C.MIN_N, C.MAX_N);
  const { names, hint } = state;
  if (typeof names !== "boolean" || typeof hint !== "boolean") {
    throw new Error("saved names and hint must be true or false");
  }
  const s = C.start({ A, B, C: Cp, n, names, hint });
  const g = C.construct(s);
  // The page saves M rounded to two decimals; everything else is exact.
  const matches = (v: unknown, p: Pt, tol: number): boolean =>
    isPlain(v) && isNumber(v.x) && isNumber(v.y) && Math.abs(v.x - p.x) <= tol && Math.abs(v.y - p.y) <= tol;
  if (state.parts !== g.parts) throw new Error("saved parts does not agree with saved n");
  if (!matches(state.Q, g.Q, 1e-9)) throw new Error("saved Q is not the end of the copies of AB");
  if (g.M ? !matches(state.M, g.M, 0.00501) : state.M !== null) {
    throw new Error("saved M is not where line AQ crosses BC");
  }
  if (state.problem !== g.problem) throw new Error("saved problem does not agree with the saved points");
  if (state.copiesOffBoard !== g.offBoard) throw new Error("saved copiesOffBoard does not agree with the saved points");

  return {
    ...picture(C, s),
    showNames: names,
    showHint: hint,
    ...onScreen(s, g),
    forTheTutor: g.M
      ? "The line under the board already states the fraction BM/BC, so ask why: which two triangles meet at M, what do AB and CQ tell about their shapes, and what happens to M when A is dragged elsewhere? Note that N counts copies of AB, one fewer than the equal parts."
      : g.problem === "level"
        ? "Ask why there are no two triangles now, then have the learner drag A up or down off the line BC."
        : "Ask the learner to drag B or C so that there is a segment again.",
  };
}
