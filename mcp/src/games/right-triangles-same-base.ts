/*
 * run_game_logic actions and saved-position reader for Right Triangles on the
 * Same Base.
 *
 * The real core is right-triangles-same-base/right-triangles-same-base-core.js
 * (global RightTrianglesSameBaseCore), copied into src/generated/cores/ at
 * build time. Four handles C, D, U, V glide on the circle with diameter AB; a
 * handle below AB stands for its mirror image above. E = AD x BC with foot F,
 * E' = AV x BU with foot F'. With t = tan(angle / 2), angles from B, the foot
 * is (1 - tC tD) / (1 + tC tD) radii from the centre. The cut-the-knot claim
 * (F = F' makes DU and CV meet on the perpendicular at F) fails when {U, V} is
 * {C, D}. The board counts the feet as one when less than half a unit apart,
 * so X can then sit well off the line. Every number is measured by the core.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Name = "C" | "D" | "U" | "V";
type Handles = { Cm: Pt; Dm: Pt; Um: Pt; Vm: Pt };
type State = Handles & { opening: Handles; showNames: boolean; moves: number; explored: boolean };
type Picture = {
  A: Pt; B: Pt; C: Pt; D: Pt; U: Pt; V: Pt;
  Ecd: Pt | null; Fcd: Pt | null;
  Euv: Pt | null; Fuv: Pt | null;
  fit: boolean; X: Pt | null;
};
type Core = {
  CX: number; CY: number; RADIUS: number; A: Pt; B: Pt;
  FIT_TOL: number; MIN_DET: number;
  dist(p: Pt, q: Pt): number;
  pointAt(angle: number): Pt;
  upperAngle(p: Pt): number;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  start(options?: { rng?: () => number; showNames?: boolean }): State;
  compute(state: Handles): Picture | null;
  matchFeet(state: State): State | null;
  result(state: State): string | null;
};

/* The cast keeps the module typecheckable before the core's CORES line is in. */
const core = (): Core =>
  (cores as unknown as Record<string, { RightTrianglesSameBaseCore: Core }>)["right-triangles-same-base"]
    .RightTrianglesSameBaseCore;

const NAMES: readonly Name[] = ["C", "D", "U", "V"];
const HANDLE_KEYS = ["Cm", "Dm", "Um", "Vm"] as const;
const STATE_KEYS = [...HANDLE_KEYS, "opening", "showNames", "moves", "explored"];
/** Degrees from B used for any point a caller leaves out. */
const EXAMPLE: Record<Name, number> = { C: 145, D: 55, U: 120, V: 30 };
/** A pair of nearly equal pictures that shows what the half-unit rule lets through. */
const SLACK: Record<Name, number> = { C: 140, D: 50, U: 140.3, V: 49.5 };
/** The page's SVG viewBox, "90 100 320 325". */
const VIEW = { x: 90, y: 100, width: 320, height: 325 };
/** How far from the circle a given handle may be and still count as on it. */
const ON_CIRCLE = 0.01;
const REFUSED = "No place for V gives a clear second crossing here. Move C, D or U away from A and B first.";

const SETUP =
  "Angles are degrees at the centre, counterclockwise from B; a handle between 180 and 360 is below AB and stands for its mirror image above. Distances are units of the applet's 500 x 368 canvas, circle radius 122, y downwards. This is a demo: nothing is won or lost, and it counts as done once the player has moved something and a point X is marked.";
const FORMULA_NOTE =
  "AB is a diameter, so by Thales the angles ACB and ADB are right angles: BC and AD are altitudes of the triangle made by lines AC, BD and AB, and F is the foot of the third. With t = tan(angle / 2) and the radius 1, F sits at (1 - tC tD) / (1 + tC tD) from the centre, so F = F' exactly when tC tD = tU tV. The order inside a pair does not matter for its foot.";
const PASCAL_NOTE =
  "Pascal's theorem on the hexagon ADUBCV, six points of one circle, says that E (AD with BC), X (DU with CV) and E' (UB with VA) lie on one line, wherever C, D, U and V are. When F and F' agree and E and E' are different points, that line is the perpendicular to AB at F, so X is on it.";
const EXCEPTION_NOTE =
  "The cut-the-knot page states that for two pairs of reflection {C, D} and {U, V} about F, DU and CV meet on the perpendicular to AB at F. One case has to be left out: {U, V} being the same two points as {C, D}. If U is C and V is D, then E and E' are one point and DU and CV are the same line (or, when C is also D, no lines). If U is D and V is C, DU and CV each join a point to itself. Either way there is no single crossing.";
const TOLERANCE_NOTE =
  "The drawing counts F and F' as one point when they are less than half a unit apart, as the applet did with half a pixel, and only then marks X. Usually X is very close to the upright line, but if E and E' are also almost the same point, a tiny difference between the feet swings Pascal's line round and X can sit far off. Separately, lines whose direction cross product is below 1 in these units count as not crossing, as in the applet.";
const BUTTON_NOTE =
  "The button \"Bring F' to F\" and the V it picks are additions of this port; the original applet only lets you drag. It moves only V, keeping its handle on the same side of AB, to the angle with tV = tC tD / tU.";

const r6 = (v: number): number | null => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 + 0 : null);
const pt = (p: Pt | null): { x: number | null; y: number | null } | null => (p ? { x: r6(p.x), y: r6(p.y) } : null);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const deg = (rad: number): number => (rad * 180) / Math.PI;
const rad = (d: number): number => (d * Math.PI) / 180;

function onlyKeys(args: unknown, allowed: readonly string[]): Json {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const key of Object.keys(args)) {
    if (!allowed.includes(key)) {
      throw new Error(`unknown argument "${key}"; allowed: ${allowed.join(", ") || "none"}`);
    }
  }
  return args;
}

function readPoint(C: Core, v: unknown, label: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
      !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
    throw new Error(`"${label}" must be a point { x, y } with finite numbers`);
  }
  const p = { x: v.x, y: v.y };
  const off = Math.abs(C.dist(p, { x: C.CX, y: C.CY }) - C.RADIUS);
  if (!(off <= ON_CIRCLE)) {
    throw new Error(`"${label}" must lie on the circle with centre (${C.CX}, ${C.CY}) and radius ${C.RADIUS}`);
  }
  return p;
}

function readAngle(v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 360) {
    throw new Error(`argument "${label}" must be a number of degrees from 0 to 360, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** The four handles from c/d/u/v degrees or Cm/Dm/Um/Vm points, else the defaults. */
function handlesFrom(C: Core, args: Json, defaults: Record<Name, number>): Handles {
  const out = {} as Handles;
  for (const n of NAMES) {
    const letter = n.toLowerCase();
    const key = `${n}m` as keyof Handles;
    const angle = args[letter];
    const point = args[key];
    if (angle !== undefined && point !== undefined) {
      throw new Error(`give "${letter}" (degrees) or "${key}" (a point), not both`);
    }
    out[key] = point !== undefined
      ? readPoint(C, point, key)
      : C.pointAt(rad(angle !== undefined ? readAngle(angle, letter) : defaults[n]));
  }
  return out;
}

const PICTURE_ARGS = ["c", "d", "u", "v", ...STATE_KEYS];

/** A core state holding these handles, as the opening of a fresh picture. */
function fresh(C: Core, handles: Handles): State {
  return { ...C.start({ rng: () => 0.5 }), ...handles, opening: { ...handles } };
}

function picture(C: Core, handles: Handles): Picture {
  const g = C.compute(handles);
  if (!g) throw new Error("the core cannot read these four points");
  return g;
}

function handleRow(C: Core, p: Pt) {
  let angle = deg(Math.atan2(C.CY - p.y, p.x - C.CX));
  if (angle < 0) angle += 360;
  if (angle > 360 - 1e-9) angle = 0;
  return {
    handle: pt(p),
    handleDeg: r6(angle),
    standsForDeg: r6(deg(C.upperAngle(p))),
    handleBelowAB: p.y > C.CY + 1e-9,
  };
}

/** tan(angle / 2) of the point a handle stands for; infinite at A. */
function halfTan(C: Core, p: Pt): number {
  const a = C.upperAngle(p);
  return Math.PI - a < 1e-12 ? Infinity : Math.tan(a / 2);
}

/** Whether {U, V} are the same two points of the semicircle as {C, D}. */
function samePairs(C: Core, h: Handles): "U=C, V=D" | "U=D, V=C" | null {
  const eq = (p: Pt, q: Pt) => Math.abs(C.upperAngle(p) - C.upperAngle(q)) < 1e-9;
  if (eq(h.Um, h.Cm) && eq(h.Vm, h.Dm)) return "U=C, V=D";
  if (eq(h.Um, h.Dm) && eq(h.Vm, h.Cm)) return "U=D, V=C";
  return null;
}

const outsideView = (p: Pt): boolean =>
  p.x < VIEW.x || p.x > VIEW.x + VIEW.width || p.y < VIEW.y || p.y > VIEW.y + VIEW.height;

/** The line the page writes under the picture (its describe() function). */
function pageLine(g: Picture): string {
  if (!g.Ecd) return "Lines AD and BC have no clear crossing here, so there is no E or F. Move D away from A, or C away from B.";
  if (!g.Euv) return "Lines AV and BU have no clear crossing here, so there is no E′ or F′. Move V away from A, or U away from B.";
  if (!g.fit) {
    const gap = g.Fuv!.x - g.Fcd!.x;
    return `F′ is ${Math.abs(gap).toFixed(1)} units to the ${gap > 0 ? "right" : "left"} of F. ` +
      "Move a point until the two feet meet.";
  }
  if (!g.X) return "F and F′ meet, but there is no single point X: lines DU and CV do not cross at one clear place. Move a point.";
  const miss = Math.abs(g.X.x - g.Fcd!.x);
  const away = outsideView(g.X) ? " X is outside the picture." : "";
  if (miss > 1) {
    return `F and F′ are less than half a unit apart, so X is marked. But E and E′ are so close together that X is ${miss.toFixed(0)} units off the upright line.${away}`;
  }
  return `F and F′ meet. Lines DU and CV cross at X, on the upright line through F.${away}`;
}

function measure(C: Core, h: Handles) {
  const g = picture(C, h);
  const foot = (first: Pt, second: Pt, E: Pt | null, F: Pt | null) => {
    const t1 = halfTan(C, first);
    const t2 = halfTan(C, second);
    const product = t1 * t2;
    const formula = Number.isNaN(product) ? NaN : product === Infinity ? -1 : (1 - product) / (1 + product);
    return {
      E: pt(E), F: pt(F),
      tProduct: r6(product),
      footInRadiiMeasured: F ? r6((F.x - C.CX) / C.RADIUS) : null,
      footInRadiiByFormula: F ? r6(formula) : null,
    };
  };
  const same = samePairs(C, h);
  const miss = g.X && g.Fcd ? g.X.x - g.Fcd.x : null;
  return {
    points: {
      C: handleRow(C, h.Cm), D: handleRow(C, h.Dm), U: handleRow(C, h.Um), V: handleRow(C, h.Vm),
    },
    pairCD: foot(h.Cm, h.Dm, g.Ecd, g.Fcd),
    pairUV: foot(h.Um, h.Vm, g.Euv, g.Fuv),
    feetGapUnits: g.Fcd && g.Fuv ? r6(g.Fuv.x - g.Fcd.x) : null,
    feetCountAsMet: g.fit,
    samePairs: same,
    X: pt(g.X),
    xOffUprightUnits: miss === null ? null : r6(miss),
    xWithinOneUnitOfUpright: miss === null ? null : Math.abs(miss) <= 1,
    xOutsideCircle: g.X ? C.dist(g.X, { x: C.CX, y: C.CY }) > C.RADIUS + 1e-6 : null,
    xOutsidePicture: g.X ? outsideView(g.X) : null,
    pageStatusLine: pageLine(g),
  };
}

/** What the button would do from this position. */
function matching(C: Core, s: State) {
  const next = C.matchFeet(s);
  if (!next) {
    return {
      possible: false as const,
      reason: picture(C, s).Fcd
        ? "no V gives the pair UV a clear crossing E' with the same foot"
        : "lines AD and BC have no clear crossing, so there is no F to match",
      pageMessage: REFUSED,
    };
  }
  return {
    possible: true as const,
    V: handleRow(C, next.Vm),
    after: measure(C, next),
  };
}

function lineKind(C: Core, p: Pt, q: Pt, r: Pt, s: Pt) {
  const firstIsPoint = C.dist(p, q) < 1e-6;
  const secondIsPoint = C.dist(r, s) < 1e-6;
  const off = (z: Pt) => Math.abs((q.x - p.x) * (z.y - p.y) - (q.y - p.y) * (z.x - p.x)) / C.dist(p, q);
  return {
    DUisASinglePoint: firstIsPoint,
    CVisASinglePoint: secondIsPoint,
    DUandCVareOneLine: !firstIsPoint && !secondIsPoint && off(r) < 1e-6 && off(s) < 1e-6,
  };
}

export function actions(): GameActions {
  return {
    measure_picture: {
      describe:
        "Measure a picture with the real core: the points E, F, E', F', each foot against the formula (1 - t t) / (1 + t t), whether the feet count as met, the crossing X and how far it is off the upright line, and the page's status line. Give c, d, u, v in degrees counterclockwise from B (over 180 means a handle below AB), or the saved points Cm, Dm, Um, Vm; omitted ones default to 145, 55, 120, 30.",
      args: '{"c":145,"d":55,"u":120,"v":30}',
      run: (args) => {
        const C = core();
        const h = handlesFrom(C, onlyKeys(args, PICTURE_ARGS), EXAMPLE);
        return { ...measure(C, h), note: `${SETUP} ${FORMULA_NOTE} ${TOLERANCE_NOTE}` };
      },
    },

    bring_feet_together: {
      describe:
        "Do what the page's \"Bring F' to F\" button does: keep C, D and U and move only V so the second foot lands on the first (tU tV = tC tD), then report X and whether it is on the upright line, or why the move is refused. Takes the same c, d, u, v (or Cm, Dm, Um, Vm) arguments as measure_picture. This gives the answer away, so let the learner drag first.",
      args: '{"c":145,"d":55,"u":120}',
      run: (args) => {
        const C = core();
        const h = handlesFrom(C, onlyKeys(args, PICTURE_ARGS), EXAMPLE);
        return {
          before: measure(C, h),
          match: matching(C, fresh(C, h)),
          note: `${BUTTON_NOTE} ${PASCAL_NOTE} ${EXCEPTION_NOTE}`,
        };
      },
    },

    pascal_hexagon: {
      describe:
        "Test Pascal's theorem on the hexagon ADUBCV for any four points, matched or not: find E = AD x BC, M = DU x CV and E' = UB x VA with the core's own line crossing and measure how far M is from the line EE'. Takes c, d, u, v (or Cm, Dm, Um, Vm).",
      args: '{"c":150,"d":40,"u":100,"v":70}',
      run: (args) => {
        const C = core();
        const h = handlesFrom(C, onlyKeys(args, PICTURE_ARGS), { C: 150, D: 40, U: 100, V: 70 });
        const g = picture(C, h);
        const M = C.intersect(g.D, g.U, g.C, g.V);
        const apart = g.Ecd && g.Euv ? C.dist(g.Ecd, g.Euv) : null;
        const off = g.Ecd && g.Euv && M && apart! > 1e-6
          ? Math.abs((g.Euv.x - g.Ecd.x) * (M.y - g.Ecd.y) - (g.Euv.y - g.Ecd.y) * (M.x - g.Ecd.x)) / apart!
          : null;
        return {
          E: pt(g.Ecd), M: pt(M), Eprime: pt(g.Euv),
          measurable: off !== null,
          whyNot: off !== null ? null
            : !g.Ecd || !g.Euv || !M
              ? "one of the three pairs of opposite sides has no clear crossing here (the applet's rule)"
              : "E and E' are one point, which does not fix a line",
          mOffLineEEprimeUnits: off === null ? null : Number(off.toExponential(3)),
          collinear: off === null ? null : off <= 1e-6 * Math.max(1, C.dist(M!, g.Ecd!)),
          feetCountAsMet: g.fit,
          note: PASCAL_NOTE,
        };
      },
    },

    same_pair_exception: {
      describe:
        "Show the case the cut-the-knot statement leaves out: for a pair c, d (degrees from B, default 145 and 55), set {U, V} to the same two points in both orders and report that the feet meet but there is no X, next to a control with a different pair about the same foot.",
      args: '{"c":145,"d":55}',
      run: (args) => {
        const C = core();
        const a = onlyKeys(args, ["c", "d"]);
        const c = a.c === undefined ? EXAMPLE.C : readAngle(a.c, "c");
        const d = a.d === undefined ? EXAMPLE.D : readAngle(a.d, "d");
        const at = (u: number, v: number): Handles =>
          ({ Cm: C.pointAt(rad(c)), Dm: C.pointAt(rad(d)), Um: C.pointAt(rad(u)), Vm: C.pointAt(rad(v)) });
        const rows = ([["U=C, V=D", c, d], ["U=D, V=C", d, c]] as const).map(([order, u, v]) => {
          const h = at(u, v);
          const g = picture(C, h);
          return {
            order,
            hasBothFeet: !!(g.Fcd && g.Fuv),
            feetCountAsMet: g.fit,
            X: pt(g.X),
            ...lineKind(C, g.D, g.U, g.C, g.V),
            pageStatusLine: pageLine(g),
          };
        });
        let control: unknown = null;
        for (const u of [120, 100, 150, 80, 60, 30, 165]) {
          const h = at(u, EXAMPLE.V);
          const next = C.matchFeet(fresh(C, h));
          if (!next || samePairs(C, next) || !picture(C, next).X) continue;
          control = measure(C, next);
          break;
        }
        return {
          cDeg: c, dDeg: d, samePair: rows, differentPairSameFoot: control,
          note: `${EXCEPTION_NOTE} ${PASCAL_NOTE}`,
        };
      },
    },

    half_unit_rule: {
      describe:
        "Show what the applet's half-unit \"met\" rule lets through: measure a picture whose feet are less than half a unit apart but not equal (default c 140, d 50, u 140.3, v 49.5, where X is far off the upright line), then the same picture with V moved to make the feet agree exactly. Takes c, d, u, v (or Cm, Dm, Um, Vm).",
      args: '{"c":140,"d":50,"u":140.3,"v":49.5}',
      run: (args) => {
        const C = core();
        const h = handlesFrom(C, onlyKeys(args, PICTURE_ARGS), SLACK);
        return {
          toleranceUnits: C.FIT_TOL,
          asGiven: measure(C, h),
          withFeetExact: matching(C, fresh(C, h)),
          note: TOLERANCE_NOTE,
        };
      },
    },
  };
}

function readHandles(C: Core, v: Json, prefix: string): Handles {
  const out = {} as Handles;
  for (const key of HANDLE_KEYS) out[key] = readPoint(C, v[key], `${prefix}${key}`);
  return out;
}

/** Validate what Track.state saved and re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Right Triangles on the Same Base state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved state must be an object");
  const C = core();
  const handles = readHandles(C, state, "");
  if (!isPlain(state.opening)) throw new Error('"opening" must hold the four opening points');
  const opening = readHandles(C, state.opening, "opening.");
  const { showNames, moves, explored } = state;
  if (typeof showNames !== "boolean") throw new Error('"showNames" must be true or false');
  if (typeof moves !== "number" || !Number.isInteger(moves) || moves < 0) {
    throw new Error('"moves" must be a whole number, 0 or more');
  }
  if (typeof explored !== "boolean" || explored !== moves > 0) {
    throw new Error('"explored" must be true exactly when "moves" is above 0');
  }
  const s: State = { ...handles, opening, showNames, moves, explored };
  const result = C.result(s);
  return {
    stateVersion,
    moves, explored, showNames,
    result,
    finished: result === "done",
    handlesAtOpening: HANDLE_KEYS.every((k) => C.dist(s[k], opening[k]) < 1e-9),
    picture: measure(C, s),
    openingPicture: measure(C, opening),
    bringFeetTogether: matching(C, s),
    note: `${SETUP} ${FORMULA_NOTE} ${PASCAL_NOTE} ${EXCEPTION_NOTE} ${TOLERANCE_NOTE} ${BUTTON_NOTE}`,
  };
}
