/*
 * run_game_logic actions and saved-position reader for van Lamoen.
 *
 * The real core is van-lamoen/van-lamoen-core.js, copied into
 * src/generated/cores/ at build time. Two squares share the corner C of a
 * triangle ABC: B-A_b-A_c-C on BC and C-B_c-B_a-A on CA. At slider angle
 * theta, M_l (isosceles apex on AB, also the midpoint of X_l Y_l) and M_u
 * (isosceles apex on A_c B_c, also the midpoint of X_u Y_u) satisfy
 * M_l - C = tan(theta) * (M_u - C), so C, M_l and M_u are always collinear.
 * At 45 degrees both points are Bottema's fixed midpoint of A_b B_a, which
 * depends on A and B alone. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["van-lamoen"].VanLamoenCore;

type Point = { x: number; y: number };
type Diagram = {
  A: Point; B: Point; C: Point;
  angle: number;
  showNames: boolean; showLine: boolean; extraLines: boolean;
};

const round = (v: number): number => Number(v.toFixed(6));
const pt = (p: Point): [number, number] => [round(p.x), round(p.y)];

/** Tool arguments use [x, y]; a saved position from the page uses {x, y}. */
function readPoint(value: unknown, name: string): Point {
  if (Array.isArray(value) && value.length === 2) {
    const x = Number(value[0]), y = Number(value[1]);
    if (Number.isFinite(x) && Number.isFinite(y)) return { x, y };
  } else if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    const x = Number(o.x), y = Number(o.y);
    if (Number.isFinite(x) && Number.isFinite(y)) return { x, y };
  }
  throw new Error(`"${name}" must be a point [x, y] or {x, y} with finite numbers`);
}

const CLAIM_NAMES = [
  "squares", "bottemaFormula", "bottemaRightIsosceles",
  "bottemaOtherRightIsosceles", "mlIsMidpoint", "muIsMidpoint",
  "collinear", "ratioVector", "parallel", "anglesEqual",
  "tanXlCB", "tanMlAB", "tanXuCAc", "tanMuAcBc", "at45",
] as const;

/** Everything the core measures about one diagram, in tutor-friendly form. */
function reading(C: ReturnType<typeof core>, s: Diagram) {
  const f = C.figure(s);
  const claims = C.claims(s) as Record<string, boolean>;
  const failed = CLAIM_NAMES.filter((k) => claims[k] !== true);
  const dMlMu = C.distance(f.Ml, f.Mu);
  const dCMl = C.distance(f.C, f.Ml);
  const dCMu = C.distance(f.C, f.Mu);
  return {
    angle: s.angle,
    t: round(f.t),
    vertices: { A: pt(f.A), B: pt(f.B), C: pt(f.C) },
    squareOnBC: {
      corners: { B: pt(f.B), A_b: pt(f.Ab), A_c: pt(f.Ac), C: pt(f.C) },
    },
    squareOnCA: {
      corners: { C: pt(f.C), B_c: pt(f.Bc), B_a: pt(f.Ba), A: pt(f.A) },
    },
    cutPoints: { X_l: pt(f.Xl), Y_l: pt(f.Yl), X_u: pt(f.Xu), Y_u: pt(f.Yu) },
    midpoints: { ofXlYl: pt(f.MlMid), ofXuYu: pt(f.MuMid) },
    M_l: pt(f.Ml),
    M_u: pt(f.Mu),
    bottemaMidpoint: pt(f.bottemaMidpoint),
    distanceCMl: round(dCMl),
    distanceCMu: round(dCMu),
    // |M_l - C| / |M_u - C| = tan(theta); null where M_u = C makes it 0/0.
    distanceRatioMlToMuFromC: dCMu > 1e-9 ? round(dCMl / dCMu) : null,
    mlMuDistance: round(dMlMu),
    mlMuCoincide: dMlMu < 1e-6,
    claims: {
      squares: claims.squares === true,
      bottemaFormula: claims.bottemaFormula === true,
      bottemaRightIsosceles: claims.bottemaRightIsosceles === true,
      bottemaOtherRightIsosceles: claims.bottemaOtherRightIsosceles === true,
      mlIsMidpoint: claims.mlIsMidpoint === true,
      muIsMidpoint: claims.muIsMidpoint === true,
      collinear: claims.collinear === true,
      ratioVector: claims.ratioVector === true,
      parallel: claims.parallel === true,
      anglesEqual: claims.anglesEqual === true,
      tanXlCB: claims.tanXlCB === true,
      tanMlAB: claims.tanMlAB === true,
      tanXuCAc: claims.tanXuCAc === true,
      tanMuAcBc: claims.tanMuAcBc === true,
      at45: claims.at45 === true,
      allHold: failed.length === 0,
      failed,
    },
    note:
      "M_l - C = tan(angle) * (M_u - C), so C, M_l and M_u lie on one line with distances from C in the ratio tan(angle). M_l is the midpoint of X_l Y_l and M_u the midpoint of X_u Y_u. At 45 degrees both are Bottema's midpoint of A_b B_a, fixed by A and B alone however C moves.",
  };
}

/** The diagram for three corners, built through the core's start()/withAngle(). */
function diagram(C: ReturnType<typeof core>, A: Point, B: Point, Cc: Point, angle: number): Diagram {
  return C.start({ points: { A, B, C: Cc }, angle }) as Diagram;
}

export function actions(): GameActions {
  return {
    diagram: {
      describe:
        "For a triangle with corners A, B, C (each [x, y] in page coordinates, y downward) and a slider angle in degrees (default 45, clamped by the core to 5..85), erect the two squares on BC and CA sharing C. Returns the square corners, the cut points X_l, Y_l, X_u, Y_u and their midpoints, M_l, M_u and Bottema's midpoint, the distances from C, and the claim checks: C, M_l and M_u are collinear with M_l - C = tan(angle) * (M_u - C).",
      args: '{ "A": [100, 200], "B": [300, 200], "C": [200, 80], "angle": 20 }',
      run: (args) => {
        const C = core();
        const s = diagram(
          C,
          readPoint(args.A, "A"), readPoint(args.B, "B"), readPoint(args.C, "C"),
          num(args, "angle", 45),
        );
        return reading(C, s);
      },
    },
    sweep_angle: {
      describe:
        "Hold A, B and C fixed and rebuild the figure at each angle in angles (degrees, clamped by the core to the slider range 5..85). For each angle it returns M_l, M_u, Bottema's midpoint, their distances from C and the ratio of those distances: the two points coincide at 45 degrees and split apart either side of it, staying on the line through C with M_l - C = tan(angle) * (M_u - C).",
      args: '{ "A": [100, 200], "B": [300, 200], "C": [200, 80], "angles": [20, 45, 70] }',
      run: (args) => {
        const C = core();
        const A = readPoint(args.A, "A"), B = readPoint(args.B, "B"), Cc = readPoint(args.C, "C");
        const raw = args.angles;
        if (!Array.isArray(raw) || raw.length === 0) {
          throw new Error('"angles" must be a non-empty array of numbers (degrees)');
        }
        if (raw.length > 25) throw new Error('"angles" may list at most 25 angles');
        const angles = raw.map((v, i) => {
          const a = Number(v);
          if (!Number.isFinite(a)) throw new Error(`angles[${i}] must be a number, got ${JSON.stringify(v)}`);
          return a;
        });
        const rows = angles.map((a) => {
          const s = diagram(C, A, B, Cc, a);
          const f = C.figure(s);
          const claims = C.claims(s) as Record<string, boolean>;
          const dCMl = C.distance(f.C, f.Ml);
          const dCMu = C.distance(f.C, f.Mu);
          const dMlMu = C.distance(f.Ml, f.Mu);
          return {
            angle: s.angle,
            t: round(f.t),
            M_l: pt(f.Ml),
            M_u: pt(f.Mu),
            bottemaMidpoint: pt(f.bottemaMidpoint),
            distanceCMl: round(dCMl),
            distanceCMu: round(dCMu),
            distanceRatioMlToMuFromC: dCMu > 1e-9 ? round(dCMl / dCMu) : null,
            mlMuDistance: round(dMlMu),
            mlMuCoincide: dMlMu < 1e-6,
            collinear: claims.collinear === true,
            ratioVector: claims.ratioVector === true,
          };
        });
        return {
          A: pt(A), B: pt(B), C: pt(Cc),
          rows,
          allCollinear: rows.every((r) => r.collinear && r.ratioVector),
          note: "At 45 degrees M_l and M_u meet at Bottema's midpoint, which does not depend on C. Away from 45 degrees they split along the one line through C, their distances from C in the ratio tan(angle): below 45 degrees M_l is the nearer of the two, above 45 degrees M_u is.",
        };
      },
    },
  };
}

/** The page's saved diagram, with the core's reading of it for the tutor. */
export function position(state: Json, stateVersion: number): unknown {
  const C = core();
  if (stateVersion !== 1) {
    throw new Error(`unsupported van Lamoen state version ${stateVersion}`);
  }
  const defaults = C.start() as Diagram;
  const pick = (key: string): Point =>
    state[key] === undefined || state[key] === null ? defaults[key as "A" | "B" | "C"] : readPoint(state[key], key);
  const s = C.start({
    points: { A: pick("A"), B: pick("B"), C: pick("C") },
    angle: num(state, "angle", 45),
    showNames: state.showNames === true,
    showLine: state.showLine === true,
    extraLines: state.extraLines === true,
  }) as Diagram;
  return {
    // The fields the page saved with Track.state, with the same names.
    stateVersion,
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    angle: s.angle,
    showNames: s.showNames, showLine: s.showLine, extraLines: s.extraLines,
    // What the core adds.
    reading: reading(C, s),
  };
}
