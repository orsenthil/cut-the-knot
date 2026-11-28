/*
 * run_game_logic actions and saved-position reader for ParallelToBase.
 *
 * The real core is parallel-to-base/parallel-to-base-core.js, copied into
 * src/generated/cores/ at build time. Triangle ABC has its incircle (I); P sits
 * on the bisector of angle A and carries a circle touching AB and AC. The core
 * builds the two circles through B and C, one internally tangent to (I) and
 * one externally tangent to (P), and measures them. Every number below comes
 * from that core: the radius-only "GotIt" comparison, the radius/centre gap,
 * the two internal tangents of (I) and (P), and the antiparallel chords.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number; tangent?: Pt };
type Line = { a: Pt; b: Pt };
type TangentLine = Line & { normal: Pt };
type State = {
  A: Pt; B: Pt; C: Pt; P: Pt;
  coef: number;
  showNames: boolean; showHint: boolean;
  explored: boolean; moves: number;
};
type Base = {
  I: Pt; incircle: Circle; bisector: Line; up: Circle;
  M: Pt; L: Pt; BC: Line;
};
type Construction = Base & {
  Circle: Circle | null; Ecircle: Circle | null; gotIt: boolean;
  D: Pt; E: Pt; F: Pt; G: Pt;
  tangents: [TangentLine | null, TangentLine | null];
  T: Pt | null; S: Pt | null;
  chord: Line; mirrorChord: Line;
  lineAB: Line; lineAC: Line;
};
type Gap = { radius: number; center: number };
type Core = {
  HIT: number;
  HANDLES: string[];
  start(options?: Json): State;
  construct(s: State, options?: Json): Base | Construction;
  internalTangents(c1: Circle, c2: Circle): TangentLine[];
  antiparallelDirection(s: State, g: Construction): Pt;
  circleGap(g: Construction): Gap | null;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  perpUnit(b: Pt, c: Pt, at: Pt): Pt;
  otherOnCircle(line: Line, circle: Circle, reference: Pt): Pt;
  normalized(v: Pt): Pt;
  cross(u: Pt, v: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  result(s: State): string | null;
};

const core = (): Core => cores["parallel-to-base"].ParallelToBaseCore as unknown as Core;

/** The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const finitePt = (p: Pt | null | undefined): p is Pt => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  finitePt(p) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** Below these residuals the tangency, parallelism and coincidence claims hold. */
const TOL = 1e-6;

const UNGER_NOTE =
  "Unger's iff: the circle through B and C tangent internally to the incircle and the one tangent externally to the circle at P are the same circle exactly when one of the two internal tangents of those circles is parallel to BC. Write r for the incircle radius and s for the radius at P; a common internal tangent parallel to BC sits 2r above BC, so the condition is d(P, BC) = 2r + s. coincidentP is found by scanning the core's P parameter and bisecting that equation, then checked with the core's radius and centre gap; the parallel and antiparallel flags are measured from the core's tangent endpoints.";
const GOTIT_NOTE =
  "The applet's GotIt comparison only checks that the two radii differ by less than the core's HIT radius (0.1 board units). That is weaker than the page's phrase 'the circles coincide': a circle can have almost the same radius while its centre is far away. trueCoincidence also asks for the centres to agree within tolerance, using the core's circleGap; use ungers_iff to find where they really merge.";
const CHORD_NOTE =
  "The page's second claim is that every circle through B and C cuts AB and AC again in a chord antiparallel to BC: reflecting BC's direction in the bisector of A gives the chord's direction. The core's antiparallelDirection supplies that reflection. The angle check compares the sine of the angle the chord makes with AB to the sine of the angle BC makes with AC, and likewise with AC and AB; sines avoid choosing an orientation. The appletChord is the chord of the core's incircle-tangent circle, and chosenCircleChord comes from a circle whose centre is offset board units from the midpoint of BC along the perpendicular to BC.";
const POSITION_NOTE =
  "Track.state saves the four triangle and P handles, P's parameter on the angle bisector, the two display flags, the explored flag and the move count; the core rebuilds P from that parameter and re-measures the two circles through B and C, their tangent lines and their antiparallel chords. "
  + `${UNGER_NOTE} ${GOTIT_NOTE}`;

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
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

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** A real core state; omitted handles keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of handles and options");
  const d = C.start();
  const s = C.start({
    A: pointArg(args, "A", d.A),
    B: pointArg(args, "B", d.B),
    C: pointArg(args, "C", d.C),
    coef: numArg(args, "coef", d.coef),
    showNames: boolArg(args, "showNames", false),
    showHint: boolArg(args, "showHint", false),
  });
  if (C.dist(s.B, s.C) < TOL) throw new Error("B and C must be distinct points");
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = boolArg(args, "explored", false);
  return s;
}

const construct = (C: Core, s: State): Construction => C.construct(s) as Construction;

/** The core's parallel test as a number: |cross(unit directions)| times scale. */
function parallelGap(C: Core, p: Pt, q: Pt, r: Pt, s: Pt): number | null {
  const u = C.normalized(C.sub(q, p));
  const v = C.normalized(C.sub(s, r));
  if (!finitePt(u) || !finitePt(v)) return null;
  return Math.abs(C.cross(u, v)) * Math.max(1, C.dist(p, q), C.dist(r, s));
}

/** Sine of the angle between two directions, independent of orientation. */
function sineBetween(C: Core, u: Pt, v: Pt): number | null {
  const a = C.normalized(u);
  const b = C.normalized(v);
  return finitePt(a) && finitePt(b) ? Math.abs(C.cross(a, b)) : null;
}

function gapView(g: Gap | null) {
  return g ? { radius: sig(g.radius), center: sig(g.center) } : null;
}

function circleView(c: Circle | null) {
  return c ? { center: pt(c.center), radius: r6(c.radius), tangent: pt(c.tangent) } : null;
}

function condition(C: Core, s: State, g: Construction) {
  const distance = C.distanceToLine(s.P, s.B, s.C);
  const target = 2 * g.incircle.radius + g.up.radius;
  const residual = distance - target;
  return {
    distanceFromPToBC: r6(distance),
    twoRadiiPlus: r6(target),
    residual: sig(residual),
    holds: Number.isFinite(residual) && Math.abs(residual) < TOL,
  };
}

function tangentViews(C: Core, s: State, g: Construction) {
  const anti = C.antiparallelDirection(s, g);
  return C.internalTangents(g.incircle, g.up).map((t, i) => {
    const parallel = parallelGap(C, t.a, t.b, s.B, s.C);
    const antiparallel = sineBetween(C, C.sub(t.b, t.a), anti);
    return {
      index: i + 1,
      from: pt(t.a),
      to: pt(t.b),
      direction: pt(C.normalized(C.sub(t.b, t.a))),
      normal: pt(t.normal),
      parallelGap: sig(parallel),
      parallelToBC: parallel !== null && parallel < TOL,
      antiparallelSine: sig(antiparallel),
      antiparallelToBC: antiparallel !== null && antiparallel < TOL,
    };
  });
}

function rowView(name: string, chord: Line, C: Core, s: State, g: Construction) {
  const dir = C.sub(chord.b, chord.a);
  const anti = C.antiparallelDirection(s, g);
  const uAB = C.normalized(C.sub(s.A, s.B));
  const uAC = C.normalized(C.sub(s.A, s.C));
  const uBC = C.normalized(C.sub(s.C, s.B));
  const uCB = C.normalized(C.sub(s.B, s.C));
  const withAB = sineBetween(C, dir, uAB);
  const withAC = sineBetween(C, dir, uAC);
  const bcWithAC = sineBetween(C, uBC, uAC);
  const bcWithAB = sineBetween(C, uCB, uAB);
  return {
    source: name,
    chord: { from: pt(chord.a), to: pt(chord.b) },
    antiparallelSine: sig(sineBetween(C, dir, anti)),
    angles: {
      sineWithAB: sig(withAB),
      sineOfBCWithAC: sig(bcWithAC),
      sineWithAC: sig(withAC),
      sineOfBCWithAB: sig(bcWithAB),
      holds: withAB !== null && bcWithAC !== null && withAC !== null && bcWithAB !== null
        && Math.abs(withAB - bcWithAC) < TOL && Math.abs(withAC - bcWithAB) < TOL,
    },
  };
}

/** Scan P's parameter for d(P, BC) = 2r + s, bisect it, and check the core's circles there. */
function solveCoincidentP(C: Core, s: State): State | null {
  const residualAt = (t: number): number => {
    const trial = C.start({ A: s.A, B: s.B, C: s.C, coef: t });
    const gg = construct(C, trial);
    return C.distanceToLine(trial.P, s.B, s.C) - 2 * gg.incircle.radius - gg.up.radius;
  };
  let best: State | null = null;
  let bestGap = Infinity;
  const steps = 200;
  const lo = -2;
  const step = 4 / steps;
  for (let i = 0; i < steps; i++) {
    const a = lo + i * step;
    const b = a + step;
    const fa = residualAt(a);
    const fb = residualAt(b);
    if (!Number.isFinite(fa) || !Number.isFinite(fb) || fa * fb > 0) continue;
    let low = a, high = b;
    for (let k = 0; k < 60; k++) {
      const mid = (low + high) / 2;
      const fm = residualAt(mid);
      if (fa * fm <= 0) high = mid; else low = mid;
    }
    const trial = C.start({ A: s.A, B: s.B, C: s.C, coef: (low + high) / 2 });
    const gp = C.circleGap(construct(C, trial));
    if (!gp) continue;
    const worst = Math.max(gp.radius, gp.center);
    if (worst < bestGap) {
      bestGap = worst;
      best = trial;
    }
  }
  return best !== null && bestGap < TOL ? best : null;
}

const SAVED_ARGS =
  '{"A":[365.5830847043864,50.626796884064305],"B":[114,333],"C":[446,333],"coef":0.3}';

export function actions(): GameActions {
  return {
    ungers_iff: {
      describe:
        "For triangle handles A, B, C (each {x, y} or [x, y] on the page's 560 x 500 board) and an optional P parameter coef on the angle bisector, build both real circles through B and C and test J. M. Unger's iff: they coincide exactly when one internal tangent of the incircle and the circle at P is parallel to BC. The action measures the radii and centres, the condition d(P, BC) = 2r + s, both internal tangents (one parallel, the other antiparallel at the coincidence), and finds the coincident P by bisection with the core.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = construct(C, s);
        const gap = C.circleGap(g);
        const solution = solveCoincidentP(C, s);
        const atSolution = solution ? construct(C, solution) : null;
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          coef: r6(s.coef),
          P: pt(s.P),
          radii: { incircle: r6(g.incircle.radius), atP: r6(g.up.radius) },
          circles: {
            throughBC: circleView(g.Circle),
            touchingP: circleView(g.Ecircle),
            gap: gapView(gap),
            gotIt: g.gotIt,
            coincide: gap !== null && Math.max(gap.radius, gap.center) < TOL,
          },
          condition: condition(C, s, g),
          tangents: tangentViews(C, s, g),
          coincidentP: solution && atSolution ? {
            coef: r6(solution.coef),
            P: pt(solution.P),
            gap: gapView(C.circleGap(atSolution)),
            condition: condition(C, solution, atSolution),
            tangents: tangentViews(C, solution, atSolution),
          } : null,
          tolerance: TOL,
          note: UNGER_NOTE,
        };
      },
    },

    gotit_radius_only: {
      describe:
        "For the same triangle and coef, compare the applet's GotIt test with true coincidence of the two circles through B and C. GotIt only asks whether their radii differ by less than the core's 0.1-unit HIT radius, while circleGap also measures their centres, so a radius-only match can light up with the circles apart.",
      args:
        '{"A":[365.5830847043864,50.626796884064305],"B":[114,333],"C":[446,333],' +
        '"coef":0.543}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = construct(C, s);
        const gap = C.circleGap(g);
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          coef: r6(s.coef),
          P: pt(s.P),
          radii: {
            incircle: r6(g.incircle.radius),
            atP: r6(g.up.radius),
            throughBC: g.Circle ? r6(g.Circle.radius) : null,
            touchingP: g.Ecircle ? r6(g.Ecircle.radius) : null,
          },
          hitRadius: C.HIT,
          gap: gapView(gap),
          gotIt: g.gotIt,
          trueCoincidence: gap !== null && Math.max(gap.radius, gap.center) < TOL,
          condition: condition(C, s, g),
          tolerance: TOL,
          note: GOTIT_NOTE,
        };
      },
    },

    antiparallel_chords: {
      describe:
        "For triangle handles A, B, C and an optional offset (board units from the midpoint of BC along its perpendicular), measure the page's two antiparallel claims with the real core. The chord cut by any circle through B and C on AB and AC has the direction of BC reflected in the bisector of A, so its angle with AB equals BC's angle with AC; both the applet's own chord and a freely chosen circle are checked.",
      args:
        '{"A":[365.5830847043864,50.626796884064305],"B":[114,333],"C":[446,333],' +
        '"coef":0.3,"offset":40}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = construct(C, s);
        const offset = numArg(args, "offset", 0);
        const u = C.perpUnit(s.B, s.C, g.M);
        const center = { x: g.M.x + u.x * offset, y: g.M.y + u.y * offset };
        const chosen = { center, radius: C.dist(center, s.B) };
        const onAC = C.otherOnCircle(g.lineAC, chosen, s.C);
        const onAB = C.otherOnCircle(g.lineAB, chosen, s.B);
        if (!finitePt(onAC) || !finitePt(onAB)) {
          throw new Error("this circle does not meet both sides again; choose a different offset");
        }
        const rows = [
          rowView("appletChord", g.chord, C, s, g),
          rowView(
            "chosenCircleChord",
            { a: onAB, b: onAC },
            C, s, g,
          ),
        ];
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          antiparallelDirection: pt(C.antiparallelDirection(s, g)),
          chosenCircle: { center: pt(center), radius: r6(chosen.radius), offset: r6(offset) },
          secondOnAB: pt(onAB),
          secondOnAC: pt(onAC),
          rows,
          bothClaimsHold: rows.every((r) => r.antiparallelSine !== null
            && r.antiparallelSine < TOL && r.angles.holds),
          tolerance: TOL,
          note: CHORD_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported ParallelToBase state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const g = construct(C, s);
  const gap = C.circleGap(g);
  return {
    stateVersion,
    // The fields the page saved (P is rebuilt from its parameter on the bisector).
    A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P),
    coef: r6(s.coef),
    showNames: s.showNames,
    showHint: s.showHint,
    explored: s.explored,
    moves: s.moves,
    result: C.result(s),
    // The core's reading of the same picture.
    reading: {
      radii: { incircle: r6(g.incircle.radius), atP: r6(g.up.radius) },
      circles: {
        throughBC: circleView(g.Circle),
        touchingP: circleView(g.Ecircle),
        gap: gapView(gap),
        gotIt: g.gotIt,
        coincide: gap !== null && Math.max(gap.radius, gap.center) < TOL,
      },
      condition: condition(C, s, g),
      tangents: tangentViews(C, s, g),
      chords: [
        rowView("appletChord", g.chord, C, s, g),
        rowView("mirrorChord", g.mirrorChord, C, s, g),
      ],
      note: POSITION_NOTE,
    },
  };
}
