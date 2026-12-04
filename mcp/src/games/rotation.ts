/*
 * run_game_logic actions and saved-position reader for Rotation.
 *
 * The real core is rotation/rotation-core.js (global RotationCore), copied
 * into src/generated/cores/ at build time. A chain of 1 to 20 rotations is
 * applied in order; the y axis points down, so a positive angle turns
 * clockwise on the screen. Before turning, the page cuts each centre to whole
 * pixels and rounds each angle to whole degrees. The angles add: a total that
 * is not a multiple of 360 gives one rotation, otherwise the chain is a slide
 * (possibly by nothing). A half-turn does have fixed lines (every line through
 * its centre), although the original page said rotations have none.
 *
 * The saved position is RotationCore.snapshot: coordinates to two places, the
 * effective whole-degree angles, and possibly only the first few shapes, with
 * shapeCount the true number. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Rotation = { centre: Pt; angle: number };
type Shape = { points: Pt[] };
type Chain = { rotations: Rotation[]; shapes: Shape[] };
type Effective = { centre: Pt; degrees: number };
type Composition = { kind: "identity" | "translation" | "rotation"; turn: number; total: number; shift: Pt; centre?: Pt };
type Core = {
  WIDTH: number; HEIGHT: number; MIN_N: number; MAX_N: number; MIN_SIDES: number; MAX_SIDES: number;
  rotate(centre: Pt, p: Pt, degrees: number): Pt;
  wrapDegrees(a: number): number;
  effective(r: Rotation): Effective;
  compute(state: Chain): { rotations: Effective[]; stages: Pt[][][] };
  composition(state: Chain): Composition;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's line is in build-index. */
const core = (): Core =>
  (cores as unknown as Record<string, { RotationCore: Core }>)["rotation"].RotationCore;

/** How many saved shapes a reading lists corner by corner. */
const SHAPES_LISTED = 6;
/** Arguments may lie off the picture, but not absurdly far. */
const FAR = 100000;

const r4 = (v: number): number => Math.round(v * 1e4) / 1e4 + 0;
const out = (p: Pt): Pt => ({ x: r4(p.x), y: r4(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const gap = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);

function finite(v: unknown, label: string, lo: number, hi: number): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi) {
    throw new Error(`${label} must be a number from ${lo} to ${hi}, got ${JSON.stringify(v) ?? "nothing"}`);
  }
  return v;
}

function whole(v: unknown, label: string, lo: number, hi: number): number {
  const n = finite(v, label, lo, hi);
  if (!Number.isInteger(n)) throw new Error(`${label} must be a whole number, got ${n}`);
  return n + 0;
}

function list(v: unknown, label: string, lo: number, hi: number): unknown[] {
  if (!Array.isArray(v) || v.length < lo || v.length > hi) {
    throw new Error(`${label} must be a list of ${lo} to ${hi} items`);
  }
  return v;
}

/** A point given as [x, y] or { x, y }. */
function pointArg(v: unknown, label: string): Pt {
  let x: unknown, y: unknown;
  if (Array.isArray(v) && v.length === 2) [x, y] = v;
  else if (isPlain(v)) ({ x, y } = v);
  else throw new Error(`${label} must be [x, y] or { "x": ..., "y": ... }`);
  return { x: finite(x, `${label} x`, -FAR, FAR), y: finite(y, `${label} y`, -FAR, FAR) };
}

/** A saved point: [x, y] on the picture. */
function savedPoint(C: Core, v: unknown, label: string): Pt {
  const pair = list(v, label, 2, 2);
  return { x: finite(pair[0], `${label} x`, 0, C.WIDTH), y: finite(pair[1], `${label} y`, 0, C.HEIGHT) };
}

function turnWords(d: number): string {
  if (d === 0) return "0°";
  if (Math.abs(d) === 180) return "180° (a half-turn)";
  return `${Math.abs(d)}° ${d > 0 ? "clockwise" : "anticlockwise"}`;
}

const offPicture = (C: Core, p: Pt): boolean =>
  p.x < -1e-7 || p.y < -1e-7 || p.x > C.WIDTH + 1e-7 || p.y > C.HEIGHT + 1e-7;

/** Which points and lines a motion leaves where they are. */
function staysPut(c: Composition): { fixedPoints: string; fixedLines: string } {
  if (c.kind === "identity") return { fixedPoints: "every point", fixedLines: "every line" };
  if (c.kind === "translation") {
    return { fixedPoints: "none", fixedLines: "every line parallel to the slide is mapped onto itself, and no other line" };
  }
  if (Math.abs(c.turn) === 180) {
    return {
      fixedPoints: "only the centre",
      fixedLines: "every line through the centre is mapped onto itself (its points swap sides), and no other line",
    };
  }
  return { fixedPoints: "only the centre", fixedLines: "none" };
}

/** The core's account of a whole chain, in numbers and words. */
function account(C: Core, rotations: Rotation[]) {
  const c = C.composition({ rotations, shapes: [] });
  let statement: string;
  if (c.kind === "identity") {
    statement = "No change: every point ends where it began.";
  } else if (c.kind === "translation") {
    statement = `A pure slide by ${r4(c.shift.x)} across and ${r4(c.shift.y)} down (negative means left or up).`;
  } else {
    const p = c.centre as Pt;
    statement = `One turn of ${turnWords(c.turn)} about (${r4(p.x)}, ${r4(p.y)})` +
      (offPicture(C, p) ? ", a point outside the picture." : ".");
  }
  return {
    kind: c.kind,
    totalDegrees: c.total,
    netTurnDegrees: c.turn,
    ...(c.kind === "rotation"
      ? { centre: out(c.centre as Pt), centreOffThePicture: offPicture(C, c.centre as Pt) }
      : { slide: out(c.shift) }),
    statement,
    staysPut: staysPut(c),
  };
}

/** Apply the composed single motion to a point. */
function single(C: Core, c: Composition, p: Pt): Pt {
  return c.kind === "rotation" ? C.rotate(c.centre as Pt, p, c.turn) : { x: p.x + c.shift.x, y: p.y + c.shift.y };
}

/** The same rotations done last to first, compared with the given order. */
function reversed(C: Core, rotations: Rotation[]) {
  const a = C.composition({ rotations, shapes: [] });
  const back = rotations.slice().reverse();
  const b = C.composition({ rotations: back, shapes: [] });
  // Both orders turn by the same total, so they agree everywhere or nowhere
  // apart from a common offset: comparing one point decides it.
  const apart = gap(single(C, a, { x: 0, y: 0 }), single(C, b, { x: 0, y: 0 }));
  return {
    result: account(C, back),
    sameMotion: apart < 1e-6,
    everyPointEndsApartBy: apart < 1e-6 ? 0 : r4(apart),
  };
}

function chainArg(C: Core, v: unknown): Rotation[] {
  return list(v, 'argument "rotations"', C.MIN_N, C.MAX_N).map((item, i) => {
    if (!isPlain(item)) throw new Error(`rotations[${i}] must be { "centre": [x, y], "degrees": a }`);
    return {
      centre: pointArg(item.centre, `rotations[${i}].centre`),
      angle: finite(item.degrees, `rotations[${i}].degrees`, -360, 360),
    };
  });
}

const asUsed = (C: Core, r: Rotation, i: number) => {
  const e = C.effective(r);
  return { number: i + 1, centreUsed: out(e.centre), degrees: e.degrees, turn: turnWords(e.degrees) };
};

const PAGE_RULE =
  "As on the page and in the applet, each centre is cut to whole pixels and each angle rounded to whole degrees before turning. The y axis points down, so positive angles turn clockwise.";

export function actions(): GameActions {
  return {
    rotate_point: {
      describe:
        "Turn one point about a centre with the real core. Positive degrees turn clockwise on the screen (y points down). Gives the exact image and what the page would draw, since the page first cuts the centre to whole pixels and rounds the angle to whole degrees.",
      args: '{"centre":[300,250],"degrees":90,"point":[400,250]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const centre = pointArg(args.centre, 'argument "centre"');
        const point = pointArg(args.point, 'argument "point"');
        const degrees = finite(args.degrees, 'argument "degrees"', -3600, 3600);
        const image = C.rotate(centre, point, degrees);
        const used = C.effective({ centre, angle: degrees });
        return {
          centre, point, degrees,
          image: out(image),
          distanceFromCentre: { before: r4(gap(centre, point)), after: r4(gap(centre, image)) },
          onThePage: {
            centreUsed: out(used.centre), degreesUsed: used.degrees,
            image: out(C.rotate(used.centre, point, used.degrees)),
          },
          note: PAGE_RULE,
        };
      },
    },

    compose: {
      describe:
        "Do 1 to 20 rotations in the order given and say what they add up to: one rotation (with its centre), a pure slide, or no change. Also follows any points through each step and does the same rotations in reverse order to show whether order matters. The default is the page's tip: 90° then -90° about two different centres.",
      args: '{"rotations":[{"centre":[250,250],"degrees":90},{"centre":[350,250],"degrees":-90}],"points":[[400,200]]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const rotations = args.rotations === undefined
          ? [{ centre: { x: 250, y: 250 }, angle: 90 }, { centre: { x: 350, y: 250 }, angle: -90 }]
          : chainArg(C, args.rotations);
        const points = args.points === undefined
          ? [{ x: 400, y: 200 }]
          : list(args.points, 'argument "points"', 0, 20).map((p, i) => pointArg(p, `points[${i}]`));
        const stages = C.compute({ rotations, shapes: [{ points }] }).stages;
        return {
          rotations: rotations.map((r, i) => asUsed(C, r, i)),
          together: account(C, rotations),
          points: points.map((p, k) => ({
            start: out(p),
            afterEachRotation: stages.slice(1).map((stage) => out(stage[0][k])),
          })),
          inReverseOrder: rotations.length > 1 ? reversed(C, rotations) : null,
          note: PAGE_RULE,
        };
      },
    },

    fixed_points_and_lines: {
      describe:
        "Say which points and which lines a rotation by a whole number of degrees leaves in place, and measure sample points with the real core. A half-turn does keep every line through its centre, although the original page said rotations have no fixed lines.",
      args: '{"degrees":180}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const degrees = whole(args.degrees, 'argument "degrees"', -3600, 3600);
        const turn = C.wrapDegrees(degrees);
        const centre = { x: 300, y: 250 };
        const onLine = { x: 400, y: 250 };
        const image = C.rotate(centre, onLine, turn);
        return {
          degrees,
          netTurnDegrees: turn,
          kind: turn === 0 ? "no motion" : Math.abs(turn) === 180 ? "half-turn" : "rotation",
          staysPut: staysPut({
            kind: turn === 0 ? "identity" : "rotation", turn, total: degrees, shift: { x: 0, y: 0 }, centre,
          }),
          sample: {
            centre, centreImage: out(C.rotate(centre, centre, turn)),
            point: onLine, image: out(image),
            pointMoved: r4(gap(onLine, image)),
            imageStaysOnTheHorizontalLineThroughTheCentre: Math.abs(image.y - centre.y) < 1e-7,
          },
          originalPageClaim: "apart from the trivial case, rotations have no fixed lines",
          claimHoldsForThisAngle: turn === 0 ? null : Math.abs(turn) !== 180,
        };
      },
    },
  };
}

/** Rebuild the saved picture and let the core say what the chain does to it. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Rotation state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved Rotation position must be an object");
  const C = core();
  const sides = whole(state.sides, "saved sides", C.MIN_SIDES, C.MAX_SIDES);
  const { lines, showDrags } = state;
  if (typeof lines !== "boolean" || typeof showDrags !== "boolean") {
    throw new Error("saved lines and showDrags must be true or false");
  }
  const moves = whole(state.moves, "saved moves", 0, Number.MAX_SAFE_INTEGER);
  const rotations: Rotation[] = list(state.rotations, "saved rotations", C.MIN_N, C.MAX_N).map((item, i) => {
    if (!isPlain(item)) throw new Error(`saved rotations[${i}] must be an object`);
    return {
      centre: savedPoint(C, item.centre, `saved rotations[${i}].centre`),
      angle: whole(item.degrees, `saved rotations[${i}].degrees`, -180, 180),
    };
  });
  const shapeCount = whole(state.shapeCount, "saved shapeCount", 0, Number.MAX_SAFE_INTEGER);
  // The record holds at most 8,000 characters, which bounds the saved list.
  const shapes: Shape[] = list(state.shapes, "saved shapes", 0, Math.min(shapeCount, 1000)).map((s, i) => ({
    points: list(s, `saved shapes[${i}]`, C.MIN_SIDES, C.MAX_SIDES)
      .map((p, k) => savedPoint(C, p, `saved shapes[${i}][${k}]`)),
  }));

  const chain = { rotations, shapes };
  const stages = C.compute(chain).stages;
  const last = stages[stages.length - 1];
  const listed = shapes.slice(0, SHAPES_LISTED);
  // A saved coordinate is rounded to two places, so a whole one may have been
  // a hair below it on the page, where cutting to pixels gives one less.
  const borderline = rotations
    .map((r, i) => ([r.centre.x, r.centre.y].some((v) => v > 0 && Number.isInteger(v)) ? i + 1 : 0))
    .filter((n) => n > 0);

  return {
    nextShapeSides: sides,
    showLines: lines,
    showDragControls: showDrags,
    movesSoFar: moves,
    rotations: rotations.map((r, i) => ({
      ...asUsed(C, r, i),
      centreDragged: out(r.centre),
      chainUpToHere: account(C, rotations.slice(0, i + 1)).statement,
    })),
    together: account(C, rotations),
    inReverseOrder: rotations.length > 1 ? reversed(C, rotations) : null,
    shapeCount,
    shapesSaved: shapes.length,
    shapesNotSaved: shapeCount - shapes.length,
    shapesListed: listed.length,
    shapes: listed.map((s, i) => ({
      number: i + 1,
      sides: s.points.length,
      corners: s.points.map(out),
      lastCopy: last[i].map(out),
      lastCopyReachesOffThePicture: last[i].some((p) => offPicture(C, p)),
    })),
    ...(borderline.length
      ? {
          roundingCaution:
            `Rotation ${borderline.join(", ")}: a saved centre coordinate is a whole number. If the page's unrounded value was just under it, the page used one pixel less.`,
        }
      : {}),
    note:
      `${PAGE_RULE} Saved coordinates are rounded to two places, so copies computed here can differ slightly from those on screen. ` +
      "Rotation is a demonstration: there is nothing to win or lose.",
  };
}
