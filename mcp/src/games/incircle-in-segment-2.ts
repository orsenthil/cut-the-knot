/*
 * run_game_logic actions and saved-position reader for Incircle in Segment 2
 * (Bogomolny's IncircleInSegment2 applet).
 *
 * Everything is computed with the game's real core
 * (incircle-in-segment-2/incircle-in-segment-2-core.js, copied into
 * src/generated/cores/ at build time as cores["incircle-in-segment-2"]).
 *
 * The inversion picture behind the incircle of a circular segment: a big
 * circle (centre O, radius R) has a handle M and a handle C inside it, and the
 * line MC meets the big circle again at L3, so M-L3 is a chord. Inverting the
 * big circle in the circle centred at M with radius d = sqrt(|MC| * |ML3|)
 * gives a straight line, because the big circle passes through the centre of
 * inversion M; the same inversion swaps C and L3, so C lies on that line. The
 * green circle through C tangent to the big circle at L3 is orthogonal to the
 * inversion circle, so it is its own inverse: it is the incircle of the
 * segment cut off by the inverted line. A second inversion, centred at L5 (the
 * left end of the horizontal chord through C) with radius |L5M|, sends the big
 * circle to another line and the green circle to another circle, preserving
 * tangency; that is the construction the Hint box draws.
 *
 * Coordinates are board units of the 360 x 300 view, y down. This is an
 * illustration with no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Disc { center: Pt; radius: number; }

interface State {
  m: Pt;
  c: Pt;
  hint: boolean;
  explored: boolean;
}

interface Geom {
  O: Pt;
  M: Pt;
  C: Pt;
  R: number;
  degenerate: boolean;
  L3?: Pt;
  d?: number;
  foot?: Pt;
  line?: { p: Pt; q: Pt };
  center?: Pt;
  moving?: Disc;
  L5?: Pt | null;
  invR?: number;
  imgLine?: { p: Pt; dir: Pt };
  imgCircle?: Disc | null;
  L12?: Pt | null;
  hintCircle?: Disc;
}

interface StartOptions {
  rng?: () => number;
  angle?: number;
  random?: boolean;
  hint?: boolean;
  explored?: boolean;
}

interface CoreType {
  VIEW: { width: number; height: number };
  CENTER: Pt;
  RADIUS: number;
  DEFAULT_ANGLE: number;
  dist(p: Pt, q: Pt): number;
  handles(state?: { m?: Pt; c?: Pt }): { O: Pt; M: Pt; C: Pt };
  start(options?: StartOptions): State;
  adjustC(p: Pt, O?: Pt, r?: number): Pt;
  clampToBoard(p: Pt): Pt;
  move(state: State, m: Json): State;
  result(): null;
  geometry(state: State): Geom;
  describe(state: State): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): CoreType => {
  const entry = (cores as unknown as Record<string, { IncircleInSegment2Core: CoreType } | undefined>)["incircle-in-segment-2"];
  if (!entry?.IncircleInSegment2Core) {
    throw new Error(
      'the generated cores have no "incircle-in-segment-2" entry yet: add ' +
      '"incircle-in-segment-2/incircle-in-segment-2-core.js": ["IncircleInSegment2Core"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.IncircleInSegment2Core;
};

const MAX = 1e6;
const TOL = 1e-6;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const roundPt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const near = (a: number, b: number, scale = 1): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= TOL * Math.max(1, scale);

/** Distance from p to the line through a and b, in board units. */
function pointLineDistance(p: Pt, a: Pt, b: Pt): number {
  const ux = b.x - a.x;
  const uy = b.y - a.y;
  const len = Math.hypot(ux, uy);
  return len > 0 ? Math.abs((p.x - a.x) * uy - (p.y - a.y) * ux) / len : Number.POSITIVE_INFINITY;
}

/**
 * Everything the real core says about one picture, as plain data: the chord,
 * the inversion circle at M, the big circle's image line, the green incircle
 * with its tangency checks, and the second inversion the Hint box draws.
 */
function analyse(C: CoreType, s: State) {
  const h = C.handles(s);
  const g = C.geometry(s);
  const L3 = g.L3;
  const d = g.d;
  const mc = C.dist(h.M, h.C);
  const ml3 = L3 ? C.dist(h.M, L3) : null;
  const line = g.line;
  const foot = g.foot;
  const disc = g.moving;
  const L5 = g.L5;
  const invR = g.invR;
  const imgLine = g.imgLine;
  const imgCircle = g.imgCircle;
  const L12 = g.L12;
  const hintCircle = g.hintCircle;
  return {
    M: roundPt(h.M),
    C: roundPt(h.C),
    hint: s.hint,
    explored: s.explored,
    circle: { centre: roundPt(g.O), radius: g.R },
    degenerate: g.degenerate,
    chord: L3 ? { otherEnd: roundPt(L3), length: r6(C.dist(h.M, L3)) } : null,
    inversionAtM: d === undefined ? null : {
      radius: r6(d),
      radiusSquared: r6(d * d),
      MCtimesML3: ml3 === null ? null : r6(mc * ml3),
      swapsCAndL3: ml3 !== null && near(d * d, mc * ml3, d * d),
    },
    invertedLineOfBigCircle: line && foot ? {
      foot: roundPt(foot),
      direction: roundPt({ x: line.q.x - line.p.x, y: line.q.y - line.p.y }),
      distanceFromO: r6(pointLineDistance(g.O, line.p, line.q)),
    } : null,
    greenCircle: disc ? {
      centre: roundPt(disc.center),
      radius: r6(disc.radius),
      touchesBigCircleAtChordEnd: L3 ? near(C.dist(disc.center, L3), disc.radius, disc.radius) : null,
      passesThroughC: near(C.dist(disc.center, h.C), disc.radius, disc.radius),
      touchesInvertedLineAtC: line ? near(pointLineDistance(disc.center, line.p, line.q), disc.radius, disc.radius) : null,
      orthogonalToInversionCircle: d === undefined
        ? null
        : near(C.dist(disc.center, h.M) ** 2, disc.radius ** 2 + d * d, disc.radius ** 2 + d * d),
    } : null,
    secondInversionAtL5: L5 && invR !== undefined && imgLine ? {
      L5: roundPt(L5),
      radius: r6(invR),
      imageLine: { point: roundPt(imgLine.p), direction: roundPt(imgLine.dir) },
      imageCircle: imgCircle ? { centre: roundPt(imgCircle.center), radius: r6(imgCircle.radius) } : null,
      imageLineMeetsHorizontalThroughC: L12 ? roundPt(L12) : null,
      hintCircle: hintCircle ? { centre: roundPt(hintCircle.center), radius: r6(hintCircle.radius) } : null,
    } : null,
  };
}

/** An optional board point argument, as { x, y } or [x, y]. */
function pointArg(args: Json, key: string): Pt | null {
  const raw = args[key];
  if (raw === undefined || raw === null) return null;
  let x: unknown;
  let y: unknown;
  if (Array.isArray(raw) && raw.length === 2) {
    x = raw[0];
    y = raw[1];
  } else if (isPlain(raw)) {
    x = raw.x;
    y = raw.y;
  } else {
    throw new Error(`argument "${key}" must be a point { "x": number, "y": number } or [x, y]`);
  }
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" must be a point with finite x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(raw)}`);
  return raw;
}

/** The core's opening picture, with M, C and Hint moved as the arguments ask. */
function stateFromArgs(C: CoreType, args: Json): State {
  let s = C.start({});
  const m = pointArg(args, "M");
  if (m) s = C.move(s, { type: "point", name: "M", x: m.x, y: m.y });
  const c = pointArg(args, "C");
  if (c) s = C.move(s, { type: "point", name: "C", x: c.x, y: c.y });
  if (boolArg(args, "hint", false)) s = C.move(s, { type: "hint", value: true });
  return s;
}

const DEMO_NOTE =
  "This is an illustration with no win or loss: the core's result() is always null, so there is nothing to finish.";

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Move the handles M and C from the opening picture with the real core (M is clamped to the board, C is pulled back inside the big circle) and optionally tick Hint. Returns the chord M-L3, the inversion circle at M with radius d = sqrt(|MC|*|ML3|) that swaps C and L3, the big circle's image line, the green incircle with its tangency checks, and the second inversion at L5 that the Hint box draws.",
      args: '{ "M": { "x": 180, "y": 50 }, "C": { "x": 220, "y": 150 }, "hint": true }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args);
        return {
          ...analyse(C, s),
          status: C.describe(s),
          result: C.result(),
          note:
            "Coordinates are board units of the 360 x 300 view, y down. The green circle is the incircle of the segment between the big circle and the inverted line: it touches the big circle at L3 and the line at C, and it is orthogonal to the inversion circle, so it is its own inverse. " +
            "The second inversion at L5 is what the Hint box draws. " + DEMO_NOTE,
        };
      },
    },

    hint_picture: {
      describe:
        "Tick Hint and return the second inversion it draws: the circle centred at L5 (the left end of the horizontal chord through C) with radius |L5M| sends the big circle to the image line and the green circle to the image circle, and L12 is where that line meets the horizontal through C. Tangency is preserved, so the two images touch where the originals did.",
      args: '{ "C": { "x": 220, "y": 150 } }',
      run: (args) => {
        const C = core();
        const s = C.move(stateFromArgs(C, args), { type: "hint", value: true });
        const r = analyse(C, s);
        return {
          M: r.M,
          C: r.C,
          hint: r.hint,
          greenCircle: r.greenCircle,
          secondInversionAtL5: r.secondInversionAtL5,
          note:
            "L5 lies on the big circle, so inversion there sends the big circle to a line; the green circle goes to another circle and the point where they touched goes to the point where the images touch. " +
            "The hint circle is centred at M with radius |L5M|, and L12 is where the image line meets the horizontal through C. " + DEMO_NOTE,
        };
      },
    },
  };
}

function savedPt(v: unknown, what: string): Pt {
  const p = isPlain(v) ? v : null;
  const x = p?.x;
  const y = p?.y;
  if (typeof x !== "number" || typeof y !== "number" ||
      !(Math.abs(x) <= MAX) || !(Math.abs(y) <= MAX)) {
    throw new Error(`saved Incircle in Segment 2 position: ${what} must be a point with finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** Rebuild the core state the page saved, refusing anything the core could not have made. */
function savedState(C: CoreType, state: Json): State {
  const bad = (why: string): Error => new Error(`saved Incircle in Segment 2 position: ${why}`);
  const M = savedPt(state.M, '"M"');
  const c = savedPt(state.C, '"C"');
  const onBoard = C.clampToBoard(M);
  if (Math.abs(onBoard.x - M.x) > 1e-9 || Math.abs(onBoard.y - M.y) > 1e-9) {
    throw bad(`"M" (${M.x}, ${M.y}) is off the board: x must be 12 to ${C.VIEW.width - 12} and y 12 to ${C.VIEW.height - 12}`);
  }
  const inside = C.adjustC(c, C.CENTER, C.RADIUS);
  if (C.dist(inside, c) > 1e-9) {
    throw bad(`"C" (${c.x}, ${c.y}) is outside the big circle, which the page never saves`);
  }
  const hint = state.hint;
  if (typeof hint !== "boolean") throw bad(`"hint" must be true or false, got ${JSON.stringify(hint)}`);
  const explored = state.explored;
  if (typeof explored !== "boolean") throw bad(`"explored" must be true or false, got ${JSON.stringify(explored)}`);
  return { m: M, c, hint, explored };
}

/** The saved derived fields must be the ones the core draws from M and C alone. */
function checkSaved(C: CoreType, g: Geom, state: Json): void {
  const bad = (why: string): Error => new Error(`saved Incircle in Segment 2 position: ${why}`);
  const savedL3 = state.L3;
  const coreL3 = g.L3;
  if (savedL3 === null) {
    if (coreL3) throw bad('"L3" is null but the core draws a chord end from M and C');
  } else {
    const p = savedPt(savedL3, '"L3"');
    if (!coreL3) throw bad('"L3" is saved but the core draws no chord from M and C');
    if (C.dist(p, coreL3) > TOL) throw bad(`"L3" (${p.x}, ${p.y}) is not the chord end the core draws`);
  }
  const savedMoving = state.moving;
  const coreMoving = g.moving;
  if (savedMoving === null) {
    if (coreMoving) throw bad('"moving" is null but the core draws the green circle from M and C');
    return;
  }
  if (!isPlain(savedMoving)) {
    throw bad(`"moving" must be null or an object with center and radius, got ${JSON.stringify(savedMoving)}`);
  }
  const centre = savedPt(savedMoving.center, '"moving.center"');
  const rawRadius = savedMoving.radius;
  const radius = typeof rawRadius === "number" && Number.isFinite(rawRadius) && rawRadius >= 0 ? rawRadius : null;
  if (radius === null) throw bad(`"moving.radius" must be a finite number of at least 0, got ${JSON.stringify(rawRadius)}`);
  if (!coreMoving) throw bad('"moving" is saved but the core draws no green circle from M and C');
  if (C.dist(centre, coreMoving.center) > TOL || Math.abs(radius - coreMoving.radius) > TOL) {
    throw bad('"moving" does not match the green circle the core draws from M and C');
  }
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Incircle in Segment 2 state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error("saved Incircle in Segment 2 position must be an object with M, C, hint, explored, L3 and moving");
  }
  const C = core();
  const s = savedState(C, state);
  checkSaved(C, C.geometry(s), state);
  return {
    valid: true,
    ...analyse(C, s),
    result: C.result(),
    finished: null,
    note:
      "Track.state saved the handles M and C, the hint and explored flags, and the derived chord end L3 and green circle; the real core rebuilds the whole inversion picture from M and C alone, and the saved L3 and circle are checked against it. " +
      "The green circle is the incircle of the segment: it touches the big circle at L3 and the inverted line at C, and it is orthogonal to the inversion circle at M. " +
      "`finished` is null because this is a demo: there is no win or loss, and the record counts it done once the page has been explored, not from this position.",
  };
}
