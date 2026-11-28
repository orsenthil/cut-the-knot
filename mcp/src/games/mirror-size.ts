/*
 * run_game_logic actions and saved-position reader for Mirror Size.
 *
 * The real core is mirror-size/mirror-size-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are board units of the port's 360 x 240 SVG board, y downward,
 * with the wall at x = 180. See _shared.ts for the shape of a game module.
 *
 * A person (head H, eye E, toe T) faces a wall mirror. The ray from the eye to
 * the virtual image of the head meets the wall halfway between head and eye;
 * the ray to the toe's image meets it halfway between eye and toe. The piece
 * of mirror those two rays need is therefore (toe - head)/2: half the person's
 * height, independent of the distance from the wall and of the eye height.
 * Compute() also sorts the three markers by height and relabels them H (top),
 * Y (the eye of the construction) and T (bottom): the names do not travel with
 * the handles. This is an illustration, so there is no win or loss.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type State = {
  H: Point; E: Point; T: Point;
  showNames: boolean; showReflections: boolean; fixEyeLevel: boolean;
};
type Facts = {
  H: Point; Y: Point; T: Point;
  CH: Point; CY: Point; CT: Point;
  DH: Point; DY: Point; DT: Point;
  mirrorX: number; mirrorLength: number; span: number;
};
interface Core {
  WIDTH: number; HEIGHT: number; MIRROR_X: number; MARGIN: number;
  cmp(a: number, b: number): number;
  sortByY(h: Point, y: Point, t: Point): { H: Point; Y: Point; T: Point };
  reflect(p: Point, mirrorX: number): Point;
  intersect(a: Point, b: Point, c: Point, d: Point): Point | null;
  crossings(f: Facts): { A: Point | null; C: Point | null; headRay: Point | null; toeRay: Point | null };
  start(): State;
  compute(s: State, mirrorX?: number): Facts;
  clampPoint(s: State, name: string, q: Point): Point;
  move(s: State, name: string, q: Point): State;
  option(s: State, name: string, value: boolean): State;
  describe(s: State, f: Facts): string;
}

const core = (): Core => cores["mirror-size"].MirrorSizeCore as unknown as Core;

/* The core is exact up to floating point; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : 0);
const pt = (p: Point): Point => ({ x: r6(p.x), y: r6(p.y) });
const maybePt = (p: Point | null | undefined): Point | null => (p ? pt(p) : null);
const samePoint = (a: Point, b: Point): boolean =>
  Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
const isHalf = (f: Facts): boolean => Math.abs(f.mirrorLength - f.span / 2) < 1e-9;

function readNumber(value: unknown, label: string, fallback?: number): number {
  if (value === undefined || value === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${label}"`);
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`argument "${label}" must be a finite number, got ${JSON.stringify(value)}`);
  }
  return value;
}

/** Tool args may use [x, y]; a saved position from the page uses { x, y }. */
function readPoint(value: unknown, label: string, fallback: Point): Point {
  if (value === undefined || value === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    x = readNumber(value[0], `${label}[0]`);
    y = readNumber(value[1], `${label}[1]`);
  } else if (typeof value === "object") {
    const o = value as Json;
    x = readNumber(o.x, `${label}.x`);
    y = readNumber(o.y, `${label}.y`);
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(value)}`);
  }
  return { x, y };
}

function readBool(value: unknown, label: string, fallback: boolean): boolean {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "boolean") {
    throw new Error(`argument "${label}" must be a boolean, got ${JSON.stringify(value)}`);
  }
  return value;
}

function readNumbers(
  value: unknown, label: string, fallback: number[], max: number, check?: (n: number) => void,
): number[] {
  if (value === undefined || value === null) return fallback.slice();
  if (!Array.isArray(value) || value.length === 0 || value.length > max) {
    throw new Error(`argument "${label}" must be an array of 1 to ${max} numbers`);
  }
  return value.map((v, i) => {
    const n = readNumber(v, `${label}[${i}]`);
    if (check) check(n);
    return n;
  });
}

/** A real core state from validated action arguments. */
function stateFrom(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object with H, E and T points");
  }
  const base = C.start();
  return {
    H: readPoint(args.H, "H", base.H),
    E: readPoint(args.E, "E", base.E),
    T: readPoint(args.T, "T", base.T),
    showNames: readBool(args.showNames, "showNames", base.showNames),
    showReflections: readBool(args.showReflections, "showReflections", base.showReflections),
    fixEyeLevel: readBool(args.fixEyeLevel, "fixEyeLevel", base.fixEyeLevel),
  };
}

function mirrorXFrom(C: Core, args: Json): number {
  return readNumber(args.mirrorX, "mirrorX", C.MIRROR_X);
}

/** Which of the input handles ended up in each sorted role. */
function roleNames(s: State, sorted: { H: Point; Y: Point; T: Point }) {
  const from = (p: Point): string => {
    const names: string[] = [];
    if (samePoint(p, s.H)) names.push("H");
    if (samePoint(p, s.E)) names.push("E");
    if (samePoint(p, s.T)) names.push("T");
    return names.length ? names.join("/") : "unlabelled";
  };
  return {
    top: { was: from(sorted.H), point: pt(sorted.H) },
    middle: { was: from(sorted.Y), point: pt(sorted.Y) },
    bottom: { was: from(sorted.T), point: pt(sorted.T) },
  };
}

function reading(C: Core, s: State, mirrorX: number): Json {
  const f = C.compute(s, mirrorX);
  const sorted = C.sortByY(s.H, s.E, s.T);
  const cross = C.crossings(f);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    mirrorX: f.mirrorX,
    markers: { H: pt(s.H), E: pt(s.E), T: pt(s.T) },
    roles: roleNames(s, sorted),
    midline: {
      A: pt(f.CH), B: pt(f.CY), C: pt(f.CT),
      mirrorLength: r6(f.mirrorLength),
      topToBottom: r6(f.span),
      halfOfTopToBottom: r6(f.span / 2),
      exactlyHalf: isHalf(f),
    },
    virtualImages: { Hp: pt(f.DH), Ep: pt(f.DY), Tp: pt(f.DT), rule: "x' = 2*mirrorX - x, y unchanged" },
    rayCrossings: {
      A: maybePt(cross.A), C: maybePt(cross.C),
      headRayAtWall: maybePt(cross.headRay), toeRayAtWall: maybePt(cross.toeRay),
      agreeWithMidpoints: cross.A && cross.C
        ? samePoint(cross.A, f.CH) && samePoint(cross.C, f.CT) : null,
    },
    isIllustration: true,
    note: C.describe(s, f),
  };
}

const HALF_ARGS =
  '{ "H": [274, 60], "E": [274, 90], "T": [274, 180], "distances": [30, 90, 150], "eyeYs": [70, 110, 160] }';
const CONSTRUCTION_ARGS =
  '{ "H": [274, 180], "E": [274, 60], "T": [274, 90] }';

export function actions(): GameActions {
  return {
    half_height: {
      describe:
        "Measure the shortest mirror with the real core, then move the person away from the wall and slide the eye up and down: the mirror A-C is always half the top-to-bottom span. Pass H, E and T as [x, y] or { x, y } in the 360 x 240 board, an optional mirrorX (default 180), and optional distances from the wall and eyeYs between the top and bottom markers.",
      args: HALF_ARGS,
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        const mirrorX = mirrorXFrom(C, args);
        const f = C.compute(s, mirrorX);
        const top = Math.min(f.H.y, f.T.y);
        const bottom = Math.max(f.H.y, f.T.y);
        const distances = readNumbers(args.distances, "distances", [30, 90, 150], 12, (n) => {
          if (n <= 0) throw new Error('argument "distances" entries must be positive');
        });
        const eyeYs = readNumbers(
          args.eyeYs, "eyeYs",
          [top + (bottom - top) / 4, (top + bottom) / 2, bottom - (bottom - top) / 4],
          12,
          (n) => {
            if (n <= top || n >= bottom) {
              throw new Error('argument "eyeYs" entries must lie strictly between the top and bottom markers');
            }
          },
        );
        const distanceScan = distances.map((d) => {
          const x = mirrorX + d;
          const moved: State = {
            ...s, H: { x, y: s.H.y }, E: { x, y: s.E.y }, T: { x, y: s.T.y },
          };
          const g = C.compute(moved, mirrorX);
          return {
            distance: d, x, mirrorAC: r6(g.mirrorLength),
            topToBottom: r6(g.span), half: r6(g.span / 2), exactlyHalf: isHalf(g),
          };
        });
        const eyeScan = eyeYs.map((eyeY) => {
          const x = s.H.x;
          const moved: State = {
            ...s, H: { x, y: s.H.y }, E: { x, y: eyeY }, T: { x, y: s.T.y },
          };
          const g = C.compute(moved, mirrorX);
          return {
            eyeY, eyeOffsetFromTop: r6(eyeY - top), mirrorAC: r6(g.mirrorLength),
            topToBottom: r6(g.span), half: r6(g.span / 2), exactlyHalf: isHalf(g),
          };
        });
        return {
          board: { width: C.WIDTH, height: C.HEIGHT },
          mirrorX,
          roles: roleNames(s, C.sortByY(s.H, s.E, s.T)),
          figure: {
            mirrorAC: r6(f.mirrorLength), topToBottom: r6(f.span),
            half: r6(f.span / 2), exactlyHalf: isHalf(f),
            ends: { A: pt(f.CH), C: pt(f.CT) },
          },
          distanceScan,
          eyeScan,
          allRowsAreHalf: isHalf(f)
            && distanceScan.every((row) => row.exactlyHalf)
            && eyeScan.every((row) => row.exactlyHalf),
          invariant:
            "Every row is (top-to-bottom)/2: the mirror length does not depend on the distance from the wall or on where the eye sits.",
          isIllustration: true,
          note: C.describe(s, f),
        };
      },
    },

    construction: {
      describe:
        "Build the midpoint construction with the real core: A is halfway between the top marker and the eye, C halfway between the eye and the bottom marker, so A-C is half the height; the virtual images use x' = 2*mirrorX - x. Compute() also sorts the three markers by height and relabels them H (top), Y (eye) and T (bottom), whatever they were called — pass the handles in any order to see that quirk. H, E and T may be [x, y] or { x, y }, with an optional mirrorX (default 180).",
      args: CONSTRUCTION_ARGS,
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        const mirrorX = mirrorXFrom(C, args);
        const r = reading(C, s, mirrorX) as Json;
        return {
          ...r,
          markerNote:
            "The input handles are sorted by height, not by name: whichever is highest becomes H, the middle one becomes the eye Y, and the lowest becomes T. Follow the 'roles' fields to see which original handle the core used.",
        };
      },
    },
  };
}

const savedPoint = (v: unknown): Point | null =>
  !!v && typeof v === "object" && !Array.isArray(v) &&
  typeof (v as Json).x === "number" && Number.isFinite((v as Json).x as number) &&
  typeof (v as Json).y === "number" && Number.isFinite((v as Json).y as number)
    ? { x: (v as Json).x as number, y: (v as Json).y as number }
    : null;

/** Echo what Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Mirror Size state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Mirror Size position must be an object");
  }
  const C = core();
  const base = C.start();
  const H = savedPoint(state.H) ?? base.H;
  const E = savedPoint(state.E) ?? base.E;
  const T = savedPoint(state.T) ?? base.T;
  const s: State = {
    H, E, T,
    showNames: typeof state.showNames === "boolean" ? state.showNames : base.showNames,
    showReflections: typeof state.showReflections === "boolean" ? state.showReflections : base.showReflections,
    fixEyeLevel: typeof state.fixEyeLevel === "boolean" ? state.fixEyeLevel : base.fixEyeLevel,
  };
  const r = reading(C, s, C.MIRROR_X) as Json;
  const savedReadable = Boolean(savedPoint(state.H) && savedPoint(state.E) && savedPoint(state.T));
  return {
    ...state,
    stateVersion,
    saved: {
      H: state.H ?? null, E: state.E ?? null, T: state.T ?? null,
      showNames: state.showNames ?? null,
      showReflections: state.showReflections ?? null,
      fixEyeLevel: state.fixEyeLevel ?? null,
    },
    savedReadable,
    reading: r,
    note:
      "Track.state saved the three draggable markers and the three checkboxes. " +
      (savedReadable ? "" : "Some markers could not be read, so the opening figure was rebuilt. ") +
      (r.note as string) +
      " The core joins the midpoints of the top/eye and eye/bottom pairs, giving a mirror exactly half the top-to-bottom height whatever the distance from the wall or the eye height.",
  };
}
