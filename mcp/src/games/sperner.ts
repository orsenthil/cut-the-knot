/*
 * run_game_logic actions and saved-position reader for Sperner's Lemma.
 * Real core: sperner/sperner-core.js -> src/generated/cores/ at build time;
 * presses, snapping, counting and the side rules all come from SpernerCore.
 * The extra checks here only refuse pictures the page cannot produce.
 * See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Node = [number, number, number];
type Tri = [number, number, number];
type S = { nodes: Node[]; tris: Tri[]; letter: number };
type Event = { type: "cycled" | "added" | "outside" | "crowded"; node?: number; sides?: number; splits?: number; eased?: boolean };
type Verdict = { complete: number; doors: number; repeated: boolean; offenders: number[]; sperner: boolean | null };
type Core = {
  LETTERS: string[]; R: number; NEAR: number; lineDistance(a: number[], b: number[], n: number[]): number; MSG_OUTSIDE: string; MSG_CROWDED: string;
  start(letter?: number): S; setLetter(s: S, l: number): S; inNode(s: S, x: number, y: number): number;
  proper(s: S): boolean; click(s: S, x: number, y: number): { state: S; event: Event };
  snap(s: S, x: number, y: number): { x: number; y: number; snapped: boolean };
  completeList(s: S): number[]; outline(s: S): [number, number][]; sides(s: S): number[][] | null;
  judge(s: S): Verdict; describe(s: S): string;
};
const core = (): Core => (cores as unknown as Record<string, { SpernerCore: Core }>)["sperner"].SpernerCore;

const MAX_PRESSES = 150;
const MAX_FREE = 10;
const LIST = 12;
/* A saved picture only drops its dots when it is too long for the record. */
const CROWDED_MIN = 100;
const CROWDED_MAX = 1500;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isInt = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;

/** A dense array (no holes) of an allowed length. */
function list(v: unknown, label: string, lo: number, hi: number): unknown[] {
  if (!Array.isArray(v) || v.length < lo || v.length > hi) throw new Error(`${label} must be an array of ${lo} to ${hi} entries`);
  for (let i = 0; i < v.length; i++) if (!(i in v)) throw new Error(`${label} has a hole at ${i}`);
  return v;
}

function letterArg(v: unknown, label: string): number {
  const l = typeof v === "string" ? ["A", "B", "C"].indexOf(v.toUpperCase()) : v;
  if (!isInt(l, 0, 2)) throw new Error(`${label} must be "A", "B", "C" or 0, 1, 2`);
  return l;
}

const cross = (a: Node, b: Node, p: Node): number => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

/** Rebuild a saved picture, refusing what no run of presses can leave. */
function picture(C: Core, dotsRaw: unknown, trisRaw: unknown, letter: number): S {
  const opening = C.start();
  const nodes = list(dotsRaw, "saved dots", 3, CROWDED_MAX).map((d, i): Node => {
    const n = list(d, `saved dots[${i}]`, 3, 3);
    if (!isInt(n[0], 0, 400) || !isInt(n[1], 0, 430) || !isInt(n[2], 0, 2)) throw new Error(`saved dots[${i}] must be [x, y, letter] in whole board units`);
    return [n[0], n[1], n[2]];
  });
  const big = opening.nodes;
  big.forEach((c, i) => {
    if (nodes[i][0] !== c[0] || nodes[i][1] !== c[1]) throw new Error("the three big corners never move");
  });
  const turn = Math.sign(cross(big[0], big[1], big[2]));
  for (let i = 3; i < nodes.length; i++) {
    if ([0, 1, 2].some((k) => Math.sign(cross(big[k], big[(k + 1) % 3], nodes[i])) === -turn)) throw new Error(`saved dots[${i}] is outside the big triangle`);
    for (let j = 0; j < i; j++) {
      if (Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1]) < C.R) throw new Error(`saved dots ${j} and ${i} are closer than the page allows`);
    }
  }
  const tris = list(trisRaw, "saved triangles", 1, 2 * nodes.length - 5).map((t, i): Tri => {
    const v = list(t, `saved triangles[${i}]`, 3, 3);
    if (!v.every((k) => isInt(k, 0, nodes.length - 1)) || new Set(v).size !== 3) throw new Error(`saved triangles[${i}] must name three different dots`);
    return [v[0] as number, v[1] as number, v[2] as number];
  });
  const s: S = { nodes, tris, letter };
  if (!C.proper(s)) throw new Error("the saved triangles do not form a triangulation");
  const arcs = C.sides(s) as number[][];
  /* A side only bends to a dot within NEAR of it, so n dots stray less than n * NEAR. */
  arcs.forEach((arc, k) => {
    const far = (arc.length - 2) * C.NEAR;
    if (arc.slice(1, -1).some((i) => C.lineDistance(big[k], big[(k + 1) % 3], nodes[i]) >= far)) throw new Error("a saved side dot is too far from its side of the big triangle");
  });
  const loop = arcs.flatMap((arc) => arc.slice(0, -1)).map((i) => nodes[i]);
  const origin: Node = [0, 0, 0];
  const enclosed = Math.abs(loop.reduce((sum, p, i) => sum + cross(origin, p, loop[(i + 1) % loop.length]), 0));
  const covered = tris.reduce((sum, t) => sum + Math.abs(cross(nodes[t[0]], nodes[t[1]], nodes[t[2]])), 0);
  if (covered !== enclosed) throw new Error("the saved triangles overlap or leave gaps");
  return s;
}

/** Play presses on a new triangle, exactly as the page does with a mouse. */
function build(C: Core, args: Json): { state: S; log: unknown[] } {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const snap = args.snap === undefined ? true : args.snap;
  if (typeof snap !== "boolean") throw new Error('"snap" must be true or false');
  let state = C.start();
  const log = list(args.presses === undefined ? [] : args.presses, '"presses"', 0, MAX_PRESSES).map((p, i) => {
    if (!isPlain(p) || typeof p.x !== "number" || !Number.isFinite(p.x) || typeof p.y !== "number" || !Number.isFinite(p.y)) throw new Error(`presses[${i}] needs finite x and y`);
    if (p.letter !== undefined) state = C.setLetter(state, letterArg(p.letter, `presses[${i}].letter`));
    let x = Math.round(p.x), y = Math.round(p.y);
    if (snap) ({ x, y } = C.snap(state, x, y));
    const got = C.click(state, x, y);
    state = got.state;
    const e = got.event;
    const n = e.node === undefined ? null : state.nodes[e.node];
    return { at: [x, y], result: e.type, ...(n ? { dot: [n[0], n[1]], letter: C.LETTERS[n[2]] } : {}),
      ...(e.type === "added" ? { outlineEdgesBent: e.sides, innerEdgesSplit: e.splits } : {}),
      ...(e.eased ? { thinCorner: true } : {}),
      ...(e.type === "outside" ? { message: C.MSG_OUTSIDE } : e.type === "crowded" ? { message: C.MSG_CROWDED } : {}) };
  });
  return { state, log };
}

const dot = (C: Core, s: S, i: number) => ({ x: s.nodes[i][0], y: s.nodes[i][1], letter: C.LETTERS[s.nodes[i][2]] });

/** What the core says about a picture, with long lists cut short. */
function report(C: Core, s: S) {
  const j = C.judge(s), full = C.completeList(s), arcs = C.sides(s);
  const sideName = (i: number): string | null => {
    const k = arcs ? arcs.findIndex((arc) => arc.includes(i)) : -1;
    return k < 0 ? null : `side between big corners ${[0, 1, 2][k]} and ${[1, 2, 0][k]}`;
  };
  return {
    bigCorners: [0, 1, 2].map((i) => dot(C, s, i)),
    dotCount: s.nodes.length, triangleCount: s.tris.length,
    sideDots: C.outline(s).length - 3,
    completeTriangles: j.complete,
    complete: full.slice(0, LIST).map((i) => s.tris[i].map((k) => dot(C, s, k))),
    abEdgesOnOutline: j.doors,
    twoBigCornersShareALetter: j.repeated,
    spernerLabelling: j.sperner,
    offendingSideDotCount: j.offenders.length,
    offendingSideDots: j.offenders.slice(0, LIST).map((i) => ({ ...dot(C, s, i), side: sideName(i) })),
    status: C.describe(s),
  };
}

export function actions(): GameActions {
  return {
    press: {
      describe: 'Play presses on a new triangle with the page\'s own rules: a press on a dot changes its letter (A to B to C), a press inside adds a dot with the selected letter. "letter" on a press selects it first (it stays selected); "snap" (default true) moves a press near a side onto it. Board units: big corners at (375,215), (25,52), (25,366), starting as A, B, C. Returns each press\'s result and the count of complete triangles.',
      args: '{"presses":[{"x":142,"y":211,"letter":"A"},{"x":200,"y":214,"letter":"B"}]}',
      run: (args) => {
        const C = core(), { state, log } = build(C, args);
        return { presses: log, ...report(C, state),
          note: "For every labelling, the number of complete triangles and the number of AB edges on the outline are both odd or both even." };
      },
    },
    every_sperner_labelling: {
      describe: `Build a picture from presses (as in the press action), keep its triangles, then try every Sperner labelling with the big corners A, B, C: each side dot takes a letter of one of its side's two ends, inner dots any letter. Reports how often each number of complete triangles occurs. At most ${MAX_FREE} dots beyond the big corners.`,
      args: '{"presses":[{"x":142,"y":211},{"x":200,"y":214}]}',
      run: (args) => {
        const C = core(), { state } = build(C, args);
        const free = state.nodes.length - 3;
        if (free > MAX_FREE) throw new Error(`too many dots to try every labelling: at most ${MAX_FREE} beyond the big corners, got ${free}`);
        const arcs = C.sides(state) as number[][];
        const choices = state.nodes.map((_, i): number[] => {
          if (i < 3) return [i];
          const arc = arcs.find((a) => a.includes(i));
          return arc ? [arc[0], arc[arc.length - 1]] : [0, 1, 2];
        });
        const s: S = { ...state, nodes: state.nodes.map((n): Node => [n[0], n[1], 0]) };
        const tally: Record<number, number> = {};
        let tried = 0;
        const walk = (i: number): void => {
          if (i === s.nodes.length) {
            const k = C.judge(s).complete;
            tally[k] = (tally[k] ?? 0) + 1;
            tried++;
            return;
          }
          for (const l of choices[i]) { s.nodes[i][2] = l; walk(i + 1); }
        };
        walk(0);
        return { dotCount: s.nodes.length, triangleCount: s.tris.length, sideDots: C.outline(s).length - 3,
          labellingsTried: tried, labellingsByCompleteTriangles: tally,
          everyCountOdd: Object.keys(tally).every((k) => Number(k) % 2 === 1),
          note: "Sperner's lemma: with a Sperner labelling the number of complete triangles is odd, so it is never zero. This run checks this one triangulation; the parity argument covers all of them." };
      },
    },
  };
}

/** Rebuild the saved picture and let the core count it again. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Sperner state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Sperner position must be an object");
  const C = core();
  if (!isInt(state.letter, 0, 2)) throw new Error("saved letter must be 0, 1 or 2");
  if (typeof state.snap !== "boolean") throw new Error("saved snap must be a boolean");
  const settings = { stateVersion, nextDotLetter: C.LETTERS[state.letter], snapToSides: state.snap };

  if (state.dots === null && state.triangles === null) {
    const n = state.dotCount;
    if (!isInt(n, CROWDED_MIN, CROWDED_MAX)) throw new Error("saved dots are missing from a picture small enough to be saved whole");
    if (!isInt(state.complete, 0, 2 * n - 5)) throw new Error("saved complete count is impossible");
    if (typeof state.sperner !== "boolean") throw new Error("saved sperner must be a boolean");
    if (state.sperner && state.complete % 2 !== 1) throw new Error("a Sperner labelling cannot have an even count");
    return { ...settings, picture: "too crowded to be saved: only the counts are known, and they cannot be rechecked",
      dotCount: n, completeTriangles: state.complete, spernerLabelling: state.sperner,
      note: state.sperner ? "A Sperner labelling always has an odd number of complete triangles."
        : "The side or corner rules are broken, so the lemma promises nothing about this count." };
  }

  const s = picture(C, state.dots, state.triangles, state.letter);
  const j = C.judge(s);
  if (state.dotCount !== s.nodes.length) throw new Error("saved dotCount does not match the dots");
  if (state.complete !== j.complete) throw new Error("saved complete count does not match the picture");
  if (state.sperner !== j.sperner) throw new Error("saved sperner flag does not match the picture");
  return { ...settings, ...report(C, s),
    note: j.sperner
      ? "The side rules hold, so the number of complete triangles is odd and cannot be brought to zero while they hold. Ask the player to try, and what stays the same."
      : "The rules for a Sperner labelling are broken, so the count may be odd or even, even zero. It still has the same parity as the number of AB edges on the outline.",
  };
}
