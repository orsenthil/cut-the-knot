/*
 * run_game_logic actions and saved-position reader for Poly Addition.
 *
 * The real core is poly-addition/poly-addition-core.js, copied into
 * src/generated/cores/ at build time. The red outline is that core's literal
 * gift-wrap of every pairwise sum A + B - O, including its theta shortcut
 * 90 * |dy| / (|dx| + |dy|), which can skip boundary points of the true
 * Minkowski hull. Addends, sums, labels, outlines and the supporting lines
 * below all come from the core; the convex hull used for comparison is an
 * independent monotone-chain check on those same core sums. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Sum = Pt & { label: string };
type Support = { name: string; side: string; point: Pt; dir: Pt };
type State = {
  nLeft: number; nRight: number; origin: Pt; labels: boolean; central: boolean;
  supporting: boolean; pointer: Pt; left: Pt[]; right: Pt[]; spare: Pt[];
  moves: number; explored: boolean;
};
type Picture = {
  left: Pt[]; right: Pt[]; origin: Pt; sums: Sum[]; hull: Sum[]; support: Support[];
};
type Move = Json;
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; MIN_SIDES: number;
  MAX_SIDES: number; RADIUS: number;
  copy(p: Pt): Pt;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  clampPoint(p: Pt | null | undefined): Pt | null;
  sides(n: number, fallback: number): number;
  polygon(cx: number, cy: number, n: number, radius: number): Pt[];
  reflect(points: Pt[], origin: Pt): Pt[];
  theta(p: Pt, q: Pt): number;
  wrap(points: Sum[]): Sum[];
  sumsOf(s: State): Sum[];
  effectiveRight(s: State): Pt[];
  supportLines(s: State, points: Pt[], hull: Sum[]): Support[];
  compute(s: State): Picture;
  seeded(s: State): State;
  start(options?: Json): State;
  legalMoves(s: State): Move[];
  move(s: State, m: Move): State | null;
  result(s: State): string | null;
};

const core = (): Core => cores["poly-addition"].PolyAdditionCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const TOL = 1e-8;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const SUM_NOTE =
  "Fix O and read each place as a radius vector from it. The page's sum of two shapes is X + Y = { A + B : A in X, B in Y }, plotted here as (A.x + B.x - O.x, A.y + B.y - O.y). The core makes all left x right pairs (12 at the opening 3 and 4 corners), names each one ij with the left index first, and gift-wraps them into the red outline; turning on Central symmetry replaces the right addend by its reflection 2O - left[i] before summing.";
const SHIFT_NOTE =
  "Moving O to O' leaves both addends where they are, so every plotted sum changes by -(O' - O): (A + B - O') = (A + B - O) - d. All the dots and the red outline therefore translate together; distances, edge directions and the shape itself do not change. The core rebuilds both pictures from the same corners, and maxSumError and maxHullError are the largest coordinate residuals of that translation.";
const LABEL_NOTE =
  "The applet writes ij at the sum of left corner i and right corner j, measured from O; the left index always comes first. The core plots and names every pair, but draws a name only for corners it selects for the red outline, so a valid pair such as 21 can be inside the picture instead of on the red line. With Central symmetry on, right corner j in that name is the reflected corner 2O - left[j].";
const WRAP_NOTE =
  "The applet's Wrap uses theta(p,q) = 90 * |dy| / (|dx| + |dy|) rather than a true angle, so an up-left step and a down-left step get the same value and the gift-wrap can skip boundary dots or zigzag. missingPoints are true hull corners the red outline omits; extraPoints are red corners inside the true hull. The port keeps this quirk deliberately: the individual sums and their labels are faithful, but the red outline is not always the convex hull.";
const POSITION_NOTE =
  "Track.state saves both addends (and the spare right copy), the two side counts, O, the pointer, the three checkboxes, the move count and the explored flag. The core rebuilds the picture from those corners and re-measures the pairwise sums, the red outline and the supporting lines; every reported number comes from that rebuild.";

/** An example a client can paste: the page's opening counts and centre. */
const OPENING_ARGS = '{"nLeft":3,"nRight":4,"origin":{"x":240,"y":165}}';

function readPoint(v: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  return readPoint(v, `argument "${key}"`);
}

function pointListArg(C: Core, args: Json, key: string): Pt[] {
  const v = args[key];
  if (!Array.isArray(v) || v.length < C.MIN_SIDES || v.length > C.MAX_SIDES) {
    throw new Error(`argument "${key}" must be an array of ${C.MIN_SIDES} to ${C.MAX_SIDES} points`);
  }
  return v.map((p, i) => readPoint(p, `${key}[${i}]`));
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  }
  return v;
}

function sideCount(C: Core, args: Json, key: string): number {
  const n = num(args, key);
  if (!Number.isInteger(n) || n < C.MIN_SIDES || n > C.MAX_SIDES) {
    throw new Error(`argument "${key}" must be an integer from ${C.MIN_SIDES} to ${C.MAX_SIDES}`);
  }
  return n;
}

function nonNegInt(args: Json, key: string, fallback: number): number {
  const n = num(args, key, fallback);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`argument "${key}" must be a non-negative integer`);
  }
  return n;
}

/** A real core state; omitted fields keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const opts: Json = {};
  if (args.nLeft !== undefined && args.nLeft !== null) opts.nLeft = sideCount(C, args, "nLeft");
  if (args.nRight !== undefined && args.nRight !== null) opts.nRight = sideCount(C, args, "nRight");
  if (args.origin !== undefined && args.origin !== null) opts.origin = pointArg(args, "origin");
  if (args.pointer !== undefined && args.pointer !== null) opts.pointer = pointArg(args, "pointer");
  if (args.left !== undefined && args.left !== null) opts.left = pointListArg(C, args, "left");
  if (args.right !== undefined && args.right !== null) opts.right = pointListArg(C, args, "right");
  opts.labels = boolArg(args, "labels", false);
  opts.central = boolArg(args, "central", false);
  opts.supporting = boolArg(args, "supporting", false);
  const s = C.start(opts);
  if (args.spare !== undefined && args.spare !== null) s.spare = pointListArg(C, args, "spare");
  s.moves = nonNegInt(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** A saved position must carry the fields the page actually writes. */
function readSaved(C: Core, state: Json): State {
  if (!isPlain(state)) throw new Error("a saved position must be an object");
  for (const key of [
    "nLeft", "nRight", "origin", "pointer", "left", "right", "spare",
    "labels", "central", "supporting", "moves", "explored",
  ]) {
    if (state[key] === undefined || state[key] === null) {
      throw new Error(`saved position is missing "${key}"`);
    }
  }
  return readState(C, state);
}

const close = (a: Pt, b: Pt): boolean => Math.abs(a.x - b.x) < TOL && Math.abs(a.y - b.y) < TOL;
const labelled = (p: Sum): { label: string; point: Pt | null } => ({ label: p.label, point: pt(p) });

/** The addend corners behind a name like "21", from the core's own picture. */
function addendsOf(C: Core, s: State, label: string): [Pt, Pt] | null {
  if (!/^\d\d$/.test(label)) return null;
  const i = Number(label[0]);
  const j = Number(label[1]);
  const right = C.effectiveRight(s);
  if (i >= s.left.length || j >= right.length) return null;
  return [s.left[i], right[j]];
}

function expectedSum(C: Core, s: State, label: string): Pt | null {
  const addends = addendsOf(C, s, label);
  if (!addends) return null;
  const sum = C.sub(C.add(addends[0], addends[1]), s.origin);
  return C.finite(sum) ? sum : null;
}

function pictureView(C: Core, s: State, p: Picture) {
  const outline = p.hull.map((h) => {
    const expected = expectedSum(C, s, h.label);
    return {
      ...labelled(h),
      equalsPairSum: expected !== null && close(h, expected),
    };
  });
  return {
    origin: pt(p.origin),
    rightUsed: p.right.map((q) => pt(q)),
    leftCorners: s.left.length,
    rightCorners: p.right.length,
    sumCount: p.sums.length,
    sums: p.sums.map(labelled),
    outline,
    labelsMatchCore: outline.every((v) => v.equalsPairSum),
  };
}

const keyOf = (p: Pt): string => `${p.x},${p.y}`;
const cross = (o: Pt, a: Pt, b: Pt): number =>
  (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Monotone chain over the core's own sums, for comparison with its Wrap. */
function trueHull(sums: Sum[]): Sum[] {
  const unique = new Map<string, Sum>();
  for (const q of sums) {
    if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) continue;
    const key = keyOf(q);
    if (!unique.has(key)) unique.set(key, { ...q });
  }
  const pts = [...unique.values()].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const chain = (list: Sum[]): Sum[] => {
    const out: Sum[] = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    return out;
  };
  const lower = chain(pts);
  const upper = chain([...pts].reverse());
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function outlineConvex(points: Sum[]): boolean {
  const pts: Sum[] = [];
  for (const q of points) {
    if (!pts.some((p) => keyOf(p) === keyOf(q))) pts.push(q);
  }
  if (pts.length < 3) return false;
  const turns = pts.map((p, i) =>
    cross(p, pts[(i + 1) % pts.length], pts[(i + 2) % pts.length]));
  return turns.every((v) => v >= -TOL) || turns.every((v) => v <= TOL);
}

function maxShiftError(before: Pt[], after: Pt[], shift: Pt): number {
  if (before.length !== after.length) return Infinity;
  return before.reduce((worst, p, i) =>
    Math.max(worst, Math.abs(after[i].x - (p.x - shift.x)), Math.abs(after[i].y - (p.y - shift.y))), 0);
}

export function actions(): GameActions {
  return {
    minkowski_sum: {
      describe:
        "Plot the Minkowski sum of two polygons: pair every left corner with every right corner, measure each pair from O as A + B - O, and gift-wrap the dots into the red outline. Pass optional nLeft and nRight (3 to 9), left/right corner arrays, origin, and central to reflect the right addend in O; the core returns all labelled sums, the drawn outline and a check that every drawn name ij is really left[i] + right[j] - O.",
      args: OPENING_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const p = C.compute(s);
        return {
          board: { width: C.WIDTH, height: C.HEIGHT },
          nLeft: s.nLeft,
          nRight: s.nRight,
          central: s.central,
          labelsOn: s.labels,
          ...pictureView(C, s, p),
          result: C.result(s),
          note: SUM_NOTE,
        };
      },
    },

    origin_translation: {
      describe:
        "Move the centre O and see the whole red sum translate the opposite way while keeping its shape: (A + B - O') = (A + B - O) - (O' - O). Pass the same addends as minkowski_sum plus an optional shift [dx, dy] (default [30, -20]); the core rebuilds both pictures from identical corners and reports every sum and outline corner before and after, with the largest coordinate error.",
      args: '{"shift":[30,-20]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const shift = pointArg(args, "shift", { x: 30, y: -20 });
        const target = C.add(s.origin, shift);
        const clamped = C.clampPoint(target);
        if (!C.finite(target) || !clamped || !close(target, clamped)) {
          throw new Error("that shift would move O off the board");
        }
        const moved = readState(C, { ...args, origin: target });
        const before = C.compute(s);
        const after = C.compute(moved);
        const sumsError = maxShiftError(before.sums, after.sums, shift);
        const hullError = maxShiftError(before.hull, after.hull, shift);
        const sameLabels = before.sums.map((q) => q.label).join() === after.sums.map((q) => q.label).join();
        return {
          from: pt(s.origin),
          to: pt(moved.origin),
          shift: pt(shift),
          sumsCompared: before.sums.length,
          outlineBefore: before.hull.map(labelled),
          outlineAfter: after.hull.map(labelled),
          maxSumError: sig(sumsError),
          maxHullError: sig(hullError),
          shapeUnchanged: sumsError < TOL && hullError < TOL && sameLabels,
          note: SHIFT_NOTE,
        };
      },
    },

    corner_labels: {
      describe:
        "Read a red corner's name ij as left corner i added to right corner j, measured from O, and check it against the core's plotted sums. Pass optional zero-based i and j (default 0 and 0) and the same optional addends as minkowski_sum, including central; the core reports the chosen pair's two corners and sum, whether another pair shares that point, and which names it actually draws on the red outline.",
      args: '{"i":2,"j":3}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const i = Math.trunc(num(args, "i", 0));
        const j = Math.trunc(num(args, "j", 0));
        if (!Number.isInteger(i) || i < 0 || i >= s.left.length) {
          throw new Error(`argument "i" must be an integer from 0 to ${s.left.length - 1}`);
        }
        const right = C.effectiveRight(s);
        if (!Number.isInteger(j) || j < 0 || j >= right.length) {
          throw new Error(`argument "j" must be an integer from 0 to ${right.length - 1}`);
        }
        const label = `${i}${j}`;
        const p = C.compute(s);
        const coreSum = p.sums.find((q) => q.label === label);
        if (!coreSum) throw new Error(`the core did not plot the pair ${label}`);
        const pairSum = C.sub(C.add(s.left[i], right[j]), s.origin);
        const atSamePoint = p.sums.filter((q) => close(q, coreSum)).map((q) => q.label);
        return {
          label,
          leftCorner: pt(s.left[i]),
          rightCorner: pt(right[j]),
          origin: pt(s.origin),
          pairSum: pt(pairSum),
          coreSum: pt(coreSum),
          matchesCore: close(pairSum, coreSum),
          namesAtThisPoint: atSamePoint,
          onRedOutline: p.hull.some((q) => q.label === label && close(q, coreSum)),
          outlineLabels: p.hull.map((q) => q.label),
          central: s.central,
          note: LABEL_NOTE,
        };
      },
    },

    wrap_angle_quirk: {
      describe:
        "Compare the applet's red gift-wrap with the true convex hull of the same pairwise sums, to see its angle shortcut at work. Give the same optional addends and central flag as minkowski_sum; the core draws its outline and reports the monotone-chain hull of those very sums, the missing and extra corners, whether the drawn outline is convex, and the two directions its theta sends to the same value.",
      args: '{}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const p = C.compute(s);
        const hull = trueHull(p.sums);
        const drawnKeys = new Set(p.hull.map(keyOf));
        const hullKeys = new Set(hull.map(keyOf));
        const upLeft = C.theta({ x: 0, y: 0 }, { x: -10, y: 10 });
        const downLeft = C.theta({ x: 0, y: 0 }, { x: -10, y: -10 });
        return {
          thetaRule: "90 * |dy| / (|dx| + |dy|)",
          thetaUpLeft: r6(upLeft),
          thetaDownLeft: r6(downLeft),
          sameThetaForUpAndDownLeft: Math.abs(upLeft - downLeft) < TOL,
          drawn: p.hull.map(labelled),
          trueHull: hull.map(labelled),
          drawnCount: p.hull.length,
          hullCount: hull.length,
          missingPoints: hull.filter((q) => !drawnKeys.has(keyOf(q))).map(labelled),
          extraPoints: p.hull.filter((q) => !hullKeys.has(keyOf(q))).map(labelled),
          drawnIsConvex: outlineConvex(p.hull),
          note: WRAP_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Poly Addition state version ${stateVersion}`);
  const C = core();
  const s = readSaved(C, state);
  const p = C.compute(s);
  return {
    stateVersion,
    // The fields the page saved.
    nLeft: s.nLeft,
    nRight: s.nRight,
    origin: pt(s.origin),
    labels: s.labels,
    central: s.central,
    supporting: s.supporting,
    pointer: pt(s.pointer),
    left: s.left.map((q) => pt(q)),
    right: s.right.map((q) => pt(q)),
    spare: s.spare.map((q) => pt(q)),
    moves: s.moves,
    explored: s.explored,
    // What the core reads from the same position.
    reading: {
      ...pictureView(C, s, p),
      supportLines: p.support.map((line) => ({
        name: line.name,
        side: line.side,
        point: pt(line.point),
        dir: pt(line.dir),
      })),
      result: C.result(s),
      note: POSITION_NOTE,
    },
  };
}
