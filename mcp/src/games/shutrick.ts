/*
 * run_game_logic actions and saved-position reader for Shutrick's Four Touching Circles.
 *
 * Four points A, B, C, D sit on one circle; the tangent at each point is drawn
 * and neighbouring tangents meet at AB, BC, CD, DA. The circles centred at
 * those four points through the neighbouring pair touch in a ring at A, B, C,
 * D, and their touching points are the original four points, so they are
 * concyclic. The touching-circles theorem says that holds exactly when the
 * number of outside touches is even (0, 2 or 4): with an odd count the four
 * contact points are not concyclic. This applet keeps the points glued to the
 * big circle, so its drawings always have even parity. Each small circle is
 * orthogonal to the big one (d^2 = R^2 + r^2), and the quadrilateral of centres
 * has the big circle as incircle, so when all touches are outside its opposite
 * side sums agree (Pitot: AB + CD = BC + DA).
 *
 * Everything is computed with the game's real core
 * (shutrick/shutrick-core.js, copied into src/generated/cores/ at build time as
 * cores["shutrick"]). Coordinates are board units of the applet's 400 x 300
 * canvas: x to the right, y downwards. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Circ { x: number; y: number; r: number; }
type Name = "A" | "B" | "C" | "D";
type Side = "AB" | "BC" | "CD" | "DA";
interface Line { p: Pt; q: Pt; }
interface Contact { point: Pt; external: boolean; between: boolean; }

interface ShutrickState {
  circle: Circ;
  A: Pt;
  B: Pt;
  C: Pt;
  D: Pt;
  showNames: boolean;
  showCenters: boolean;
  showTangents: boolean;
  moves: number;
  explored: boolean;
}

interface Computation {
  tangents: Record<Name, Line>;
  centers: Record<Side, Pt | null>;
  circles: Record<Name, Circ | null>;
  commonTangents: Record<Side, Line | null>;
  contacts: Record<Name, Contact | null>;
}

interface Claims {
  concyclic: number;
  orthogonal: number;
  equalTangent: number;
  touchError: number;
  collinear: number;
  external: number;
  pitot: number;
  incircle: number;
  tangentAtContact: number;
}

interface StartOptions {
  circle?: Circ;
  A?: Pt;
  B?: Pt;
  C?: Pt;
  D?: Pt;
  showNames?: boolean;
  showCenters?: boolean;
  showTangents?: boolean;
}

type Move =
  | { type: "point"; name: string; point: Pt }
  | { type: "option"; key: string; value: boolean }
  | { type: "reset" };

interface ShutrickCoreType {
  VIEW: { width: number; height: number };
  CENTER: Pt;
  RADIUS: number;
  INIT_ANGLES: Record<Name, number>;
  NAMES: Name[];
  OPTION_KEYS: string[];
  LIMIT: number;
  pointOnCircle(c: Circ, angle: number): Pt;
  projectOnCircle(p: Pt, c: Circ): Pt;
  intersect(p1: Pt, p2: Pt, p3: Pt, p4: Pt): Pt;
  circumcircle(a: Pt, b: Pt, c: Pt): Circ;
  tangentLine(p: Pt, c: Circ): Line;
  tangentFromPoint(c: Circ, q: Pt): Pt | null;
  externalTangent(c1: Circ, c2: Circ): Line | null;
  internalTangent(c1: Circ, c2: Circ): Line | null;
  commonTangent(c1: Circ | null, c2: Circ | null): Line | null;
  start(options?: StartOptions): ShutrickState;
  compute(s: ShutrickState): Computation;
  claims(s: ShutrickState): Claims;
  legalMoves(s: ShutrickState): unknown[];
  move(s: ShutrickState, m: Move): ShutrickState | null;
  result(s: ShutrickState): string | null;
  describe(s: ShutrickState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): ShutrickCoreType => {
  const entry = (cores as unknown as Record<string, { ShutrickCore: ShutrickCoreType } | undefined>)["shutrick"];
  if (!entry?.ShutrickCore) {
    throw new Error(
      'the generated cores have no "shutrick" entry yet: add ' +
      '"shutrick/shutrick-core.js": ["ShutrickCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.ShutrickCore;
};

const NAMES: Name[] = ["A", "B", "C", "D"];
const SIDES: Side[] = ["AB", "BC", "CD", "DA"];

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const num6 = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && finite(p.x) && finite(p.y) ? { x: r3(p.x), y: r3(p.y) } : null;
const circ = (c: Circ): Json => ({ x: r3(c.x), y: r3(c.y), r: r3(c.r) });
const line = (l: Line | null | undefined): Json | null =>
  l && [l.p, l.q].every((p) => finite(p.x) && finite(p.y)) ? { p: pt(l.p), q: pt(l.q) } : null;

const NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 300. A touch is outside when the two circles meet " +
  "externally (centre distance = sum of radii) and inside when one contains the other (distance = difference). " +
  "Touching-circles theorem: the four contact points are concyclic exactly when the number of outside touches is even; " +
  "this applet keeps A, B, C, D on one circle, so its drawings always have even parity (0, 2 or 4). Every small circle is " +
  "orthogonal to the big one, and with four outside touches the quadrilateral of centres obeys Pitot: AB + CD = BC + DA.";

/** The ring as the core computes it, rounded for reading. */
function summary(C: ShutrickCoreType, s: ShutrickState): Json {
  const d = C.compute(s);
  const c = C.claims(s);
  const points: Json = {};
  const centres: Json = {};
  const circles: Json = {};
  const radii: Json = {};
  const contacts: Json = {};
  const commonTangents: Json = {};
  for (const n of NAMES) {
    points[n] = pt(s[n]);
    const small = d.circles[n];
    circles[n] = small ? circ(small) : null;
    radii[n] = small ? r3(small.r) : null;
    const ct = d.contacts[n];
    contacts[n] = ct
      ? { point: pt(ct.point), kind: ct.external ? "outside" : "inside", betweenCentres: ct.between }
      : null;
  }
  for (const side of SIDES) {
    centres[side] = pt(d.centers[side]);
    commonTangents[side] = line(d.commonTangents[side]);
  }
  const touch = NAMES.every((n) => d.contacts[n]?.external === true);
  return {
    circle: circ(s.circle),
    points,
    centres,
    circles,
    radii,
    contacts,
    commonTangents,
    outsideTouches: c.external,
    evenParity: c.external % 2 === 0,
    allTouchesOutside: touch,
    residuals: {
      concyclic: num6(c.concyclic),
      orthogonal: num6(c.orthogonal),
      equalTangent: num6(c.equalTangent),
      touchError: num6(c.touchError),
      contactCollinear: num6(c.collinear),
      incircle: num6(c.incircle),
      tangentAtContact: num6(c.tangentAtContact),
    },
    pitotResidual: num6(c.pitot),
    status: C.describe(s),
  };
}

/** The angles of the four points round the big circle, in degrees, for reading back. */
function anglesDeg(s: ShutrickState): Json {
  const out: Json = {};
  for (const n of NAMES) {
    const p = s[n];
    const a = (Math.atan2(p.y - s.circle.y, p.x - s.circle.x) * 180) / Math.PI;
    out[n] = r3((a + 360) % 360);
  }
  return out;
}

/** A ring from four angles in degrees (A, B, C, D), on the applet's circle unless one is given. */
function ringState(C: ShutrickCoreType, args: Json): ShutrickState {
  let circle: Circ = { x: C.CENTER.x, y: C.CENTER.y, r: C.RADIUS };
  const rawCircle = args["circle"];
  if (rawCircle !== undefined && rawCircle !== null) {
    if (!isPlain(rawCircle) || !finite(rawCircle.x) || !finite(rawCircle.y) || !finite(rawCircle.r) || rawCircle.r <= 0) {
      throw new Error('argument "circle" must be { x, y, r } with finite numbers and r > 0');
    }
    circle = { x: rawCircle.x, y: rawCircle.y, r: rawCircle.r };
  }
  const raw = args["angles"];
  const angles = raw === undefined || raw === null
    ? C.NAMES.map((n) => (C.INIT_ANGLES[n] * 180) / Math.PI)
    : numArray(args, "angles");
  if (angles.length !== 4) {
    throw new Error(`argument "angles" must be 4 numbers in degrees, for A, B, C and D, got ${angles.length}`);
  }
  const pts: Partial<Record<Name, Pt>> = {};
  C.NAMES.forEach((n, i) => {
    pts[n] = C.pointOnCircle(circle, (angles[i] * Math.PI) / 180);
  });
  return C.start({ circle, ...pts });
}

/**
 * The big circle from four saved points. The page never moves it and all four
 * points lie on it, so any three recover it; the triple with the largest
 * triangle area is the best conditioned, and its circumcircle is the applet's
 * own construction (FindCircumcenter, then the mean of three radii).
 */
function circleThrough(C: ShutrickCoreType, p: Pt[]): Circ | null {
  const triples = [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]];
  let best: Circ | null = null;
  let bestArea = -1;
  for (const [i, j, k] of triples) {
    const area = Math.abs(
      (p[j].x - p[i].x) * (p[k].y - p[i].y) - (p[j].y - p[i].y) * (p[k].x - p[i].x),
    );
    if (area <= bestArea) continue;
    const c = C.circumcircle(p[i], p[j], p[k]);
    if (finite(c.x) && finite(c.y) && finite(c.r) && c.r > 0) {
      best = c;
      bestArea = area;
    }
  }
  return best;
}

export function actions(): GameActions {
  return {
    touching_ring: {
      describe:
        "Place four points on a circle at the angles A, B, C, D in degrees (anticlockwise from the positive x-axis; the board has y downwards) and run the core's construction: the tangents at neighbouring points meet at AB, BC, CD, DA, and four circles centred there touch in a ring at A, B, C, D. Returns the centres, the four radii, the contact points with each touch marked outside or inside, the common tangents, and the core's residuals for concyclicity, orthogonality, touching and Pitot. Omit `angles` for the applet's opening picture; an optional `circle` { x, y, r } moves the big circle off the applet's default.",
      args: '{ "angles": [0, 130, 250, 20] }',
      run: (args) => {
        const C = core();
        const s = ringState(C, args);
        return { anglesDeg: anglesDeg(s), ...summary(C, s), note: NOTE };
      },
    },

    drag_point: {
      describe:
        "From the ring at the given `angles` (or the opening picture), drag one of A, B, C, D to board x, y; the core slides it back onto the big circle, as the page's handle does. Returns where the point was, where it landed, how far that was from the asked-for spot, and the ring afterwards with its radii, touch kinds and residuals.",
      args: '{ "point": "B", "x": 161, "y": 196 }',
      run: (args) => {
        const C = core();
        const before = ringState(C, args);
        const name = String(args["point"] ?? "").toUpperCase();
        if (!C.NAMES.includes(name as Name)) {
          throw new Error(`argument "point" must be one of ${C.NAMES.join(", ")}, got ${JSON.stringify(args["point"])}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const after = C.move(before, { type: "point", name, point: { x, y } });
        if (!after) throw new Error("the core did not accept that drag");
        const landed = after[name as Name];
        return {
          dragged: name,
          askedFor: { x, y },
          before: pt(before[name as Name]),
          after: pt(landed),
          slidFromAskedBy: r3(Math.hypot(landed.x - x, landed.y - y)),
          ...summary(C, after),
          note:
            "The handle is glued to the big circle, so the point slides to the nearest point on it; `slidFromAskedBy` is " +
            "how far that was from the asked-for spot. Dragging changes which touches are outside: the count stays even. " + NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Shutrick state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Shutrick position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Shutrick position: ${why}`);
  };
  const point = (key: Name): Pt => {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const o = v as Json;
    return { x: o.x as number, y: o.y as number };
  };
  const option = (key: string): boolean => {
    const v = state[key];
    if (typeof v !== "boolean") bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
    return v as boolean;
  };
  const saved: Record<Name, Pt> = { A: point("A"), B: point("B"), C: point("C"), D: point("D") };
  const showNames = option("showNames");
  const showCenters = option("showCenters");
  const showTangents = option("showTangents");
  const circle = circleThrough(C, [saved.A, saved.B, saved.C, saved.D])
    ?? bad("A, B, C and D are collinear, so they determine no circle");
  const s = C.start({ circle, ...saved, showNames, showCenters, showTangents });
  return {
    valid: true,
    stateVersion,
    saved: {
      A: pt(saved.A), B: pt(saved.B), C: pt(saved.C), D: pt(saved.D),
      showNames, showCenters, showTangents,
    },
    ...summary(C, s),
    result: null,
    finished: null,
    note:
      "A demo with no win or loss, so result and finished are null. The page saves the four points and the three view " +
      "options but not the big circle: it never moves, and all four points lie on it, so the reader refits it through the " +
      "best-conditioned triple of saved points with the core's own circumcircle and slides the points onto it. " + NOTE,
  };
}
