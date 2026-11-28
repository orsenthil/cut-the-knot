/*
 * run_game_logic actions and saved-position reader for Poncelet Chain.
 *
 * The real core is poncelet-chain/poncelet-chain-core.js, copied into
 * src/generated/cores/ at build time. Its state is five plain points: the two
 * circle centres, a blue point on each circumference that fixes each radius,
 * and the red starting point. From the red point the core draws a tangent to
 * the small circle, rides it to the big circle and repeats; Poncelet's porism
 * says that if one chain closes, every starting point closes. All the numbers
 * and flags below come from that core, including its pixel-sized "eyes" test
 * and its 51-segment cap. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  innerCenter: Pt; innerPoint: Pt; outerCenter: Pt; outerPoint: Pt; p: Pt;
};
type Radii = { inner: number; outer: number };
type Chain = { points: Pt[]; edges: number; closed: boolean; stops: string | null };
type Mark = { closed: boolean };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  LIMIT: number;
  HANDLES: string[];
  start(options?: Partial<State>): State;
  radii(s: State): Radii;
  chain(s: State): Chain;
  polygonPreset(n: number): State;
  move(s: State, action: Json): State | null;
  result(s: State): string | null;
  dist(a: Pt, b: Pt): number;
  insideSegment(i: Pt, a: Pt, b: Pt, mark: Mark): boolean;
};

const core = (): Core => cores["poncelet-chain"].PonceletChainCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number => (Number.isFinite(v) ? Number(v.toExponential(3)) : NaN);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const CHAIN_NOTE =
  "From the red point the core takes one of the two tangents to the small circle (chosen by the applet's FindOrientation), meets the big circle beyond that tangent point, and repeats. Every drawn vertex is inscribed in the big circle and every drawn side is tangent to the small one. The eyes open when a crossing lands within three pixels of an end of the first side; the chain then keeps tracing the same polygon to the 51-segment cap, so a closed chain still reports stops 'limit' and edges 51.";
const PORISM_NOTE =
  "Poncelet's porism: when one polygon fits between the two circles, moving the red point gives another. The exact case this core can build is concentric circles with r/R = cos(pi/n): a regular n-gon closes from every start for n from 3 to 12, and each side stays tangent as the corners move.";
const PORISM_LIMIT_NOTE =
  "For other circle pairs the applet's eyes are either all open or all shut across the starting points; the page extends this all-or-nothing claim to conics and to Steiner's chain, which this circle-only core does not test.";
const PIXEL_NOTE =
  "Near a resonance the three-pixel eye test is not exact: a pair with inner radius 93% of the outer radius and its centre 5 pixels off opens for some red points and shuts for others. The mathematics is still all-or-nothing; it is the screen test that has exceptions. This port keeps the applet's test so the picture matches the original.";

/** A point argument as { x, y } or [x, y] with finite coordinates. */
function pointArg(args: Json, key: string): Pt | null {
  const v = args[key];
  if (v === undefined || v === null) return null;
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

function intArg(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be an integer from ${lo} to ${hi}, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

/** A real core state; omitted handles keep the page's opening ones. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of circle handles and options");
  const options: Partial<State> = {};
  for (const name of C.HANDLES) {
    const p = pointArg(args, name);
    if (p) options[name as keyof State] = p;
  }
  return C.start(options);
}

/** Inscription, tangency and first return to the red point, measured by the core. */
function measure(C: Core, s: State, g: Chain, r: Radii) {
  let inscribed = 0;
  for (const v of g.points) inscribed = Math.max(inscribed, Math.abs(C.dist(v, s.outerCenter) - r.outer));
  let tangent = 0;
  for (let i = 0; i + 1 < g.points.length; i++) {
    const a = g.points[i], b = g.points[i + 1], c = s.innerCenter;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) continue;
    const d = Math.abs(dx * (a.y - c.y) - dy * (a.x - c.x)) / len;
    tangent = Math.max(tangent, Math.abs(d - r.inner));
  }
  let returnsToStartAfter: number | null = null;
  for (let i = 1; i < g.points.length; i++) {
    if (C.dist(g.points[i], s.p) < 1e-3) { returnsToStartAfter = i; break; }
  }
  return { inscribed, tangent, returnsToStartAfter };
}

/** One core reading of the drawn chain. */
function reading(C: Core, s: State) {
  const r = C.radii(s);
  const g = C.chain(s);
  const m = measure(C, s, g, r);
  return {
    radii: { inner: r6(r.inner), outer: r6(r.outer) },
    radiusRatio: r6(r.inner / r.outer),
    chain: {
      vertices: g.points.length,
      edges: g.edges,
      closed: g.closed,
      stops: g.stops,
      result: C.result(s),
      returnsToStartAfter: m.returnsToStartAfter,
      inscribedError: sig(m.inscribed),
      tangentError: sig(m.tangent),
      firstVertices: g.points.slice(0, 4).map(pt),
    },
  };
}

/** A start on the big circle at the given angle, from the core's own handle move. */
function withStart(C: Core, s: State, angle: number): State {
  const r = C.radii(s);
  const target = {
    x: s.outerCenter.x + r.outer * Math.cos(angle),
    y: s.outerCenter.y + r.outer * Math.sin(angle),
  };
  const next = C.move(s, { type: "handle", name: "p", point: target });
  if (!next) throw new Error("the core refused to move the red point onto the big circle");
  return next;
}

/** A pair with a chosen small radius and a small horizontal offset of its centre. */
function pairState(C: Core, ratio: number, offset: number): State {
  const square = C.polygonPreset(4);
  const R = C.radii(square).outer;
  const centre = { x: square.outerCenter.x + offset, y: square.outerCenter.y };
  return C.start({
    ...square,
    innerCenter: centre,
    innerPoint: { x: centre.x + R * ratio, y: centre.y },
  });
}

/** Move the red point on a state that may also have altered circles. */
function startOn(C: Core, s: State, angle: number): State {
  const R = C.radii(s).outer;
  return C.start({
    ...s,
    p: {
      x: s.outerCenter.x + R * Math.cos(angle),
      y: s.outerCenter.y + R * Math.sin(angle),
    },
  });
}

const SAVED_ARGS =
  '{"innerCenter":{"x":273,"y":230},"innerPoint":{"x":346.6666666666667,"y":230},' +
  '"outerCenter":{"x":300,"y":230},"outerPoint":{"x":453.33333333333337,"y":230},' +
  '"p":{"x":300,"y":76.66666666666663}}';

export function actions(): GameActions {
  return {
    chain_from_handles: {
      describe:
        "Given the five handles of Poncelet Chain — innerCenter, innerPoint, outerCenter, outerPoint and p — as {x, y} or [x, y] on the page's 600 x 460 board (omit any to use the opening picture), draw the real tangent chain from the red point and measure it. The radii come from centre-to-blue-point distances; inscribedError and tangentError are the largest residuals of the drawn vertices and sides, returnsToStartAfter is the first repeat of the red point, and the eyes-open flag is the core's own three-pixel test.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          handles: {
            innerCenter: pt(s.innerCenter), innerPoint: pt(s.innerPoint),
            outerCenter: pt(s.outerCenter), outerPoint: pt(s.outerPoint), p: pt(s.p),
          },
          ...reading(C, s),
          note: `${CHAIN_NOTE} ${PORISM_NOTE}`,
        };
      },
    },

    porism_polygon: {
      describe:
        "For a concentric pair with r/R = cos(pi/n) (n from 3 to 12), take the preset circles and move the red point to each of 'starts' angles around the big circle with the core's own handle move; watch whether the chain closes and returns after exactly n sides. It also reports the radius ratio against cos(pi/n), the largest inscription and tangency errors, and how many different polygons the starts produce — one closed polygon bringing infinitely many is Poncelet's porism.",
      args: '{"n":5,"starts":12}',
      run: (args) => {
        const C = core();
        const n = intArg(args, "n", 5, 3, 12);
        const starts = intArg(args, "starts", 12, 1, 48);
        const preset = C.polygonPreset(n);
        const r = C.radii(preset);
        let allClosed = true, allReturnAfterN = true, maxInscribed = 0, maxTangent = 0;
        const shapes = new Set<string>();
        const sample: Json[] = [];
        for (let k = 0; k < starts; k++) {
          const angle = 2 * Math.PI * k / starts;
          const s = withStart(C, preset, angle);
          const g = C.chain(s);
          const m = measure(C, s, g, r);
          if (!g.closed) allClosed = false;
          if (m.returnsToStartAfter !== n) allReturnAfterN = false;
          maxInscribed = Math.max(maxInscribed, m.inscribed);
          maxTangent = Math.max(maxTangent, m.tangent);
          shapes.add(g.points.slice(0, n).map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(";"));
          if (k < 3) sample.push({
            startDegrees: r6(angle * 180 / Math.PI),
            closed: g.closed,
            returnsToStartAfter: m.returnsToStartAfter,
            firstVertex: pt(g.points[1]),
            stops: g.stops,
          });
        }
        return {
          sides: n,
          starts,
          circles: {
            innerRadius: r6(r.inner), outerRadius: r6(r.outer),
            radiusRatio: r6(r.inner / r.outer),
            cosPiOverN: r6(Math.cos(Math.PI / n)),
            ratioMinusCos: sig(r.inner / r.outer - Math.cos(Math.PI / n)),
          },
          allClosed, allReturnAfterNSides: allReturnAfterN,
          maxInscribedError: sig(maxInscribed), maxTangentError: sig(maxTangent),
          distinctPolygons: shapes.size,
          firstStarts: sample,
          note: `${PORISM_NOTE} ${CHAIN_NOTE}`,
        };
      },
    },

    all_or_nothing: {
      describe:
        "Sweep circle pairs made from a big circle of radius 180 and small radii 40% to 88% of it, with the small centre 0, 5 or 15 pixels off, and run the chain from 'starts' red points on each pair. Each pair's eyes should be all open or all shut — closure depends on the circles, not on where you start — as the porism says; the sums show exactly which pairs close and which do not.",
      args: '{"starts":12}',
      run: (args) => {
        const C = core();
        const starts = intArg(args, "starts", 12, 1, 48);
        const ratios = [0.4, 0.55, 0.62, 0.65, 0.72, 0.75, 0.78, 0.82, 0.88];
        const offsets = [0, 5, 15];
        const pairs: Json[] = [];
        let uniformPairs = 0, closedPairs = 0, openPairs = 0;
        for (const ratio of ratios) {
          for (const offset of offsets) {
            const base = pairState(C, ratio, offset);
            const innerRadius = C.radii(base).inner;
            let closed = 0;
            for (let k = 0; k < starts; k++) {
              if (C.chain(startOn(C, base, 2 * Math.PI * k / starts)).closed) closed++;
            }
            const uniform = closed === 0 || closed === starts;
            if (uniform) uniformPairs++;
            if (closed === starts) closedPairs++;
            if (closed === 0) openPairs++;
            pairs.push({
              ratio, offset, innerRadius: r6(innerRadius),
              closedStarts: closed, total: starts, uniform,
            });
          }
        }
        return {
          starts, pairs, uniformPairs, closedPairs, openPairs,
          allUniform: uniformPairs === pairs.length,
          note: `${PORISM_LIMIT_NOTE} ${CHAIN_NOTE}`,
        };
      },
    },

    pixel_tolerance_exception: {
      describe:
        "Show the limit of the applet's eyes test: with the small radius at 93% of the big one and its centre 5 pixels off, run the chain from 'starts' red points and list the angles where the eyes open. Compare with the exact concentric square preset, which closes from every start, and check the core's insideSegment test at a crossing near an end of the first side against one in its middle. The mixed result is a pixel approximation, not a failure of Poncelet's porism.",
      args: '{"starts":36}',
      run: (args) => {
        const C = core();
        const starts = intArg(args, "starts", 36, 1, 72);
        const ratio = numArg(args, "ratio", 0.93);
        const offset = numArg(args, "offset", 5);
        if (!(ratio > 0 && ratio < 1)) {
          throw new Error(`argument "ratio" must be between 0 and 1, got ${JSON.stringify(args.ratio)}`);
        }
        if (!Number.isFinite(offset) || Math.abs(offset) > C.WIDTH / 2) {
          throw new Error(`argument "offset" must be a small pixel offset, got ${JSON.stringify(args.offset)}`);
        }
        const base = pairState(C, ratio, offset);
        const r = C.radii(base);
        const closedAngles: number[] = [];
        for (let k = 0; k < starts; k++) {
          const angle = 2 * Math.PI * k / starts;
          if (C.chain(startOn(C, base, angle)).closed) closedAngles.push(r6(angle * 180 / Math.PI));
        }
        const square = C.polygonPreset(4);
        let exactClosed = 0;
        for (let k = 0; k < starts; k++) {
          if (C.chain(withStart(C, square, 2 * Math.PI * k / starts)).closed) exactClosed++;
        }
        const nearMark: Mark = { closed: false };
        const nearEnd = C.insideSegment({ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 101, y: 1 }, nearMark) && nearMark.closed;
        const midMark: Mark = { closed: false };
        const middle = !C.insideSegment({ x: 51, y: 1 }, { x: 1, y: 1 }, { x: 101, y: 1 }, midMark) && !midMark.closed;
        return {
          innerRadius: r6(r.inner), outerRadius: r6(r.outer),
          radiusRatio: r6(r.inner / r.outer), offset, starts,
          closedStarts: closedAngles.length, openStarts: starts - closedAngles.length,
          mixed: closedAngles.length > 0 && closedAngles.length < starts,
          closedAnglesDegrees: closedAngles,
          exactSquare: {
            radiusRatio: r6(Math.cos(Math.PI / 4)),
            closedStarts: exactClosed, total: starts,
          },
          pixelTest: {
            tolerancePixels: 3,
            crossingNearAnEndOpensTheEyes: nearEnd,
            crossingInTheMiddleDoesNotCount: middle,
          },
          note: `${PIXEL_NOTE} ${CHAIN_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Poncelet Chain state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("Poncelet Chain state must be an object of five points");
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The five handles the page saved: centres, circumference points and the red start.
    innerCenter: pt(s.innerCenter), innerPoint: pt(s.innerPoint),
    outerCenter: pt(s.outerCenter), outerPoint: pt(s.outerPoint), p: pt(s.p),
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the two circle centres, a blue point on each circle that fixes its radius, and the red starting point; the core rebuilds the whole tangent chain from those five handles and measures how far each vertex is from the big circle and each side from the small centre. "
        + `${CHAIN_NOTE} ${PORISM_NOTE}`,
    },
  };
}
