/*
 * run_game_logic actions and saved-position reader for Projective 45.
 *
 * The real core is projective-45/projective-45-core.js, copied into
 * src/generated/cores/ at build time. P rides on the circle with horizontal
 * diameter MN; B and C are placed so that BM = PM and CN = PN. Thales gives
 * angle MPN = 90°, hence BM² + CN² = MN², and the two sides from B and C meet
 * at A with 45° base angles. A quarter turn about A sends B to C and M to M',
 * which makes angle MAN 45° too. Every number below comes from that core,
 * including its unclamped acos at the degenerate P = M or P = N endpoints.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  center: Pt;
  radius: number;
  angle: number;
  P: Pt;
  names: boolean;
  premise: boolean;
  statement: boolean;
  hint: boolean;
  options: { angle: number | null };
  moves: number;
  explored: boolean;
  M: Pt;
  N: Pt;
  B: Pt;
  C: Pt;
  A: Pt;
  Cp: Pt;
  Mp: Pt;
};
type Geometry = {
  center: Pt; radius: number; P: Pt;
  M: Pt; N: Pt; B: Pt; C: Pt; A: Pt; Cp: Pt; Mp: Pt;
  BM: number; CN: number; half: number; rayB: Pt; rayC: Pt;
};
type Measures = {
  MN: number; BM: number; CN: number; PM: number; PN: number;
  AB: number; AC: number; AM: number; AN: number;
  AMp: number; ANp: number; CMp: number; CCp: number; NMp: number;
  angleMPN: number; angleBAC: number; angleABC: number; angleACB: number;
  angleMAN: number; angleMAMp: number;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  CENTER: Pt;
  RADIUS: number;
  MIN_ANGLE: number;
  MAX_ANGLE: number;
  EPS: number;
  OPTIONS: string[];
  start(options?: Json): State;
  withGeometry(state: State): State;
  compute(input: { center?: Pt; radius?: number; P: Pt }): Geometry;
  measures(g: Geometry): Measures;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  computeAngle(a: Pt, b: Pt, c: Pt): number;
  safeAngle(a: Pt, b: Pt, c: Pt): number;
  rotate(center: Pt, point: Pt, theta: number, sign: number): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  projectToCircle(center: Pt, radius: number, point: Pt, offset?: Pt | null): Pt | null;
  dist(a: Pt, b: Pt): number;
  sub(a: Pt, b: Pt): Pt;
  finite(p: unknown): boolean;
  onCircle(center: Pt, radius: number, angle: number): Pt;
};

const core = (): Core => cores["projective-45"].Projective45Core as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const val = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const deg = (v: number): number | null => (Number.isFinite(v) ? r6((v * 180) / Math.PI) : null);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const asPoint = (v: unknown): Pt | null => {
  if (!isPlain(v)) return null;
  const x = Number(v.x);
  const y = Number(v.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
};
const near = (a: number, b: number, tol = 1e-8): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < tol;
const TOL = 1e-8;

/** A point argument as { x, y } or [x, y], with finite coordinates. */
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

/** A finite number argument; the page's board supplies the defaults. */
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

/** A real core state at a given angle, on the page's board or a given circle. */
function picture(K: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of angles and options");
  const angleDeg = numArg(args, "angleDeg", 35);
  const center = pointArg(args, "center", K.CENTER);
  const radius = numArg(args, "radius", K.RADIUS);
  if (radius <= 0) throw new Error('argument "radius" must be positive');
  const angle = (angleDeg * Math.PI) / 180;
  const base = K.start({ angle });
  return K.withGeometry({ ...base, center, radius, P: K.onCircle(center, radius, angle) });
}

/** Everything the actions and position() say about one picture. */
function reading(K: Core, s: State) {
  const g = K.compute(s);
  const m = K.measures(g);
  const claims = {
    thales: near(m.angleMPN, Math.PI / 2),
    pythagoras: near(m.BM ** 2 + m.CN ** 2, m.MN ** 2),
    copiedLegs: near(m.BM, m.PM) && near(m.CN, m.PN),
    rightIsosceles: near(m.AB, m.AC) && near(m.angleBAC, Math.PI / 2)
      && near(m.angleABC, Math.PI / 4) && near(m.angleACB, Math.PI / 4),
    target45: near(m.angleMAN, Math.PI / 4),
  };
  const usable = Number.isFinite(m.angleMAN) && K.finite(g.A);
  return {
    center: pt(g.center),
    radius: r6(g.radius),
    angleDeg: deg(s.angle),
    P: pt(g.P),
    M: pt(g.M),
    N: pt(g.N),
    B: pt(g.B),
    C: pt(g.C),
    A: pt(g.A),
    Cp: pt(g.Cp),
    Mp: pt(g.Mp),
    lengths: {
      MN: r6(m.MN), BM: r6(m.BM), CN: r6(m.CN), PM: r6(m.PM), PN: r6(m.PN),
      AB: r6(m.AB), AC: r6(m.AC), AM: r6(m.AM), AN: r6(m.AN),
      AMp: r6(m.AMp), ANp: r6(m.ANp), CMp: r6(m.CMp), CCp: r6(m.CCp), NMp: r6(m.NMp),
    },
    angleMANDeg: deg(m.angleMAN),
    anglesDeg: {
      MPN: deg(m.angleMPN), BAC: deg(m.angleBAC), ABC: deg(m.angleABC),
      ACB: deg(m.angleACB), MAN: deg(m.angleMAN), MAMp: deg(m.angleMAMp),
    },
    pythagoras: {
      BM2PlusCN2: r6(m.BM ** 2 + m.CN ** 2),
      MN2: r6(m.MN ** 2),
      error: sig(Math.abs(m.BM ** 2 + m.CN ** 2 - m.MN ** 2)),
    },
    claims,
    tolerance: TOL,
    allClaimsHold: usable && Object.values(claims).every(Boolean),
    usable,
    moves: s.moves,
    explored: s.explored,
    result: K.result(s),
  };
}

const SAVED_ARGS = '{"angleDeg":35}';

export function actions(): GameActions {
  return {
    angle_and_pythagoras: {
      describe:
        "Put P on the circle at angleDeg degrees (default 35, 0° is N and 180° is M; optional centre {x, y} and radius use the page's 400 x 300 board by default) and measure the whole picture with the real core: angle MPN, BM against PM, CN against PN, BM² + CN² against MN², and the triangle at A. Thales' right angle makes the Pythagorean sum exact and the two base angles at B and C 45°; the angle MAN at the highlighted corner is 45° too. At P exactly M or N the angle is NaN and the claims are reported false rather than hidden.",
      args: SAVED_ARGS,
      run: (args) => {
        const K = core();
        const s = picture(K, args);
        return {
          ...reading(K, s),
          note:
            "MN is a diameter, so angle MPN = 90° (Thales). The core sets BM = PM and CN = PN, giving BM² + CN² = PM² + PN² = MN². Half a right angle makes AB = AC with both base angles 45°, and the quarter turn in quarter_turn_proof makes angle MAN = 45° as well.",
        };
      },
    },

    sweep_the_circle: {
      describe:
        "Sample `samples` equally spaced positions of P around the whole circle (default 12, from 3 to 360) and re-measure each one with the core, skipping no angles because the midpoints of the intervals never land exactly on M or N. Report the largest Thales, Pythagorean and 45° errors and how many positions satisfy all three. This checks that the three claims hold all the way round, not just at the saved picture.",
      args: '{"samples":12}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const K = core();
        const samples = Math.trunc(numArg(args, "samples", 12));
        if (samples < 3 || samples > 360) {
          throw new Error(`argument "samples" must be an integer from 3 to 360, got ${samples}`);
        }
        let worstThales = 0;
        let worstPythagoras = 0;
        let worstTarget = 0;
        let held = 0;
        const anglesDeg: number[] = [];
        const targets: number[] = [];
        for (let i = 0; i < samples; i++) {
          const angleDeg = ((i + 0.5) * 360) / samples;
          const m = K.measures(K.compute(K.start({ angle: (angleDeg * Math.PI) / 180 })));
          const thales = Math.abs(m.angleMPN - Math.PI / 2);
          const pyth = Math.abs(m.BM ** 2 + m.CN ** 2 - m.MN ** 2);
          const target = Math.abs(m.angleMAN - Math.PI / 4);
          worstThales = Math.max(worstThales, thales);
          worstPythagoras = Math.max(worstPythagoras, pyth);
          worstTarget = Math.max(worstTarget, target);
          if (thales < TOL && pyth < TOL && target < TOL) held++;
          anglesDeg.push(r6(angleDeg));
          targets.push(r6((m.angleMAN * 180) / Math.PI));
        }
        return {
          board: { center: pt(K.CENTER), radius: r6(K.RADIUS) },
          samples,
          anglesDeg,
          targetAnglesDeg: [...new Set(targets)],
          worst: {
            thalesError: sig(worstThales),
            pythagorasError: sig(worstPythagoras),
            targetAngleError: sig(worstTarget),
          },
          tolerance: TOL,
          held,
          failures: samples - held,
          allHold: held === samples,
          note: "Each sample uses the core's own glider on the circle and its own angles. The sweep is a small demonstration of the page's exhaustive check over thousands of positions; only P exactly on M or N is unusable.",
        };
      },
    },

    quarter_turn_proof: {
      describe:
        "Rotate B and M a quarter turn about A with the core's own rotate() (sign -1 in screen coordinates) and check that they land exactly on C and M'. Then verify CM' = BM, NM' = NM and AM = AM'; with AN as the shared side, triangles AMN and AM'N are congruent by SSS, so angle MAN and angle NAM' are equal halves of the right angle MAM', each 45°. The optional angleDeg, centre and radius choose the picture.",
      args: SAVED_ARGS,
      run: (args) => {
        const K = core();
        const s = picture(K, args);
        const r = reading(K, s);
        const g = K.compute(s);
        const m = K.measures(g);
        const toC = K.rotate(g.A, g.B, Math.PI / 2, -1);
        const toMp = K.rotate(g.A, g.M, Math.PI / 2, -1);
        const mappedBError = K.dist(toC, g.C);
        const mappedMError = K.dist(toMp, g.Mp);
        const angleNAMp = K.computeAngle(g.A, g.N, g.Mp);
        const angleNCMp = K.computeAngle(g.C, g.N, g.Mp);
        const claims = {
          BgoesToC: near(mappedBError, 0),
          MgoesToMp: near(mappedMError, 0),
          rightAtA: near(m.angleMAMp, Math.PI / 2),
          rightAtC: near(angleNCMp, Math.PI / 2),
          // AN is the side the two triangles share; the core's ANp measures A to C',
          // not a second copy of AN.
          congruentBySSS: near(m.AM, m.AMp) && near(m.MN, m.NMp),
          twoEqualHalves: near(m.angleMAN, Math.PI / 4) && near(angleNAMp, Math.PI / 4)
            && near(m.angleMAN + angleNAMp, Math.PI / 2),
        };
        return {
          ...r,
          mapped: { BgoesTo: pt(toC), MgoesTo: pt(toMp) },
          mappedBError: sig(mappedBError),
          mappedMError: sig(mappedMError),
          congruentLengths: {
            AM: r6(m.AM), AMp: r6(m.AMp),
            AN: r6(m.AN), ACprime: r6(m.ANp),
            MN: r6(m.MN), NMp: r6(m.NMp),
          },
          hintLengths: { CMp: r6(m.CMp), BM: r6(m.BM), CCp: r6(m.CCp), BC: r6(g.C.x - g.B.x) },
          anglesDeg: { ...r.anglesDeg, NAMp: deg(angleNAMp), NCMp: deg(angleNCMp) },
          angleMANPlusNAMpDeg: deg(m.angleMAN + angleNAMp),
          claims,
          allHold: r.usable && Object.values(claims).every(Boolean),
          note: "The core's measures() calls its ANp length the distance from A to C' (the rotated copy of C), so congruentLengths.ACprime prints that number under the name the picture uses; it is not the shared side AN. The hint draws the same rotated points the page draws.",
        };
      },
    },

    degenerate_endpoint: {
      describe:
        "Move P onto M or N (argument \"at\", default \"M\") with the core's real glider and show the honest edge of the construction: angle MPN and angle MAN become NaN because the applet's unclamped acos divides by zero, and A is not finite, while the page's status asks the player to move P away. A nearby angle (179.99° for M, 0.01° for N) still gives angle MAN = 45°, so only the exact endpoints fail.",
      args: '{"at":"M"}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const which = args.at === undefined || args.at === null ? "M" : String(args.at).toUpperCase();
        if (which !== "M" && which !== "N") {
          throw new Error(`argument "at" must be "M" or "N", got ${JSON.stringify(args.at)}`);
        }
        const K = core();
        const start = K.start({ angle: Math.PI / 4 });
        const endpoint = K.onCircle(start.center, start.radius, which === "M" ? Math.PI : 0);
        const moved = K.move(start, { type: "point", name: "P", point: endpoint });
        if (!moved) throw new Error("the core refused the drag to the diameter endpoint");
        const g = K.compute(moved);
        const m = K.measures(g);
        const endpointPoint = which === "M" ? g.M : g.N;
        const nearDeg = which === "M" ? 179.99 : 0.01;
        const nearby = K.measures(K.compute(K.start({ angle: (nearDeg * Math.PI) / 180 })));
        return {
          at: which,
          P: pt(moved.P),
          endpoint: pt(endpointPoint),
          landsOnEndpoint: K.dist(moved.P, endpointPoint) < TOL,
          angleMPN: val(m.angleMPN),
          angleMAN: val(m.angleMAN),
          A: pt(g.A),
          usable: Number.isFinite(m.angleMAN) && K.finite(g.A),
          moves: moved.moves,
          explored: moved.explored,
          result: K.result(moved),
          nearby: {
            angleDeg: r6(nearDeg),
            angleMANDeg: deg(nearby.angleMAN),
            usable: Number.isFinite(nearby.angleMAN),
          },
          pageStatus: "P is sitting on M or N; move it away to build the triangle again.",
          note: "NaN is returned as JSON null. The core deliberately keeps the bytecode's unclamped Math.acos and |det| < 1 parallel cut-off; the page checks angleMAN and writes the status line instead of drawing a broken triangle.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Projective 45 state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("a Projective 45 position must be an object");
  const K = core();
  const center = pointArg(state, "center");
  const radius = numArg(state, "radius");
  if (radius <= 0) throw new Error('saved "radius" must be positive');
  const angle = numArg(state, "angle");
  const P = pointArg(state, "P");
  let optionAngle: number | null = null;
  if (state.options !== undefined && state.options !== null) {
    if (!isPlain(state.options)) throw new Error('saved "options" must be an object');
    const oa = state.options.angle;
    if (oa !== undefined && oa !== null) {
      const n = Number(oa);
      if (typeof oa === "boolean" || !Number.isFinite(n)) {
        throw new Error('saved "options.angle" must be a finite number or null');
      }
      optionAngle = n;
    }
  }
  const base = K.start({ angle });
  const s = K.withGeometry({
    ...base,
    center,
    radius,
    angle,
    P,
    names: typeof state.names === "boolean" ? state.names : base.names,
    premise: typeof state.premise === "boolean" ? state.premise : base.premise,
    statement: typeof state.statement === "boolean" ? state.statement : base.statement,
    hint: typeof state.hint === "boolean" ? state.hint : base.hint,
    options: { angle: optionAngle },
    moves: Math.trunc(numArg(state, "moves", 0)),
    explored: state.explored === true,
  });
  const readingNow = reading(K, s);
  const g = K.compute(s);
  const keys = ["M", "N", "B", "C", "A", "Cp", "Mp"] as const;
  const savedDerived: Record<string, { x: number; y: number } | null> = {};
  let worstDerivedError = 0;
  for (const key of keys) {
    const v = state[key];
    const saved = asPoint(v);
    savedDerived[key] = pt(saved);
    if (saved && K.finite(g[key])) worstDerivedError = Math.max(worstDerivedError, K.dist(saved, g[key]));
  }
  return {
    stateVersion,
    // The fields the page's render() passes to Track.state.
    center: pt(s.center),
    radius: r6(s.radius),
    angle: r6(s.angle),
    angleDeg: deg(s.angle),
    P: pt(s.P),
    names: s.names,
    premise: s.premise,
    statement: s.statement,
    hint: s.hint,
    options: { angle: s.options.angle === null ? null : r6(s.options.angle) },
    moves: s.moves,
    explored: s.explored,
    savedDerived,
    reading: {
      ...readingNow,
      savedDerived: {
        maxError: sig(worstDerivedError),
        agreesWithCore: worstDerivedError < TOL,
      },
      note:
        "Track.state saves the centre, radius, angle and glider point P, the four checkbox settings, the move count, the explored flag and the derived points the page drew. The core rebuilds M, N, B, C, A, C' and M' from P alone and re-measures Thales, the Pythagorean sum and the 45° corner; savedDerived compares the page's copies of those points with that rebuild.",
    },
  };
}
