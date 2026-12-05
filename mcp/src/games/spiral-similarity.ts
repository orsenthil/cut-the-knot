/*
 * Actions and saved-position reader for Spiral Similarity. Every image and
 * every combined map comes from the page's core (copied into src/generated at
 * build time). See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = [number, number];
type Sim = { x: number; y: number; deg: number; k: number };
type Shape = { tone: number; pts: Pt[] };
type S = { sides: number; lines: boolean; drags: boolean; sel: number; made: number; sims: Sim[]; shapes: Shape[] };
type Chain = { kind: "identity" | "slide" | "point" | "spiral"; turn: number; k: number; A: Pt; B: Pt; shift: Pt | null; length: number; center: Pt | null };
type Core = {
  W: number; H: number; MIN_SIDES: number; MAX_SIDES: number; MIN_SIMS: number; MAX_SIMS: number; MAX_SHAPES: number; MAX_RATIO: number; TONES: number;
  normDeg(d: number): number; fromKnob(dx: number, dy: number, r: number): { deg: number; k: number };
  turnOf(m: Sim): number; apply(m: Sim, p: Pt): Pt; stages(s: S): Pt[][][]; composite(sims: Sim[]): Chain; outside(s: S): number;
  start(rnd: () => number): S; setDial(s: S, i: number, deg: number, k: number): S;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SpiralSimilarityCore: Core }>)["spiral-similarity"].SpiralSimilarityCore;

/* The page's dial: a knob this far from the middle means stretch 1. */
const DIAL_R = 45;
const FAR = 1e4;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const rp = (p: Pt): Pt => [r6(p[0]), r6(p[1])];
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function real(v: unknown, lo: number, hi: number, label: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi) throw new Error(`${label} must be a number from ${lo} to ${hi}`);
  return v;
}
function whole(v: unknown, lo: number, hi: number, label: string): number {
  const n = real(v, lo, hi, label);
  if (!Number.isInteger(n)) throw new Error(`${label} must be a whole number`);
  return n;
}
/** A dense array of lo..hi entries, each read by `item`. */
function list<T>(v: unknown, lo: number, hi: number, label: string, item: (x: unknown, label: string) => T): T[] {
  if (!Array.isArray(v) || v.length < lo || v.length > hi) throw new Error(`${label} must be a list of ${lo} to ${hi} entries`);
  return Array.from({ length: v.length }, (_, i) => item(v[i], `${label}[${i}]`));
}
function point(v: unknown, label: string): Pt {
  if (!Array.isArray(v) || v.length !== 2) throw new Error(`${label} must be [x,y]`);
  return [real(v[0], -FAR, FAR, `${label}[0]`), real(v[1], -FAR, FAR, `${label}[1]`)];
}
/** A similarity given as an argument: any dial angle, the page's range of ratios. */
function argSim(v: unknown, label: string): Sim {
  const c = core();
  if (!isPlain(v)) throw new Error(`${label} must be {x,y,deg,k}`);
  return {
    x: real(v.x, -FAR, FAR, `${label}.x`), y: real(v.y, -FAR, FAR, `${label}.y`),
    deg: c.normDeg(real(v.deg, -3600, 3600, `${label}.deg`)), k: real(v.k, 0, c.MAX_RATIO, `${label}.k`),
  };
}
const argSims = (v: unknown): Sim[] => list(v, core().MIN_SIMS, core().MAX_SIMS, "sims", argSim);

const idle = (m: Sim): boolean => core().turnOf(m) === 0 && m.k === 1;
function turnWords(deg: number): string {
  const t = core().normDeg(deg);
  return t === 0 ? "no turn" : t === -180 ? "a half turn" : `a turn of ${Math.abs(t)} degrees ${t > 0 ? "clockwise" : "anticlockwise"}`;
}
function simInfo(m: Sim, i: number) {
  const turn = core().turnOf(m);
  return {
    number: i + 1, centre: rp([m.x, m.y]), dialDegrees: r6(m.deg), turnApplied: turn, stretch: m.k,
    effect: m.k === 0 ? "squashes every point onto its centre" : idle(m) ? "does nothing: every point stays put" :
      `${turnWords(turn)} and stretch ${m.k} about its centre, which is the only point that stays put`,
  };
}
function chainInfo(sims: Sim[]) {
  const f = core().composite(sims);
  const what = f.kind === "identity" ? "Everything ends up where it started: the turns add to whole turns, the stretches multiply to 1 and the slide is zero." :
    f.kind === "slide" ? "A slide (translation): the turns add to whole turns and the stretches multiply to 1, so nothing turns or changes size." :
    f.kind === "point" ? "A stretch of 0 occurs, so every point lands on one single point." :
    `One spiral similarity: ${turnWords(f.turn)} and stretch ${f.k} about its centre (the turns add, the stretches multiply).`;
  return {
    kind: f.kind, turn: f.turn, stretch: f.k, a: rp(f.A), b: rp(f.B),
    centre: f.center ? rp(f.center) : null, slide: f.shift ? rp(f.shift) : null, slideLength: f.kind === "slide" ? r6(f.length) : 0, what,
  };
}
const through = (sims: Sim[], p: Pt): Pt => sims.reduce((q, m) => core().apply(m, q), p);

export function actions(): GameActions {
  return {
    apply_chain: {
      describe: "Send points through 1 to 20 spiral similarities in turn and report every intermediate image. Each similarity is {x,y (centre), deg (turn, positive clockwise on screen, y down; used to the nearest whole degree), k (stretch 0..3)}.",
      args: '{"sims":[{"x":200,"y":200,"deg":90,"k":1},{"x":300,"y":200,"deg":-90,"k":1}],"points":[[320,220],[350,220]]}',
      run: (args) => {
        const sims = argSims(args.sims);
        let points = list(args.points, 1, 40, "points", point);
        const start = points;
        const steps = sims.map((m, i) => {
          points = points.map((p) => core().apply(m, p));
          return { ...simInfo(m, i), images: points.map(rp) };
        });
        return { start: start.map(rp), steps, wholeChain: chainInfo(sims) };
      },
    },
    combine: {
      describe: "Reduce a chain of 1 to 20 spiral similarities to the single map z -> a z + b and say what it is: a spiral similarity (with its fixed centre), a slide, the identity, or a collapse to one point (some stretch is 0).",
      args: '{"sims":[{"x":100,"y":100,"deg":0,"k":2},{"x":200,"y":100,"deg":0,"k":0.5}]}',
      run: (args) => {
        const sims = argSims(args.sims);
        const info = chainInfo(sims);
        const f = core().composite(sims);
        return {
          ...info,
          centreAfterTheChain: f.center ? rp(through(sims, f.center)) : null,
          note: "Written with complex numbers each step is z -> c + a(z - c), so the chain is z -> A z + B; unless A = 1 its centre is B / (1 - A).",
        };
      },
    },
    swap_order: {
      describe: "Apply two spiral similarities to a point in both orders and compare. They agree about a common centre (or when one does nothing); about different centres with neither doing nothing, the results differ.",
      args: '{"first":{"x":150,"y":200,"deg":90,"k":1},"second":{"x":300,"y":200,"deg":0,"k":2},"point":[320,220]}',
      run: (args) => {
        const a = argSim(args.first, "first"), b = argSim(args.second, "second");
        const p = args.point === undefined ? ([320, 220] as Pt) : point(args.point, "point");
        const ab = through([a, b], p), ba = through([b, a], p);
        const apart = Math.hypot(ab[0] - ba[0], ab[1] - ba[1]);
        return {
          point: rp(p), firstThenSecond: rp(ab), secondThenFirst: rp(ba), distanceApart: r6(apart),
          sameCentre: a.x === b.x && a.y === b.y, oneDoesNothing: idle(a) || idle(b),
          orderMatters: !(a.x === b.x && a.y === b.y) && !idle(a) && !idle(b),
          chains: { firstThenSecond: chainInfo([a, b]), secondThenFirst: chainInfo([b, a]) },
        };
      },
    },
    dial: {
      describe: `Read the page's dial: a knob at (dx, dy) from the middle (y down; distance ${DIAL_R} means stretch 1) gives the turn and stretch, with the stretch held to 0..3 and the turn used to the nearest whole degree.`,
      args: '{"dx":0,"dy":90}',
      run: (args) => {
        const c = core();
        const f = c.fromKnob(num(args, "dx"), num(args, "dy"), DIAL_R);
        const m = c.setDial(c.start(() => 0.5), 0, f.deg, f.k).sims[0];
        return { dialDegrees: r6(m.deg), turnApplied: c.turnOf(m), stretch: m.k, words: `${turnWords(c.turnOf(m))}, stretch ${m.k}` };
      },
    },
  };
}

/* Everything the page saves is rounded: dial values to 4 places, corners to 2. */
const rounded = (v: number, places: number, label: string): number => {
  const s = v * 10 ** places;
  if (Math.abs(s - Math.round(s)) > 1e-5) throw new Error(`${label} has more than ${places} decimal places`);
  return v;
};

function readState(state: Json): S {
  const c = core();
  if (!isPlain(state)) throw new Error("saved Spiral Similarity position must be an object");
  const flag = (v: unknown, label: string): boolean => {
    if (typeof v !== "boolean") throw new Error(`saved ${label} must be a boolean`);
    return v;
  };
  const sims = list(state.sims, c.MIN_SIMS, c.MAX_SIMS, "saved sims", (v, l): Sim => {
    if (!isPlain(v)) throw new Error(`${l} must be an object`);
    const deg = rounded(real(v.deg, -180, 180, `${l}.deg`), 4, `${l}.deg`);
    if (deg >= 180) throw new Error(`${l}.deg must be below 180`);
    return { x: whole(v.x, 0, c.W, `${l}.x`), y: whole(v.y, 0, c.H, `${l}.y`), deg, k: rounded(real(v.k, 0, c.MAX_RATIO, `${l}.k`), 4, `${l}.k`) };
  });
  const shapes = list(state.shapes, 0, c.MAX_SHAPES, "saved shapes", (v, l): Shape => {
    if (!isPlain(v)) throw new Error(`${l} must be an object`);
    return {
      tone: whole(v.tone, 0, c.TONES - 1, `${l}.tone`),
      pts: list(v.pts, c.MIN_SIDES, c.MAX_SIDES, `${l}.pts`, (q, ql): Pt => {
        if (!Array.isArray(q) || q.length !== 2) throw new Error(`${ql} must be [x,y]`);
        return [rounded(real(q[0], 0, c.W, `${ql}[0]`), 2, `${ql}[0]`), rounded(real(q[1], 0, c.H, `${ql}[1]`), 2, `${ql}[1]`)];
      }),
    };
  });
  return {
    sides: whole(state.sides, c.MIN_SIDES, c.MAX_SIDES, "saved sides"), lines: flag(state.lines, "lines"), drags: flag(state.drags, "drags"),
    sel: whole(state.sel, 0, sims.length - 1, "saved sel"), made: whole(state.made, 0, c.TONES - 1, "saved made"), sims, shapes,
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Spiral Similarity state version ${stateVersion}`);
  const c = core();
  const s = readState(state);
  const stages = c.stages(s);
  const last = stages[stages.length - 1];
  const total = s.shapes.length * s.sims.length;
  const out = c.outside(s);
  return {
    stateVersion,
    board: { width: c.W, height: c.H, coordinates: "x to the right, y down; positive turns are clockwise" },
    nextShapeCorners: s.sides, showLines: s.lines, showDragPoints: s.drags,
    selectedSimilarity: s.sel + 1,
    similarities: s.sims.map(simInfo),
    wholeChain: chainInfo(s.sims),
    shapes: s.shapes.map((p, i) => ({ number: i + 1, corners: p.pts.length, points: p.pts })),
    finalImages: last.map((pts, i) => ({ ofShape: i + 1, points: pts.map(rp) })),
    imagesInAll: total, imagesReachingOutside: out,
    note: (s.shapes.length ? `${total} image${total === 1 ? "" : "s"} drawn, ${out} reaching outside the picture.` : "No shape on the board yet: press Add to see images.") +
      " This is a picture to explore, with nothing to win. A stretch above 0 multiplies every length by the same number and keeps angles and orientation; a stretch of 0 squashes everything onto the centre.",
  };
}
