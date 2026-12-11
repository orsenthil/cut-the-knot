/*
 * run_game_logic actions and saved-position reader for Four Travellers.
 *
 * Everything is computed with the game's real core
 * (four-travellers/four-travellers-core.js, copied into src/generated/cores/
 * at build time as cores["four-travellers"]). A triangle ABC stands for three
 * roads meeting in pairs at the corners; travellers P, Q and R walk on the
 * roads BC, CA and AB, and green lines QR, RP and PQ join them in pairs.
 * Sliding a green line at its middle keeps it parallel to itself, so the two
 * travellers it joins move at steady speeds (similar triangles about the
 * corner). The lemma: when every pair of travellers meets, the three are
 * always in one line unless the roads are concurrent. The hollow points
 * P', Q', R' are where the other lines now cross the roads: pressing a line
 * makes them the travellers.
 *
 * Coordinates are the applet's canvas units (400 by 300, y downwards). This is
 * a demo: there is no win or loss, and the core marks it done once a green
 * line has been let go. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Line { a: Pt; b: Pt; }

/** The runtime position the core keeps: points as objects. */
interface Picture {
  V: [Pt, Pt, Pt];
  lines: [Line, Line, Line];
  T: (Pt | null)[];
  S: (Pt | null)[];
}

interface Selected {
  kind: "line" | "point" | "poly";
  index?: number;
  mode?: "rot1" | "rot2" | "parallel";
  start: { a: Pt; b: Pt } | Pt | Pt[];
  press: Pt;
}

interface State extends Picture {
  seed: number;
  selected: Selected | null;
  explored: boolean;
}

interface CoreType {
  WIDTH: number; HEIGHT: number; CENTER: Pt; R: number;
  VNAMES: string[]; NAMES: string[];
  start(options?: { seed?: number }): State;
  press(state: State, x: number, y: number): State;
  drag(state: State, x: number, y: number): State;
  release(state: State, x: number, y: number): State;
  lineInside(line: Line, x: number, y: number): "rot1" | "rot2" | "parallel" | null;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  side(V: Pt[], i: number): [Pt, Pt];
  result(s: State): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): CoreType => {
  const entry = (cores as unknown as Record<string, { FourTravellersCore: CoreType } | undefined>)["four-travellers"];
  if (!entry?.FourTravellersCore) {
    throw new Error(
      'the generated cores have no "four-travellers" entry yet: add ' +
      '"four-travellers/four-travellers-core.js": ["FourTravellersCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.FourTravellersCore;
};

const CORNERS = ["A", "B", "C"];        // V[i] is corner i
const TRAVELLERS = ["P", "Q", "R"];     // T[i] is the traveller on road i
const ROADS = ["BC", "CA", "AB"];       // road i is the side opposite corner i
const LINES = ["QR", "RP", "PQ"];       // line i joins travellers i+1 and i+2

/*
 * The saved coordinates are rounded to 0.1, so a relation that held exactly on
 * the page can be off by a little when it is read back.
 */
const SAVED_ROUNDING = 0.5;   // board units a saved point may be off its road
const PARALLEL_SIN = 1e-3;    // |sin| of the angle between two lines taken as parallel
const CONCURRENT = 0.5;       // board units between the three pairwise crossings
const MENELAUS = 1e-2;        // distance of (BP/PC)(CQ/QA)(AR/RB) from -1
const MAX = 1e5;             // a saved coordinate further out is not a board point

const r3 = (v: number): number => Math.round(v * 1000) / 1000;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const sub = (p: Pt, q: Pt): Pt => ({ x: p.x - q.x, y: p.y - q.y });
const gap = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const degreesOf = (p: Pt): number => (Math.atan2(p.y, p.x) * 180) / Math.PI;
const cross = (a: Pt, b: Pt, c: Pt): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (p: Pt | null | undefined): p is Pt => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

/** Distance from p to the line through a and b. */
const distToLine = (p: Pt, a: Pt, b: Pt): number =>
  Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / Math.hypot(b.x - a.x, b.y - a.y);

/** How far along the segment from -> to the point p lies (0 at from, 1 at to). */
const fractionOn = (p: Pt, from: Pt, to: Pt): number => {
  const dx = to.x - from.x, dy = to.y - from.y;
  return ((p.x - from.x) * dx + (p.y - from.y) * dy) / (dx * dx + dy * dy);
};

/** The three travellers: where each is, on which road, and how far it is from its green line. */
function travellerReading(C: CoreType, s: Picture): Record<string, unknown> {
  return Object.fromEntries(TRAVELLERS.map((name, i) => {
    const p = s.T[i];
    const [from, to] = C.side(s.V, i);
    const line = s.lines[(i + 1) % 3];
    return [name, {
      at: finite(p) ? pt(p) : null,
      road: ROADS[i],
      fractionAlongRoad: finite(p) ? r6(fractionOn(p, from, to)) : null,
      offItsLine: finite(p) ? r3(distToLine(p, line.a, line.b)) : null,
    }];
  }));
}

/** The hollow points P', Q', R' the page is showing, and their gap to the travellers. */
function imaginaryReading(s: Picture): Record<string, unknown> {
  return Object.fromEntries(TRAVELLERS.map((name, i) => {
    const p = s.S[i];
    const t = s.T[i];
    return [name, finite(p)
      ? { at: pt(p), road: ROADS[i], gapToTraveller: finite(t) ? r3(gap(p, t)) : null }
      : null];
  }));
}

/** The three green lines, by the travellers they join. */
function lineReading(s: Picture): Record<string, unknown> {
  return Object.fromEntries(LINES.map((name, i) => {
    const l = s.lines[i];
    return [name, {
      from: pt(l.a),
      to: pt(l.b),
      directionDegrees: r3(degreesOf(sub(l.b, l.a))),
      length: r3(gap(l.a, l.b)),
    }];
  }));
}

/**
 * What the lines and travellers say about each other: parallel pairs,
 * concurrency of the green lines, and Menelaus' product for the travellers.
 */
function relations(C: CoreType, s: Picture): Record<string, unknown> {
  const dirs = s.lines.map((l) => sub(l.b, l.a));
  const parallelLinePairs: string[] = [];
  for (const [i, j] of [[0, 1], [1, 2], [2, 0]] as const) {
    const sine = (dirs[i].x * dirs[j].y - dirs[i].y * dirs[j].x) /
      (Math.hypot(dirs[i].x, dirs[i].y) * Math.hypot(dirs[j].x, dirs[j].y));
    if (Math.abs(sine) < PARALLEL_SIN) parallelLinePairs.push(`${LINES[i]} and ${LINES[j]}`);
  }
  const crossings = ([[0, 1], [1, 2], [2, 0]] as const).map(([i, j]) =>
    C.intersect(s.lines[i].a, s.lines[i].b, s.lines[j].a, s.lines[j].b));
  const greenLinesConcurrent = crossings.every(finite) &&
    Math.max(gap(crossings[0], crossings[1]), gap(crossings[1], crossings[2]), gap(crossings[2], crossings[0])) < CONCURRENT;
  const fractions = s.T.map((p, i) => (finite(p) ? fractionOn(p, ...C.side(s.V, i)) : null));
  const menelausProduct = fractions.every((t) => t !== null && Math.abs(1 - t) > 1e-12)
    ? r6(fractions.reduce<number>((product, t) => product * ((t as number) / (1 - (t as number))), 1))
    : null;
  return {
    parallelLinePairs,
    greenLinesConcurrent,
    menelausProduct,
    travellersCollinear: menelausProduct === null ? null : Math.abs(menelausProduct + 1) < MENELAUS,
  };
}

/** A whole-number argument with a fallback and a range. */
function whole(args: Json, key: string, lo: number, hi: number, fallback: number): number {
  const n = num(args, key, fallback);
  if (!Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

/** The optional seed: the page opens on seed 20261210, and any deal can be replayed from its seed. */
function seedOf(args: Json): number {
  const seed = num(args, "seed", 20261210);
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new Error(`argument "seed" must be a whole number from 0 to 4294967295, got ${JSON.stringify(args.seed)}`);
  }
  return seed >>> 0;
}

export function actions(): GameActions {
  return {
    slide_line: {
      describe:
        "From a fresh deal (an optional `seed` replays one), grab green line `line` (0 = QR, 1 = RP, 2 = PQ) at its middle and slide it `dx`, `dy` board units with the core, then let go. A middle grab slides the line parallel to itself: the direction is unchanged. The traveller dots do not move with the line, and the hollow points P', Q', R' appear where the other lines cross their roads.",
      args: '{ "line": 0, "dx": 40, "dy": 0 }',
      run: (args) => {
        const C = core();
        const index = whole(args, "line", 0, 2, 0);
        const dx = num(args, "dx");
        const dy = num(args, "dy");
        const seed = seedOf(args);
        let s = C.start({ seed });
        const line = s.lines[index];
        const mid = { x: (line.a.x + line.b.x) / 2, y: (line.a.y + line.b.y) / 2 };
        const grabbed = C.lineInside(line, mid.x, mid.y);
        s = C.press(s, mid.x, mid.y);
        const hit = s.selected;
        if (!hit || hit.kind !== "line" || hit.index !== index) {
          throw new Error(`a press at the middle of ${LINES[index]} hit ${hit ? `the ${hit.kind}` : "nothing"} instead; try another line or seed`);
        }
        const dirBefore = degreesOf(sub(line.b, line.a));
        s = C.drag(s, mid.x + dx, mid.y + dy);
        s = C.release(s, mid.x + dx, mid.y + dy);
        const after = s.lines[index];
        const dirAfter = degreesOf(sub(after.b, after.a));
        let turn = Math.abs(dirBefore - dirAfter) % 180;
        if (turn > 90) turn = 180 - turn;
        return {
          line: LINES[index],
          seed,
          grabbed,
          directionDegreesBefore: r3(dirBefore),
          directionDegreesAfter: r3(dirAfter),
          directionChangeDegrees: r6(turn),
          lineEnds: {
            before: { a: pt(line.a), b: pt(line.b) },
            after: { a: pt(after.a), b: pt(after.b) },
          },
          travellers: travellerReading(C, s),
          imaginaryPoints: imaginaryReading(s),
          result: C.result(s),
          note:
            "The line was grabbed at its middle, so both ends slid by the same amount and the line kept its direction. " +
            "The traveller dots stay where they were: offItsLine is now nonzero for the traveller whose line moved away. " +
            "The hollow points are the core's S array, one per road; pressing any green line would make them the travellers.",
        };
      },
    },

    move_corner: {
      describe:
        "Press corner `corner` (\"A\", \"B\" or \"C\") of the opening deal, drag it `dx`, `dy` board units and let go, exactly as the page's corner handle does. A press on a corner re-deals the travellers on the roads before the drag, so the reading shows the deal, the re-deal and the moved triangle. Board x runs 0..400 and y 0..300 downwards; a corner handle stays between 8 and the far edge minus 8.",
      args: '{ "corner": "A", "dx": 20, "dy": 10 }',
      run: (args) => {
        const C = core();
        const raw = args.corner;
        const name = raw === undefined || raw === null ? "A" : String(raw);
        const index = CORNERS.indexOf(name);
        if (index < 0) {
          throw new Error(`argument "corner" must be "A", "B" or "C", got ${JSON.stringify(args.corner)}`);
        }
        const dx = num(args, "dx");
        const dy = num(args, "dy");
        const seed = seedOf(args);
        let s = C.start({ seed });
        const from = s.V[index];
        const to = { x: from.x + dx, y: from.y + dy };
        const margin = 8;
        if (to.x < margin || to.x > C.WIDTH - margin || to.y < margin || to.y > C.HEIGHT - margin) {
          throw new Error(
            `the corner would leave the board: a handle stays between ${margin} and ${C.WIDTH - margin} across ` +
            `and ${margin} and ${C.HEIGHT - margin} down, but it would be at (${r3(to.x)}, ${r3(to.y)})`,
          );
        }
        const cornersBefore = s.V.map(pt);
        const travellersBefore = travellerReading(C, s);
        s = C.press(s, from.x, from.y);
        const hit = s.selected;
        if (!hit || hit.kind !== "point" || hit.index !== index) {
          throw new Error(`a press on corner ${name} hit ${hit ? `the ${hit.kind}` : "nothing"} instead; try another corner or seed`);
        }
        const afterPress = travellerReading(C, s);
        s = C.drag(s, to.x, to.y);
        s = C.release(s, to.x, to.y);
        return {
          corner: name,
          seed,
          from: pt(from),
          to: pt(s.V[index]),
          corners: { before: cornersBefore, after: s.V.map(pt) },
          travellers: { before: travellersBefore, afterPress, after: travellerReading(C, s) },
          result: C.result(s),
          note:
            "A press on a corner re-deals the travellers (that is the core's smallReset), so afterPress differs from before even before the corner moves; " +
            "the drag then moves the corner and recomputes the travellers from the lines. Nothing here marks the demo done: only letting go of a green line does.",
        };
      },
    },
  };
}

function savedPair(v: unknown, what: string): Pt {
  if (!Array.isArray(v) || v.length !== 2) {
    throw new Error(`saved Four Travellers position: ${what} must be an [x, y] pair, got ${JSON.stringify(v)}`);
  }
  const [x, y] = v as unknown[];
  if (typeof x !== "number" || typeof y !== "number" || !(Math.abs(x) <= MAX) || !(Math.abs(y) <= MAX)) {
    throw new Error(`saved Four Travellers position: ${what} must have finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function savedPairOrNull(v: unknown, what: string): Pt | null {
  return v === null ? null : savedPair(v, what);
}

/** Rebuild the plain-data picture the page saved, refusing anything the core could not have made. */
function savedState(C: CoreType, state: Json): Picture {
  const bad = (why: string): never => {
    throw new Error(`saved Four Travellers position: ${why}`);
  };
  const list = (v: unknown, what: string): unknown[] => {
    if (!Array.isArray(v) || v.length !== 3) bad(`${what} must be an array of 3, got ${JSON.stringify(v)}`);
    return v as unknown[];
  };
  const V = list(state.V, '"V" (the three corners)').map((v, i) => savedPair(v, `V[${i}]`)) as [Pt, Pt, Pt];
  if (!(Math.abs(cross(V[0], V[1], V[2])) > 1e-6)) bad("the three corners are in one line, so they are no triangle");
  const lines = list(state.lines, '"lines" (the three green lines)').map((l, i) => {
    if (!Array.isArray(l) || l.length !== 2) bad(`lines[${i}] must be a pair of ends, got ${JSON.stringify(l)}`);
    const ends = l as unknown[];
    const a = savedPair(ends[0], `lines[${i}][0]`);
    const b = savedPair(ends[1], `lines[${i}][1]`);
    if (!(gap(a, b) > 1e-9)) bad(`lines[${i}] has the same point at both ends`);
    return { a, b };
  }) as [Line, Line, Line];
  const T = list(state.T, '"T" (the three travellers)').map((p, i) => savedPairOrNull(p, `T[${i}]`));
  const S = list(state.S, '"S" (the three imaginary points)').map((p, i) => savedPairOrNull(p, `S[${i}]`));
  const picture: Picture = { V, lines, T, S };
  const onRoad = (p: Pt | null, i: number, name: string): void => {
    if (!p) return;
    const [a, b] = C.side(V, i);
    const off = distToLine(p, a, b);
    if (!(off <= SAVED_ROUNDING)) {
      bad(`${name}[${i}] is ${r3(off)} from road ${ROADS[i]}, but a saved point on that road can only be off it by rounding`);
    }
  };
  T.forEach((p, i) => onRoad(p, i, "T"));
  S.forEach((p, i) => onRoad(p, i, "S"));
  return picture;
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Four Travellers state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Four Travellers position must be an object with V, lines, T and S");
  const C = core();
  const s = savedState(C, state);
  const [A, B, Cc] = s.V;
  return {
    valid: true,
    corners: { A: pt(A), B: pt(B), C: pt(Cc) },
    sideLengths: { AB: r3(gap(A, B)), BC: r3(gap(B, Cc)), CA: r3(gap(Cc, A)) },
    travellers: travellerReading(C, s),
    greenLines: lineReading(s),
    ...relations(C, s),
    imaginaryPoints: imaginaryReading(s),
    result: null,
    finished: null,
    note:
      "A demo with nothing to win or lose. The core marks a position done once a green line has been let go, but the saved position keeps only the corners, lines, travellers and imaginary points, so finished is null (unknown), not false. " +
      "The green lines need not pass through their travellers: sliding a line moves it while the traveller dots stay, and offItsLine measures the gap; a press takes up the hollow points. " +
      "P, Q and R sit on roads BC, CA and AB, and line i joins travellers i+1 and i+2. Menelaus: P, Q, R are collinear exactly when (BP/PC)(CQ/QA)(AR/RB) = -1, with the ratios measured B to C, C to A, A to B.",
  };
}
