/*
 * run_game_logic actions and saved-position reader for Miquel's Point of a
 * 4-line via Spiral Similarity. Real core: spiral-sim/spiral-sim-core.js ->
 * src/generated/cores/ at build time; centres, crossings, circles, ratios and
 * turns all come from SpiralSimCore. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Name = "A" | "B" | "C" | "D";
type Which = "abcd" | "acbd" | "both";
type State = Record<Name, Pt> & { which: Which; names: boolean };
type Circle = { type: "circle"; c: Pt; r: number; touches?: string } | { type: "line"; a: Pt; b: Pt };
type Analysis = { kind: "short" | "translation" | "spiral"; P: Pt | null; O: Pt | null; ratio: number | null;
  turn: number | null; parallel: boolean; collinear: boolean; tangent: boolean; circles: (Circle | null)[] };
type Diagram = Analysis & { id: "abcd" | "acbd"; from: string; to: string; cross: "P" | "Q";
  ends: Pt[]; circleNames: string[]; pairs: string[] };
type Core = {
  WIDTH: number; HEIGHT: number; NAMES: Name[]; WHICH: Which[];
  start(rnd?: number): State; setPoint(s: State, n: Name, p: Pt): State;
  analyse(a: Pt, b: Pt, c: Pt, d: Pt): Analysis; diagrams(s: State): Diagram[]; describe(s: State): string;
  onBoard(p: Pt): boolean; dist(p: Pt, q: Pt): number;
};
/* The cast keeps the module typecheckable before the core's CORES line is in. */
const core = (): Core =>
  (cores as unknown as Record<string, { SpiralSimCore: Core }>)["spiral-sim"].SpiralSimCore;

const LIMIT = 1e6;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): Pt | null => (p ? { x: r6(p.x), y: r6(p.y) } : null);
const orNull = (v: number | null): number | null => (v === null || !Number.isFinite(v) ? null : r6(v));

function point(v: unknown, label: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
    !Number.isFinite(v.x) || !Number.isFinite(v.y) || Math.abs(v.x) > LIMIT || Math.abs(v.y) > LIMIT) {
    throw new Error(`${label} must be {x,y} with finite numbers no larger than ${LIMIT} in size`);
  }
  return { x: v.x, y: v.y };
}
/** The opening picture (D in its middle place) with any supplied points. */
function fromArgs(args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const s = core().start();
  for (const n of core().NAMES) if (args[n] !== undefined) s[n] = point(args[n], `argument "${n}"`);
  return s;
}
function pairing(args: Json): "abcd" | "acbd" {
  const v = args.pairing === undefined ? "abcd" : args.pairing;
  if (v !== "abcd" && v !== "acbd") throw new Error('"pairing" must be "abcd" (AB onto CD) or "acbd" (AC onto BD)');
  return v;
}
const diagram = (s: State, id: "abcd" | "acbd"): Diagram => core().diagrams({ ...s, which: id })[0];

/* Both segments already coincide end for end: the identity, which fixes every point. */
function isIdentity(g: Diagram): boolean {
  const [a, b, c, d] = g.ends;
  return g.kind === "translation" && core().dist(a, c) < 1e-7 && core().dist(b, d) < 1e-7;
}
const identityWords = (g: Diagram): string =>
  `${g.from} already lies on ${g.to}, end for end: the map is the identity (no turn, no stretch). ` +
  "It leaves every point where it is, so no single centre O is singled out.";

function words(s: State): string {
  const list = core().diagrams(s);
  if (!list.some(isIdentity)) return core().describe(s);
  return list.map((g) => (isIdentity(g) ? identityWords(g) : core().describe({ ...s, which: g.id }))).join(" ");
}

/** How far p is from a circle or line the core built. */
function offCurve(p: Pt, k: Circle): number {
  if (k.type === "circle") return Math.abs(core().dist(p, k.c) - k.r);
  const ux = k.b.x - k.a.x, uy = k.b.y - k.a.y;
  return Math.abs(ux * (p.y - k.a.y) - uy * (p.x - k.a.x)) / Math.hypot(ux, uy);
}
function curve(g: Diagram, i: number): unknown {
  const k = g.circles[i], name = g.circleNames[i];
  if (!k) return { name, drawn: false };
  const through = g.O ? { distanceOfOFromIt: r6(offCurve(g.O, k)) } : {};
  return k.type === "line"
    ? { name, drawn: true, shape: "line", through: [pt(k.a), pt(k.b)], ...through }
    : { name, drawn: true, shape: "circle", centre: pt(k.c), radius: r6(k.r), touchesALine: !!k.touches, ...through };
}
function report(g: Diagram): Json {
  return {
    maps: `${g.from[0]} to ${g.to[0]} and ${g.from[1]} to ${g.to[1]}`,
    kind: isIdentity(g) ? "identity" : g.kind,
    crossingName: g.cross, crossing: pt(g.P), segmentsParallel: g.parallel, allFourInLine: g.collinear,
    O: pt(g.O), OOnBoard: g.O ? core().onBoard(g.O) : null,
    stretch: orNull(g.ratio), turnDegreesClockwiseOnScreen: orNull(g.turn),
    circlesOnlyTouch: g.tangent,
    circles: g.kind === "short" ? [] : [curve(g, 0), curve(g, 1)],
  };
}
/** Signed angle in degrees from ray op to ray oq; null if either has no direction. */
function angle(o: Pt, p: Pt, q: Pt): number | null {
  if (core().dist(o, p) < 1e-7 || core().dist(o, q) < 1e-7) return null;
  const ux = p.x - o.x, uy = p.y - o.y, vx = q.x - o.x, vy = q.y - o.y;
  return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) * 180 / Math.PI;
}
/** Smallest difference between two angles in degrees. */
const apart = (a: number, b: number): number => Math.abs(((a - b) % 360 + 540) % 360 - 180);

export function actions(): GameActions {
  return {
    find_centre: {
      describe: 'Build the spiral similarity that takes one segment onto another with the page\'s core: pairing "abcd" sends A to C and B to D, "acbd" sends A to B and C to D. Reports the lines\' crossing, the centre O, stretch, turn and the two circles; give A,B,C,D as {x,y} (y points down), defaults are an opening picture.',
      args: '{"A":{"x":301,"y":113},"B":{"x":410,"y":203},"C":{"x":227,"y":310},"D":{"x":357,"y":297},"pairing":"abcd"}',
      run: (args) => {
        const s = fromArgs(args), g = diagram(s, pairing(args));
        return { points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) }, ...report(g), summary: words({ ...s, which: g.id }) };
      },
    },
    check_turns: {
      describe: "Test the centre O against all four points: for the chosen pairing compare the stretches from O (to-end distance over from-end distance) and the turns about O at each end, and the angles between the two ends seen from O. Give A,B,C,D as {x,y} and pairing \"abcd\" or \"acbd\".",
      args: '{"pairing":"acbd"}',
      run: (args) => {
        const C = core(), s = fromArgs(args), g = diagram(s, pairing(args)), [a, b, c, d] = g.ends, O = g.O;
        if (!O) return { ...report(g), summary: words({ ...s, which: g.id }) };
        const stretch = (p: Pt, q: Pt) => (C.dist(O, p) < 1e-7 ? null : r6(C.dist(O, q) / C.dist(O, p)));
        const names = [g.from[0], g.from[1], g.to[0], g.to[1]];
        return { O: pt(O), stretch: orNull(g.ratio), turnDegreesClockwiseOnScreen: orNull(g.turn),
          [`distanceRatio_O${names[2]}_over_O${names[0]}`]: stretch(a, c),
          [`distanceRatio_O${names[3]}_over_O${names[1]}`]: stretch(b, d),
          [`turn_${names[0]}_to_${names[2]}`]: orNull(angle(O, a, c)),
          [`turn_${names[1]}_to_${names[3]}`]: orNull(angle(O, b, d)),
          [`angle_${names[0]}O${names[1]}`]: orNull(angle(O, a, b)),
          [`angle_${names[2]}O${names[3]}`]: orNull(angle(O, c, d)),
          note: "Angles are signed degrees on a screen whose y axis points down, so positive looks clockwise. A null means O sits on that point, which then stays put and has no direction from O." };
      },
    },
    swap_partners: {
      describe: "Compare the two pictures for the same four points, AB onto CD (crossing P) and AC onto BD (crossing Q): both centres, the gap between them and how far each is from the four circles or lines. Give A,B,C,D as {x,y}.",
      args: '{"D":{"x":357,"y":297}}',
      run: (args) => {
        const C = core(), s = fromArgs(args), g = diagram(s, "abcd"), h = diagram(s, "acbd");
        const both = g.O && h.O ? C.dist(g.O, h.O) : null;
        return { ABontoCD: report(g), AContoBD: report(h), gapBetweenCentres: orNull(both),
          sameCentre: both === null ? null : both <= 1e-6 * (1 + Math.hypot(g.O!.x, g.O!.y)),
          summary: words({ ...s, which: "both" }) };
      },
    },
    other_matching: {
      describe: "Send the ends of AB to CD the other way round: compare A to C, B to D with A to D, B to C. With segments of positive length these are different maps, which is why 'the' spiral similarity of one segment onto another needs the ends named. Give A,B,C,D as {x,y}.",
      args: "{}",
      run: (args) => {
        const C = core(), s = fromArgs(args);
        const one = C.analyse(s.A, s.B, s.C, s.D), two = C.analyse(s.A, s.B, s.D, s.C);
        const side = (g: Analysis) => ({ kind: g.kind, O: pt(g.O), stretch: orNull(g.ratio), turnDegreesClockwiseOnScreen: orNull(g.turn) });
        const both = one.turn !== null && two.turn !== null && one.kind === "spiral" && two.kind === "spiral";
        return { AtoC_BtoD: side(one), AtoD_BtoC: side(two),
          gapBetweenCentres: one.O && two.O ? r6(C.dist(one.O, two.O)) : null,
          turnsDifferByHalfTurn: one.turn !== null && two.turn !== null ? apart(one.turn, two.turn + 180) < 1e-6 : null,
          note: (both ? "Each matching has its own centre and the two turns differ by a half turn." :
            "At least one matching is not an ordinary spiral similarity here: a segment of no length has none, and equal parallel segments matched the same way round only slide (or stay put).") };
      },
    },
  };
}

/** Rebuild the saved picture; only the four points and two switches are saved. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Spiral Similarity state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Spiral Similarity position must be an object");
  const C = core();
  if (!C.WHICH.includes(state.which as Which)) throw new Error(`saved which must be one of ${C.WHICH.join(", ")}`);
  if (typeof state.names !== "boolean") throw new Error("saved names must be a boolean");
  const s = { which: state.which as Which, names: state.names } as State;
  for (const n of C.NAMES) {
    const p = point(state[n], `saved ${n}`);
    const kept = C.setPoint(s, n, p)[n];
    if (kept.x !== p.x || kept.y !== p.y) throw new Error(`saved ${n} is not a place the page can put a point (whole numbers inside the board's margin)`);
    s[n] = p;
  }
  const list = C.diagrams(s);
  const pictures = list.map(report);
  const [g, h] = list;
  return {
    stateVersion, showing: s.which, showNames: s.names,
    points: { A: s.A, B: s.B, C: s.C, D: s.D },
    pictures,
    ...(h ? { sameCentre: g.O && h.O ? C.dist(g.O, h.O) <= 1e-6 * (1 + Math.hypot(g.O.x, g.O.y)) : null } : {}),
    status: words(s),
    note: "This is a demonstration with nothing to win. The player drags A, B, C and D and chooses which segments to match; O is the yellow dot. Let them predict where O goes before naming the circles that fix it.",
  };
}
