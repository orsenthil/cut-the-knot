/*
 * run_game_logic actions and saved-position reader for Dale's Concurrency.
 *
 * Six points are built from three non-zero numbers a, b and c, and the
 * three joins 1-2, 3-4 and 5-6 always pass through one point. Every
 * answer below comes from the game's real core (dale/ in the site),
 * copied into src/generated/cores/ at build time. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["dale"].DaleCore;

type ABC = { a: number; b: number; c: number };
type Point = { x: number; y: number };
type DaleState = ABC & { points: Point[] };

function checkABC(v: ABC): ABC {
  for (const k of ["a", "b", "c"] as const) {
    if (v[k] === 0) throw new Error(`"${k}" must be non-zero`);
  }
  return v;
}

function readABC(args: Json): ABC {
  return checkABC({ a: num(args, "a"), b: num(args, "b"), c: num(args, "c") });
}

function readABCOrOpening(args: Json): ABC {
  const C = core();
  return checkABC({
    a: num(args, "a", C.A0),
    b: num(args, "b", C.B0),
    c: num(args, "c", C.C0),
  });
}

/** What the core says about a rebuilt picture: points, meeting point, fractions. */
function summarise(s: DaleState) {
  const C = core();
  const meetingPoint = C.meetPoint(s) as Point | null;
  const bc = s.b * s.c;
  const denominator = s.a + bc;
  const hasMeet = meetingPoint !== null && denominator !== 0;
  const fractions = hasMeet
    ? [s.a / denominator, bc / denominator, bc / denominator]
    : [null, null, null] as (number | null)[];

  const collapsedPairs: string[] = [];
  const pointsOutsidePicture: number[] = [];
  s.points.forEach((p: Point, i: number) => {
    if (!C.eligible(p)) pointsOutsidePicture.push(i + 1);
  });
  for (let k = 0; k < 3; k++) {
    const p = s.points[2 * k], q = s.points[2 * k + 1];
    if (Math.hypot(p.x - q.x, p.y - q.y) <= 1e-12) collapsedPairs.push(`${2 * k + 1}-${2 * k + 2}`);
  }

  const meetOnAllSegments = !meetingPoint
    ? null
    : [0, 1, 2].every((k: number) => {
        if (collapsedPairs.includes(`${2 * k + 1}-${2 * k + 2}`)) {
          return Math.hypot(meetingPoint.x - s.points[2 * k].x, meetingPoint.y - s.points[2 * k].y) <= 1e-9;
        }
        const f = fractions[k];
        return f !== null && f >= -1e-12 && f <= 1 + 1e-12;
      });

  let note: string;
  if (!meetingPoint) {
    note = "Here a + bc = 0, so the three joining lines are parallel and there is no finite meeting point";
  } else if (s.a > 0 && s.b > 0 && s.c > 0) {
    note = "For positive a, b and c both fractions a/(a+bc) and bc/(a+bc) lie between 0 and 1, so the meeting point lies on all three segments, not just on their lines";
  } else {
    note = "The meeting point lies on all three joining lines; with mixed signs the fractions can fall outside 0 to 1, so it need not lie on the segments themselves";
  }
  if (collapsedPairs.length > 0) note += `; pair(s) ${collapsedPairs.join(", ")} have coincident dots, at the meeting point`;

  return {
    a: s.a,
    b: s.b,
    c: s.c,
    points: s.points.map((p: Point, i: number) => ({ n: i + 1, x: p.x, y: p.y })),
    meetingPoint,
    denominator,
    fractionsAlongJoins: {
      from1To2: fractions[0],
      from3To4: fractions[1],
      from5To6: fractions[2],
    },
    meetOnAllSegments,
    collapsedPairs,
    pointsOutsidePicture,
    note: `${note}.`,
  };
}

function savedPointsMatchCore(state: Json, rebuilt: Point[]): boolean | null {
  if (state.points === undefined) return null;
  if (!Array.isArray(state.points) || state.points.length !== 6) {
    throw new Error('saved "points" must be an array of six {x, y} points');
  }
  const close = (u: number, v: number) =>
    Number.isFinite(u) && Math.abs(u - v) <= 1e-9 * Math.max(1, Math.abs(u), Math.abs(v));
  return state.points.every((raw: unknown, i: number) => {
    const p = raw as Json;
    return close(Number(p?.x), rebuilt[i].x) && close(Number(p?.y), rebuilt[i].y);
  });
}

export function actions(): GameActions {
  return {
    points_and_meet: {
      describe:
        "Build the six points (a, 1/b), (1/a, b), (bc, b), (1/(bc), 1/b), (1/a, c/a) and (a, a/c) from non-zero a, b and c, and find where the joins 1-2, 3-4 and 5-6 meet. The meeting point is Q = ((abc+1)/(a+bc), (ab+c)/(a+bc)); the result gives the fraction of the way along each join to Q and says whether Q lies on the segments or only on their lines.",
      args: '{ "a": 1.8, "b": 1.8, "c": 2 }',
      run: (args) => summarise(core().start(readABC(args))),
    },
    drag_point: {
      describe:
        "Drag one dot of the Dale picture to a new maths point and rebuild all six points from the new a, b and c, exactly as the page drag does. `dot` is 1 to 6, the target must satisfy 0 < x <= 4.5 and 0 < y <= 2.7, and the starting a, b and c default to the opening 1.8, 1.8 and 2.",
      args: '{ "dot": 6, "x": 2.4, "y": 1.2 }',
      run: (args) => {
        const C = core();
        const dot = num(args, "dot");
        if (!Number.isInteger(dot) || dot < 1 || dot > 6) {
          throw new Error(`argument "dot" must be a whole number from 1 to 6, got ${JSON.stringify(args.dot)}`);
        }
        const to = { x: num(args, "x"), y: num(args, "y") };
        if (!C.eligible(to)) {
          throw new Error(`target (${to.x}, ${to.y}) is outside the picture: need 0 < x <= ${C.X_MAX} and 0 < y <= ${C.Y_MAX}`);
        }
        const before = readABCOrOpening(args);
        const start = C.start(before) as DaleState;
        const next = C.dragPoint(start, dot - 1, to) as DaleState | null;
        if (!next) throw new Error(`dragging dot ${dot} to (${to.x}, ${to.y}) is not allowed: it would force a zero or infinite a, b or c`);
        const changed = (["a", "b", "c"] as const).filter((k) => Math.abs(next[k] - before[k]) > 1e-12);
        return { dot, to, before, changed, ...summarise(next) };
      },
    },
  };
}

/** What the core says about the picture as the page saved it ({a, b, c, points}). */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Dale state version ${stateVersion}`);
  const s = core().start(readABC(state)) as DaleState;
  return {
    ...summarise(s),
    savedPointsMatchCore: savedPointsMatchCore(state, s.points),
  };
}
