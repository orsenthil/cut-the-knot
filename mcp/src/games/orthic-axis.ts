/*
 * run_game_logic actions and saved-position reader for Orthic Axis.
 *
 * The real core is orthic-axis/orthic-axis-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * For a triangle ABC the feet of the altitudes form the orthic triangle;
 * the side HaHb meets AB at L. The perpendicular to AB at L meets BC at La
 * (squareL.p) and AC at Lb (squareL.q), and those two points are the same
 * distance from L. Turning each a quarter turn about L drops it onto AB, so
 * centre L and the four points are an inscribed square with a diagonal on AB.
 * Doing the same on BC and CA gives M and N, and the twice signed area of
 * LMN is zero: the three centres lie on the orthic axis. The core transcribes
 * the applet's own GeoSDoub.Intersect, which returns NaN when the determinant
 * of a line pair is below 1; for a right triangle the orthocentre coincides
 * with a vertex, Ha (or Hb/Hc) is NaN and describe() falls back to a message.
 * Coordinates are the applet's 500 by 500 board, y downward. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Flags = {
  showNames: boolean;
  showOrthic: boolean;
  showAltitudes: boolean;
  showSquare: boolean;
};
type State = { A: Pt; B: Pt; C: Pt } & Flags;
type Square = {
  centre: Pt; perpendicular: Pt; p: Pt; q: Pt;
  rotatedP: Pt; rotatedQ: Pt; valid: boolean;
};
type Figure = {
  A: Pt; B: Pt; C: Pt; H: Pt; Ha: Pt; Hb: Pt; Hc: Pt;
  L: Pt; M: Pt; N: Pt;
  squareL: Square; squareM: Square; squareN: Square;
  orthicValid: boolean; axisValid: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; QUARTER: number;
  finite(p: Pt): boolean;
  sub(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  area2(p: Pt, q: Pt, r: Pt): number;
  start(): State;
  compute(s: State): Figure;
  describe(f: Figure): string;
};

const core = (): Core => cores["orthic-axis"].OrthicAxisCore as unknown as Core;

/* Keep ordinary coordinates readable; keep residuals' size and sign. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const cn = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? r6(v) : null;
const rp = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const TOL = 1e-6;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isPointLike = (v: unknown): boolean =>
  isPlain(v) && Number.isFinite(Number(v.x)) && Number.isFinite(Number(v.y)) &&
  (typeof v.x === "number" || typeof v.x === "string") &&
  (typeof v.y === "number" || typeof v.y === "string");

/** A strict point for action arguments: the page's {x,y} or a tutor's [x,y]. */
function readPoint(C: Core, raw: unknown, label: string, fallback: Pt): Pt {
  if (raw === undefined || raw === null) return { x: fallback.x, y: fallback.y };
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  if (x < 0 || x > C.WIDTH || y < 0 || y > C.HEIGHT) {
    throw new Error(`"${label}" lies off the ${C.WIDTH} by ${C.HEIGHT} board`);
  }
  return { x, y };
}

/** A lenient point for a saved record; damaged fields fall back to the start. */
const savedPoint = (v: unknown, fallback: Pt): Pt =>
  isPointLike(v) ? { x: Number((v as Json).x), y: Number((v as Json).y) } : fallback;

/** The four display flags, from strict action args or a lenient saved record. */
function readFlags(raw: Json, home: Flags): Flags {
  return {
    showNames: raw.showNames === undefined ? home.showNames : !!raw.showNames,
    showOrthic: raw.showOrthic === undefined ? home.showOrthic : !!raw.showOrthic,
    showAltitudes: raw.showAltitudes === undefined ? home.showAltitudes : !!raw.showAltitudes,
    showSquare: raw.showSquare === undefined ? home.showSquare : !!raw.showSquare,
  };
}

/** A core state from validated corners plus the four display flags. */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const home = C.start();
  const A = readPoint(C, args.A, "A", home.A);
  const B = readPoint(C, args.B, "B", home.B);
  const Cc = readPoint(C, args.C, "C", home.C);
  if (Math.abs(C.area2(A, B, Cc)) < 1e-6) {
    throw new Error("A, B and C must be distinct, non-collinear points of a triangle");
  }
  return { A, B, C: Cc, ...readFlags(args, home) };
}

/** Perpendicular distance from p to the (non-degenerate) line through a and b. */
function toLine(C: Core, p: Pt, a: Pt, b: Pt): number {
  return Math.abs(C.area2(a, b, p)) / C.dist(a, b);
}

/** The page's construction, measured entirely with the core. */
function measure(C: Core, f: Figure) {
  const scale = Math.max(C.dist(f.A, f.B), C.dist(f.B, f.C), C.dist(f.C, f.A));
  const sq = f.squareL;
  const radLa = C.dist(sq.centre, sq.p);
  const radLb = C.dist(sq.centre, sq.q);
  const radRa = C.dist(sq.centre, sq.rotatedP);
  const radRb = C.dist(sq.centre, sq.rotatedQ);
  const eq = Math.abs(radLa - radLb);
  const area = C.area2(f.L, f.M, f.N);
  const relative = area / scale;
  const onAB = C.finite(sq.rotatedP) && C.finite(sq.rotatedQ)
    ? Math.max(toLine(C, sq.rotatedP, f.A, f.B), toLine(C, sq.rotatedQ, f.A, f.B))
    : NaN;
  return {
    orthocenter: rp(f.H),
    altitudeFeet: { Ha: rp(f.Ha), Hb: rp(f.Hb), Hc: rp(f.Hc) },
    centres: { L: rp(f.L), M: rp(f.M), N: rp(f.N) },
    valid: { orthicValid: f.orthicValid, axisValid: f.axisValid, squareLValid: sq.valid },
    inscribedSquareAtL: {
      centre: rp(sq.centre),
      onBC_La: rp(sq.p),
      onAC_Lb: rp(sq.q),
      rotatedOntoAB: { fromLa: rp(sq.rotatedP), fromLb: rp(sq.rotatedQ) },
      radii: { La: cn(radLa), Lb: cn(radLb), fromLa: cn(radRa), fromLb: cn(radRb) },
      side: cn(C.dist(sq.p, sq.rotatedP)),
      equidistanceResidual: sig(eq),
      equidistant: f.squareL.valid && eq < TOL * Math.max(1, scale),
      quarterTurnOnABResidual: sig(onAB),
      quarterTurnOnAB: f.squareL.valid && onAB < TOL * Math.max(1, scale),
    },
    orthicAxis: {
      twiceSignedArea: sig(area),
      relativeToLongestSide: sig(relative),
      scale: cn(scale),
      collinear: f.axisValid && Math.abs(relative) < TOL,
    },
    describe: C.describe(f),
  };
}

/** Which corner, if any, holds a right angle (cosine within 1e-7 of zero). */
function rightAngle(C: Core, s: State): { vertex: "A" | "B" | "C"; degrees: number } | null {
  const at = (P: Pt, Q: Pt, R: Pt): { cos: number; degrees: number } => {
    const u = C.sub(Q, P), v = C.sub(R, P);
    const nu = Math.hypot(u.x, u.y), nv = Math.hypot(v.x, v.y);
    const cos = (u.x * v.x + u.y * v.y) / (nu * nv);
    return { cos, degrees: (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI };
  };
  for (const [vertex, P, Q, R] of [
    ["A", s.A, s.B, s.C], ["B", s.B, s.A, s.C], ["C", s.C, s.A, s.B],
  ] as ["A" | "B" | "C", Pt, Pt, Pt][]) {
    const { cos, degrees } = at(P, Q, R);
    if (Math.abs(cos) < 1e-7) return { vertex, degrees: r6(degrees) };
  }
  return null;
}

export function actions(): GameActions {
  return {
    orthic_axis: {
      describe:
        "For a triangle ABC (each {x,y} or [x,y] on the page's 500 by 500 board), drop the altitudes to Ha, Hb, Hc and meet the orthic side HaHb with AB at L. The real core draws the perpendicular to AB at L, finds La on BC and Lb on AC, turns each a quarter turn about L onto AB, and reports that all four points are the same distance from L (an inscribed square); it then checks that L, M and N from the three sides have zero signed area, the orthic axis. Omit a corner to use the saved page position; a right triangle is handled by right_angle_guard.",
      args: '{"A":[288.7142857142857,333.3333333333333],"B":[285.7142857142857,200],"C":[83.33333333333333,395.8333333333333]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const f = C.compute(s);
        if (!f.orthicValid || !f.squareL.valid || !f.axisValid || !C.finite(f.L)) {
          throw new Error(
            "a line pair is parallel (the applet's Intersect returns NaN), so there is no square or axis here; "
            + "use right_angle_guard for this right triangle, or move a corner",
          );
        }
        const reading = measure(C, f);
        const pL = reading.centres.L!;
        return {
          triangle: { A: rp(s.A), B: rp(s.B), C: rp(s.C) },
          display: {
            showNames: s.showNames, showOrthic: s.showOrthic,
            showAltitudes: s.showAltitudes, showSquare: s.showSquare,
          },
          ...reading,
          note:
            `L is at (${pL.x}, ${pL.y}); La and Lb are the same radius from it `
            + `(difference ${reading.inscribedSquareAtL.equidistanceResidual}), and their quarter turns land on AB `
            + `(residual ${reading.inscribedSquareAtL.quarterTurnOnABResidual}). `
            + `The three centres have twice signed area ${reading.orthicAxis.twiceSignedArea} `
            + `(${reading.orthicAxis.relativeToLongestSide} of the longest side), so they share the orthic axis.`,
        };
      },
    },

    right_angle_guard: {
      describe:
        "Take a right triangle to show why the applet's own GeoSDoub.Intersect fails: the orthocenter sits on the right-angle vertex, one altitude foot becomes NaN and every later centre is NaN. The core sets orthicValid and axisValid false and describe() returns a safe message instead of numbers; pass A, B, C with a right angle at one of them (default at A) or this action refuses.",
      args: '{"A":[200,200],"B":[200,400],"C":[400,200]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const right = rightAngle(C, s);
        if (!right) {
          throw new Error("this action needs a right angle at A, B or C; use orthic_axis for a general triangle");
        }
        const f = C.compute(s);
        const named: [string, Pt][] = [
          ["H", f.H], ["Ha", f.Ha], ["Hb", f.Hb], ["Hc", f.Hc],
          ["L", f.L], ["M", f.M], ["N", f.N],
          ["La (squareL.p)", f.squareL.p], ["Lb (squareL.q)", f.squareL.q],
        ];
        const nanPoints = named.filter(([, p]) => !C.finite(p)).map(([name]) => name);
        const guardTriggered = !f.orthicValid || !C.finite(f.L);
        return {
          triangle: { A: rp(s.A), B: rp(s.B), C: rp(s.C) },
          rightAngleAt: right.vertex,
          rightAngleDegrees: right.degrees,
          orthocenter: rp(f.H),
          rightAngleVertexIsOrthocenter: C.dist(f.H, s[right.vertex]) < 1e-6,
          altitudeFeet: { Ha: rp(f.Ha), Hb: rp(f.Hb), Hc: rp(f.Hc) },
          centres: { L: rp(f.L), M: rp(f.M), N: rp(f.N) },
          valid: { orthicValid: f.orthicValid, axisValid: f.axisValid, squareLValid: f.squareL.valid },
          nanPoints,
          guardTriggered,
          describe: C.describe(f),
          note:
            `With the right angle at ${right.vertex} (${right.degrees} degrees), the orthocenter is that vertex and one foot of the altitude is NaN, so Intersect cannot place L, M or N. `
            + `The core flags this (orthicValid ${f.orthicValid}, axisValid ${f.axisValid}) and its describe() answers "${C.describe(f)}" instead of printing NaN.`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved and re-measure that same picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Orthic Axis state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Orthic Axis position must be an object");
  const C = core();
  const home = C.start();
  const A = savedPoint(state.A, home.A);
  const B = savedPoint(state.B, home.B);
  const Cc = savedPoint(state.C, home.C);
  const flags = readFlags(state, home);
  const s: State = { A, B, C: Cc, ...flags };
  const f = C.compute(s);
  const savedReadable = isPointLike(state.A) && isPointLike(state.B) && isPointLike(state.C)
    && ["showNames", "showOrthic", "showAltitudes", "showSquare"]
      .every((key) => typeof state[key] === "boolean");
  const reading = measure(C, f);
  return {
    stateVersion,
    A: rp(A), B: rp(B), C: rp(Cc),
    ...flags,
    savedReadable,
    ...reading,
    note: !savedReadable
      ? "Some saved fields could not be read, so the opening values were substituted and the readings below come from them."
      : `Track.state saved the three draggable corners and four display flags. The core rebuilds the orthocenter, the altitude feet, the centres L, M, N and the inscribed square at L, reporting the La/Lb radius difference ${reading.inscribedSquareAtL.equidistanceResidual} and the orthic-axis area ${reading.orthicAxis.twiceSignedArea}. This is an illustration with no win or loss.`,
  };
}
