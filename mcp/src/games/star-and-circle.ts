/*
 * Actions and saved-position reader for Star And Circle (five circles round
 * the tip triangles of a five-pointed star). All geometry comes from the
 * page's core (copied into src/generated at build time). The reader rebuilds
 * the picture from the five saved tips; the saved corners, circles, new points
 * and verdicts are not believed. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type S = { points: P[]; explored: boolean };
type Circle = { c: P; r: number };
type Six = { kind: "circle" | "line" | "point" | "undetermined"; count: number; circle: Circle | null;
  line: P[] | null; point: P | null; residual: number | null };
type G = { inner: (P | null)[]; circles: (Circle | null)[]; others: (P | null)[]; touching: boolean[];
  problems: string[]; six: Six; common: boolean };
type Core = {
  N: number; WIDTH: number; HEIGHT: number; MARGIN: number;
  initialPoints(): P[]; start(): S; movePoint(s: S, i: number, p: P): S | null;
  intersect(a: P, b: P, c: P, d: P): P | null; circumcircle(a: P, b: P, c: P): Circle | null;
  geometry(s: S): G; onBoard(p: P): boolean; describe(s: S, showSix?: boolean): string;
};
const core = (): Core =>
  (cores as unknown as Record<string, { StarAndCircleCore: Core }>)["star-and-circle"].StarAndCircleCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: P | null) => (p ? { x: r6(p.x), y: r6(p.y) } : null);
const circ = (c: Circle | null) => (c ? { center: pt(c.c), radius: r6(c.r) } : null);
const mod = (i: number): number => ((i % 5) + 5) % 5;
const same = (p: P, q: P): boolean => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6;

/** A tip where the page can put one: finite numbers inside the board's margin. */
function tip(c: Core, v: unknown, label: string): P {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" || !Number.isFinite(v.x) || !Number.isFinite(v.y))
    throw new Error(`${label} needs finite numbers x and y`);
  const m = c.MARGIN;
  if (v.x < m || v.x > c.WIDTH - m || v.y < m || v.y > c.HEIGHT - m)
    throw new Error(`${label} is outside the area a tip can reach (x ${m}..${c.WIDTH - m}, y ${m}..${c.HEIGHT - m})`);
  return { x: v.x, y: v.y };
}
function tips(c: Core, v: unknown, label: string): P[] {
  if (!Array.isArray(v) || v.length !== c.N) throw new Error(`${label} must be five points`);
  // Array.from visits holes too, so a sparse array is refused.
  return Array.from({ length: c.N }, (_, i) => tip(c, v[i], `${label}[${i}]`));
}
const readTips = (c: Core, args: Json): P[] =>
  args.points === undefined ? c.initialPoints() : tips(c, args.points, "points");

function tipNumber(args: Json, key: string): number {
  const n = num(args, key);
  if (!Number.isInteger(n) || n < 1 || n > 5) throw new Error(`"${key}" must be a tip number 1..5`);
  return n - 1;
}

/** Everything about one placing of the tips. Lists run in tip order 1..5. */
function picture(c: Core, points: P[]) {
  const g = c.geometry({ points, explored: false });
  const six = g.six;
  const scale = six.circle ? Math.max(1, six.circle.r) : 1;
  // the same test the core's status line uses for a figure too close to collapse
  const unreliable = (six.kind === "circle" || six.kind === "line") && (six.residual as number) > 1e-6 * scale;
  return {
    tips: points.map(pt),
    pentagonCorners: g.inner.map(pt),
    tipCircles: g.circles.map(circ),
    newPoints: g.others.map(pt),
    newPointsFound: g.others.filter(Boolean).length,
    newPointsOffTheBoard: g.others.filter((p) => p && !c.onBoard(p)).length,
    neighbourCirclesAllButTouch: g.touching.some(Boolean),
    sixth: {
      kind: six.kind, circle: circ(six.circle), line: six.line ? six.line.map(pt) : null, point: pt(six.point),
      largestMiss: six.residual, measuredReliably: six.kind === "undetermined" ? null : !unreliable,
    },
    whyIncomplete: six.kind === "undetermined" ? g.problems : [],
    ordinaryStar: g.common,
  };
}

export function actions(): GameActions {
  const c = core();
  return {
    five_points: {
      describe: "Build the picture for five star tips: pentagon corners, the circle round each tip triangle, the second point where neighbouring circles cross (newPoints[i] belongs to the circles of tips i+1 and i+2, counting i from 0 and wrapping), and what those five points make: a circle, a straight line, a single point, or undetermined when the figure has collapsed. points is five {x,y} in board units (x 10..470, y 10..430, y downward); leave it out for the opening star.",
      args: '{ "points": [{"x":430,"y":220},{"x":285,"y":359},{"x":122,"y":306},{"x":122,"y":134},{"x":285,"y":81}] }',
      run: (args) => {
        const points = readTips(c, args);
        return { ...picture(c, points), status: c.describe({ points, explored: false }) };
      },
    },
    move_tip: {
      describe: "Move one tip (1..5) to a place, as dragging does (the page keeps tips on the board), and report the new picture. Optional points gives the star to start from; otherwise the opening star.",
      args: '{ "tip": 1, "to": {"x":460,"y":200} }',
      run: (args) => {
        const i = tipNumber(args, "tip"), to = args.to;
        if (!isPlain(to)) throw new Error('"to" must be {x,y}');
        const before: S = { points: readTips(c, args), explored: false };
        const next = c.movePoint(before, i, { x: num(to, "x"), y: num(to, "y") });
        if (!next) throw new Error("that is not a move");
        return { tip: i + 1, landedAt: pt(next.points[i]), changed: next.explored, ...picture(c, next.points), status: c.describe(next) };
      },
    },
    four_lines: {
      describe: "Show why a new point is a Miquel point: tip triangle `tip` (1..5) and the next one use only four of the star's five lines. Leave the fifth line out, build the four triangles those four lines make, and report how far the shared new point is from each of their circles. Optional points as in five_points.",
      args: '{ "tip": 1 }',
      run: (args) => {
        const i = tipNumber(args, "tip"), points = readTips(c, args);
        const g = c.geometry({ points, explored: false }), x = g.others[i];
        // line k joins tips k-1 and k+1; tip triangle k lies on lines k-1, k, k+1
        const lines = [i - 1, i, i + 1, i + 2].map(mod);
        const joins = (k: number): number[] => [mod(k - 1) + 1, mod(k + 1) + 1];
        const L = (k: number): [P, P] => [points[mod(k - 1)], points[mod(k + 1)]];
        const triangles = lines.map((skip) => {
          const [a, b, d] = lines.filter((k) => k !== skip).map(L);
          const v = [c.intersect(...a, ...b), c.intersect(...b, ...d), c.intersect(...d, ...a)];
          const o = v[0] && v[1] && v[2] ? c.circumcircle(v[0], v[1], v[2]) : null;
          return {
            linesUsed: lines.filter((k) => k !== skip).map(joins), corners: v.map(pt), circle: circ(o),
            newPointMissesCircleBy: o && x ? Math.abs(Math.hypot(x.x - o.c.x, x.y - o.c.y) - o.r) : null,
          };
        });
        return {
          neighbouringTips: [i + 1, mod(i + 1) + 1], newPoint: pt(x),
          fourLinesEachByTheTwoTipsItJoins: lines.map(joins), lineLeftOut: joins(mod(i + 3)), triangles,
          note: x
            ? "Two of these four triangles are the neighbouring tip triangles. In general position (no two lines parallel, no three through one point) all four circles pass through one point, the Miquel point of the four lines, and it is this new point. Leaving out each line in turn gives the five new points. That they then share a circle is the five-line theorem (Clifford's chain), quoted here as known and not proved by this computation."
            : "This new point does not exist for these tips, because the figure has collapsed here; move a tip.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Star And Circle state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Star And Circle position must be an object");
  const c = core();
  const points = tips(c, state.points, "points");
  const { explored, sixShown } = state;
  if (typeof explored !== "boolean") throw new Error("saved explored must be a boolean");
  if (typeof sixShown !== "boolean") throw new Error("saved sixShown must be a boolean");
  const opening = c.initialPoints();
  const movedTips = points.flatMap((p, i) => (same(p, opening[i]) ? [] : [i + 1]));
  if (!explored && movedTips.length) throw new Error("saved tips have moved but explored is false");
  const s: S = { points, explored };
  return {
    stateVersion, explored, sixthCircleShown: sixShown, openingPicture: movedTips.length === 0,
    tipsAwayFromOpening: movedTips, ...picture(c, points),
    note: c.describe(s, sixShown) +
      (sixShown ? "" : " The player has hidden the sixth circle, so let them guess before describing it.") +
      " This is a picture to explore, with no win or loss. When all five new points exist they lie on one circle, which in special positions opens into a straight line or shrinks to one point (Miquel's five circles theorem); a collapsed figure has nothing to test.",
  };
}
