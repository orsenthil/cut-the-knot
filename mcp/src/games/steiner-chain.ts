/*
 * run_game_logic actions and saved-position reader for Steiner's Chain. The
 * chain, the count per turn and the status line all come from the page's core
 * (copied into src/generated at build time). See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type Key = "c1" | "b1" | "c2" | "b2" | "p";
type State = Record<Key, Pt> & { moves: number; explored: boolean };
type Computed = {
  a: Circle; b: Circle; perTurn: number | null; nested: boolean; inRing: boolean;
  circles: Circle[]; end: "back" | "broken" | "stuck" | "long"; gap: number | null;
  closed: boolean; exact: boolean;
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number }; KEYS: Key[]; LIMIT: number;
  start(): State; compute(s: State): Computed; describe(s: State): string;
  chain(a: Circle, b: Circle, p: Pt): { circles: Circle[]; end: string };
  perTurn(a: Circle, b: Circle): number | null;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SteinerChainCore: Core }>)["steiner-chain"].SteinerChainCore;

const SHOWN = 24; // most chain circles listed in an answer
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r4 = (v: number | null): number | null => (v !== null && Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : null);
const circle = (c: Circle) => ({ x: r4(c.x), y: r4(c.y), r: r4(c.r) });

/** A point on the page's board. */
function point(C: Core, v: unknown, label: string): Pt {
  let x: unknown, y: unknown;
  if (Array.isArray(v) && v.length === 2) [x, y] = v;
  else if (isPlain(v)) ({ x, y } = v);
  else throw new Error(`${label} must be [x,y] or {x,y}`);
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numbers x and y`);
  }
  const V = C.VIEW;
  if (x < V.x + 4 || x > V.x + V.width - 4 || y < V.y + 4 || y > V.y + V.height - 4) {
    throw new Error(`${label} is off the board: x ${V.x + 4}..${V.x + V.width - 4}, y ${V.y + 4}..${V.y + V.height - 4}`);
  }
  return { x, y };
}

/** The opening picture with any of the five points replaced. */
function picture(C: Core, args: Json): State {
  const s = C.start();
  for (const k of C.KEYS) if (args[k] !== undefined && args[k] !== null) s[k] = point(C, args[k], `"${k}"`);
  return s;
}

/** What the core says about one picture. */
function reading(C: Core, s: State) {
  const d = C.compute(s);
  const good = d.nested && d.inRing;
  const n = r4(d.perTurn);
  const whole = d.perTurn !== null && Number.isFinite(d.perTurn) &&
    Math.abs(d.perTurn - Math.round(d.perTurn)) < 1e-9;
  const notes: string[] = [];
  if (d.a.r === 0) notes.push("Circle A has radius 0: its rim point sits on its centre.");
  if (d.b.r === 0) notes.push("Circle B has radius 0: its rim point sits on its centre.");
  if (good && d.closed && !whole) {
    notes.push("The chain counts as closed (the ends are within the page's small tolerance), but the count per turn is not a whole number, so it is not a true Steiner closure and moving P can change the verdict.");
  }
  if (good && whole) {
    notes.push("The count per turn is a whole number (to rounding), so by Steiner's porism a one-turn chain closes wherever P starts in the ring.");
  }
  return {
    circleA: circle(d.a), circleB: circle(d.b), P: { x: s.p.x, y: s.p.y },
    aInsideB: d.nested, pInRing: good, isSteinerChain: good && d.circles.length > 0,
    circlesPerTurn: n, countPerTurnIsWhole: whole,
    circlesDrawn: d.circles.length, chainEnd: d.end,
    gapBetweenLastAndFirst: good ? r4(d.gap) : null,
    countsAsClosed: good && d.closed, endsTouch: good && d.exact,
    chain: d.circles.slice(0, SHOWN).map(circle), circlesNotListed: Math.max(0, d.circles.length - SHOWN),
    status: C.describe(s),
    notes,
  };
}

export function actions(): GameActions {
  const C = core();
  return {
    picture: {
      describe: `Build the chain for a picture of the page: c1,b1 are the centre and a rim point of circle A, c2,b2 of circle B, p is point P (each [x,y]; any left out comes from the opening picture). Reports radii, circles per turn, the chain (first ${SHOWN} circles), the gap between last and first (negative is overlap) and the page's status line.`,
      args: '{ "c2": [300,225], "b2": [480,225], "b1": [360,225], "p": [420,225] }',
      run: (args) => reading(C, picture(C, args)),
    },
    try_starts: {
      describe: "Keep circles A and B and start the chain at up to 12 different points P, to see whether where it starts changes the closing. c1,b1,c2,b2 are optional as in picture; starts is a list of [x,y].",
      args: '{ "starts": [[480,225],[140,225],[300,50]] }',
      run: (args) => {
        const list = args.starts;
        if (!Array.isArray(list) || list.length < 1 || list.length > 12) throw new Error('"starts" must be a list of 1 to 12 points');
        const base = picture(C, args);
        const results = Array.from(list, (v, i) => {
          const r = reading(C, { ...base, p: point(C, v, `starts[${i}]`) });
          return { P: r.P, pInRing: r.pInRing, circlesDrawn: r.circlesDrawn, chainEnd: r.chainEnd,
            gapBetweenLastAndFirst: r.gapBetweenLastAndFirst, countsAsClosed: r.countsAsClosed, endsTouch: r.endsTouch };
        });
        const d = C.compute(base);
        return { circlesPerTurn: r4(d.perTurn), aInsideB: d.nested, results,
          note: "Only a whole number of circles per turn closes exactly, and then it does for every start. When the number is merely close to whole, the page's 2-unit tolerance can be met from some starts and not others." };
      },
    },
    concentric: {
      describe: "The easy case: circles with one centre, inner radius r and outer radius R (0 < r < R <= 1000). Reports circles per turn, 180 degrees / arcsin((R-r)/(R+r)), the common size of the chain circles, and the chain the core builds from a point midway across the ring.",
      args: '{ "r": 50, "R": 150 }',
      run: (args) => {
        const r = num(args, "r"), R = num(args, "R");
        if (!(r > 0 && R > r && R <= 1000)) throw new Error("need 0 < r < R <= 1000");
        const a = { x: 0, y: 0, r }, b = { x: 0, y: 0, r: R };
        const n = C.perTurn(a, b), built = C.chain(a, b, { x: (r + R) / 2, y: 0 });
        return { r, R, circlesPerTurn: r4(n),
          countPerTurnIsWhole: n !== null && Math.abs(n - Math.round(n)) < 1e-9,
          chainCircleRadius: r4((R - r) / 2), chainCentreDistance: r4((R + r) / 2),
          circlesDrawn: built.circles.length, chainEnd: built.end, cutOffAt: C.LIMIT,
          chain: built.circles.slice(0, SHOWN).map(circle),
          note: "In one turn the chain closes exactly when the count per turn is whole. A fraction p/q can close after q turns; the page stops after one." };
      },
    },
  };
}

/** Rebuild the picture from the five saved points; saved figures are not trusted. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Steiner's Chain state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Steiner's Chain position must be an object");
  const C = core();
  const s = C.start();
  for (const k of C.KEYS) {
    const v = state[k];
    if (!isPlain(v)) throw new Error(`saved ${k} must be a point {x,y}`);
    s[k] = point(C, v, `saved ${k}`);
    if (!Number.isInteger(s[k].x) || !Number.isInteger(s[k].y)) throw new Error(`saved ${k} must be on whole units`);
  }
  const { moves, explored } = state;
  if (typeof moves !== "number" || !Number.isSafeInteger(moves) || moves < 0) throw new Error("saved moves must be a whole number, 0 or more");
  if (typeof explored !== "boolean") throw new Error("saved explored must be a boolean");
  if (moves > 0 && !explored) throw new Error("saved explored must be true after a move");
  const opening = C.start();
  if (moves === 0 && C.KEYS.some((k) => s[k].x !== opening[k].x || s[k].y !== opening[k].y)) {
    throw new Error("saved points differ from the opening picture with no moves made");
  }
  s.moves = moves;
  s.explored = explored;
  return { stateVersion, moves, explored, ...reading(C, s) };
}
