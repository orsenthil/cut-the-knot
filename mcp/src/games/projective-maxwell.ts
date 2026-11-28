/*
 * run_game_logic actions and saved-position reader for Projective Maxwell.
 *
 * The real core is projective-maxwell/projective-maxwell-core.js, copied into
 * src/generated/cores/ at build time. Two triangles ABC and MNP meet a line L
 * in six crossings: A0,B0,C0 on BC,CA,AB and A1,B1,C1 on NP,PM,MN. The
 * projective theorem says the two triples of cevians AA1,BB1,CC1 and
 * MA0,NB0,PC0 meet together. With L the line at infinity the crossings become
 * directions and this is Maxwell's parallel theorem. Every number below comes
 * from the core's own intersections, concurrency residuals, incidence errors
 * and status line. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Vertices = Record<string, Pt>;
type Derived = Record<string, Pt | null>;
type State = {
  width: number;
  height: number;
  showNames: boolean;
  vertices: Vertices;
  line: { a: Pt; b: Pt };
  onLine: Vertices;
  derived: Derived;
};
type ArrangeOptions = { q?: Pt; m?: Pt; t?: number };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  SIDES: string[];
  M_SIDES: string[];
  ON: string[];
  DERIVED: string[];
  start(options?: Json): State;
  compute(state: State): Derived;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  triple(p1: Pt, p2: Pt, p3: Pt, p4: Pt, p5: Pt, p6: Pt): Pt | null;
  moveOnLine(state: State, name: string, q: Pt): State;
  arrange(state: State, options?: ArrangeOptions): State;
  concurrency(state: State, which: "ABC" | "MNP"): number;
  incidence(state: State): number[];
  describe(state: State): string;
  finite(p: unknown): boolean;
  dist(a: Pt, b: Pt): number;
  sub(a: Pt, b: Pt): Pt;
  lineDistance(p: Pt, a: Pt, b: Pt): number;
};

const core = (): Core => cores["projective-maxwell"].ProjectiveMaxwellCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const TOL = 1e-8; // board units, as in the page's logic test
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const pts = (m: Record<string, Pt | null | undefined>): Record<string, { x: number; y: number } | null> =>
  Object.fromEntries(Object.keys(m).map((key) => [key, pt(m[key])]));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** A finite number argument; the board's own sizes are the defaults. */
function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (typeof v === "boolean" || !Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boardArg(args: Json): { width: number; height: number } {
  const width = Math.trunc(numArg(args, "width", 600));
  const height = Math.trunc(numArg(args, "height", 500));
  if (width < 100 || width > 2000 || height < 100 || height > 2000) {
    throw new Error(`arguments "width" and "height" must be between 100 and 2000, got ${width} x ${height}`);
  }
  return { width, height };
}

function arrangeArg(args: Json, K: Core): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const { width, height } = boardArg(args);
  const options: ArrangeOptions = {};
  if (args.q !== undefined && args.q !== null) options.q = pointArg(args, "q");
  if (args.m !== undefined && args.m !== null) options.m = pointArg(args, "m");
  if (args.t !== undefined && args.t !== null) {
    const t = numArg(args, "t", 0.8);
    if (t <= 0 || t >= 1) throw new Error(`argument "t" must lie strictly between 0 and 1, got ${t}`);
    options.t = t;
  }
  const next = K.arrange(K.start({ width, height }), options);
  if (!Object.values(next.derived).every((p) => p !== null)) {
    throw new Error("the core could not arrange a non-degenerate concurrent picture for these arguments");
  }
  return next;
}

/** Everything the actions and position() say about a real core state. */
function reading(K: Core, s: State) {
  const d = K.compute(s);
  const gaps = { ABC: K.concurrency(s, "ABC"), MNP: K.concurrency(s, "MNP") };
  const errors = K.incidence(s).map((e) => e);
  const meets = {
    ABC: Number.isFinite(gaps.ABC) && gaps.ABC < TOL,
    MNP: Number.isFinite(gaps.MNP) && gaps.MNP < TOL,
  };
  return {
    board: { width: s.width, height: s.height, line: { a: pt(s.line.a), b: pt(s.line.b) } },
    showNames: s.showNames,
    vertices: pts(s.vertices),
    crossings: pts(s.onLine),
    derived: pts(d),
    concurrencyGap: {
      ABC: sig(gaps.ABC),
      MNP: sig(gaps.MNP),
      worst: sig(Math.max(...Object.values(gaps))),
    },
    meets,
    bothMeet: meets.ABC && meets.MNP,
    incidence: {
      errors: errors.map(sig),
      maxError: sig(Math.max(...errors)),
      allOnSideAndLine: errors.every((e) => Number.isFinite(e) && e < TOL),
    },
    tolerance: TOL,
    status: K.describe(s),
  };
}

/** The line L is horizontal; send it to infinity and rescale for the core's pixel tests. */
function parallelPicture(K: Core, s: State) {
  const lineY = s.line.a.y;
  if (!Number.isFinite(lineY) || lineY === 0) throw new Error("the saved line L has no usable height");
  const project = (q: Pt): Pt => {
    const denom = 1 - q.y / lineY;
    if (!Number.isFinite(denom) || Math.abs(denom) < 1e-6) {
      throw new Error("a vertex lies on L, where the projection is singular");
    }
    return { x: q.x / denom, y: q.y / denom };
  };
  const v: Vertices = {};
  for (const name of [...K.SIDES, ...K.M_SIDES]) v[name] = project(s.vertices[name]);
  // A cevian through the image of A1 is the line through A' parallel to N'P';
  // the other five come from the same crossings of the applet.
  const through = (name: string, from: string, to: string): [Pt, Pt] => [
    v[name],
    { x: v[name].x + v[to].x - v[from].x, y: v[name].y + v[to].y - v[from].y },
  ];
  const feet: Vertices = {
    Ap: K.intersect(...through("A", "N", "P"), v.B, v.C),
    Bp: K.intersect(...through("B", "P", "M"), v.C, v.A),
    Cp: K.intersect(...through("C", "M", "N"), v.A, v.B),
    Mp: K.intersect(...through("M", "B", "C"), v.N, v.P),
    Np: K.intersect(...through("N", "C", "A"), v.P, v.M),
    Pp: K.intersect(...through("P", "A", "B"), v.M, v.N),
  };
  const all = [...Object.values(v), ...Object.values(feet)];
  const scale = Math.max(1, ...all.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
  const rescale = (p: Pt): Pt => ({ x: (p.x / scale) * 400, y: (p.y / scale) * 400 });
  const w: Vertices = Object.fromEntries(Object.entries(v).map(([name, p]) => [name, rescale(p)]));
  const g: Vertices = Object.fromEntries(Object.entries(feet).map(([name, p]) => [name, rescale(p)]));
  const scaledThrough = (name: string, from: string, to: string): [Pt, Pt] => [
    w[name],
    { x: w[name].x + w[to].x - w[from].x, y: w[name].y + w[to].y - w[from].y },
  ];
  const abc = K.triple(w.A, g.Ap, w.B, g.Bp, w.C, g.Cp);
  const mnp = K.triple(w.M, g.Mp, w.N, g.Np, w.P, g.Pp);
  const gaps = {
    ABC: abc
      ? K.lineDistance(K.intersect(...scaledThrough("A", "N", "P"), ...scaledThrough("B", "P", "M")), w.C, g.Cp) / 400
      : NaN,
    MNP: mnp
      ? K.lineDistance(K.intersect(...scaledThrough("M", "B", "C"), ...scaledThrough("N", "C", "A")), w.P, g.Pp) / 400
      : NaN,
  };
  const finite = !!abc && !!mnp && Number.isFinite(gaps.ABC) && Number.isFinite(gaps.MNP);
  const d = s.derived;
  const expected: Record<string, Pt | null> = {
    ABC: d.ABC ? rescale(project(d.ABC)) : null,
    MNP: d.MNP ? rescale(project(d.MNP)) : null,
  };
  const imageError = {
    ABC: abc && expected.ABC ? K.dist(abc, expected.ABC) / 400 : null,
    MNP: mnp && expected.MNP ? K.dist(mnp, expected.MNP) / 400 : null,
  };
  return {
    usable: finite,
    lineY: r6(lineY),
    scale: r6(scale),
    vertices: pts(w),
    parallelFeet: pts(g),
    meetingPoints: { ABC: pt(abc), MNP: pt(mnp) },
    expectedImages: pts(expected),
    imageError: { ABC: sig(imageError.ABC === null ? NaN : imageError.ABC), MNP: sig(imageError.MNP === null ? NaN : imageError.MNP) },
    imagesMatchCore: finite && expected.ABC !== null && expected.MNP !== null &&
      (imageError.ABC as number) < TOL && (imageError.MNP as number) < TOL,
    concurrencyGap: { ABC: sig(gaps.ABC), MNP: sig(gaps.MNP) },
    meets: { ABC: gaps.ABC < TOL, MNP: gaps.MNP < TOL },
  };
}

export function actions(): GameActions {
  return {
    opening_figure: {
      describe:
        "Build the applet's opening board (600 x 500 by default; optional width and height) with the real core and read the six crossings A0,B0,C0,A1,B1,C1 where L cuts the two triangles. The core checks that each crossing lies on its side and on L, measures how far the third cevian is from the first two for both triples, and reports its own status line. The opening copy of the triangles is not concurrent, so neither meeting point is drawn even though all six crossings are correctly placed.",
      args: '{"width":600,"height":500}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const K = core();
        const { width, height } = boardArg(args);
        const s = K.start({ width, height });
        return {
          ...reading(K, s),
          note:
            `The applet starts with MNP a horizontal copy of ABC shifted by ${r6(width / 2)} units. ` +
            "Six crossings exist, but the concurrence must be arranged: the gaps here are far larger than the 1e-8 board-unit tolerance, so the status asks for a drag.",
        };
      },
    },

    arrange_concurrence: {
      describe:
        "Use the core's arrange() study aid to put A1,B1,C1 where the cevians from A,B,C meet at a chosen point Q (default (270,160), the applet's 45% by 32% spot), completing MNP along the side at fraction t (default 0.8). Then re-measure with the core: the six crossings still lie on L and their sides, AA1,BB1,CC1 meet at Q and, by the projective Maxwell theorem, MA0,NB0,PC0 meet at a second point too. Optional q={x,y}, m={x,y} and t between 0 and 1 change the construction; width and height change the board.",
      args: '{"t":0.8}',
      run: (args) => {
        const K = core();
        const s = arrangeArg(args, K);
        const q = args.q === undefined || args.q === null ? { x: Math.trunc(s.width * 0.45), y: Math.trunc(s.height * 0.32) } : pointArg(args, "q");
        const r = reading(K, s);
        return {
          ...r,
          chosenQ: pt(q),
          meetingPointIsQ: !!r.derived.ABC && K.dist(r.derived.ABC, q) < TOL,
          bothCentresDrawn: r.derived.ABC !== null && r.derived.MNP !== null,
          note:
            "arrange() places A1,B1,C1 on L so that AA1,BB1,CC1 pass through Q, then completes a triangle MNP whose sides pass through those crossings. The theorem makes the other three cevians concurrent as well; both dots appear when the core's two crossings agree within one pixel.",
        };
      },
    },

    parallel_limit: {
      describe:
        "Arrange a concurrent picture with the real core, then apply the central projection (x,y) -> (x/(1-y/L), y/(1-y/L)) that sends the horizontal line L to infinity. The crossings become directions, so the cevians through A,B,C become parallels to the sides of MNP and those through M,N,P become parallels to the sides of ABC, which is Maxwell's original theorem. The core's own intersect(), triple() and lineDistance() check that both parallel triples meet at the images of the finite meeting points; coordinates are scaled first so its one-pixel tests stay meaningful.",
      args: '{"t":0.8}',
      run: (args) => {
        const K = core();
        const s = arrangeArg(args, K);
        const before = reading(K, s);
        return {
          ...parallelPicture(K, s),
          arrangedGaps: before.concurrencyGap,
          arrangedStatus: before.status,
          note:
            "A line through the image of A1 is parallel to the image of NP, and likewise for the other five crossings. The two parallel triples must meet because the finite picture did; a central projection keeps incidences while sending L to the line at infinity.",
        };
      },
    },

    drag_a_crossing: {
      describe:
        "Arrange a concurrent picture with the core, then drag one crossing on L horizontally by dx pixels (default: move A1 by 30) through the core's moveOnLine(), which projects the drag back onto the infinite line and rebuilds the vertex chain. Compare the two concurrency gaps, the six incidence errors and the status line before and after. The crossings stay on L and on their sides, but moving just one breaks both meetings; pressing Arrange a meeting restores them.",
      args: '{"name":"A1","dx":30}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const K = core();
        const name = args.name === undefined || args.name === null ? "A1" : String(args.name).toUpperCase();
        if (!K.ON.includes(name)) {
          throw new Error(`argument "name" must be one of ${K.ON.join(", ")}, got ${JSON.stringify(args.name)}`);
        }
        const dx = numArg(args, "dx", 30);
        if (Math.abs(dx) > 300) throw new Error(`argument "dx" must be within 300 board units, got ${dx}`);
        const s = arrangeArg(args, K);
        const moved = K.moveOnLine(s, name, { x: s.onLine[name].x + dx, y: s.onLine[name].y });
        const before = reading(K, s);
        const after = reading(K, moved);
        return {
          moved: name,
          dx: r6(dx),
          before: {
            gaps: before.concurrencyGap,
            meets: before.meets,
            incidence: before.incidence.maxError,
            status: before.status,
          },
          after: {
            gaps: after.concurrencyGap,
            meets: after.meets,
            incidence: after.incidence.maxError,
            status: after.status,
            crossing: pt(moved.onLine[name]),
            centres: { ABC: pt(moved.derived.ABC), MNP: pt(moved.derived.MNP) },
          },
          note:
            "The core keeps L infinite and projects the dragged point back onto it, so the six crossings remain valid; only the special cross-ratio product that forces the two concurrences is lost.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Projective Maxwell state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("a Projective Maxwell position must be an object");
  const K = core();
  const width = Math.trunc(numArg(state, "width"));
  const height = Math.trunc(numArg(state, "height"));
  if (width <= 0 || height <= 0) throw new Error('saved "width" and "height" must be positive');
  if (typeof state.showNames !== "boolean") throw new Error('saved "showNames" must be a boolean');

  const readPoint = (value: unknown, label: string): Pt => {
    if (!isPlain(value)) throw new Error(`saved "${label}" must be an object with x and y`);
    return pointArg({ [label]: value }, label);
  };
  const readPoints = (obj: unknown, key: string, names: string[]): Vertices => {
    if (!isPlain(obj)) throw new Error(`saved "${key}" must be an object of points`);
    return Object.fromEntries(names.map((name) => [name, pointArg(obj, name)]));
  };
  const vertices = readPoints(state.vertices, "vertices", [...K.SIDES, ...K.M_SIDES]);
  if (!isPlain(state.line)) throw new Error('saved "line" must be an object with ends a and b');
  const line = { a: readPoint(state.line.a, "line.a"), b: readPoint(state.line.b, "line.b") };
  const onLine = readPoints(state.onLine, "onLine", K.ON);
  const derivedJson = state.derived;
  if (!isPlain(derivedJson)) throw new Error('saved "derived" must be an object of points or nulls');
  const savedDerived: Derived = Object.fromEntries(K.DERIVED.map((name) => {
    const value = derivedJson[name];
    return [name, value === null ? null : pointArg({ [name]: value }, name)];
  }));
  const s: State = { width, height, showNames: state.showNames, vertices, line, onLine, derived: savedDerived };

  const derived = K.compute(s);
  const perPoint: Record<string, number | null> = {};
  let worst = 0;
  let agrees = true;
  for (const name of K.DERIVED) {
    const saved = savedDerived[name];
    const live = derived[name];
    if (!saved || !live) {
      perPoint[name] = saved === live ? 0 : null;
      if (saved !== live) agrees = false;
    } else {
      const error = K.dist(saved, live);
      perPoint[name] = sig(error);
      if (Number.isFinite(error)) worst = Math.max(worst, error);
      if (!(error < TOL)) agrees = false;
    }
  }

  return {
    stateVersion,
    // The exact fields the page passes to Track.state, rounded for display.
    width: s.width,
    height: s.height,
    showNames: s.showNames,
    vertices: pts(s.vertices),
    line: { a: pt(s.line.a), b: pt(s.line.b) },
    onLine: pts(s.onLine),
    derived: pts(savedDerived),
    reading: reading(K, s),
    savedDerivedCheck: {
      maxError: sig(worst),
      perPoint,
      agreesWithCore: agrees,
      note:
        "Track.state saves the whole core state: six vertices, the two ends of L, six crossings and the six cevian feet plus the two meeting points the page drew. The core rebuilds the feet and centres from the vertices and crossings alone and compares them with the saved copies; null means neither picture drew that meeting point.",
    },
  };
}
