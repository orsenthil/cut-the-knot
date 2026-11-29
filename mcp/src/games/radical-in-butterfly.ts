/*
 * run_game_logic actions and saved-position reader for Radical In Butterfly.
 *
 * The real core is radical-in-butterfly/radical-in-butterfly-core.js, copied
 * into src/generated/cores/ at build time. It is the applet's Compute() drawn
 * as plain data: M = AB ∩ CD, PQ is the horizontal chord through M cut from
 * the circle, X = AD ∩ PQ and Y = BC ∩ PQ. Reflecting B, C and the circle in
 * M gives B', C' and T'; the page's Butterfly-theorem proof needs M to be the
 * midpoint of PQ, which the applet only draws when M is on the vertical
 * diameter. Every number reported here is measured by that core; see
 * _shared.ts for the module shape and docs/contracts.md §4 for positions.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circ = { center: Pt; radius: number };
type Flags = { names: boolean; reflections: boolean; radicals: boolean };
type State = {
  width: number; height: number; center: Pt; radius: number;
  A: Pt; B: Pt; C: Pt; D: Pt; flags: Flags; explored: boolean;
};
type Residuals = {
  powerGap: number; powerGapReflected: number; pq: number; xy: number;
  midpointPQ: number; midpointXY: number; concurrence: number; cyclic: boolean;
};
type Claims = {
  midpointPQ: boolean; power: boolean; powerReflected: boolean;
  reflectedCircle: boolean; cyclic: boolean; concurrent: boolean; midpointXY: boolean;
};
type Geometry = {
  defined: boolean; chord: boolean; finished: boolean;
  M: Pt | null; P: Pt | null; Q: Pt | null; X: Pt | null; Y: Pt | null;
  Bp: Pt | null; Cp: Pt | null; T: Circ | null; S: Circ | null;
  claims: Claims; residuals: Residuals;
};
type Core = {
  WIDTH: number; HEIGHT: number; CX: number; CY: number; RADIUS: number;
  ANGLES: Record<string, number>; NAMES: string[];
  start(options?: Json): State;
  move(s: State, m: Json): State | null;
  onCircle(s: State, p: Pt): Pt;
  intersectLines(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  lineCircle(center: Pt, radius: number, p: Pt, q: Pt): Pt[] | null;
  circleCircle(c: Pt, r: number, c2: Pt, r2: number): Pt[] | null;
  circumcenter(a: Pt, b: Pt, c: Pt): Pt | null;
  orientation(a: Pt, b: Pt, c: Pt): number;
  reflect(p: Pt, m: Pt): Pt;
  compute(s: State): Geometry;
  claims(s: State): Claims & { done: boolean; defined: boolean; residuals: Residuals };
  result(s: State): string | null;
};

const core = (): Core =>
  cores["radical-in-butterfly"].RadicalInButterflyCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circ = (c: Circ | null | undefined): Circ | null => {
  const center = c ? pt(c.center) : null;
  return center && c && Number.isFinite(c.radius) ? { center, radius: r6(c.radius) } : null;
};
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finitePt = (p: Pt | null | undefined): p is Pt =>
  !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const between = (a: Pt | null, b: Pt | null): number =>
  finitePt(a) && finitePt(b) ? Math.hypot(a.x - b.x, a.y - b.y) : NaN;

const OPENING_NOTE =
  "The core is the applet's Compute(): M is AB ∩ CD, PQ is the horizontal chord through M, X = AD ∩ PQ and Y = BC ∩ PQ, B' and C' are the reflections of B and C in M, and T' is the reflected circle. start() re-projects any supplied corner onto the fixed 420 x 320 circle, and the applet's Intersect treats a determinant below one board unit as no crossing.";
const CLAIMS_NOTE =
  "Power of a point gives AM × BM = CM × DM and reflection gives AM × B'M = C'M × DM, which makes A, B', C', D concyclic; those two hold for every figure. The Butterfly equalities (M bisects PQ, T' passes through P and Q, MX = MY and the three radical axes concur) hold only when M lies on the vertical diameter, so the core reports the gaps beside each yes/no claim.";
const CORRECTION_NOTE =
  "The page states that M bisects PQ, but the applet draws the horizontal chord through M: its midpoint is the foot of the perpendicular from the centre, so M bisects PQ only on the vertical diameter. The starting angles put M off that line, so MX ≠ MY and the reflected circle misses P and Q; drag until M reaches the diameter. If the horizontal line misses the circle the applet uses fake ends at the canvas edges instead of a chord, as the fallback figure shows.";
const TRUE_NOTE =
  "Both chords are drawn through a point M on the vertical diameter, so the horizontal through M is bisected by M and all seven core claims hold at once. The gap figures are the core's own residuals.";
const DRAG_NOTE =
  "Solving CD ∩ (vertical diameter) and taking the other circle crossing of that point with B fixes a drag of A that lands M on the diameter: the core's move() snaps the target onto the circle and recomputes, turning the Butterfly claims on. Supply handle and target to drag to a place of your own instead.";
const POSITION_NOTE =
  "Track.state saves the whole plain-data figure: board size, centre and circle, the four draggable corners, the three drawing flags and the explored marker. The core re-projects those corners onto its fixed circle and re-measures M, PQ, X, Y, the reflections and all seven claims.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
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

/** A real core state; omitted corners keep the page's opening figure. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners and options");
  const opening = C.start();
  const flagInput = args.flags === undefined || args.flags === null ? opening.flags : args.flags;
  if (!isPlain(flagInput)) {
    throw new Error('argument "flags" must be an object of names, reflections and radicals booleans');
  }
  const flags: Json = {};
  for (const name of Object.keys(opening.flags)) {
    const v = (flagInput as Json)[name];
    if (v !== undefined && v !== null && typeof v !== "boolean") {
      throw new Error(`argument "flags.${name}" must be a boolean`);
    }
    flags[name] = v === undefined || v === null ? opening.flags[name as keyof Flags] : v;
  }
  const corner = (name: "A" | "B" | "C" | "D"): Pt => pointArg(args, name, opening[name]);
  const explored = args.explored === undefined || args.explored === null
    ? opening.explored : Boolean(args.explored);
  return C.start({
    A: corner("A"), B: corner("B"), C: corner("C"), D: corner("D"), flags, explored,
  });
}

/** The two circle crossings of the line through M at a given angle. */
function crossingsAt(C: Core, center: Pt, radius: number, M: Pt, angle: number): [Pt, Pt] {
  if (!Number.isFinite(angle)) throw new Error("a chord angle must be a finite number");
  const dir = { x: Math.cos(angle), y: Math.sin(angle) };
  const p = { x: M.x - 200 * dir.x, y: M.y - 200 * dir.y };
  const q = { x: M.x + 200 * dir.x, y: M.y + 200 * dir.y };
  const hits = C.lineCircle(center, radius, p, q);
  if (!hits || hits.length < 2 || !finitePt(hits[0]) || !finitePt(hits[1])) {
    throw new Error(`the line through M at angle ${r6(angle)} does not cut the circle twice`);
  }
  return [hits[0], hits[1]];
}

/** Everything the core can say about one figure, rounded only for printing. */
function geometryReading(C: Core, s: State) {
  const g = C.compute(s);
  const c = C.claims(s);
  const midPQ: Pt | null = finitePt(g.P) && finitePt(g.Q)
    ? { x: (g.P.x + g.Q.x) / 2, y: (g.P.y + g.Q.y) / 2 } : null;
  const midXY: Pt | null = finitePt(g.X) && finitePt(g.Y)
    ? { x: (g.X.x + g.Y.x) / 2, y: (g.X.y + g.Y.y) / 2 } : null;
  const claims: Claims = {
    midpointPQ: c.midpointPQ, power: c.power, powerReflected: c.powerReflected,
    reflectedCircle: c.reflectedCircle, cyclic: c.cyclic,
    concurrent: c.concurrent, midpointXY: c.midpointXY,
  };
  return {
    defined: c.defined,
    chord: g.chord,
    finished: g.finished,
    result: C.result(s),
    points: {
      M: pt(g.M), P: pt(g.P), Q: pt(g.Q), X: pt(g.X), Y: pt(g.Y),
      Bp: pt(g.Bp), Cp: pt(g.Cp), midpointPQ: pt(midPQ), midpointXY: pt(midXY),
    },
    circles: {
      original: circ({ center: s.center, radius: s.radius }),
      reflected: circ(g.T),
      throughABpCpD: circ(g.S),
    },
    distances: {
      MX: r6(between(g.M, g.X)), MY: r6(between(g.M, g.Y)),
      mToMidPQ: r6(between(g.M, midPQ)), mToMidXY: r6(between(g.M, midXY)),
      offVerticalDiameter: finitePt(g.M) ? r6(g.M.x - s.center.x) : NaN,
      pq: r6(c.residuals.pq), xy: r6(c.residuals.xy),
    },
    claims,
    residuals: {
      powerGap: r6(c.residuals.powerGap),
      powerGapReflected: r6(c.residuals.powerGapReflected),
      midpointPQ: r6(c.residuals.midpointPQ),
      midpointXY: r6(c.residuals.midpointXY),
      concurrence: r6(c.residuals.concurrence),
      cyclic: c.residuals.cyclic === true,
    },
  };
}

const SAVED_ARGS =
  '{"A":[146.9036639479967,109.83327082073605],"B":[280.0383490851637,234.76915288562645],' +
  '"C":[244.9881995305225,91.53101417039665],"D":[145.3502371486586,240.64976285134156]}';

export function actions(): GameActions {
  return {
    butterfly_claims: {
      describe:
        "Take four points A, B, C, D on the circle (each [x, y] or { x, y } in the page's 420 x 320 board; omit any for the page's opening figure) and the core builds the butterfly: M = AB ∩ CD, PQ is the horizontal chord through M, X = AD ∩ PQ and Y = BC ∩ PQ. It reports all seven of the page's claims — M bisects PQ, MX = MY, AM × BM = CM × DM, the reflected power product, the reflected circle through P and Q, A B' C' D concyclic, and the three radical axes concurrent — with the core's residual gaps, the constructed points and the honest done flag. The figure saved by the real page is used when no corners are given.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          board: { width: s.width, height: s.height, center: pt(s.center), radius: r6(s.radius) },
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          flags: { ...s.flags },
          explored: s.explored,
          ...geometryReading(C, s),
          note: `${CLAIMS_NOTE} ${OPENING_NOTE}`,
        };
      },
    },

    true_bisector: {
      describe:
        "Draw a figure where M really bisects PQ: choose offset, the vertical distance of M from the circle's centre, and angleAB and angleCD in radians for the two chords through M (defaults -30, 0.6 and -0.5). The core's own line-circle crossings place the four corners, so with M on the vertical diameter every page claim holds at once, including MX = MY and concurrence; supply flags: { reflections: true, radicals: true } to see the core's done flag too. An offset that reaches past the circle, or chords that miss it, is refused.",
      args: '{"offset":-30,"angleAB":0.6,"angleCD":-0.5,"flags":{"names":true,"reflections":true,"radicals":true}}',
      run: (args) => {
        const C = core();
        const base = readState(C, args);
        const offset = numArg(args, "offset", -30);
        const angleAB = numArg(args, "angleAB", 0.6);
        const angleCD = numArg(args, "angleCD", -0.5);
        if (Math.abs(offset) >= base.radius) {
          throw new Error(`offset must be inside the circle of radius ${r6(base.radius)}, got ${r6(offset)}`);
        }
        const M = { x: base.center.x, y: base.center.y + offset };
        const ab = crossingsAt(C, base.center, base.radius, M, angleAB);
        const cd = crossingsAt(C, base.center, base.radius, M, angleCD);
        const s = C.start({
          A: ab[0], B: ab[1], C: cd[0], D: cd[1], flags: base.flags, explored: base.explored,
        });
        const reading = geometryReading(C, s);
        const cl = reading.claims;
        return {
          construction: {
            targetM: pt(M), angleAB, angleCD,
            corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          },
          ...reading,
          bisectsPQ: cl.midpointPQ,
          butterflyHolds: cl.midpointXY,
          allPageClaimsHold: cl.midpointPQ && cl.midpointXY && cl.power &&
            cl.reflectedCircle && cl.cyclic && cl.concurrent,
          note: TRUE_NOTE,
        };
      },
    },

    horizontal_chord_correction: {
      describe:
        "Show the correction the tests found in the applet. With four corners (the saved figure by default) the core measures how far M is from the vertical diameter and from the midpoint of its horizontal chord PQ, and compares MX with MY; power and concyclicity still hold, but the Butterfly equalities fail. A second figure with M beyond the circle shows the applet's fallback: when the horizontal misses the circle it uses fake ends at the canvas edges, P = (0, M.y) and Q = (width, M.y), instead of a chord.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const reading = geometryReading(C, s);
        const missM = { x: s.center.x, y: s.center.y + 1.3 * s.radius };
        const ab = crossingsAt(C, s.center, s.radius, missM, Math.PI / 2 - 0.35);
        const cd = crossingsAt(C, s.center, s.radius, missM, Math.PI / 2 + 0.35);
        const fallbackState = C.start({ A: ab[0], B: ab[1], C: cd[0], D: cd[1] });
        const fallbackReading = geometryReading(C, fallbackState);
        return {
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          M: reading.points.M,
          offVerticalDiameter: reading.distances.offVerticalDiameter,
          mToMidPQ: reading.distances.mToMidPQ,
          mToMidXY: reading.distances.mToMidXY,
          MX: reading.distances.MX,
          MY: reading.distances.MY,
          claims: reading.claims,
          powerStillHolds: reading.claims.power && reading.claims.cyclic,
          fallback: {
            chord: fallbackReading.chord,
            points: {
              M: fallbackReading.points.M,
              P: fallbackReading.points.P,
              Q: fallbackReading.points.Q,
              midpointPQ: fallbackReading.points.midpointPQ,
            },
            claims: fallbackReading.claims,
          },
          note: CORRECTION_NOTE,
        };
      },
    },

    drag_to_bisector: {
      describe:
        "Drag one corner onto the circle (handle A/B/C/D, default A) and watch the claims change. By default the target is solved from the core: M0 is the other diagonal's crossing with the vertical diameter, and the new corner is the other circle crossing of the line through M0 and the corner on this diagonal, which puts M on the diameter and turns all the Butterfly claims on. Give target: [x, y] to drag elsewhere instead; the core snaps it back onto the circle before recomputing.",
      args: '{}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const handle = args.handle === undefined || args.handle === null ? "A" : String(args.handle);
        if (!["A", "B", "C", "D"].includes(handle)) {
          throw new Error(`argument "handle" must be one of A, B, C, D, got ${JSON.stringify(args.handle)}`);
        }
        const name = handle as "A" | "B" | "C" | "D";
        const onAB = name === "A" || name === "B";
        const partner = onAB ? (name === "A" ? "B" : "A") : (name === "C" ? "D" : "C");
        const crossNames: ["A" | "B" | "C" | "D", "A" | "B" | "C" | "D"] =
          onAB ? ["C", "D"] : ["A", "B"];
        const M0 = C.intersectLines(
          s[crossNames[0]], s[crossNames[1]],
          { x: s.center.x, y: s.center.y - 1000 },
          { x: s.center.x, y: s.center.y + 1000 },
        );
        if (!finitePt(M0)) throw new Error("the other diagonal is parallel to the vertical diameter");
        const hits = C.lineCircle(s.center, s.radius, s[partner as "A" | "B" | "C" | "D"], M0);
        const solved = hits
          ? hits.find((h) => between(h, s[partner as "A" | "B" | "C" | "D"]) > 1e-3) ?? null
          : null;
        if (!solved) throw new Error("the solved drag line does not cut the circle twice");
        const custom = args.target !== undefined && args.target !== null;
        const target = custom ? pointArg(args, "target", solved) : solved;
        const moved = C.move(s, { type: "point", name, point: target });
        if (!moved) throw new Error("the core refused that drag");
        const before = geometryReading(C, s);
        const after = geometryReading(C, moved);
        return {
          handle,
          partner,
          crossedDiagonal: crossNames.join(" and "),
          verticalCrossing: pt(M0),
          solvedTarget: pt(solved),
          usedTarget: pt(target),
          snappedToCircle: between(target, moved[name]) < 1e-6,
          before: { corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) }, ...before },
          after: { corners: { A: pt(moved.A), B: pt(moved.B), C: pt(moved.C), D: pt(moved.D) }, ...after },
          reachedAxis: after.claims.midpointPQ,
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that figure with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Radical In Butterfly state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state);
  const savedPt = (key: string): Pt | null => {
    const v = state[key];
    if (v === undefined || v === null) return null;
    return pt(pointArg(state, key, s.center));
  };
  return {
    stateVersion,
    // The fields the page saved with Track.state.
    width: numArg(state, "width", s.width),
    height: numArg(state, "height", s.height),
    center: pt(pointArg(state, "center", s.center)),
    radius: r6(numArg(state, "radius", s.radius)),
    A: savedPt("A"), B: savedPt("B"), C: savedPt("C"), D: savedPt("D"),
    flags: { ...s.flags },
    explored: s.explored,
    // The core's reading of the same four corners.
    reading: {
      ...geometryReading(C, s),
      note: `${POSITION_NOTE} ${CORRECTION_NOTE}`,
    },
  };
}
