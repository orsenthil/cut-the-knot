/*
 * run_game_logic actions and saved-position reader for Pedal Reflection.
 *
 * Everything is computed with the game's real core
 * (pedal-reflection/pedal-reflection-core.js, copied into src/generated/cores/
 * at build time as cores["pedal-reflection"]). A triangle ABC has three
 * altitude feet Ha, Hb, Hc, which form the orthic triangle. From a dot P on AB
 * the page draws six legs, each parallel to one side of the orthic triangle and
 * meeting BC, CA, AB in turn. The first three legs act as the half-turn of the
 * line AB about Hc, so the sixth leg ends exactly back on P. Coordinates are
 * the page's board units: x to the right, y downwards, canvas 360 x 240.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface PedalState { A: Pt; B: Pt; C: Pt; P: Pt; slide: number; showPedal: boolean; showAltitudes: boolean; }
interface PedalPicture {
  A: Pt;
  B: Pt;
  C: Pt;
  P: Pt;
  Ha: Pt;
  Hb: Pt;
  Hc: Pt;
  chain: (Pt | null)[];
  legs: (Pt | null)[][];
  footLines: Pt[][];
  orthic: Pt[][];
  altitudes: Pt[][];
  guides: Pt[][];
  closureError: number | null;
  closed: boolean;
}

interface PedalReflectionCoreType {
  WIDTH: number;
  HEIGHT: number;
  EPS: number;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  len(p: Pt): number;
  dist(p: Pt, q: Pt): number;
  foot(p: Pt, a: Pt, b: Pt): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  start(): PedalState;
  compute(s: PedalState): PedalPicture;
  clampPoint(s: PedalState, name: string, q: Pt): (Pt & { t?: number }) | null;
  move(s: PedalState, name: string, q: Pt): PedalState;
  option(s: PedalState, name: string, value: boolean): PedalState;
  describe(s: PedalState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): PedalReflectionCoreType => {
  const entry = (cores as unknown as Record<string, { PedalReflectionCore: PedalReflectionCoreType } | undefined>)["pedal-reflection"];
  if (!entry?.PedalReflectionCore) {
    throw new Error(
      'the generated cores have no "pedal-reflection" entry yet: add ' +
      '"pedal-reflection/pedal-reflection-core.js": ["PedalReflectionCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.PedalReflectionCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt | null): Pt | null => (p && finite(p.x) && finite(p.y) ? { x: r3(p.x), y: r3(p.y) } : null);

const note = (C: PedalReflectionCoreType): string =>
  `Board units: x to the right, y downwards, canvas ${C.WIDTH} x ${C.HEIGHT}. ` +
  "Ha, Hb, Hc are the feet of the altitudes from A, B, C (the orthic triangle), and chain lists the six landing " +
  "points of the path, which alternate on BC, CA, AB, BC, CA, AB.";

const pair = (v: unknown, key: string): Pt => {
  if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
    throw new Error(`argument "${key}" must be an [x, y] pair of numbers, got ${JSON.stringify(v)}`);
  }
  return { x: v[0] as number, y: v[1] as number };
};

/** The picture the core computes from a position, rounded for reading. */
function summary(C: PedalReflectionCoreType, s: PedalState): Json {
  const m = C.compute(s);
  return {
    A: pt(m.A),
    B: pt(m.B),
    C: pt(m.C),
    P: pt(m.P),
    slide: r3(s.slide),
    Ha: pt(m.Ha),
    Hb: pt(m.Hb),
    Hc: pt(m.Hc),
    chain: m.chain.map((p) => pt(p)),
    closureError: m.closureError === null ? null : r6(m.closureError),
    closed: m.closed,
    showPedal: s.showPedal,
    showAltitudes: s.showAltitudes,
  };
}

/** The opening picture with any corners, dot or slide the arguments give. */
function stateFrom(C: PedalReflectionCoreType, args: Json): PedalState {
  let s = C.start();
  for (const name of ["A", "B", "C"]) {
    const v = args[name];
    if (v === undefined || v === null) continue;
    s = C.move(s, name, pair(v, name));
  }
  const rawSlide = args["slide"];
  const slide = rawSlide === undefined || rawSlide === null ? null : num(args, "slide");
  if (slide !== null && (slide < 0 || slide > 1)) throw new Error(`argument "slide" must be between 0 and 1, got ${slide}`);
  const rawP = args["P"];
  if (rawP !== undefined && rawP !== null) {
    s = C.move(s, "P", pair(rawP, "P"));
  } else if (slide !== null) {
    s = C.move(s, "P", { x: s.A.x + slide * (s.B.x - s.A.x), y: s.A.y + slide * (s.B.y - s.A.y) });
  }
  return s;
}

export function actions(): GameActions {
  return {
    chain: {
      describe:
        "Build the six-leg path for a triangle ABC with a dot P on side AB: give P as [x, y], or `slide`, the fraction of the way from A to B. Each leg is parallel to a side of the orthic triangle and lands on BC, CA, AB in turn. Returns the six landing points, the orthic feet Ha, Hb, Hc, the gap between the last landing point and P, and whether the path closes. Omit a corner or the dot for the opening picture.",
      args: '{ "A": [120, 210], "B": [300, 190], "C": [180, 60], "slide": 0.4 }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        return { ...summary(C, s), status: C.describe(s), note: note(C) };
      },
    },

    drag_point: {
      describe:
        "From the opening picture, drag one of the corners A, B, C or the dot P to board x, y. Dragging a corner keeps P at the same fraction of AB; dragging P slides it along AB. Returns the position before and after, whether the six-leg path still closes, and the saved slide fraction.",
      args: '{ "point": "P", "x": 220, "y": 200 }',
      run: (args) => {
        const C = core();
        const name = String(args["point"] ?? "").toUpperCase();
        if (!["A", "B", "C", "P"].includes(name)) {
          throw new Error(`argument "point" must be one of A, B, C, P, got ${JSON.stringify(args["point"])}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const before = C.start();
        const after = C.move(before, name, { x, y });
        return {
          dragged: name,
          to: { x, y },
          slideBefore: r3(before.slide),
          slideAfter: r3(after.slide),
          before: summary(C, before),
          after: summary(C, after),
          stillCloses: C.compute(after).closed,
          status: C.describe(after),
          note: "P slides along AB, so a drag keeps only the nearest point of the segment. " + note(C),
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pedal Reflection state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Pedal Reflection position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Pedal Reflection position: ${why}`);
  };
  const point = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };
  const A = point("A");
  const B = point("B");
  const cornerC = point("C");
  const P = point("P");
  const slide = state["slide"];
  if (!finite(slide) || slide < 0 || slide > 1) bad(`"slide" must be a number between 0 and 1, got ${JSON.stringify(slide)}`);
  const pedal = state["showPedal"];
  const alt = state["showAltitudes"];
  if (typeof pedal !== "boolean") bad(`"showPedal" must be true or false, got ${JSON.stringify(pedal)}`);
  if (typeof alt !== "boolean") bad(`"showAltitudes" must be true or false, got ${JSON.stringify(alt)}`);
  const s: PedalState = {
    A,
    B,
    C: cornerC,
    P,
    slide: slide as number,
    showPedal: pedal as boolean,
    showAltitudes: alt as boolean,
  };
  return {
    valid: true,
    ...summary(C, s),
    status: C.describe(s),
    result: null,
    finished: null,
    note: "An exploration with no win or loss, so result and finished are null. " + note(C),
  };
}
