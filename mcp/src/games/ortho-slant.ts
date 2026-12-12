/*
 * run_game_logic actions and saved-position reader for Ortho Slant.
 *
 * Everything is computed with the game's real core
 * (ortho-slant/ortho-slant-core.js, copied into src/generated/cores/ at build
 * time as cores["ortho-slant"]). A triangle ABC sits on its circumcircle and P
 * slides around the same circle; from P a line meets each side at one fixed
 * angle, hitting BC at A', CA at B' and AB at C', and from Q, the point
 * opposite P, a second line does the same. The three feet always lie on one
 * line (the Simson line at 90 degrees) and the two lines always cross at a
 * right angle; the crossing traces a circle of radius R / (2 sin angle), the
 * nine-point circle when the angle is 90. Coordinates are the page's board
 * units: x to the right, y downwards, canvas 400 x 250.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Circle { x: number; y: number; r: number; }
interface OrthoSlantState {
  A: Pt;
  B: Pt;
  C: Pt;
  P: Pt;
  circle: Circle;
  angle: number;
  trail: Pt[];
}
interface SlantLine { feet: Pt[]; line: Pt[]; }
type PointName = "A" | "B" | "C" | "P";

interface OrthoSlantCoreType {
  W: number;
  H: number;
  ANGLE_MIN: number;
  ANGLE_MAX: number;
  ANGLE_START: number;
  TRAIL_MAX: number;
  NAMES: string[];
  circumcircle(a: Pt, b: Pt, c: Pt): Circle;
  findFoot(p: Pt, p2: Pt, p3: Pt, angleDeg: number): Pt;
  slantLine(point: Pt, state: OrthoSlantState): SlantLine;
  antipode(state: OrthoSlantState): Pt;
  meet(state: OrthoSlantState): Pt;
  start(options?: { angle?: number }): OrthoSlantState;
  beginDrag(state: OrthoSlantState): OrthoSlantState;
  move(state: OrthoSlantState, name: string, x: number, y: number): OrthoSlantState;
  setAngle(state: OrthoSlantState, deg: number): OrthoSlantState;
  clearTrail(state: OrthoSlantState): OrthoSlantState;
  result(): null;
  locusRadius(state: OrthoSlantState): number;
  describe(state: OrthoSlantState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): OrthoSlantCoreType => {
  const entry = (cores as unknown as Record<string, { OrthoSlantCore: OrthoSlantCoreType } | undefined>)["ortho-slant"];
  if (!entry?.OrthoSlantCore) {
    throw new Error(
      'the generated cores have no "ortho-slant" entry yet: add ' +
      '"ortho-slant/ortho-slant-core.js": ["OrthoSlantCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.OrthoSlantCore;
};

const POINT_KEYS: PointName[] = ["A", "B", "C", "P"];

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const gap = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const pt3 = (p: Pt): Pt | null => (finite(p.x) && finite(p.y) ? { x: r3(p.x), y: r3(p.y) } : null);
const direction = (line: Pt[]): Pt => ({ x: line[1].x - line[0].x, y: line[1].y - line[0].y });

const NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 250. A' is the foot on BC, B' on CA and C' on AB. " +
  "The three feet from P are always collinear and the line from P crosses the line from Q at a right angle. " +
  "The meeting point traces a circle of radius R / (2 sin angle), which is the nine-point circle (radius R / 2) at 90 degrees.";

/** The angle between two lines, in degrees, or null when one has no direction. */
function angleBetweenDeg(a: Pt[], b: Pt[]): number | null {
  const u = direction(a), v = direction(b);
  const lu = Math.hypot(u.x, u.y), lv = Math.hypot(v.x, v.y);
  if (!(lu > 0) || !(lv > 0)) return null;
  const cos = (u.x * v.x + u.y * v.y) / (lu * lv);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

/** The largest perpendicular distance of a foot from the line through the other two, in board units. */
function maxOffLine(feet: Pt[]): number | null {
  let worst = 0;
  for (let i = 0; i < feet.length; i++) {
    const a = feet[(i + 1) % feet.length];
    const b = feet[(i + 2) % feet.length];
    const p = feet[i];
    const len = gap(a, b);
    if (!(len > 0)) return null;
    worst = Math.max(worst, Math.abs((b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y)) / len);
  }
  return Number.isFinite(worst) ? worst : null;
}

/** The picture the core computes from a position, rounded for reading. */
function summary(C: OrthoSlantCoreType, s: OrthoSlantState): Json {
  const Q = C.antipode(s);
  const fromP = C.slantLine(s.P, s);
  const fromQ = C.slantLine(Q, s);
  const meet = C.meet(s);
  const off = maxOffLine(fromP.feet);
  const crossing = angleBetweenDeg(fromP.line, fromQ.line);
  const nine = s.circle.r / 2;
  const locus = C.locusRadius(s);
  return {
    angle: s.angle,
    circle: { x: r3(s.circle.x), y: r3(s.circle.y), radius: r3(s.circle.r) },
    A: pt3(s.A), B: pt3(s.B), C: pt3(s.C), P: pt3(s.P), Q: pt3(Q),
    feetFromP: { A: pt3(fromP.feet[0]), B: pt3(fromP.feet[1]), C: pt3(fromP.feet[2]) },
    feetFromQ: { A: pt3(fromQ.feet[0]), B: pt3(fromQ.feet[1]), C: pt3(fromQ.feet[2]) },
    lineFromP: fromP.line.map(pt3),
    lineFromQ: fromQ.line.map(pt3),
    feetMaxOffLine: off === null ? null : r6(off),
    feetCollinear: off !== null && off < 1e-6,
    crossingAngleDeg: crossing === null ? null : r3(crossing),
    linesPerpendicular: crossing !== null && Math.abs(crossing - 90) < 1e-6,
    meet: pt3(meet),
    locusRadius: r3(locus),
    ninePointRadius: r3(nine),
    locusOverNinePoint: nine > 0 ? r3(locus / nine) : null,
    status: C.describe(s),
  };
}

function readAngle(C: OrthoSlantCoreType, args: Json): number {
  return num(args, "angle", C.ANGLE_START);
}

function readPair(args: Json, key: string): [number, number] {
  const v = args[key];
  if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
    throw new Error(`argument "${key}" must be an [x, y] pair of finite numbers, got ${JSON.stringify(v)}`);
  }
  return [v[0] as number, v[1] as number];
}

export function actions(): GameActions {
  return {
    describe: {
      describe:
        "Describe an Ortho Slant picture: the slant `angle` in degrees (5 to 175, the page's slider; omitted is 90) and optionally points A, B, C, P as [x, y] board pairs. Each given point is dragged onto the circle exactly as the page does, so the triangle and P stay on one circle. Returns the circle, Q (the point opposite P), the feet from P and from Q (A' on BC, B' on CA, C' on AB), how far those feet are from one line, the angle at which the two lines cross, their meeting point, and the radius of the circle it traces.",
      args: '{ "angle": 90, "A": [201.54, 75.024], "B": [167.318, 162.84], "C": [249.003, 115.067], "P": [159.549, 95.611] }',
      run: (args) => {
        const C = core();
        const requested = readAngle(C, args);
        let s = C.start({ angle: requested });
        const dragged: Json = {};
        for (const name of POINT_KEYS) {
          if (args[name] === undefined || args[name] === null) continue;
          const [x, y] = readPair(args, name);
          s = C.move(s, name, x, y);
          dragged[name] = { asked: { x, y }, landed: pt3(s[name]) };
        }
        return {
          requestedAngle: requested,
          angleClamped: s.angle !== requested,
          ...summary(C, s),
          dragged,
          result: C.result(),
          note: NOTE,
        };
      },
    },

    move_p: {
      describe:
        "Slide P to board x, y from the opening picture at the given `angle` (5 to 175 degrees, omitted is 90) and compare before and after. P is pulled onto the circle as a drag does, the meeting point of the two lines moves, and one point joins the trail (the page keeps the last 400). Returns where P and Q landed, both meeting points and how far apart they are, the trail length, and the radius of the circle the meeting point traces.",
      args: '{ "angle": 90, "x": 220, "y": 90 }',
      run: (args) => {
        const C = core();
        const requested = readAngle(C, args);
        const before = C.start({ angle: requested });
        const x = num(args, "x");
        const y = num(args, "y");
        const after = C.move(before, "P", x, y);
        const meetBefore = C.meet(before);
        const meetAfter = C.meet(after);
        const bothFinite = [meetBefore, meetAfter].every((p) => finite(p.x) && finite(p.y));
        return {
          requestedAngle: requested,
          angle: after.angle,
          asked: { x, y },
          P: { from: pt3(before.P), to: pt3(after.P) },
          Q: { from: pt3(C.antipode(before)), to: pt3(C.antipode(after)) },
          meet: { from: pt3(meetBefore), to: pt3(meetAfter), movedBy: bothFinite ? r3(gap(meetBefore, meetAfter)) : null },
          trailLength: after.trail.length,
          trailMax: C.TRAIL_MAX,
          locusRadius: r3(C.locusRadius(after)),
          status: C.describe(after),
          result: C.result(),
          note:
            "One drag adds one meeting point to the trail; the page drops the oldest beyond 400, and pressing on a point clears the trail first (beginDrag). " +
            NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Ortho Slant state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Ortho Slant position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Ortho Slant position: ${why}`);
  };
  const angle = state.angle;
  if (typeof angle !== "number" || !Number.isFinite(angle)) {
    bad(`"angle" must be a number of degrees, got ${JSON.stringify(angle)}`);
  }
  if ((angle as number) < C.ANGLE_MIN || (angle as number) > C.ANGLE_MAX) {
    bad(`"angle" must be from ${C.ANGLE_MIN} to ${C.ANGLE_MAX} degrees (the page's slider), got ${angle}`);
  }
  const point = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };
  const pA = point("A"), pB = point("B"), pC = point("C"), pP = point("P");
  const circle = C.circumcircle(pA, pB, pC);
  if (!finite(circle.x) || !finite(circle.y) || !finite(circle.r) || circle.r <= 0) {
    bad("A, B and C must not be collinear: the page keeps them on one circle, so a circumcircle must exist");
  }
  const offCircle = (p: Pt): number => Math.abs(Math.hypot(p.x - circle.x, p.y - circle.y) - circle.r);
  const s: OrthoSlantState = { A: pA, B: pB, C: pC, P: pP, circle, angle: angle as number, trail: [] };
  const Q = C.antipode(s);
  const meet = C.meet(s);
  const savedPoint = (key: string): Pt | null => {
    const v = state[key];
    if (v === undefined || v === null) return null;
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${key}" must be a point with finite x and y when present, got ${JSON.stringify(v)}`);
    }
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };
  const savedQ = savedPoint("Q");
  const savedMeet = savedPoint("meet");
  const trail = state.trailPoints;
  if (trail !== undefined && trail !== null) {
    if (typeof trail !== "number" || !Number.isInteger(trail) || trail < 0 || trail > C.TRAIL_MAX) {
      bad(`"trailPoints" must be a whole number from 0 to ${C.TRAIL_MAX}, got ${JSON.stringify(trail)}`);
    }
  }
  return {
    valid: true,
    ...summary(C, s),
    saved: {
      Q: savedQ ? pt3(savedQ) : null,
      meet: savedMeet ? pt3(savedMeet) : null,
      trailPoints: typeof trail === "number" ? trail : null,
    },
    QOffSaved: savedQ ? r3(gap(Q, savedQ)) : null,
    meetOffSaved: savedMeet ? r3(gap(meet, savedMeet)) : null,
    AOffCircle: r6(offCircle(pA)),
    BOffCircle: r6(offCircle(pB)),
    COffCircle: r6(offCircle(pC)),
    POffCircle: r6(offCircle(pP)),
    result: C.result(),
    finished: null,
    note:
      "The page saves angle, A, B, C, P, Q, the meeting point and the number of trail dots, but not the circle or the dots themselves. " +
      "The reader rebuilds the circle as the circumcircle of A, B, C (the page keeps all four points on it), then recomputes Q, the feet, the two lines and the meeting point with the core; the off-circle distances say how far the saved points are from that circle (the page's are 0 to rounding). " +
      "trailPoints is only a count, so the trail cannot be redrawn from a saved position. This is an exploration with no win or loss, so finished is null.",
  };
}
