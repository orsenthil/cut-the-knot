/*
 * run_game_logic actions and saved-position reader for Steiner's Porism.
 * Real core: steiner-porism/steiner-porism-core.js -> src/generated/cores/ at
 * build time; the ring, the chain, every reflection and the status line come
 * from SteinerPorismCore. This file validates, reports and measures. See
 * _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type Image = ({ kind: "circle" } & Circle) | { kind: "line"; x: number; y: number; nx: number; ny: number } | null;
type Name = "O" | "R" | "C" | "A";
type S = Record<Name, Pt> & { n: number; frame: number; angle: number; animate: boolean; explored: boolean; moves: number };
type Computed = {
  mirror: Circle; outer: Circle; inner: Circle; chain: Circle[];
  images: { outer: Image; inner: Image; chain: Image[] };
  place: string; holds: number[]; on: number[]; nearly: boolean;
};
type Core = {
  VIEW: { width: number; height: number }; AXIS: number; EDGE: number; MIN_N: number; MAX_N: number;
  FRAMES: number; TOUCH: number; LINE_RADIUS: number; NAMES: Name[];
  dist(p: Pt, q: Pt): number; start(): S; chainRadius(a: number, n: number): number;
  ring(s: S): { outer: Circle; inner: Circle; chain: Circle[] };
  invert(m: Circle, c: Circle): Image; compute(s: S): Computed; describe(s: S, d: Computed): string;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SteinerPorismCore: Core }>)["steiner-porism"].SteinerPorismCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const circle = (c: Circle) => ({ x: r6(c.x), y: r6(c.y), r: r6(c.r) });
const image = (v: Image) =>
  v === null ? null
    : v.kind === "circle" ? { kind: v.kind, ...circle(v) }
      : { kind: v.kind, through: { x: r6(v.x), y: r6(v.y) }, normal: { x: r6(v.nx), y: r6(v.ny) } };

function int(v: number, lo: number, hi: number, label: string): number {
  if (!Number.isInteger(v) || v < lo || v > hi) throw new Error(`${label} must be a whole number from ${lo} to ${hi}`);
  return v;
}
/** The horizontal coordinate of one of the four points, somewhere the page can put it. */
function across(C: Core, v: unknown, label: string): number {
  const hi = C.VIEW.width - C.EDGE;
  if (typeof v !== "number" || !Number.isFinite(v) || v < C.EDGE || v > hi) {
    throw new Error(`${label} must be a number from ${C.EDGE} to ${hi}`);
  }
  return v;
}
const turned = (C: Core, frame: number): number => (2 * Math.PI * frame) / C.FRAMES;

/** A picture from action arguments: the opening one, with any of O,R,C,A (across), n, frame replaced. */
function picture(C: Core, a: Json): S {
  const s = C.start();
  for (const k of C.NAMES) if (a[k] != null) s[k] = { x: across(C, Number(a[k]), `argument "${k}"`), y: C.AXIS };
  s.n = int(num(a, "n", s.n), C.MIN_N, C.MAX_N, 'argument "n"');
  s.frame = int(num(a, "frame", 0), 0, C.FRAMES - 1, 'argument "frame"');
  s.angle = turned(C, s.frame);
  return s;
}

/** How far two reflected curves are from touching, in board units (parallel lines: the sine between them). */
function gap(C: Core, p: Image, q: Image): number {
  if (!p || !q) return 0;
  if (p.kind === "line" && q.kind === "line") return Math.abs(p.nx * q.ny - p.ny * q.nx);
  if (p.kind === "line" || q.kind === "line") {
    const l = (p.kind === "line" ? p : q) as Extract<Image, { kind: "line" }>;
    const c = (p.kind === "circle" ? p : q) as Circle;
    return Math.abs(Math.abs((c.x - l.x) * l.nx + (c.y - l.y) * l.ny) - c.r);
  }
  const d = C.dist(p, q);
  return Math.min(Math.abs(d - (p.r + q.r)), Math.abs(d - Math.abs(p.r - q.r)));
}

/**
 * Measure the contacts of the reflected chain: neighbour with neighbour, and
 * each link with both rims. The core also returns a line for a circle that
 * misses O but reflects to a radius over LINE_RADIUS. That line stands in for
 * the arc on the board only, and the contact may be far off the board, so
 * such pairs are counted as skipped instead of measured.
 */
function contacts(C: Core, d: Computed) {
  const o = d.mirror, tell = (c: Circle, v: Image) =>
    ({ v, standIn: v?.kind === "line" && Math.abs(C.dist(o, c) - c.r) > C.TOUCH });
  const links = d.chain.map((c, i) => tell(c, d.images.chain[i]));
  const outer = tell(d.outer, d.images.outer), inner = tell(d.inner, d.images.inner);
  if ([outer, inner, ...links].some((e) => e.v === null)) return null;
  let measured = 0, skipped = 0, worst = 0;
  links.forEach((e, i) => {
    for (const f of [links[(i + 1) % links.length], outer, inner]) {
      if (e.standIn || f.standIn) { skipped++; continue; }
      measured++;
      worst = Math.max(worst, gap(C, e.v, f.v) as number);
    }
  });
  return { contactsMeasured: measured, contactsSkippedAsNearlyStraight: skipped, largestGap: r6(worst), allTouch: worst < 0.5 };
}

function report(C: Core, s: S) {
  const d = C.compute(s);
  return {
    pointsAcross: { O: r6(s.O.x), R: r6(s.R.x), C: r6(s.C.x), A: r6(s.A.x) }, allAtHeight: C.AXIS,
    circlesInChain: s.n, frame: s.frame, turnedDegrees: r6((360 * s.frame) / C.FRAMES),
    ring: { centre: { x: r6(d.outer.x), y: r6(d.outer.y) }, outerRadius: r6(d.outer.r),
      innerRadius: r6(Math.max(0, d.inner.r)), linkRadius: r6(d.chain[0].r) },
    mirror: circle(d.mirror), whereOIs: d.place,
    reflectedOuterRim: image(d.images.outer), reflectedInnerRim: image(d.images.inner),
    reflectedChain: d.images.chain.map(image),
    linksSurroundingO: d.holds.map((i) => i + 1), linksThroughO: d.on.map((i) => i + 1),
    aRimLooksStraightButIsNot: d.nearly,
    reflectedContacts: contacts(C, d),
    says: C.describe(s, d),
  };
}

const POINTS = "O (mirror centre), R (on the mirror), C (ring centre) and A (on the outer rim) are given by their horizontal coordinate, 12..588; all sit on one horizontal line. n is 3..40 chain circles; frame 0..59 turns the chain by frame/60 of a full turn. Anything omitted is as the page opens.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the ring about C with its closed chain, reflect it in the dashed circle about O through R, and report every reflected circle or line, where O sits, and a measurement of the contacts in the reflection (pairs involving a far-off arc that the core stands in for with a line are counted as skipped). " + POINTS,
      args: '{"O":262.5,"n":7,"frame":10}',
      run: (args) => report(core(), picture(core(), args)),
    },
    turn_the_chain: {
      describe: "Check that the reflected chain stays closed as the original chain turns: measures the contacts (neighbour to neighbour, link to both rims; far-off arcs stood in for by lines are skipped and counted) at each of the 60 frames and reports how the first reflected link changes. " + POINTS,
      args: '{"O":262.5,"n":6}',
      run: (args) => {
        const C = core(), s = picture(C, args);
        let worst = 0, skipped = 0;
        const first: unknown[] = [];
        for (let f = 0; f < C.FRAMES; f++) {
          const t = { ...s, frame: f, angle: turned(C, f) }, d = C.compute(t), m = contacts(C, d);
          if (!m) return { framesChecked: 0, note: C.describe(s, C.compute(s)) };
          worst = Math.max(worst, m.largestGap);
          skipped += m.contactsSkippedAsNearlyStraight;
          if (f % 10 === 0) first.push({ frame: f, link1: image(d.images.chain[0]), linksSurroundingO: d.holds.map((i) => i + 1) });
        }
        return { circlesInChain: s.n, framesChecked: C.FRAMES, largestGap: worst, contactsSkippedAsNearlyStraight: skipped, staysClosed: worst < 0.5,
          firstReflectedLinkEveryTenFrames: first,
          note: "Around the common centre C turning the chain is a rotation, and inversion keeps touching curves touching, so the reflected chain stays closed although its circles change size. A surrounding link or a straight line can take the place of an ordinary link." };
      },
    },
    chain_that_fits: {
      describe: "For an outer rim of radius a and n circles (3..40), report the link radius and the inner-rim radius b at which the chain closes in one turn, with (a-b)/(a+b) beside sin(pi/n).",
      args: '{"a":50,"n":5}',
      run: (args) => {
        const C = core(), a = num(args, "a"), n = int(num(args, "n"), C.MIN_N, C.MAX_N, 'argument "n"');
        if (!(a > 0) || a > 1e6) throw new Error('argument "a" must be positive and at most 1000000');
        const link = C.chainRadius(a, n), b = a - 2 * link;
        return { outerRadius: a, circlesInChain: n, linkRadius: r6(link), innerRadius: r6(b),
          aMinusBOverAPlusB: r6((a - b) / (a + b)), sinPiOverN: r6(Math.sin(Math.PI / n)),
          note: "This is the condition for a closed one-turn chain between concentric circles. The page always resizes the inner rim to satisfy it, so it never shows a chain that fails." };
      },
    },
    invert_circle: {
      describe: "Reflect (invert) any circle in a mirror circle with the core: the result is a circle, or a line when the circle passes through the mirror's centre. mirror and circle are {x,y,r}.",
      args: '{"mirror":{"x":0,"y":0,"r":10},"circle":{"x":5,"y":0,"r":5}}',
      run: (args) => {
        const C = core();
        const read = (v: unknown, label: string): Circle => {
          if (!isPlain(v)) throw new Error(`argument "${label}" must be {x,y,r}`);
          const c = { x: num(v, "x"), y: num(v, "y"), r: num(v, "r") };
          if (c.r < 0 || [c.x, c.y, c.r].some((z) => Math.abs(z) > 1e6)) throw new Error(`argument "${label}" needs r >= 0 and values within 1000000`);
          return c;
        };
        const m = read(args.mirror, "mirror"), c = read(args.circle, "circle");
        if (!(m.r > C.TOUCH)) throw new Error("the mirror must have a positive radius");
        const v = C.invert(m, c);
        return { image: image(v),
          circleSurroundsMirrorCentre: C.dist(m, c) < c.r - C.TOUCH,
          note: v === null ? "A point sitting on the mirror's centre has no image."
            : v.kind === "line" ? "The result is a straight line: the circle passes through the mirror's centre (or its image is too large, over a million units, to differ from a line)."
              : "The result is again a circle. If the original surrounds the mirror's centre, its inside is reflected to the outside of the image." };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Steiner's Porism state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Steiner's Porism position must be an object");
  const C = core(), s = C.start(), opening = C.start();
  for (const k of C.NAMES) {
    const p = state[k];
    if (!isPlain(p) || p.y !== C.AXIS) throw new Error(`saved ${k} must be a point at height ${C.AXIS}`);
    s[k] = { x: across(C, p.x, `saved ${k}.x`), y: C.AXIS };
  }
  const whole = (k: string, lo: number, hi: number): number => {
    const v = state[k];
    if (typeof v !== "number") throw new Error(`saved ${k} must be a number`);
    return int(v, lo, hi, `saved ${k}`);
  };
  const flag = (k: string): boolean => {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    return state[k] as boolean;
  };
  s.n = whole("n", C.MIN_N, C.MAX_N);
  s.frame = whole("frame", 0, C.FRAMES - 1);
  s.moves = whole("moves", 0, Number.MAX_SAFE_INTEGER);
  s.animate = flag("animate");
  s.explored = flag("explored");
  s.angle = turned(C, s.frame);
  if (typeof state.angle !== "number" || !(Math.abs(state.angle - s.angle) < 1e-9)) throw new Error("saved angle does not match the saved frame");
  if (s.explored !== s.moves > 0) throw new Error("saved explored does not match the saved moves");
  const changed = s.n !== opening.n || s.frame !== 0 || s.animate || C.NAMES.some((k) => s[k].x !== opening[k].x);
  if (changed && s.moves === 0) throw new Error("the picture has changed but no moves are saved");
  const openingPicture = !changed;
  return {
    stateVersion, kind: "demo", explored: s.explored, moves: s.moves, animating: s.animate, openingPicture,
    ...report(C, s),
    note: "A picture to explore, with no win or loss. " + C.describe(s, C.compute(s)) + " Links are numbered from 1 in the order the core builds them." + (s.animate ? " The chain was turning when this was saved, so the frame is a snapshot." : ""),
  };
}
