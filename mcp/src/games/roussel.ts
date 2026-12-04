/*
 * run_game_logic actions and saved-position reader for Roussel's Theorem.
 *
 * The real core is roussel/roussel-core.js (global RousselCore), copied into
 * src/generated/cores/ at build time. (The page also loads assets/geom.js, but
 * only to draw: the core does not use it.) The angles of triangle ABC are
 * trisected, neighbouring trisectors meet in Morley's triangle A'B'C', the six
 * trisectors are carried on to the circumcircle, and the chords A1B2, B1C2 and
 * C1A2 make a second equilateral triangle A0B0C0 whose sides are parallel to
 * Morley's. Every point comes from the core; this file only measures them.
 * See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Corner = "A" | "B" | "C";
type State = { A: Pt; B: Pt; C: Pt; names: boolean };
type Picture = {
  v: Pt[]; angles: number[]; center: Pt; radius: number;
  morleys: Pt[]; edges: Pt[][]; outer: Pt[]; points: Record<string, Pt>;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; CORNERS: Corner[];
  distance(p: Pt, q: Pt): number;
  nearestPoint(p: Pt, a: Pt, b: Pt): Pt;
  start(): State;
  withPoint(s: State, name: string, p: Pt): State;
  shift(s: State, dx: number, dy: number): State;
  derive(s: State): Picture | null;
  sides(t: Pt[]): number[];
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORE_GLOBALS line is in. */
const core = (): Core =>
  (cores as unknown as Record<string, { RousselCore: Core }>)["roussel"].RousselCore;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const deg = (rad: number): number => rad * 180 / Math.PI;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const sub = (p: Pt, q: Pt): Pt => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (u: Pt, w: Pt): number => u.x * w.y - u.y * w.x;
/** The ordinary angle at o between p and q, in degrees. */
function angleAt(o: Pt, p: Pt, q: Pt): number {
  const u = sub(p, o), w = sub(q, o);
  return deg(Math.abs(Math.atan2(cross(u, w), u.x * w.x + u.y * w.y)));
}
/** The sine of the angle between lines ab and cd: 0 when they are parallel. */
const lineSine = (a: Pt, b: Pt, c: Pt, d: Pt): number =>
  Math.abs(cross(sub(b, a), sub(d, c))) / Math.hypot(b.x - a.x, b.y - a.y) / Math.hypot(d.x - c.x, d.y - c.y);
/** Where lines ab and cd cross. */
function meet(a: Pt, b: Pt, c: Pt, d: Pt): Pt {
  const u = sub(b, a), w = sub(d, c);
  const t = cross(sub(c, a), w) / cross(u, w);
  return { x: a.x + t * u.x, y: a.y + t * u.y };
}

/* ------------------------------------------------------------- arguments */

function numberValue(v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(v) ?? "nothing"}`);
  }
  return v;
}

/** A point as { x, y } or [x, y], with finite numbers. */
function pointValue(v: unknown, label: string): Pt {
  if (Array.isArray(v) && v.length === 2) {
    return { x: numberValue(v[0], `${label}[0]`), y: numberValue(v[1], `${label}[1]`) };
  }
  if (isPlain(v)) return { x: numberValue(v.x, `${label}.x`), y: numberValue(v.y, `${label}.y`) };
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v) ?? "nothing"}`);
}

/** A corner the page could hold: inside the margin of its 600 by 440 board. */
function cornerValue(C: Core, v: unknown, label: string): Pt {
  const p = pointValue(v, label);
  const slack = 1e-6;
  if (p.x < C.MARGIN - slack || p.x > C.WIDTH - C.MARGIN + slack ||
      p.y < C.MARGIN - slack || p.y > C.HEIGHT - C.MARGIN + slack) {
    throw new Error(`${label} must be on the board: x from ${C.MARGIN} to ${C.WIDTH - C.MARGIN}, ` +
      `y from ${C.MARGIN} to ${C.HEIGHT - C.MARGIN}, got (${p.x}, ${p.y})`);
  }
  return p;
}

function plainArgs(args: unknown): Json {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  return args;
}

/** The opening triangle, with any corner given in the arguments moved there. */
function stateArgs(C: Core, args: Json): State {
  const s = C.start();
  for (const n of C.CORNERS) {
    if (args[n] !== undefined) s[n] = cornerValue(C, args[n], `argument "${n}"`);
  }
  return s;
}

const RADIUS = 150;

/** A triangle with angles a, b and 180 - a - b degrees on a circle of radius 150. */
function fromAngles(C: Core, a: number, b: number): State {
  const c = 180 - a - b;
  if (!(a >= 1 && b >= 1 && c >= 1)) {
    throw new Error(`each angle of the triangle must be at least 1 degree, got A ${a}, B ${b}, C ${c}`);
  }
  // The arc facing a corner is twice that corner's angle, seen from the centre.
  const on = (turn: number): Pt => ({
    x: C.WIDTH / 2 + RADIUS * Math.cos((turn - 90) * Math.PI / 180),
    y: C.HEIGHT / 2 + RADIUS * Math.sin((turn - 90) * Math.PI / 180),
  });
  return { A: on(0), B: on(2 * c), C: on(2 * c + 2 * a), names: false };
}

/* --------------------------------------------------------------- reading */

const NO_PICTURE =
  "The three corners are almost in one line (or nearly on top of each other), so the applet's intersections do not exist and the page draws only the triangle. Pull one corner away.";

const NAMES_NOTE =
  "A', B', C' are Morley's points (A' is the one next to side BC). A1 is where line AC' reaches the circle, A2 line AB', B1 line BA', B2 line BC', C1 line CB', C2 line CA'. The chords A1B2, B1C2 and C1A2 cross at A0, B0 and C0.";

const SHORTCUT_NOTE =
  "The core copies a shortcut of the applet: when a Morley point is within the square root of 0.1 board units of the circle's centre (as at angles 72, 54, 54), the foot of the perpendicular from the centre is taken to be the centre itself. That can move a chord end by less than 0.64 board units, and just off that shape the measured sides and angles are then slightly inexact.";

/** Which Morley points trigger the applet's shortcut, and how far it moves chord ends. */
function shortcut(C: Core, g: Picture) {
  const names = ["A'", "B'", "C'"];
  const usedFor: string[] = [];
  let largest = 0;
  g.morleys.forEach((m, i) => {
    const near = (m.x - g.center.x) ** 2 + (m.y - g.center.y) ** 2 < 0.1;
    if (!near) return;
    usedFor.push(names[i]);
    [(i + 2) % 3, (i + 1) % 3].forEach((k, side) => {
      const v = g.v[k];
      const u = sub(v, m);
      const t = ((g.center.x - m.x) * u.x + (g.center.y - m.y) * u.y) / (u.x * u.x + u.y * u.y);
      const exact = { x: 2 * (m.x + t * u.x) - v.x, y: 2 * (m.y + t * u.y) - v.y };
      largest = Math.max(largest, C.distance(exact, g.edges[i][side]));
    });
  });
  return { usedFor, largestChordEndShift: r6(largest) };
}

/** Both triangles, measured, against the formulas in the page's maths section. */
function sizes(C: Core, g: Picture) {
  const p = g.points;
  const small = C.sides([p["A'"], p["B'"], p["C'"]]);
  const big = C.sides([p.A0, p.B0, p.C0]);
  const spread = (s: number[]): number => Math.max(...s) - Math.min(...s);
  const [a, b, c] = g.angles;
  const smallFormula = 8 * g.radius * Math.sin(a / 3) * Math.sin(b / 3) * Math.sin(c / 3);
  const bigFormula = 2 / Math.sqrt(3) * g.radius *
    g.angles.reduce((t, x) => t + Math.cos((2 * Math.PI - 2 * x) / 3), 0);
  const tol = 1e-7 * g.radius;
  const ratio = big[0] / small[0];
  return {
    morley: {
      sides: { "B'C'": r6(small[0]), "C'A'": r6(small[1]), "A'B'": r6(small[2]) },
      equilateral: spread(small) <= tol,
      formulaSide: r6(smallFormula),
      matchesFormula: small.every((s) => Math.abs(s - smallFormula) <= tol),
    },
    roussel: {
      sides: { B0C0: r6(big[0]), C0A0: r6(big[1]), A0B0: r6(big[2]) },
      equilateral: spread(big) <= tol,
      formulaSide: r6(bigFormula),
      matchesFormula: big.every((s) => Math.abs(s - bigFormula) <= tol),
    },
    enlargement: r6(ratio),
    equilateralEnlargement: r6(2 * Math.cos(Math.PI / 9)),
  };
}

/** The three chords against the sides of Morley's triangle they run along. */
function parallels(g: Picture) {
  const p = g.points;
  return [["C1", "A2", "A'", "C'"], ["A1", "B2", "A'", "B'"], ["B1", "C2", "B'", "C'"]].map(([a, b, c, d]) => {
    const s = lineSine(p[a], p[b], p[c], p[d]);
    return { chord: a + b, morleySide: c + d, parallel: s < 1e-7 };
  });
}

/** Everything the actions and position() say about one triangle. */
function reading(C: Core, s: State) {
  const corners = { A: pt(s.A), B: pt(s.B), C: pt(s.C) };
  const g = C.derive(s);
  if (!g) return { corners, drawn: false as const, message: NO_PICTURE };
  const onBoard = (p: Pt): boolean => p.x >= 0 && p.y >= 0 && p.x <= C.WIDTH && p.y <= C.HEIGHT;
  return {
    corners,
    drawn: true as const,
    anglesDeg: { A: r6(deg(g.angles[0])), B: r6(deg(g.angles[1])), C: r6(deg(g.angles[2])) },
    circle: { center: pt(g.center), radius: r6(g.radius) },
    points: Object.fromEntries(Object.entries(g.points).map(([n, p]) => [n, pt(p)])),
    ...sizes(C, g),
    chords: parallels(g),
    outsideThePicture: ["A0", "B0", "C0", "A1", "A2", "B1", "B2", "C1", "C2"].filter((n) => !onBoard(g.points[n])),
    appletShortcut: shortcut(C, g),
  };
}

/** The angles the page's proof of "parallel" uses, once for each corner. */
function proof(g: Picture) {
  const p: Record<string, Pt> = { A: g.v[0], B: g.v[1], C: g.v[2], ...g.points };
  const [a, b, c] = g.angles.map(deg);
  const turns: [Corner, string, string, number, string, string, string, number][] = [
    ["B", "A'", "C'", c, "B1", "C1", "A2", a + b],
    ["C", "B'", "A'", a, "C1", "A1", "B2", b + c],
    ["A", "C'", "B'", b, "A1", "B1", "C2", c + a],
  ];
  const near = (x: number, y: number): boolean => Math.abs(x - y) < 1e-5;
  return turns.map(([vertex, first, second, third, v1, w1, u2, others]) => {
    const inMorley = angleAt(p[first], p[vertex], p[second]);
    const crossing = meet(p[vertex], p[v1], p[w1], p[u2]);
    const atCrossing = angleAt(crossing, p[vertex], p[w1]);
    const onOne = angleAt(p[u2], p[vertex], p[w1]);
    const onTwo = angleAt(p[w1], p[u2], p[v1]);
    const expected = third / 3 + 60;
    return {
      line: vertex + v1,
      chord: w1 + u2,
      morleySide: first + second,
      expectedDeg: r6(expected),
      angleInMorleyPicture: { name: vertex + first + second, deg: r6(inMorley) },
      angleAtCrossing: { name: vertex + "P" + w1, P: pt(crossing), deg: r6(atCrossing) },
      inscribed: [
        { arc: vertex + w1, deg: r6(onOne), expectedDeg: r6(2 * third / 3), measuredFromCentreDeg: r6(angleAt(g.center, p[vertex], p[w1])) },
        { arc: u2 + v1, deg: r6(onTwo), expectedDeg: r6(others / 3), measuredFromCentreDeg: r6(angleAt(g.center, p[u2], p[v1])) },
      ],
      holds: near(inMorley, expected) && near(atCrossing, expected) &&
        near(onOne, 2 * third / 3) && near(onTwo, others / 3) && near(onOne + onTwo, expected),
    };
  });
}

const DEFAULT_SHAPES: [number, number][] = [[60, 60], [90, 45], [72, 54], [120, 30], [150, 15], [170, 5]];

export function actions(): GameActions {
  return {
    measure_triangle: {
      describe:
        "Build the whole picture with the real core for corners A, B, C on the 600 by 440 board (any left out stays where the page opens): the angles, the circle, Morley's points, the six circle points, A0B0C0, both triangles' sides against the formulas, and which chords are parallel to which Morley sides.",
      args: '{"A":[150,60],"B":[520,330],"C":[80,350]}',
      run: (args) => {
        const C = core();
        return { ...reading(C, stateArgs(C, plainArgs(args))), note: `${NAMES_NOTE} ${SHORTCUT_NOTE}` };
      },
    },

    parallel_proof: {
      describe:
        "Measure the angles in the page's argument that each chord is parallel to a side of Morley's triangle (for line BB1: angle BA'C' and angle BPC1 both equal C/3 + 60 degrees), once for each corner, on the triangle with corners A, B, C.",
      args: '{"A":[150,60],"B":[520,330],"C":[80,350]}',
      run: (args) => {
        const C = core();
        const s = stateArgs(C, plainArgs(args));
        const g = C.derive(s);
        if (!g) return { drawn: false, message: NO_PICTURE };
        return {
          drawn: true,
          anglesDeg: { A: r6(deg(g.angles[0])), B: r6(deg(g.angles[1])), C: r6(deg(g.angles[2])) },
          corners: proof(g),
          chords: parallels(g),
          note:
            `${NAMES_NOTE} P is where the named line crosses the named chord. The inscribed angles are half the arcs' angles at the centre; the cut-the-knot page calls them the arcs' "angular measures". measuredFromCentreDeg is the ordinary angle at the centre (at most 180), so for an arc over 180 degrees it is 360 minus twice the inscribed angle. ${SHORTCUT_NOTE}`,
        };
      },
    },

    compare_sizes: {
      describe:
        "For each [A, B] pair of angles in degrees (C is the rest; each at least 1), build that triangle on a circle of radius 150 with the real core and compare the sides of Morley's triangle and of Roussel's triangle. The equilateral triangle gives an enlargement of 2 cos 20 degrees, about 1.88.",
      args: '{"shapes":[[60,60],[90,45],[150,15]]}',
      run: (args) => {
        const C = core();
        const given = plainArgs(args).shapes;
        let shapes: [number, number][] = DEFAULT_SHAPES;
        if (given !== undefined) {
          if (!Array.isArray(given) || given.length < 1 || given.length > 30) {
            throw new Error('argument "shapes" must be an array of 1 to 30 [A, B] pairs of angles');
          }
          shapes = given.map((v, i): [number, number] => {
            if (!Array.isArray(v) || v.length !== 2) throw new Error(`shapes[${i}] must be a pair [A, B]`);
            return [numberValue(v[0], `shapes[${i}][0]`), numberValue(v[1], `shapes[${i}][1]`)];
          });
        }
        const least = 2 * Math.cos(Math.PI / 9);
        return {
          circleRadius: RADIUS,
          rows: shapes.map(([a, b]) => {
            const anglesDeg = { A: r6(a), B: r6(b), C: r6(180 - a - b) };
            const g = C.derive(fromAngles(C, a, b));
            if (!g) return { anglesDeg, drawn: false as const, message: NO_PICTURE };
            const m = sizes(C, g);
            const used = shortcut(C, g);
            return {
              anglesDeg, drawn: true as const,
              morleySide: m.morley.formulaSide,
              rousselSide: m.roussel.formulaSide,
              bothEquilateralAsMeasured: m.morley.equilateral && m.roussel.equilateral,
              enlargement: m.enlargement,
              atLeastTheEquilateralOne: m.enlargement >= r6(least) - 1e-6,
              appletShortcutUsedFor: used.usedFor,
            };
          }),
          equilateralEnlargement: r6(least),
          note:
            "With R the circle's radius, Morley's side is 8R sin(A/3) sin(B/3) sin(C/3) and Roussel's is (2R/sqrt 3)[cos(120 - 2A/3) + cos(120 - 2B/3) + cos(120 - 2C/3)] degrees. Roussel's triangle is Morley's enlarged without turning. That no shape gives a smaller enlargement than the equilateral one was found by testing thousands of triangles; it is not proved here.",
        };
      },
    },

    drag_corner: {
      describe:
        "Drag one corner (name A, B or C) of a triangle to a point, as the page does (the corner is held on the board), and measure the picture before and after. Other corners can be given as A, B, C.",
      args: '{"name":"A","to":[300,40]}',
      run: (args) => {
        const C = core();
        const a = plainArgs(args);
        const name = a.name;
        if (typeof name !== "string" || !(C.CORNERS as string[]).includes(name)) {
          throw new Error(`argument "name" must be "A", "B" or "C", got ${JSON.stringify(name) ?? "nothing"}`);
        }
        const s = stateArgs(C, a);
        const next = C.withPoint(s, name, pointValue(a.to, 'argument "to"'));
        return {
          dragged: name,
          placedAt: pt(next[name as Corner]),
          before: reading(C, s),
          after: reading(C, next),
          note: `${NAMES_NOTE} ${SHORTCUT_NOTE}`,
        };
      },
    },

    slide_triangle: {
      describe:
        "Slide the whole triangle by (dx, dy) board units, as dragging its inside does: it stops at the board's edge without changing shape. Corners can be given as A, B, C.",
      args: '{"dx":40,"dy":-20}',
      run: (args) => {
        const C = core();
        const a = plainArgs(args);
        const s = stateArgs(C, a);
        const next = C.shift(s, numberValue(a.dx, 'argument "dx"'), numberValue(a.dy, 'argument "dy"'));
        return {
          moved: { dx: r6(next.A.x - s.A.x), dy: r6(next.A.y - s.A.y) },
          before: reading(C, s),
          after: reading(C, next),
        };
      },
    },
  };
}

/** Rebuild the triangle Track.state saved and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Roussel's Theorem state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("a Roussel's Theorem state must be an object");
  const C = core();
  if (typeof state.names !== "boolean") throw new Error('"names" must be true or false');
  const s: State = {
    A: cornerValue(C, state.A, "corner A"),
    B: cornerValue(C, state.B, "corner B"),
    C: cornerValue(C, state.C, "corner C"),
    names: state.names,
  };
  return {
    stateVersion,
    showNames: s.names,
    ...reading(C, s),
    note:
      `This is a demonstration with no win or loss. Coordinates are board units on the ${C.WIDTH} by ${C.HEIGHT} picture, y downwards. ${NAMES_NOTE} ${SHORTCUT_NOTE}`,
  };
}
