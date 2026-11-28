/*
 * run_game_logic actions and saved-position reader for Morley Cardi.
 *
 * Five unit-complex "turns" t_j are dragged round a small control circle; each
 * picks a tangent to a five-cusped hypocycloid. Leaving out one turn gives the
 * cardioid tangent to the other four directed lines, whose centre is the Morley
 * penosculant point
 *
 *     c_j = (sum of four turns) - 1/(product of four turns)
 *         = S - (1 + 1/P) t_j,   S = sum t_j,  P = product t_j.
 *
 * Hence the five centres lie on a circle about S. Every number below comes
 * from the game's real core (morley-cardi/morley-cardi-core.js), copied into
 * src/generated/cores/ at build time. This is Bogomolny's five-cardioid
 * (penosculant) theorem, NOT Morley's angle-trisector theorem. See _shared.ts
 * for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["morley-cardi"].MorleyCardiCore;
type Core = ReturnType<typeof core>;
type Pt = { x: number; y: number };

const round = (v: number) => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: round(p.x), y: round(p.y) });
const finitePt = (p: Pt) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
const finiteNum = (v: unknown, label: string): number => {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a finite number`);
  return n;
};

/** The five turns as unit complex numbers: from degrees, from {x,y}, or the applet's evenly spaced start. */
function turnsOf(args: Json, C: Core): Pt[] {
  if (args.angles === undefined && args.turns === undefined) return C.start({}).turns;
  if (Array.isArray(args.angles)) {
    if (args.angles.length !== C.N) throw new Error(`angles must be an array of ${C.N} degrees`);
    return args.angles.map((a, i) => C.unit((finiteNum(a, `angles[${i}]`) * Math.PI) / 180));
  }
  if (Array.isArray(args.turns)) {
    if (args.turns.length !== C.N) throw new Error(`turns must be an array of ${C.N} points`);
    return args.turns.map((t: Json, i: number) => ({
      x: finiteNum(t?.x, `turns[${i}].x`),
      y: finiteNum(t?.y, `turns[${i}].y`),
    }));
  }
  throw new Error("provide 'angles' (degrees) or 'turns' ({x,y} points)");
}

/** A state with all five cardioids present, using the given turns. */
function stateWith(C: Core, turns: Pt[]): Json {
  return { ...C.start({}), turns, omit: null };
}

export function actions(): GameActions {
  return {
    five_centres: {
      describe:
        "Take five turn angles in degrees on the control circle (defaults to five evenly spaced turns) and report the five cardioids obtained by leaving out one turn each. Checks Bogomolny's five-cardioid theorem: each centre is c_j = S - (1 + 1/P)t_j (S the sum, P the product of all five turns), the five centres lie on one circle about S, and each cardioid touches the four lines at its chosen turns. Also reports the cusp guard: a turn on a hypocycloid cusp has no finite tangent, matching the page's Infinity check. This is the penosculant five-cardioid theorem, not Morley's angle-trisector theorem.",
      args: '{ "angles": [0, 72, 144, 216, 288] }',
      run: (args) => {
        const C = core();
        const turns = turnsOf(args, C);
        const state = stateWith(C, turns);
        const P = turns.reduce((a, b) => C.prod(a, b), C.C(1, 0));
        const S = turns.reduce((a, b) => C.sum(a, b), C.C(0, 0));
        const k = C.sum(C.C(1, 0), C.inv(P)); // 1 + 1/P
        const centres = turns.map((_, j) => C.cardioidFor(turns.filter((_, i) => i !== j)).centre);
        const expected = turns.map((t) => C.diff(S, C.prod(t, k)));
        const centreResidual = Math.max(...centres.map((c, j) => C.dist(c, expected[j])));
        const boardCentres = centres.map((c) => C.toBoard(c));

        const cc = C.circumcenter(boardCentres[0], boardCentres[1], boardCentres[2]);
        let circle: unknown = null;
        let spread: number | null = null;
        if (cc) {
          const r = C.dist(cc, boardCentres[4]);
          spread = Math.max(...boardCentres.map((p) => Math.abs(C.dist(cc, p) - r)));
          circle = { centre: pt(cc), radius: round(r), radiusSpread: round(spread), allFiveOnCircle: spread < 1e-7 };
        }

        // DoubComplex.Div returns (Infinity, Infinity) when |1 + t^5|^2 <= 0.001.
        const tangentFinite = turns.map((t) => {
          const line = C.tangentAt(t);
          return finitePt(line.p) && finitePt(line.dir);
        });

        return {
          anglesDegrees: Array.isArray(args.angles)
            ? args.angles.map((a, i) => round(finiteNum(a, `angles[${i}]`)))
            : null,
          nTurns: turns.length,
          turns: turns.map(pt),
          sum: pt(S),
          product: pt(P),
          k: pt(k),
          centres: centres.map(pt),
          centresOnBoard: boardCentres.map(pt),
          formulaCentres: expected.map(pt),
          circle,
          residuals: { centreFormula: round(centreResidual), circleSpread: spread === null ? null : round(spread) },
          tangentFinite,
          cuspGuarded: tangentFinite.some((f) => !f),
          checks: C.claims(state),
          note:
            "With five unit turns put S = sum(t_j) and P = product(t_j). The cardioid omitting t_j has centre " +
            "c_j = S - (1 + 1/P)t_j, so |c_j - S| = |1 + 1/P| is the same for every j: the five centres lie on a " +
            "circle about S, and each cardioid touches the four lines at its four turns. When a turn sits on a cusp " +
            "of the hypocycloid (t^5 = -1), the core's division guard returns Infinity and no finite tangent exists. " +
            "This is the five-cardioid (penosculant) theorem, not Morley's trisector theorem.",
        };
      },
    },

    one_cardioid: {
      describe:
        "Given five turn angles in degrees and a 0-based index to omit, report the cardioid tangent to the other four directed lines: its centre, generating circle and the four tangency points. Checks that it touches each of the four lines at its turn and that omitting a tangent clears the applet's five-point-circle checkbox. This is the five-cardioid penosculant theorem, not Morley's trisector theorem.",
      args: '{ "angles": [0, 72, 144, 216, 288], "omit": 2 }',
      run: (args) => {
        const C = core();
        const turns = turnsOf(args, C);
        const omit = Math.trunc(num(args, "omit", 0));
        if (!Number.isInteger(omit) || omit < 0 || omit >= C.N) {
          throw new Error(`omit must be an integer from 0 to ${C.N - 1}`);
        }
        const four = turns.filter((_, i) => i !== omit);
        const card = C.cardioidFor(four);
        const tangencies = four.map((t) => {
          const line = C.tangentAt(t);
          const q = card.point(t);
          const v = C.diff(C.toBoard(q), line.p);
          const signed = finitePt(v) && finitePt(line.dir)
            ? Math.abs(C.cross(v, line.dir)) / C.abs(line.dir)
            : null;
          return {
            turn: pt(t),
            pointOnCardioid: finitePt(q) ? pt(C.toBoard(q)) : null,
            signedDistanceToLine: signed === null ? null : round(signed),
            touches: signed !== null && signed < 1e-9,
          };
        });
        const state = C.move(stateWith(C, turns), { type: "omit", value: omit });
        const gen = card.generating;
        return {
          omit,
          turns: turns.map(pt),
          centre: pt(card.centre),
          centreOnBoard: pt(C.toBoard(card.centre)),
          b: pt(card.b),
          c: pt(card.c),
          ratioAbsBTo2AbsC: round(C.abs(card.b) / (2 * C.abs(card.c))),
          generating: gen ? { centre: pt(gen.centre), radius: round(gen.radius) } : null,
          tangencies,
          allFourTangent: tangencies.every((x) => x.touches),
          fivePointCircleCleared: state ? state.showMorley === false : null,
          note:
            "Leaving out tangent " + omit + " leaves four turns; their cardioid centre is the Morley penosculant point " +
            "c = (sum of four) - 1/(product of four). The applet sets the fifth symmetric number to -1/(product of " +
            "four) so that e1 is this centre. The cardioid touches each of the four lines at its turn (signed distance " +
            "0) and its coefficients obey |b| = 2|c|. Omitting a tangent clears the five-point-circle checkbox. " +
            "This is the five-cardioid theorem, not Morley's angle-trisector theorem.",
        };
      },
    },
  };
}

/** What the core says about the illustration the player last saved. */
export function position(state: Json, stateVersion: number): unknown {
  const C = core();
  const savedTurns: Pt[] = Array.isArray(state.turns) && state.turns.length === C.N
    ? (state.turns as Json[]).map((t) => ({ x: finiteNum(t?.x, "turn.x"), y: finiteNum(t?.y, "turn.y") }))
    : C.start({}).turns;
  const omit = state.omit === null || state.omit === undefined ? null : Math.trunc(num(state, "omit"));
  if (omit !== null && (!Number.isInteger(omit) || omit < 0 || omit >= C.N)) {
    throw new Error("saved omit must be null or an integer from 0 to 4");
  }
  const here: Json = {
    ...C.start({}),
    turns: savedTurns,
    omit,
    showCircles: state.showCircles === true,
    showCenters: state.showCenters === true,
    showMorley: state.showMorley === true,
    explored: state.explored === true,
  };
  const g = C.geometry(here);
  const checks = C.claims(here);
  const finiteLines = g.lines.filter((l: { p: Pt; dir: Pt } | null) => l && finitePt(l.p) && finitePt(l.dir)).length;
  const mc = g.morleyCircle;
  const morley = mc && finitePt(mc.centre) && Number.isFinite(mc.radius)
    ? { centre: pt(mc.centre), radius: round(mc.radius) }
    : null;

  return {
    stateVersion,
    turns: savedTurns.map(pt),
    turnAnglesDegrees: savedTurns.map((t) => round((Math.atan2(t.y, t.x) * 180) / Math.PI)),
    omit,
    showCircles: here.showCircles,
    showCenters: here.showCenters,
    showMorley: here.showMorley,
    explored: here.explored,
    lines: g.lines.length,
    finiteTangents: finiteLines,
    cardioids: g.cards.filter(Boolean).length,
    centres: g.centres.map((c: Pt | null) => (c ? pt(c) : null)),
    morleyCircle: morley,
    checks,
    result: C.result(here),
    note: C.describe(here),
  };
}
