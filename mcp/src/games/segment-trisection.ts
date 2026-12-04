/*
 * run_game_logic actions and saved-position reader for Segment Trisection.
 *
 * The real core is segment-trisection/segment-trisection-core.js (global
 * SegmentTrisectionCore), copied into src/generated/cores/ at build time.
 * T slides on the base AB of triangle ABC; the parallel to the median BM_b
 * through T meets AC at D, the parallel to the median AM_a meets BC at H, and
 * the two medians cut DH at E and F into three equal pieces. At T = A the
 * segment DH lies along AM_a (no E), at T = B along BM_b (no F), and three
 * corners in one line make no triangle at all.
 *
 * The saved position is rounded to two decimals, which is coarse for a very
 * thin triangle: the rounded corners may fall on the other side of the core's
 * flatness limit. So the reader takes "flat" and the two ends from what the
 * page saved, checks them against the rounding that is possible, and rebuilds
 * D and H from the fraction AT/AB (they move straight and in step with T),
 * which needs no intersection of nearly parallel lines. See _shared.ts for
 * the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { A: Pt; B: Pt; C: Pt; T: Pt; names: boolean; hint: boolean };
type Figure = {
  Ma: Pt; Mb: Pt; G: Pt | null; D: Pt | null; H: Pt | null; E: Pt | null; F: Pt | null;
  K: Pt | null; L: Pt | null; flat: boolean; s: number; end: "A" | "B" | null;
};
type Pieces = { DH: number; DE: number | null; EF: number | null; FH: number | null };
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; FLAT: number;
  dist(p: Pt, q: Pt): number;
  mid(p: Pt, q: Pt): Pt;
  meet(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  along(p: Pt, A: Pt, B: Pt): number;
  onBase(p: Pt, A: Pt, B: Pt): Pt;
  start(): State;
  isFlat(state: State): boolean;
  figure(state: State): Figure;
  pieces(state: State): Pieces | null;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { SegmentTrisectionCore: Core }>)["segment-trisection"]
    .SegmentTrisectionCore;

/** The most a saved coordinate can differ from the page's own (two decimals). */
const HALF = 0.005 + 1e-9;
/** The same for a distance between a saved point and one worked out from saved points. */
const NEAR = 0.03;

const r = (v: number, places = 4): number => {
  const k = 10 ** places;
  const n = Math.round(v * k) / k;
  return n === 0 ? 0 : n;
};
const pt = (p: Pt): Pt => ({ x: r(p.x), y: r(p.y) });
const lerp = (p: Pt, q: Pt, t: number): Pt => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
const cross = (A: Pt, B: Pt, C: Pt): number => (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const given = (v: unknown): boolean => v !== undefined && v !== null;

function point(v: unknown, name: string): Pt {
  if (!isPlain(v) || !isNumber(v.x) || !isNumber(v.y)) {
    throw new Error(`${name} must be { x, y } with finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

/** A point of the picture where the page can hold a corner. */
function corner(C: Core, v: unknown, name: string): Pt {
  const p = point(v, name);
  const lo = C.MARGIN - 1e-9;
  if (p.x < lo || p.y < lo || p.x > C.WIDTH - C.MARGIN + 1e-9 || p.y > C.HEIGHT - C.MARGIN + 1e-9) {
    throw new Error(
      `${name} must be on the board: x from ${C.MARGIN} to ${C.WIDTH - C.MARGIN}, y from ${C.MARGIN} to ${C.HEIGHT - C.MARGIN}, got ${JSON.stringify(v)}`,
    );
  }
  return p;
}

function fraction(v: unknown, name: string): number {
  if (!isNumber(v) || v < 0 || v > 1) {
    throw new Error(`${name} must be a number from 0 (T at A) to 1 (T at B), got ${JSON.stringify(v)}`);
  }
  return v;
}

/** The triangle asked for; corners not given are the page's opening ones. */
function triangleArg(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const s = C.start();
  for (const name of ["A", "B", "C"] as const) {
    if (given(args[name])) s[name] = corner(C, args[name], `argument "${name}"`);
  }
  s.T = lerp(s.A, s.B, 0.3);
  return s;
}

/** The triangle with T where asked: "s" = AT/AB, or a pointer "T" dropped onto AB as a drag is. */
function placeArg(C: Core, args: Json): State {
  const s = triangleArg(C, args);
  if (given(args.s) && given(args.T)) throw new Error('give "s" or "T", not both');
  if (given(args.T)) s.T = C.onBase(point(args.T, 'argument "T"'), s.A, s.B);
  else if (given(args.s)) s.T = lerp(s.A, s.B, fraction(args.s, 'argument "s"'));
  return s;
}

function placesArg(args: Json, fallback: number[]): number[] {
  if (!given(args.places)) return fallback;
  const v = args.places;
  if (!Array.isArray(v) || v.length < 1 || v.length > 20) {
    throw new Error('argument "places" must be an array of 1 to 20 numbers from 0 to 1');
  }
  return v.map((x, i) => fraction(x, `places[${i}]`));
}

const FLAT_TEXT =
  "A, B and C are in one line, or so nearly that the page counts them so: there is no triangle, no D, E, F or H, and nothing to cut.";

function whereText(s: number, end: "A" | "B" | null): string {
  if (end === "A") {
    return "T is at A. D is A and H is the midpoint of BC: DH lies along the median from A, so there is no point E; only the median from B cuts DH, at F.";
  }
  if (end === "B") {
    return "T is at B. H is B and D is the midpoint of AC: DH lies along the median from B, so there is no point F; only the median from A cuts DH, at E.";
  }
  const percent = Math.min(99, Math.max(1, Math.round(s * 100)));
  return `T is strictly between A and B, about ${percent}% of the way from A to B.`;
}

/** What a thin triangle is, so the tutor can say why little can be seen. */
function thinness(C: Core, s: State): { smallestHeight: number; veryThin: boolean } {
  const longest = Math.max(C.dist(s.A, s.B), C.dist(s.B, s.C), C.dist(s.C, s.A));
  const height = longest > 0 ? Math.abs(cross(s.A, s.B, s.C)) / longest : 0;
  return { smallestHeight: r(height), veryThin: height < 2 };
}

/** The core's picture at one place, with the three pieces. */
function picture(C: Core, s: State) {
  const f = C.figure(s);
  const corners = { A: pt(s.A), B: pt(s.B), C: pt(s.C), T: pt(s.T) };
  if (f.flat) return { ...corners, flat: true, s: r(f.s, 9), end: null, where: FLAT_TEXT, points: null, lengths: null };
  const p = C.pieces(s) as Pieces;
  const maybe = (q: Pt | null) => (q ? pt(q) : null);
  const len = (v: number | null) => (v === null ? null : r(v));
  const share = (v: number | null) => (v === null || p.DH < 1e-9 ? null : r(v / p.DH, 6));
  return {
    ...corners, flat: false, s: r(f.s, 9), end: f.end, where: whereText(f.s, f.end),
    ...thinness(C, s),
    points: {
      Ma: pt(f.Ma), Mb: pt(f.Mb), G: maybe(f.G), D: maybe(f.D), E: maybe(f.E), F: maybe(f.F), H: maybe(f.H),
    },
    lengths: { DH: r(p.DH), DE: len(p.DE), EF: len(p.EF), FH: len(p.FH) },
    shareOfDH: { DE: share(p.DE), EF: share(p.EF), FH: share(p.FH) },
    AB: r(C.dist(s.A, s.B)),
  };
}

/** The three steps of the page's argument, measured on the core's points. */
function steps(C: Core, s: State) {
  const f = C.figure(s);
  if (f.flat) return { s: r(f.s, 9), flat: true, note: FLAT_TEXT };
  const over = (a: Pt | null, b: Pt | null, c: Pt | null, d: Pt | null): number | null => {
    if (!a || !b || !c || !d) return null;
    const den = C.dist(c, d);
    return den < 1e-6 ? null : r(C.dist(a, b) / den, 6);
  };
  let sine: number | null = null;
  if (f.K && f.E && f.H) {
    const ux = f.E.x - f.K.x, uy = f.E.y - f.K.y, vx = f.H.x - s.T.x, vy = f.H.y - s.T.y;
    const size = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    if (size > 1e-9 && Math.hypot(ux, uy) > 1e-6) sine = r(Math.abs(ux * vy - uy * vx) / size, 6);
  }
  return {
    s: r(f.s, 9), flat: false, end: f.end,
    points: { G: f.G && pt(f.G), K: f.K && pt(f.K), L: f.L && pt(f.L) },
    GMbOverBMb: over(f.G, f.Mb, s.B, f.Mb),
    DKOverDT: over(f.D, f.K, f.D, s.T),
    DEOverDH: over(f.D, f.E, f.D, f.H),
    HLOverHT: over(f.H, f.L, f.H, s.T),
    FHOverDH: over(f.F, f.H, f.D, f.H),
    sineOfAngleBetweenKEAndTH: sine,
  };
}

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "Build the figure with the real core and measure the pieces DE, EF and FH of DH, which shows the answer to the page's question. Pass any of the corners A, B, C as { x, y } on the 400 x 250 board (y down; opening corners by default) and s = AT/AB from 0 to 1, or T { x, y }, dropped onto AB as a drag is (default s = 0.3).",
      args: '{"s":0.75,"C":{"x":300,"y":20}}',
      run: (args) => {
        const C = core();
        return picture(C, placeArg(C, args));
      },
    },

    slide: {
      describe:
        "Measure DH and the shares of it taken by DE, EF and FH at several places of T (places: 1 to 20 values of s = AT/AB, both ends and places between by default) in one triangle (A, B, C optional). Shows that DH changes while the shares do not, and what is missing at the ends; it gives away the page's question, so let the learner try first.",
      args: '{"places":[0,0.25,0.5,0.75,1]}',
      run: (args) => {
        const C = core();
        const base = triangleArg(C, args);
        const rows = placesArg(args, [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1]).map((s) => {
          const p = picture(C, { ...base, T: lerp(base.A, base.B, s) });
          return "shareOfDH" in p
            ? { s, end: p.end, DH: p.lengths!.DH, lengths: p.lengths, shareOfDH: p.shareOfDH }
            : { s, flat: true, note: FLAT_TEXT };
        });
        return { A: pt(base.A), B: pt(base.B), C: pt(base.C), rows };
      },
    },

    proof_steps: {
      describe:
        "Gives away the page's proof. Measure its steps with the real core at one place (corners and s or T as for measure): GM_b/BM_b, DK/DT with K where AM_a crosses TD, DE/DH, the same from the other side (HL/HT, FH/DH) and how far KE is from parallel to TH. A ratio is null where a point is missing or a length is zero.",
      args: '{"s":0.6}',
      run: (args) => {
        const C = core();
        return steps(C, placeArg(C, args));
      },
    },
  };
}

/* ------------------------------------------------------------ the position */

/** A saved point against one worked out again from the saved corners. */
function agree(C: Core, saved: unknown, want: Pt, tolerance: number, name: string): Pt {
  const p = point(saved, `saved ${name}`);
  if (C.dist(p, want) > tolerance) throw new Error(`saved ${name} does not fit the saved corners and T`);
  return p;
}

/** The saved picture, checked against what the core's figure can be. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Segment Trisection state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const C = core();
  const A = corner(C, state.A, "saved A");
  const B = corner(C, state.B, "saved B");
  const Cp = corner(C, state.C, "saved C");
  const T = point(state.T, "saved T");
  const { names, hint, flat, atAB, lengths } = state;
  if (typeof names !== "boolean" || typeof hint !== "boolean" || typeof flat !== "boolean") {
    throw new Error("saved names, hint and flat must be true or false");
  }
  if (!isNumber(atAB) || atAB < 0 || atAB > 1) throw new Error("saved atAB must be a number from 0 to 1");
  if (C.dist(T, C.onBase(T, A, B)) > NEAR) throw new Error("saved T is not on the segment AB");

  /* How far twice the area can be out because of the rounding. */
  const slack = 2 * HALF *
    (Math.abs(B.x - A.x) + Math.abs(B.y - A.y) + Math.abs(Cp.x - A.x) + Math.abs(Cp.y - A.y)) + 1e-3;
  const twiceArea = Math.abs(cross(A, B, Cp));
  if (flat ? twiceArea >= C.FLAT + slack : twiceArea < C.FLAT - slack) {
    throw new Error("saved flat does not agree with the saved corners");
  }

  const AB = C.dist(A, B);
  /* How far AT/AB, worked out from saved points, can be out. */
  const fromBase = (s: number) => {
    const ds = AB > 4 * HALF ? NEAR / AB : 1;
    if (Math.abs(s - atAB) > ds + 0.006) throw new Error("saved atAB does not agree with saved T");
  };
  const shown = { names, hint };

  if (flat) {
    if ([state.D, state.E, state.F, state.H, lengths].some((v) => v !== null)) {
      throw new Error("a flat triangle has no saved D, E, F, H or lengths");
    }
    fromBase(C.along(T, A, B));
    const spots = [[A, B, "A and B"], [B, Cp, "B and C"], [Cp, A, "C and A"]] as const;
    const together = spots.filter(([p, q]) => C.dist(p, q) < 0.02).map((x) => x[2]);
    return {
      A: pt(A), B: pt(B), C: pt(Cp), T: pt(T), ...shown,
      flat: true, end: null, where: FLAT_TEXT,
      cornersOnOneSpot: together,
      points: null, lengths: null, result: null,
      forTheTutor: "There is nothing to measure yet. Ask the learner to move a corner off the line, or press Reset.",
    };
  }

  const endA = state.E === null;
  const endB = state.F === null;
  if (endA && endB) throw new Error("a triangle's saved position cannot lack both E and F");
  const end: "A" | "B" | null = endA ? "A" : endB ? "B" : null;
  const Ma = C.mid(Cp, B);
  const Mb = C.mid(Cp, A);

  /* AT/AB: exact at the ends; otherwise read off whichever of AB and AM_b is
   * longer (D goes from A to M_b as T goes from A to B). */
  let s: number;
  if (end) {
    s = end === "A" ? 0 : 1;
    if (C.dist(T, end === "A" ? A : B) > NEAR) throw new Error(`saved ${end === "A" ? "E" : "F"} is missing although T is not at ${end}`);
    if (Math.abs(atAB - s) > 0.001) throw new Error("saved atAB does not agree with the missing point");
  } else {
    const D = point(state.D, "saved D");
    s = AB >= C.dist(A, Mb) ? C.along(T, A, B) : C.along(D, A, Mb);
    s = Math.max(1e-6, Math.min(1 - 1e-6, s));
    if (C.dist(T, lerp(A, B, s)) > 2 * NEAR) throw new Error("saved D and T are not at the same fraction of their ways");
    fromBase(s);
  }

  /* D = A + s(M_b - A) and H = M_a + s(B - M_a). */
  const ds = end ? 0 : NEAR / Math.max(AB, C.dist(A, Mb), NEAR);
  const D = agree(C, state.D, lerp(A, Mb, s), NEAR + ds * C.dist(A, Mb), "D");
  const H = agree(C, state.H, lerp(Ma, B, s), NEAR + ds * C.dist(Ma, B), "H");
  const E = end === "A" ? null : agree(C, state.E, lerp(D, H, 1 / 3), NEAR, "E");
  const F = end === "B" ? null : agree(C, state.F, lerp(D, H, 2 / 3), NEAR, "F");

  if (!isPlain(lengths)) throw new Error("saved lengths must be an object for a triangle");
  const DH = lengths.DH;
  if (!isNumber(DH) || Math.abs(DH - C.dist(D, H)) > NEAR) throw new Error("saved length DH does not fit D and H");
  const third = (key: "DE" | "EF" | "FH", missing: boolean): number | null => {
    const v = lengths[key];
    if (missing) {
      if (v !== null) throw new Error(`saved length ${key} must be null when T is at ${end}`);
      return null;
    }
    if (!isNumber(v) || Math.abs(v - DH / 3) > NEAR) throw new Error(`saved length ${key} is not what the figure gives`);
    return v;
  };
  const pieces = {
    DH, DE: third("DE", end === "A"), EF: third("EF", end !== null), FH: third("FH", end === "B"),
  };
  const thin = thinness(C, { A, B, C: Cp, T, names, hint });

  const looking = end
    ? `T is at an end, where DH lies along a median and only one point marks it. Ask what has happened to the missing point, then have the learner slide T a little way from ${end} and compare the three pieces.`
    : "The status line shows the three lengths. Ask the learner whether any place of T or any triangle makes them unequal, then why: what shape is cut off between T, A and D, and how does it compare with triangle A B M_b?";

  return {
    A: pt(A), B: pt(B), C: pt(Cp), T: pt(T), ...shown,
    flat: false, end, where: whereText(s, end), atAB: r(s, 4),
    ...thin,
    points: {
      Ma: pt(Ma), Mb: pt(Mb),
      G: pt({ x: (A.x + B.x + Cp.x) / 3, y: (A.y + B.y + Cp.y) / 3 }),
      D: pt(D), E: E && pt(E), F: F && pt(F), H: pt(H),
    },
    lengths: pieces,
    result: null,
    onScreen: [
      names ? "The points' letters are shown." : 'No letters are shown ("Show names" is off).',
      hint
        ? "The hint is shown: tick marks for equal lengths (halves of AC and of BC, and the pieces of DH) and arcs for equal angles at T, B and A."
        : '"Show hint" is off.',
    ],
    forTheTutor:
      "This is a picture to explore, with nothing to win. " + looking +
      (thin.veryThin ? " The triangle is very thin just now, so a fatter one will be easier to read." : "") +
      " slide and measure compare other places; proof_steps gives the argument away.",
  };
}
