/*
 * run_game_logic actions and saved-position reader for 120 Breeds 90 (PTOHI120).
 *
 * The real core is ptohi-120/ptohi-120-core.js, copied into
 * src/generated/cores/ at build time. Q and R are fixed and Pp is the apex of
 * the equilateral triangle on QR; the only free point P is glued to the circle
 * through those three, so the angle at P is 120° on the short arc toward Pp
 * and 60° on the long arc. The core computes the incenter I, circumcenter O,
 * orthocenter H and the foot T of the perpendicular from P to OH. In this
 * family T is the nine-point centre N (the midpoint of OH), PT is perpendicular
 * to OH, PO = PH = R, and PI either runs alongside OH (120°) or falls on PT
 * (60°). Every number below is measured by that core, including its
 * pixel-sized degeneracies at Q, R, Pp and the symmetric point where T = P.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; radius: number };
type Flag = "names" | "statement" | "premises";
type State = {
  P: Pt;
  names: boolean;
  statement: boolean;
  premises: boolean;
  moves: number;
  explored: boolean;
};
type Degenerate = {
  atQ: boolean; atR: boolean; euler: boolean; tAtP: boolean; noIncenter: boolean;
};
type Compute = {
  P: Pt; Q: Pt; R: Pt; Pp: Pt;
  circle: Circle;
  I: Pt | null; O: Pt | null; H: Pt | null; T: Pt | null; N: Pt | null;
  radius: number; PO: number; PH: number; angle: number;
  degenerate: Degenerate;
};
type Measure = {
  P: Pt; I: Pt | null; O: Pt | null; H: Pt | null; T: Pt | null; N: Pt | null;
  angle: number; radius: number; PO: number; PH: number; TN: number;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  PARALLEL_EPS: number;
  NEAREST_CUTOFF: number;
  OPTIONS: Flag[];
  Q: Pt;
  R: Pt;
  PP: Pt;
  CIRCLE: Circle;
  START_P: Pt;
  start(options?: Json): State;
  compute(state: State): Compute;
  measure(stateOrP: State | Pt): Measure | null;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  pointOnCircle(theta: number): Pt;
  projectToCircle(p: Pt): Pt | null;
  sineBetween(a: Pt, b: Pt, c: Pt, d: Pt): number;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  dist(a: Pt, b: Pt): number;
  finite(p: unknown): boolean;
};

const core = (): Core => cores["ptohi-120"].Ptohi120Core as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const val = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? r6(v) : null;
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6; // The sweep tolerance the page quotes for its claims.

/* The page's circle convention: theta = 60° is the starting 120° spot. */
const CASE_THETA: Record<string, number> = {
  start: Math.PI / 3,
  "120": Math.PI / 3,
  "60": Math.PI,
  q: (5 * Math.PI) / 6,
  r: Math.PI / 6,
  apex: (3 * Math.PI) / 2,
  symmetric: Math.PI / 2,
};
const CASE_NAMES = Object.keys(CASE_THETA).join(", ");
function namedTheta(v: unknown): number {
  const key = String(v).toLowerCase() === "pp" ? "apex" : String(v).toLowerCase();
  if (!(key in CASE_THETA)) {
    throw new Error(`argument "case" must be one of ${CASE_NAMES} (or Pp), got ${JSON.stringify(v)}`);
  }
  return CASE_THETA[key];
}

function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (typeof v === "boolean" || !Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

/** A real core state: a named spot, a board angle, or a drag of P to a point. */
function picture(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const hasCase = args.case !== undefined && args.case !== null;
  const hasTheta = args.thetaDeg !== undefined && args.thetaDeg !== null;
  const hasP = args.P !== undefined && args.P !== null;
  if (Number(hasCase) + Number(hasTheta) + Number(hasP) > 1) {
    throw new Error('give at most one of "case", "thetaDeg" and "P"');
  }
  let s: State;
  if (hasP) {
    // The page's handle calls move(), which projects any drag onto the circle.
    const dragged = C.move(C.start(), { type: "point", name: "P", point: pointArg(args, "P") });
    if (!dragged) throw new Error("the core refused that P: it is the centre of the circle");
    s = dragged;
  } else if (hasTheta) {
    s = C.start({ theta: (numArg(args, "thetaDeg") * Math.PI) / 180 });
  } else {
    s = C.start({ theta: hasCase ? namedTheta(args.case) : CASE_THETA.start });
  }
  for (const option of C.OPTIONS) {
    const v = args[option];
    if (v === true && !s[option]) {
      const toggled = C.move(s, { type: "toggle", option });
      if (!toggled) throw new Error(`the core refused the "${option}" toggle`);
      s = toggled;
    }
  }
  return s;
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const m = C.measure(s);
  const R = C.CIRCLE.radius;
  const anyDegenerate = Object.values(g.degenerate).some(Boolean);
  const usable = !anyDegenerate && !!(g.I && g.O && g.H && g.T && g.N) && m !== null;
  const angleCase = Math.abs(g.angle - 120) < 1 ? "120" : Math.abs(g.angle - 60) < 1 ? "60" : null;
  const tnError = g.T && g.N ? C.dist(g.T, g.N) : NaN;
  const perpError = g.T && g.O && g.H ? Math.abs(C.sineBetween(s.P, g.T, g.O, g.H) - 1) : NaN;
  const poError = m && Number.isFinite(m.PO) ? Math.abs(m.PO - R) : NaN;
  const phError = m && Number.isFinite(m.PH) ? Math.abs(m.PH - R) : NaN;
  const piParallelSine = g.I && g.O && g.H ? C.sineBetween(s.P, g.I, g.O, g.H) : NaN;
  const iToPT = g.I && g.T ? C.distanceToLine(g.I, s.P, g.T) : NaN;
  const claims = {
    ptPerpendicularEuler: Number.isFinite(perpError) && perpError < TOL,
    tIsNinePointCentre: Number.isFinite(tnError) && tnError < TOL,
    poEqualsR: Number.isFinite(poError) && poError < TOL,
    phEqualsR: Number.isFinite(phError) && phError < TOL,
    incenterCase: (angleCase === "120" && piParallelSine < TOL) ||
      (angleCase === "60" && iToPT < TOL),
  };
  return {
    P: pt(s.P),
    Q: pt(g.Q), R: pt(g.R), Pp: pt(g.Pp),
    circle: { center: pt({ x: g.circle.x, y: g.circle.y }), radius: r6(R) },
    centres: { I: pt(g.I), O: pt(g.O), H: pt(g.H), T: pt(g.T), N: pt(g.N) },
    angleDeg: val(g.angle),
    angleCase,
    lengths: {
      circumradius: r6(R),
      measuredRadius: m ? val(m.radius) : null,
      PO: m ? val(m.PO) : null,
      PH: m ? val(m.PH) : null,
      TN: m ? val(m.TN) : null,
    },
    residuals: {
      tnError: sig(tnError),
      ptPerpendicularError: sig(perpError),
      poMinusR: sig(poError),
      phMinusR: sig(phError),
      piParallelSine: sig(piParallelSine),
      iToPT: sig(iToPT),
    },
    claims,
    tolerance: TOL,
    usable,
    allClaimsHold: usable && angleCase !== null && Object.values(claims).every(Boolean),
    degenerate: { ...g.degenerate },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const ANGLE_NOTE =
  "The angle at P is 120° on the short arc toward the equilateral apex and 60° on the rest of the circle. Since PO = PH = R, the incenter bisector PI is isogonal to PO and PH: at 120° it runs parallel to OH, and at 60° it lies on PT. T is the nine-point centre N in both cases, so PT meets the Euler line at a right angle.";
const SWEEP_NOTE =
  "Each sample is an arc midpoint, so the default 24 miss the collapsed triangles at Q and R, the apex where O and H coincide, and the symmetric spot where T falls on P. The short 120° arc takes 8 samples and the long 60° arc 16; the counts confirm that the two incenter cases cover the whole usable circle.";
const EDGE_NOTE =
  "The core keeps the Java applet's pixel-sized parallel test and its average of three altitude crossings, so the centres genuinely disappear or drift at these spots; the page writes a status line instead of drawing a broken picture. Ten degrees away on the circle the same claims hold, while a point chosen off the circle keeps PT perpendicular to OH but loses T = N.";

export function actions(): GameActions {
  return {
    angle_case: {
      describe:
        "Put P at a named spot (case: start, 120, 60, Q, R, apex or symmetric; Pp is an alias for apex), at a board angle thetaDeg (60° is the start, using the page's circle convention), or give an explicit P that the core projects onto the circle; the three Show switches may also be toggled. Measure the picture with the real core: the angle at P, the five centres, PO and PH against the circumradius R, the distance TN, and whether PI runs alongside OH (120°) or I lies on PT (60°), reporting the degeneracies rather than hiding them.",
      args: '{"case":"120"}',
      run: (args) => {
        const C = core();
        const s = picture(C, args);
        return { ...reading(C, s), note: ANGLE_NOTE };
      },
    },

    sweep_circle: {
      describe:
        "Sample samples (8 to 360, default 24) equally spaced arc midpoints around the whole circle and re-measure each one with the core, classifying it as a 120° or a 60° triangle. Report how many positions pass the right angle at T, T = N, PO = PH = R and the matching incenter case, with the worst residual in each, so the check is over the whole circle and not one favourite picture.",
      args: '{"samples":24}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const samples = Math.trunc(numArg(args, "samples", 24));
        if (samples < 8 || samples > 360) {
          throw new Error(`argument "samples" must be an integer from 8 to 360, got ${samples}`);
        }
        const counts: Record<string, number> = { "120": 0, "60": 0 };
        const anglesDeg: number[] = [];
        const skipped: Json[] = [];
        const worst = {
          tnError: 0, ptPerpendicularError: 0, poMinusR: 0, phMinusR: 0, incenterCaseError: 0,
        };
        let held = 0;
        for (let i = 0; i < samples; i++) {
          const thetaDeg = ((i + 0.5) * 360) / samples;
          const r = reading(C, C.start({ theta: (thetaDeg * Math.PI) / 180 }));
          anglesDeg.push(r6(thetaDeg));
          if (!r.usable || r.angleCase === null) {
            skipped.push({ thetaDeg: r6(thetaDeg), angleDeg: r.angleDeg, degenerate: r.degenerate });
            continue;
          }
          counts[r.angleCase]++;
          worst.tnError = Math.max(worst.tnError, r.residuals.tnError ?? 0);
          worst.ptPerpendicularError = Math.max(worst.ptPerpendicularError, r.residuals.ptPerpendicularError ?? 0);
          worst.poMinusR = Math.max(worst.poMinusR, r.residuals.poMinusR ?? 0);
          worst.phMinusR = Math.max(worst.phMinusR, r.residuals.phMinusR ?? 0);
          worst.incenterCaseError = Math.max(
            worst.incenterCaseError,
            r.angleCase === "120" ? r.residuals.piParallelSine ?? 0 : r.residuals.iToPT ?? 0,
          );
          if (r.allClaimsHold) held++;
        }
        return {
          samples,
          anglesDeg,
          counts,
          held,
          failures: samples - held,
          skipped,
          worst: {
            tnError: sig(worst.tnError),
            ptPerpendicularError: sig(worst.ptPerpendicularError),
            poMinusR: sig(worst.poMinusR),
            phMinusR: sig(worst.phMinusR),
            incenterCaseError: sig(worst.incenterCaseError),
          },
          tolerance: TOL,
          allHold: held === samples,
          note: SWEEP_NOTE,
        };
      },
    },

    degenerate_spot: {
      describe:
        "Move P with the core's real move() onto Q, R, the equilateral apex (where O and H coincide) or the symmetric 120° spot (where T falls on P); at centre the core refuses the drag, and at offCircle it measures the page's point (250, 100) off the circle without dragging. Show which centres become null, which degeneracy fires, how far T sits from N, and whether a usable 120° or 60° picture returns ten degrees away on the circle.",
      args: '{"at":"R"}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const raw = args.at === undefined || args.at === null ? "r" : String(args.at).toLowerCase();
        const at = raw === "pp" ? "apex" : raw;
        const valid = [...Object.keys(CASE_THETA), "centre", "offcircle"];
        if (!valid.includes(at)) {
          throw new Error(`argument "at" must be one of ${valid.join(", ")}, got ${JSON.stringify(args.at)}`);
        }
        let s: State;
        let moved: boolean;
        if (at === "centre") {
          const before = C.start();
          // projectToCircle divides by the distance from the centre; move() refuses.
          s = before;
          moved = C.move(before, { type: "point", name: "P", point: C.CIRCLE }) !== null;
        } else if (at === "offcircle") {
          s = C.start({ P: { x: 250, y: 100 } });
          moved = false;
        } else {
          const dragged = C.move(C.start(), {
            type: "point", name: "P", point: C.pointOnCircle(CASE_THETA[at]),
          });
          if (!dragged) throw new Error(`the core refused the drag to ${at}`);
          s = dragged;
          moved = true;
        }
        const r = reading(C, s);
        const nearbyDeg = at === "q" ? 140 : at === "r" ? 40 : at === "apex" ? 260 : at === "symmetric" ? 80 : 60;
        const near = reading(C, C.start({ theta: (nearbyDeg * Math.PI) / 180 }));
        return {
          at: at === "q" ? "Q" : at === "r" ? "R" : at,
          moved,
          P: r.P,
          angleDeg: r.angleDeg,
          degenerate: r.degenerate,
          centres: r.centres,
          lengths: r.lengths,
          residuals: r.residuals,
          claims: r.claims,
          usable: r.usable,
          allClaimsHold: r.allClaimsHold,
          moves: r.moves,
          explored: r.explored,
          result: r.result,
          nearby: {
            thetaDeg: nearbyDeg,
            angleDeg: near.angleDeg,
            angleCase: near.angleCase,
            usable: near.usable,
            allClaimsHold: near.allClaimsHold,
          },
          note: EDGE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported PTOHI120 state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("a PTOHI120 position must be an object");
  const C = core();
  const P = pointArg(state, "P");
  const saved = C.start({
    P,
    names: boolArg(state, "names", false),
    statement: boolArg(state, "statement", false),
    premises: boolArg(state, "premises", false),
  });
  saved.moves = Math.trunc(numArg(state, "moves", 0));
  saved.explored = boolArg(state, "explored", false);
  const onCircle = C.projectToCircle(P);
  const circleError = onCircle ? C.dist(P, onCircle) : NaN;
  return {
    stateVersion,
    // The fields the page's render() passes to Track.state.
    P: pt(saved.P),
    names: saved.names,
    statement: saved.statement,
    premises: saved.premises,
    moves: saved.moves,
    explored: saved.explored,
    savedP: {
      distanceFromCircle: sig(circleError),
      onCircle: circleError < TOL,
    },
    reading: {
      ...reading(C, saved),
      note:
        "Track.state saves the dragged point P, the three Show switches, the move count and the explored flag; the core rebuilds I, O, H, T and N from P and re-measures the angle, the right angle at T, T = N, PO = PH = R and the appropriate incenter case. savedP checks that the point the page saved is still on the circle, which is what makes the angle only 60° or 120°. "
        + ANGLE_NOTE,
    },
  };
}
