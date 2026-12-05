/*
 * run_game_logic actions and saved-position reader for the Unfolding Spirals
 * Illusion. Real core: spiral-illusion/spiral-illusion-core.js, copied into
 * src/generated/cores at build time: rings, turns, arc colours and the counts
 * all come from it. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Key = "pieces" | "rings" | "width" | "bands" | "gap";
type S = Record<Key, number> & { edges: boolean; changes: number };
type Ring = { band: number; k: number; N: number; outer: number; inner: number; turn: number };
type Kind = "whole" | "crossing" | "flipped" | "left-out";
type Summary = { total: number; arcs: number; whole: number; crossing: number; flipped: number; leftOut: number; hole: number };
type Core = {
  RADIUS: number; TURN: number;
  OPTIONS: Record<Key, { min: number; max: number }>; DEFAULTS: Record<Key, number>;
  start(o?: Partial<Record<Key, number>>): S; result(s: S): string | null;
  rings(s: S): Ring[]; arcAngles(r: Ring, i: number): [number, number]; colourOf(i: number): string;
  arcPolygon(r: Ring, i: number): { x: number; y: number }[] | null;
  ringKind(r: Ring): Kind; summary(s: S): Summary; status(s: S): string;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SpiralIllusionCore: Core }>)["spiral-illusion"].SpiralIllusionCore;

const KEYS: Key[] = ["pieces", "rings", "width", "bands", "gap"];
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4 + 0;
const deg = (v: number): number => r4((v * 180) / Math.PI);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function whole(v: unknown, label: string, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
    throw new Error(`${label} must be a whole number from ${min} to ${max}`);
  }
  return v;
}

/** The five sliders from action arguments; anything not given keeps its opening value. */
function setting(c: Core, a: Json): S {
  const o: Partial<Record<Key, number>> = {};
  for (const key of KEYS) {
    if (a[key] !== undefined) o[key] = whole(a[key], `argument "${key}"`, c.OPTIONS[key].min, c.OPTIONS[key].max);
  }
  return c.start(o);
}

const sliders = (s: S) => ({
  pieces: s.pieces, piecesInARing: 6 * s.pieces, ringsInABand: s.rings, ringWidth: s.width, bands: s.bands, gapInRingWidths: s.gap,
});

/** Lean of a colour stripe away from the circle, from one ring of a band to the next one in. */
function lean(c: Core, a: Ring, b: Ring, radius: number): number {
  const turned = Math.abs(c.arcAngles(b, 0)[0] - c.arcAngles(a, 0)[0]);
  return deg(Math.atan((a.outer - b.outer) / (radius * turned)));
}

function bandReport(c: Core, s: S) {
  const list = c.rings(s);
  return Array.from({ length: s.bands }, (_, band) => {
    const own = list.filter((r) => r.band === band);
    const fit = own.filter((r) => c.ringKind(r) === "whole");
    const last = fit[fit.length - 1];
    return {
      band: band + 1,
      outerRadius: own[0].outer,
      innerRadius: own[own.length - 1].inner,
      wholeRings: fit.length,
      stripesGoingInwardTurn: band % 2 === 0 ? "clockwise" : "anticlockwise",
      stripeLeanDegrees: fit.length
        ? { atOuterEdge: lean(c, own[0], own[1], own[0].outer), atInnerEdgeOfLastWholeRing: last.inner > 0 ? lean(c, own[0], own[1], last.inner) : 90 }
        : null,
    };
  });
}

/** The circles "Trace circles" lays down: the middle ring of each band, where whole. */
function traced(c: Core, s: S) {
  const middle = Math.floor(s.rings / 2);
  return c.rings(s)
    .filter((r) => r.k === middle && c.ringKind(r) === "whole")
    .map((r) => ({ band: r.band + 1, radius: (r.inner + r.outer) / 2 }));
}

function report(c: Core, s: S) {
  const m = c.summary(s);
  return {
    sliders: sliders(s),
    ringCounts: { total: m.total, whole: m.whole, drawnAcrossTheMiddle: m.crossing, drawnFlippedThroughIt: m.flipped, leftOut: m.leftOut },
    emptyMiddleRadius: m.hole,
    bands: bandReport(c, s),
    inWords: c.status(s),
  };
}

const NOTE =
  "No piece is spiral-shaped: each ring lies between two circles about one centre, in applet pixels from outer radius 131 inward. " +
  "The slanting colour stripes are really there, and neighbouring bands lean opposite ways (not exact mirror images: a mirror would also swap black and grey). " +
  "What a viewer seems to see is for the viewer to judge; no calculation proves it.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Describe the picture for a choice of sliders: how many rings are whole, drawn across or flipped through the middle, or left out, each band's radii, and how far its colour stripes lean from the circle. pieces is 1..25 (a ring has 6*pieces arcs), rings 2..25, width 1..25, bands 1..9, gap 0..5; unspecified sliders keep their opening values.",
      args: '{ "pieces": 15, "rings": 12, "width": 4, "bands": 2, "gap": 2 }',
      run: (args) => {
        const c = core(), s = setting(c, args);
        return { ...report(c, s), traceCircles: traced(c, s), note: NOTE };
      },
    },
    ring: {
      describe: "Examine one ring (band and ring counted from 1, ring 1 outermost in its band) for a choice of sliders: its two radii, how far it is turned, and the angles and colours of its first six arcs. Angles are in degrees, clockwise on screen from the right.",
      args: '{ "band": 1, "ring": 2 }',
      run: (args) => {
        const c = core(), s = setting(c, { pieces: args.pieces, rings: args.rings, width: args.width, bands: args.bands, gap: args.gap });
        const band = whole(args.band, 'argument "band"', 1, s.bands);
        const k = whole(args.ring, 'argument "ring"', 1, s.rings);
        const ring = c.rings(s)[(band - 1) * s.rings + k - 1];
        const kind = c.ringKind(ring);
        const step = c.arcAngles(ring, 0)[1] - c.arcAngles(ring, 0)[0];
        return {
          sliders: sliders(s), band, ring: k, kind, outerRadius: ring.outer, innerRadius: ring.inner,
          arcsInTheRing: 2 * ring.N, degreesPerArc: deg(step),
          turnInArcs: r4(c.arcAngles(ring, 0)[0] / step), turnDegrees: deg(c.arcAngles(ring, 0)[0]),
          firstArcs: Array.from({ length: 6 }, (_, i) => ({
            index: i, colour: c.colourOf(i), fromDegrees: deg(c.arcAngles(ring, i)[0]), toDegrees: deg(c.arcAngles(ring, i)[1]),
            drawn: c.arcPolygon(ring, i) !== null,
          })),
          note: "Each ring is turned 0.92 of an arc against the ring outside it in the same band, so the same colour recurs a little further round and forms a stripe. " +
            (kind === "whole" ? "This ring is a true ring between two circles."
              : kind === "left-out" ? "This ring's radius is so far below zero that it is not drawn."
                : "This ring's radius goes below zero, so some or all of it is drawn through the middle on top of earlier rings."),
        };
      },
    },
    compare_pieces: {
      describe: "Change only the number of pieces and compare how far the first band's colour stripes lean from the circle: more pieces, more lean. low and high are slider values 1..25 (a ring has six times as many arcs).",
      args: '{ "low": 1, "high": 25 }',
      run: (args) => {
        const c = core(), o = c.OPTIONS.pieces;
        const one = (key: string) => {
          const pieces = whole(args[key], `argument "${key}"`, o.min, o.max);
          return { pieces, piecesInARing: 6 * pieces, firstBand: bandReport(c, c.start({ pieces }))[0] };
        };
        return {
          low: one("low"), high: one("high"),
          note: "The other sliders keep their opening values. The lean is the angle between a stripe and the circle through the same point (tan = ring width / (radius * 0.92 * one arc in radians)). Whether the illusion weakens is something the learner has to look at.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Unfolding Spirals Illusion state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved position must be an object");
  const c = core();
  const values = {} as Record<Key, number>;
  for (const key of KEYS) values[key] = whole(state[key], `saved ${key}`, c.OPTIONS[key].min, c.OPTIONS[key].max);
  if (typeof state.edges !== "boolean") throw new Error("saved edges must be true or false");
  const changes = whole(state.changes, "saved changes", 0, Number.MAX_SAFE_INTEGER);
  /* From the opening picture or a Reset, each change alters one slider or the tracing. */
  const differing = KEYS.filter((k) => values[k] !== c.DEFAULTS[k]).length + (state.edges ? 1 : 0);
  if (changes < differing) throw new Error("saved changes are too few for these settings");
  const s: S = { ...c.start(values), edges: state.edges, changes };
  const circles = s.edges ? traced(c, s) : [];
  return {
    stateVersion,
    ...report(c, s),
    traceCircles: s.edges,
    tracedCircles: circles,
    changes,
    explored: c.result(s) === "done",
    atOpeningSliders: KEYS.every((k) => s[k] === c.DEFAULTS[k]),
    note: "This is a picture to experiment with, with nothing to win or lose. " +
      (!s.edges ? "Trace circles is off. " : circles.length ? "Trace circles is on, laying a true circle along the middle ring of each band where that ring is whole. "
        : "Trace circles is on, but no middle ring is whole here, so nothing is traced. ") + NOTE,
  };
}
