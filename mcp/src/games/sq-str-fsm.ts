/*
 * run_game_logic actions and saved-position reader for Square Tremas
 * (applet SqStrFSM). Real core: sq-str-fsm/sq-str-fsm-core.js ->
 * src/generated/cores/ at build time. Counting goes through the core's
 * state machine (tally), never through the piece tree, so every call is
 * cheap. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Piece = { flip: number; rot: number[] };
type State = {
  split: number; pieces: Piece[]; trema: string; steps: number; mode: string;
  colorful: boolean; longestOnly: boolean; quad: Pt[];
};
type Preset = { split: number; trema: string; flips: number[]; steps: number; mode: string; longestOnly: boolean };
type Core = {
  SPLITS: number[]; MIN_LENGTH: number; MAX_LENGTH: number; MAX_STEPS: number; MODES: string[]; BOARD: number;
  FOURS: number[][]; PRESETS: Record<string, Preset>;
  cyclesOf(p: number[]): number[][]; effective(q: Piece): number[]; keepsShape(p: number[]): boolean;
  newPiece(flip: number): Piece; turnCycle(s: State, i: number, n: number): State;
  preset(s: Partial<State>, name: string): State; defaultQuad(): Pt[];
  children(v: Pt[], s: State): Pt[][];
  machine(trema: string, M: number): number[][];
  tally(trema: string, M: number, depth: number): { tremas: number[]; alive: number[] };
  drawnCount(s: State, depth: number): number; depthWithin(s: State, budget: number): number;
  isParallelogram(q: Pt[]): boolean; area(q: Pt[]): number; tremaShare(s: State, depth: number): number | null;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SqStrFsmCore: Core }>)["sq-str-fsm"].SqStrFsmCore;

/* The page's own limits (sq-str-fsm.js): picture budget and corner clamp. */
const BUDGET = 90000;
const EDGE = 6;
/* The page saves corners rounded to two decimals. */
const ROUNDING = 0.0201;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const round = (v: number): number => Math.round(v * 1e6) / 1e6;

function int(v: unknown, lo: number, hi: number, label: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`${label} must be a whole number from ${lo} to ${hi}`);
  }
  return v;
}
/** A dense array of exactly n entries (holes are refused). */
function list(v: unknown, n: number, label: string): unknown[] {
  if (!Array.isArray(v) || v.length !== n) throw new Error(`${label} must be an array of ${n} entries`);
  for (let i = 0; i < n; i++) if (!(i in v)) throw new Error(`${label} must not have holes`);
  return v;
}
const argInt = (args: Json, key: string, lo: number, hi: number, fallback?: number): number =>
  int(num(args, key, fallback), lo, hi, `"${key}"`);

function splitOf(c: Core, v: unknown, label: string): number {
  if (typeof v !== "number" || !c.SPLITS.includes(v)) throw new Error(`${label} must be one of ${c.SPLITS.join(", ")}`);
  return v;
}
function tremaOf(c: Core, v: unknown, split: number, label: string): string {
  if (typeof v !== "string" || v.length < c.MIN_LENGTH || v.length > c.MAX_LENGTH || !/^[0-9]+$/.test(v) ||
      [...v].some((d) => Number(d) >= split)) {
    throw new Error(`${label} must be a string of ${c.MIN_LENGTH} to ${c.MAX_LENGTH} digits from 0 to ${split - 1}`);
  }
  return v;
}
function addressOf(c: Core, v: unknown, split: number): string {
  if (typeof v !== "string" || v.length > c.MAX_STEPS || !/^[0-9]*$/.test(v) || [...v].some((d) => Number(d) >= split)) {
    throw new Error(`"address" must be a string of at most ${c.MAX_STEPS} digits from 0 to ${split - 1}`);
  }
  return v;
}
function flag(v: unknown, label: string): boolean {
  if (typeof v !== "boolean") throw new Error(`${label} must be true or false`);
  return v;
}

/** Where the first copy of the trema ends in the address, or null. */
function firstHit(address: string, trema: string): number | null {
  const i = address.indexOf(trema);
  return i < 0 ? null : i + trema.length;
}
function addressVerdict(address: string, trema: string): string {
  const end = firstHit(address, trema);
  if (end === null) return "never met the trema: this piece is split further and is not drawn";
  if (end === address.length) return "a trema: drawn and not split any further";
  return `never made: it lies inside the trema ${address.slice(0, end)}, which is not split`;
}

function counts(c: Core, split: number, trema: string, steps: number) {
  const t = c.tally(trema, split, steps);
  return { newTremasByStep: t.tremas, piecesStillSplittingByStep: t.alive };
}

function orderInfo(c: Core, piece: Piece) {
  const eff = c.effective(piece);
  return { listPosition: piece.flip, listedOrder: c.FOURS[piece.flip].join(""), orderInUse: eff.join(""),
    keepsPiecesSquare: c.keepsShape(eff) };
}

/** A state on the default square with the given flips (all natural if none). */
function buildState(c: Core, split: number, trema: string, flips: unknown): State {
  const f = flips === undefined || flips === null
    ? Array.from({ length: split }, () => 0)
    : list(flips, split, `"flips"`).map((v, i) => int(v, 0, c.FOURS.length - 1, `flips[${i}]`));
  return { split, trema, pieces: f.map((x) => c.newPiece(x as number)), steps: 0, mode: "draw",
    colorful: false, longestOnly: false, quad: c.defaultQuad() };
}

export function actions(): GameActions {
  const c = core();
  return {
    count_tremas: {
      describe: "Count trema pieces level by level with the core's finite-state machine, without drawing: split (3, 4, 5 or 9), trema (digit string, 1-5 long), steps (0-12), longestOnly (count only the pieces of the last step). Also gives the share of an untouched square they cover. Corner orders and the frame's shape do not change the counts.",
      args: '{"split":4,"trema":"00","steps":6}',
      run: (args) => {
        const split = splitOf(c, num(args, "split"), `"split"`), trema = tremaOf(c, args.trema, split, `"trema"`);
        const steps = argInt(args, "steps", 0, c.MAX_STEPS);
        const longestOnly = args.longestOnly === undefined ? false : flag(args.longestOnly, `"longestOnly"`);
        const s: State = { ...buildState(c, split, trema, null), steps, longestOnly };
        const share = c.tremaShare(s, steps);
        return { split, trema, steps, longestOnly, ...counts(c, split, trema, steps),
          piecesDrawn: c.drawnCount(s, steps), shareOfSquareCovered: share === null ? null : round(share),
          note: "Index k of each list is step k. An address is counted at the step where it first ends in the trema; the share assumes every corner order is left natural (it is the same for any of the 8 orders that keep pieces square)." };
      },
    },
    read_address: {
      describe: "Run the state machine on one piece address: split, trema, address (digits 0..split-1, at most 12). Returns the machine's table (next[matched][digit] = how many trema digits are matched afterwards; reaching the trema's length means trema) and the matched length after each digit.",
      args: '{"split":4,"trema":"01","address":"3001"}',
      run: (args) => {
        const split = splitOf(c, num(args, "split"), `"split"`), trema = tremaOf(c, args.trema, split, `"trema"`);
        const address = addressOf(c, args.address, split);
        const next = c.machine(trema, split);
        const trail: { digit: number; matched: number }[] = [];
        let m = 0;
        for (const ch of address) {
          m = next[m][Number(ch)];
          trail.push({ digit: Number(ch), matched: m });
          if (m === trema.length) break;
        }
        return { split, trema, address, machine: next, trail, verdict: addressVerdict(address, trema) };
      },
    },
    corner_order: {
      describe: "One place's corner order: flip (0-23, position in the page's list that tapping a piece steps through), and optionally cycle (index of a loop in that order) with turns (how many taps on its arrow). An order written pqrs sends corner 1 to p, 2 to q and so on. Says which order is really in use and whether pieces stay square.",
      args: '{"flip":3,"cycle":0,"turns":1}',
      run: (args) => {
        const flip = argInt(args, "flip", 0, c.FOURS.length - 1);
        const loops = c.cyclesOf(c.FOURS[flip]);
        let s = buildState(c, 4, "2", [flip, 0, 0, 0]);
        let turned: { loop: string; taps: number } | null = null;
        if (args.cycle !== undefined || args.turns !== undefined) {
          const n = argInt(args, "cycle", 0, loops.length - 1);
          if (loops[n].length < 2) throw new Error(`loop ${n} is a fixed corner and has no arrow`);
          const taps = argInt(args, "turns", 0, 12, 1);
          for (let i = 0; i < taps; i++) s = c.turnCycle(s, 0, n);
          turned = { loop: loops[n].join(""), taps };
        }
        return { ...orderInfo(c, s.pieces[0]), loops: loops.map((l) => l.join("")), turned,
          note: "A tap on an arrow turns its loop one step: if the loop acted as c it then acts as c squared, then c cubed, and so on until it does nothing and returns to c. Tapping the piece afterwards forgets the arrow taps and moves on down the list." };
      },
    },
    piece_corners: {
      describe: "Follow one address down from the page's opening square and return that piece's four corners in the order the next split reads them. Give split, address, and optionally flips (one list position 0-23 per place) and trema.",
      args: '{"split":4,"address":"013","flips":[10,3,0,3],"trema":"2"}',
      run: (args) => {
        const split = splitOf(c, num(args, "split"), `"split"`), address = addressOf(c, args.address, split);
        const trema = args.trema === undefined ? null : tremaOf(c, args.trema, split, `"trema"`);
        const s = buildState(c, split, trema ?? "0", args.flips);
        let v = s.quad;
        for (const ch of address) v = c.children(v, s)[Number(ch)];
        return { split, address, ordersInUse: s.pieces.map((q) => c.effective(q).join("")),
          corners: v.map((p) => ({ x: round(p.x), y: round(p.y) })),
          verdict: trema === null ? null : addressVerdict(address, trema),
          note: "Board coordinates (400 by 400, y downwards). With bow-tie orders pieces cross themselves and may overlap. This is the geometry of the address even if an earlier trema means the page never makes this piece." };
      },
    },
    example_picture: {
      describe: "Settings and counts of one of the page's examples: name is carpet, gasket or dragon.",
      args: '{"name":"dragon"}',
      run: (args) => {
        const name = args.name;
        if (typeof name !== "string" || !Object.prototype.hasOwnProperty.call(c.PRESETS, name)) {
          throw new Error(`"name" must be one of ${Object.keys(c.PRESETS).join(", ")}`);
        }
        const s = c.preset({}, name), depth = c.depthWithin(s, BUDGET), share = c.tremaShare(s, depth);
        return { name, split: s.split, trema: s.trema, steps: s.steps, drawnSteps: depth, mode: s.mode,
          longestOnly: s.longestOnly, orders: s.pieces.map((q) => c.effective(q).join("")),
          ...counts(c, s.split, s.trema, depth), piecesDrawn: c.drawnCount(s, depth),
          shareOfSquareCovered: share === null ? null : round(share) };
      },
    },
  };
}

function readSaved(c: Core, state: Json): State {
  const split = splitOf(c, state.split, "saved split");
  const trema = tremaOf(c, state.trema, split, "saved trema");
  const steps = int(state.steps, 0, c.MAX_STEPS, "saved steps");
  if (typeof state.mode !== "string" || !c.MODES.includes(state.mode)) throw new Error("saved mode is unknown");
  const pieces = list(state.places, split, "saved places").map((v, i): Piece => {
    if (!isPlain(v)) throw new Error(`saved places[${i}] must be an object`);
    const flip = int(v.flip, 0, c.FOURS.length - 1, `saved places[${i}].flip`);
    const loops = c.cyclesOf(c.FOURS[flip]);
    const rot = list(v.rot, loops.length, `saved places[${i}].rot`)
      .map((r, n) => int(r, 0, loops[n].length - 1, `saved places[${i}].rot[${n}]`));
    return { flip, rot };
  });
  const quad = list(state.quad, 4, "saved quad").map((v, i): Pt => {
    const xy = list(v, 2, `saved quad[${i}]`).map((n) => {
      if (typeof n !== "number" || !Number.isFinite(n) || n < EDGE - ROUNDING || n > c.BOARD - EDGE + ROUNDING) {
        throw new Error(`saved quad[${i}] must be two numbers on the board`);
      }
      return n;
    });
    return { x: xy[0], y: xy[1] };
  });
  return { split, trema, steps, pieces, quad, mode: state.mode,
    colorful: flag(state.colorful, "saved colorful"), longestOnly: flag(state.longestOnly, "saved longestOnly") };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Square Tremas state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Square Tremas position must be an object");
  const c = core(), s = readSaved(c, state);
  const depth = c.depthWithin(s, BUDGET), drawn = c.drawnCount(s, depth);
  const orders = s.pieces.map((q) => c.effective(q).join(""));
  if (state.drawnSteps !== depth) throw new Error("saved drawnSteps does not match the settings");
  if (state.pieces !== drawn) throw new Error("saved pieces does not match the settings");
  list(state.orders, s.split, "saved orders").forEach((o, i) => {
    if (o !== orders[i]) throw new Error(`saved orders[${i}] does not match its place`);
  });

  /* A moved parallelogram can miss the core's exact test by the page's rounding. */
  const [a, b, cc, d] = s.quad;
  const nearly = Math.abs(a.x + cc.x - b.x - d.x) <= 2 * ROUNDING && Math.abs(a.y + cc.y - b.y - d.y) <= 2 * ROUNDING;
  const forShare: State = !c.isParallelogram(s.quad) && nearly
    ? { ...s, quad: [a, b, cc, { x: a.x + cc.x - b.x, y: a.y + cc.y - b.y }] } : s;
  const share = c.tremaShare(forShare, depth);
  const allKeep = s.pieces.every((q) => c.keepsShape(c.effective(q)));
  const flat = c.area(s.quad) < 1;
  const whyNoShare = share !== null ? null
    : !allKeep ? "some places use bow-tie orders, so pieces may overlap"
    : flat ? "the frame encloses no area (corners in a line or together, or crossing halves that cancel)"
    : "the frame is not a parallelogram";

  let note: string;
  if (s.steps < s.trema.length) {
    note = `Nothing is drawn yet: an address needs at least ${s.trema.length} steps to end in ${s.trema}.`;
  } else if (!drawn) {
    note = s.longestOnly ? `No piece of exactly ${depth} steps is a trema.` : "No trema pieces are drawn.";
  } else {
    note = `${drawn} trema pieces are drawn${s.longestOnly ? ", those of the last step only" : ""}.`;
  }
  if (depth < s.steps) note += ` The chosen ${s.steps} steps make too many pieces, so the page draws ${depth}.`;
  note += " This is a demonstration with nothing to win. Corner orders and the frame move pieces but never change how many there are.";

  return {
    stateVersion, split: s.split, trema: s.trema, steps: s.steps, drawnSteps: depth, piecesDrawn: drawn,
    longestOnly: s.longestOnly, mode: s.mode, colorful: s.colorful,
    places: s.pieces.map((q, i) => ({ place: i, ...orderInfo(c, q), arrowsTurned: q.rot.some((r) => r !== 0) })),
    allPiecesStaySquare: allKeep, frame: s.quad, frameHasNoArea: flat,
    frameIsParallelogram: c.isParallelogram(forShare.quad),
    ...counts(c, s.split, s.trema, depth),
    shareOfFrameCovered: share === null ? null : round(share), whyNoShare, note,
  };
}
