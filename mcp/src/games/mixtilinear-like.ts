/*
 * run_game_logic actions and saved-position reader for Mixtilinear Like.
 *
 * This is the "mixtilinear-like" sangaku applet (MixtilinearLike), NOT the
 * separate "Mixtilinear Concurrence" applet about three concurrent lines and
 * the centre line MOI, nor the other mixtilinear pages about twice the
 * incircle's radius, three small circles, or BE = BF = ac/p. This applet's only
 * claim is the reciprocal identity
 *
 *     1/q = 1/PQ + 1/QR,   i.e.   q = PQ·QR / (PQ + QR) = PQ·QR / PR,
 *
 * where q is the radius of the circle in the curved corner TQV. Because the
 * formula only uses the two gaps PQ and QR, q is unchanged when the big
 * circle grows (O moves) or when the chord ST slides to a different S: the
 * radius r and the point S cancel out.
 *
 * A faithful quirk of the applet's Compute is also exposed here: it silently
 * exchanges its Q and R fields when Q lies below R (Q.y > R.y). So supplying
 * (Q, R) or (R, Q) gives exactly the same construction, and the labels in the
 * output always put Q above R regardless of which handle the caller supplied.
 *
 * Every number below comes from the game's real core
 * (mixtilinear-like/mixtilinear-like-core.js), copied into
 * src/generated/cores/ at build time. See _shared.ts for the module shape.
 * Coordinates are board units with y growing downwards. This is an
 * illustration: there is no win or loss, only a claim to check.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type Geo = {
  O: Pt; P: Pt; Q: Pt; R: Pt;
  circle: Circle; C: Pt;
  S: Pt; T: Pt; K: Pt; N: Pt; V: Pt; U: Pt;
  bisector: Pt; M: Pt; W: Pt; G: Pt;
  noDraw: boolean; valid: boolean;
  pq: number; qr: number; pr: number; q: number; theta: number;
};
type State = {
  width: number; height: number;
  O: Pt; P: Pt; Q: Pt; R: Pt;
  showNames: boolean; showHint: boolean; checked: boolean; drags: number;
  geo: Geo;
};
type Measure = {
  valid: boolean; noDraw: boolean; tooClose: boolean;
  pq: number; qr: number; pr: number; q: number; r: number; om: number;
  reciprocal: number; expected: number; residual: number;
  tangencyGap: number; perpendicularGap: number; radiusGap: number;
  wOnCircle: number; holds: boolean;
};
interface Core {
  start(options?: Json): State;
  recompute(s: State): State;
  withPoint(s: State, name: string, p: Pt): State;
  compute(input: Json): Geo;
  measure(s: State): Measure;
  checkClaim(s: State): State;
  result(s: State): string | null;
  dist(a: Pt, b: Pt): number;
}

const core = (): Core =>
  cores["mixtilinear-like"].MixtilinearLikeCore as unknown as Core;

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
/** Keep a tiny residual's sign and size rather than printing 0. */
const sig = (v: number): number =>
  !Number.isFinite(v) ? NaN
    : v !== 0 && Math.abs(v) < 1e-4 ? Number(v.toExponential(2))
      : round(v, 9);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: round(p.x), y: round(p.y) }
    : null;
const close = (a: number, b: number, tol = 1e-6): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const samePt = (a: Pt | null | undefined, b: Pt | null | undefined): boolean =>
  !!a && !!b && close(a.x, b.x, 1e-4) && close(a.y, b.y, 1e-4);

/** A board point from the tutor's [x, y] or { x, y }, with finite coordinates. */
function readPoint(v: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${label}" must be [x, y]`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (v && typeof v === "object") {
    const o = v as Json;
    x = Number(o.x); y = Number(o.y);
  } else {
    throw new Error(`argument "${label}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${label}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/**
 * A valid sangaku diagram with P, Q, R on the vertical diameter and gaps
 * PQ = pq, QR = qr. Every placement goes through the core's withPoint, so the
 * applet's geometry is exactly the page's. A bad gap is rejected with a clear
 * message rather than silently producing a noDraw picture.
 */
function buildGaps(C: Core, args: Json): { s: State; pq: number; qr: number } {
  const seed = C.start();
  const width = num(args, "width", seed.width);
  const height = num(args, "height", seed.height);
  if (!(width > 0 && height > 0)) {
    throw new Error("width and height must be positive board sizes");
  }
  const pq = num(args, "pq", 30);
  const qr = num(args, "qr", 100);
  if (!(pq > 0)) throw new Error('"pq" must be positive: P, Q and R must be distinct on the diameter');
  if (!(qr >= 1)) {
    throw new Error('"qr" must be at least 1 board unit: the core will not draw when Q and R are less than a pixel apart');
  }
  const showNames = args.showNames === undefined ? seed.showNames : args.showNames === true;
  const showHint = args.showHint === undefined ? seed.showHint : args.showHint === true;
  let s: State = C.start({ width, height, showNames, showHint });
  const midX = s.P.x;
  const yTop = s.P.y;
  s = C.withPoint(s, "P", { x: midX, y: yTop });
  s = C.withPoint(s, "Q", { x: midX, y: yTop + pq });
  s = C.withPoint(s, "R", { x: midX, y: yTop + pq + qr });
  const m = C.measure(s);
  if (!m.valid || m.noDraw || m.tooClose) {
    throw new Error(
      "these gaps do not give a drawable sangaku: keep PQ positive, QR at least 1, " +
      "and PQ + QR small enough that R stays between P and the bottom of the circle",
    );
  }
  return { s, pq, qr };
}

/** The measurements the core makes at one position, rounded for display. */
function reading(C: Core, s: State) {
  const m = C.measure(s);
  const denom = m.pq + m.qr;
  const formula = denom !== 0 ? (m.pq * m.qr) / denom : NaN;
  return {
    P: pt(s.P), Q: pt(s.Q), R: pt(s.R), O: pt(s.O),
    S: pt(s.geo.S), T: pt(s.geo.T), V: pt(s.geo.V), M: pt(s.geo.M), G: pt(s.geo.G),
    pq: round(m.pq), qr: round(m.qr), pr: round(m.pr),
    q: round(m.q), r: round(m.r),
    reciprocal: round(m.reciprocal, 9),
    expected: round(m.expected, 9),
    residual: sig(m.residual),
    formula: { expression: "q = PQ·QR / (PQ + QR)", value: round(formula), residual: sig(m.q - formula) },
    holds: m.holds,
    tangency: {
      tangencyGap: sig(m.tangencyGap), perpendicularGap: sig(m.perpendicularGap),
      radiusGap: sig(m.radiusGap), wOnCircle: sig(m.wOnCircle),
    },
    valid: m.valid, noDraw: m.noDraw, tooClose: m.tooClose,
    checkedByCore: C.checkClaim(s).checked,
    result: C.result(s),
  };
}

/** Read and validate the optional downward shifts for O in the radius sweep. */
function readShifts(args: Json): number[] {
  const raw = args.shifts === undefined || args.shifts === null
    ? [0, 20, 40, 60, 80, 100]
    : args.shifts;
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('"shifts" must be a non-empty array of non-negative downward moves for O');
  }
  if (raw.length > 20) throw new Error('"shifts" is too long (at most 20)');
  return raw.map((v, i) => {
    const shift = num({ shift: v }, "shift");
    if (!(shift >= 0)) throw new Error(`shifts[${i}] must be non-negative`);
    if (shift > 1000) throw new Error(`shifts[${i}] must not exceed 1000 board units`);
    return shift;
  });
}

export function actions(): GameActions {
  return {
    reciprocal_and_invariance: {
      describe:
        "Build a valid Mixtilinear Like sangaku with gaps PQ = pq and QR = qr (optional width, height, showNames, showHint), then run the real core. Reports PQ, QR, q and the check 1/q = 1/PQ + 1/QR, then moves O down the diameter through `shifts` (default [0,20,40,60,80,100]) to show the radius r and the chord point S change while PQ, QR and q do not. This is the 'mixtilinear-like' sangaku whose claim is this reciprocal identity, not the separate Mixtilinear Concurrence applet about three concurrent lines and the centre line MOI.",
      args: '{ "pq": 30, "qr": 100, "shifts": [0, 20, 40, 60, 80, 100] }',
      run: (args) => {
        const C = core();
        const { s, pq, qr } = buildGaps(C, args);
        const shifts = readShifts(args);
        const base = reading(C, s);
        const sweep = shifts.map((shift, i) => {
          const moved = C.withPoint(s, "O", { x: s.O.x, y: s.O.y + shift });
          const m = C.measure(moved);
          if (!m.valid || m.noDraw || m.tooClose) {
            throw new Error(`shifts[${i}] = ${shift} does not give a drawable diagram; use a smaller shift`);
          }
          return {
            shift: round(shift),
            O: pt(moved.O), radius: round(m.r), S: pt(moved.geo.S),
            pq: round(m.pq), qr: round(m.qr), q: round(m.q),
            reciprocal: round(m.reciprocal, 9), residual: sig(m.residual),
            holds: m.holds,
          };
        });
        const qBase = base.q;
        const qValues = sweep.map((v) => v.q);
        const sxValues = sweep.map((v) => v.S ? v.S.x : NaN);
        const qUnchanged = qValues.every((v) => close(v, qBase, 1e-8));
        const sxChanged = sxValues.some((v) => !close(v, sxValues[0], 1e-6));
        return {
          claim: "1/q = 1/PQ + 1/QR, i.e. q = PQ·QR/(PQ + QR)",
          diagram: base,
          radiusSweep: sweep,
          invariant: {
            qAtStart: round(qBase), qValues, qUnchanged,
            sXValues: sxValues.map((v) => round(v)), sXChanged: sxChanged,
          },
          note:
            `With PQ = ${pq} and QR = ${qr} the real core puts q = PQ·QR/(PQ+QR) = ${base.q}, so 1/q = ${base.reciprocal} equals 1/PQ + 1/QR = ${base.expected} (residual ${base.residual}). ` +
            `Moving O down the diameter takes the big radius from ${base.r} to ${sweep[sweep.length - 1].radius} and slides S from x = ${round(sxValues[0])} to x = ${round(sxValues[sxValues.length - 1])}, yet q stays at ${qBase} at every sample: the formula contains only the two gaps, not r or S. ` +
            "This is the reciprocal-identity sangaku, not the Mixtilinear Concurrence applet (three lines meeting and the centre line MOI). This is an illustration: there is no win or loss.",
        };
      },
    },

    q_r_swap: {
      describe:
        "Build the same Mixtilinear Like sangaku (arguments pq, qr as in reciprocal_and_invariance) and expose the applet's Q/R exchange quirk. Feeds the core the picture with Q and R exchanged (Q below R) and compares it with the original: Compute silently swaps its Q and R fields when Q.y > R.y, so both orders give identical geometry and identical PQ, QR and q, and the output always labels the upper point Q. Also notes that this sangaku is not the Mixtilinear Concurrence applet.",
      args: '{ "pq": 30, "qr": 100 }',
      run: (args) => {
        const C = core();
        const { s } = buildGaps(C, args);
        const direct = C.compute(s);
        const exchangedInput = { ...s, Q: s.R, R: s.Q };
        const exchanged = C.compute(exchangedInput);
        const normalized = C.recompute(exchangedInput as State);
        const fields: Array<[string, keyof Geo]> = [
          ["Q", "Q"], ["R", "R"], ["S", "S"], ["T", "T"],
          ["V", "V"], ["M", "M"], ["G", "G"], ["bisector", "bisector"],
        ];
        const pointChecks = fields.map(([name, key]) => ({
          field: name,
          direct: pt(direct[key] as Pt),
          afterExchange: pt(exchanged[key] as Pt),
          matches: samePt(direct[key] as Pt, exchanged[key] as Pt),
        }));
        const numberChecks = (["pq", "qr", "pr", "q", "theta"] as const).map((key) => ({
          field: key,
          direct: round(direct[key]),
          afterExchange: round(exchanged[key]),
          matches: close(direct[key], exchanged[key], 1e-8),
        }));
        const upperIsQ = samePt(exchanged.Q, s.Q) && samePt(exchanged.R, s.R);
        const relabelled = samePt(normalized.Q, s.Q) && samePt(normalized.R, s.R);
        return {
          supplied: { Q: pt(exchangedInput.Q), R: pt(exchangedInput.R), note: "Q supplied below R" },
          afterCoreCompute: { Q: pt(exchanged.Q), R: pt(exchanged.R), note: "core puts the upper point in Q" },
          afterRecompute: { Q: pt(normalized.Q), R: pt(normalized.R) },
          upperPointIsQ: upperIsQ,
          recomputeRelabels: relabelled,
          directPoints: { Q: pt(direct.Q), R: pt(direct.R), S: pt(direct.S), M: pt(direct.M) },
          pointChecks,
          numberChecks,
          identical: pointChecks.every((c) => c.matches) && numberChecks.every((c) => c.matches),
          note:
            "The applet's Compute exchanges its Q and R fields whenever Q.y > R.y, so handing it (Q, R) or (R, Q) produces the same diagram, the same PQ, QR and q, and an output whose Q is always the upper of the two points. " +
            `Here the supplied lower point ${JSON.stringify(pt(exchangedInput.Q))} comes back as R and the supplied upper point ${JSON.stringify(pt(exchangedInput.R))} comes back as Q (relabelled by recompute: ${relabelled}). ` +
            "The reciprocal identity this sangaku proves is 1/q = 1/PQ + 1/QR; do not confuse it with the Mixtilinear Concurrence applet about three concurrent lines and MOI. This is an illustration: there is no win or loss.",
        };
      },
    },
  };
}

/** Echo Track.state's saved fields and re-measure the diagram with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Mixtilinear Like state version ${stateVersion}`);
  }
  const C = core();
  const src = state && typeof state === "object" && !Array.isArray(state) ? state : {};
  const seed = C.start();
  let savedReadable = true;
  const savedPoint = (v: unknown, fallback: Pt, label: string): Pt => {
    try { return readPoint(v, label); } catch { savedReadable = false; return fallback; }
  };
  const numOr = (v: unknown, fallback: number): number => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  const boolOr = (v: unknown, fallback: boolean): boolean =>
    typeof v === "boolean" ? v : fallback;

  const O = savedPoint(src.O, seed.O, "saved O");
  const P = savedPoint(src.P, seed.P, "saved P");
  const Q = savedPoint(src.Q, seed.Q, "saved Q");
  const R = savedPoint(src.R, seed.R, "saved R");
  const width = numOr(src.width, seed.width);
  const height = numOr(src.height, seed.height);
  const showNames = boolOr(src.showNames, seed.showNames);
  const showHint = boolOr(src.showHint, seed.showHint);
  const checked = boolOr(src.checked, false);
  const drags = numOr(src.drags, 0);

  let s: State = { ...C.start({ width, height, showNames, showHint }), O, P, Q, R, checked, drags };
  s = C.recompute(s);
  const r = reading(C, s);
  const savedGeo = src.geo && typeof src.geo === "object" && !Array.isArray(src.geo)
    ? src.geo as Json : null;
  const savedNumber = (v: unknown): number | null => {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const geoChecks = savedGeo ? ([
    ["pq", savedNumber(savedGeo.pq), r.pq],
    ["qr", savedNumber(savedGeo.qr), r.qr],
    ["pr", savedNumber(savedGeo.pr), r.pr],
    ["q", savedNumber(savedGeo.q), r.q],
  ] as Array<[string, number | null, number]>).map(([field, saved, actual]) => ({
    field,
    saved,
    core: round(actual),
    matches: saved !== null && close(saved, actual, 1e-6),
  })) : [];

  return {
    stateVersion,
    // The fields Track.state saved, echoed as written (points rounded for display).
    width: round(width), height: round(height),
    O: pt(O), P: pt(P), Q: pt(Q), R: pt(R),
    showNames, showHint, checked, drags,
    savedGeo: savedGeo ? {
      pq: savedNumber(savedGeo.pq), qr: savedNumber(savedGeo.qr),
      pr: savedNumber(savedGeo.pr), q: savedNumber(savedGeo.q),
      r: savedNumber(savedGeo.r === undefined ? (savedGeo.circle as Json | undefined)?.r : savedGeo.r),
      S: pt(savedGeo.S as Pt | undefined), M: pt(savedGeo.M as Pt | undefined),
      noDraw: savedGeo.noDraw === true, valid: savedGeo.valid === true,
    } : null,
    result: C.result(s),
    savedReadable,
    // What the real core measures at exactly the saved handles.
    reading: r,
    savedGeoChecks: geoChecks,
    savedGeoMatchesCore: geoChecks.length > 0 && geoChecks.every((c) => c.matches),
    note: !savedReadable
      ? "Some saved points could not be read, so the core's opening picture was used for the reading."
      : !r.valid || r.noDraw
        ? "The saved handles do not give a drawable sangaku (Q and R are less than a pixel apart, or R is not between P and the bottom of the circle), so q cannot be measured here."
        : `Track.state saved O, P, Q, R, the two display flags, the checked flag and the drag count, but not the measurements. The core rebuilds the diagram: PQ = ${r.pq}, QR = ${r.qr}, q = PQ·QR/(PQ+QR) = ${r.q}, so 1/q = ${r.reciprocal} = 1/PQ + 1/QR = ${r.expected} (residual ${r.residual}).` +
        (!r.holds && r.valid
          ? " The core's tangency check (holds) is false here: these saved handles break the sangaku's geometric assumptions (for example O off the line PQR, so the chord is not perpendicular to the diameter). The reciprocal identity still holds because q comes from the formula, as the page's math section notes."
          : "") +
        " This is the reciprocal-identity sangaku, not the Mixtilinear Concurrence applet. This is an illustration: there is no win or loss.",
  };
}
