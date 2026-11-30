/*
 * run_game_logic actions and saved-position reader for Reflection.
 *
 * The real core is reflection/reflection-core.js, copied into
 * src/generated/cores/ at build time. It is the applet's drawing model: a list
 * of mirror lines, a list of polygons, and one picture per reflection in the
 * list. Its reflectPoint is the same point as the applet's
 * ReflectPointInLine(P, line) = Rotate(b, P, 2*ComputeAngle(b,P,a),
 * FindOrientation(b,P,a)), written here as 2*foot - P; the porting logic test
 * compares the two over an integer grid. Every number returned below is
 * measured by that core, never copied from the page's prose.
 *
 * The cut-the-knot page is right that a mirror is the perpendicular bisector
 * of PP' and that S_L^2 = I, but its "S_L S_M = -S_M S_L" is false in general:
 * two mirrors at angles alpha and beta give rotations by +-2(alpha-beta), so
 * the identity holds only at 45 degrees modulo 90. The applet also keeps two
 * harmless leftovers -- its about-box says "Shapes of Constant Width" (from a
 * sibling applet) and Reset with one mirror reruns the opening Clear() -- and
 * this port adds a presentation the applet had no room for (an SVG board,
 * theme colours, keyboard-draggable dots, a seeded stand-in for Math.random
 * and a Reset button for the opening picture). See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Axis = { a: Pt; b: Pt };
type Shape = { vertices: Pt[]; color: number[] };
type State = {
  axes: Axis[]; shapes: Shape[]; axisCount: number; vertexCount: number;
  showHandles: boolean; seed: number; originSeed: number;
  moves: number; explored: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; BAND: number;
  AXIS_MIN: number; AXIS_MAX: number; AXIS_DEFAULT: number;
  VERTEX_MIN: number; VERTEX_MAX: number; VERTEX_DEFAULT: number;
  POLY_CENTER: Pt; POLY_RADIUS: number; DEFAULT_SEED: number;
  reflectPoint(p: Pt, axis: Axis): Pt;
  start(options?: Json): State;
  images(state: State): Shape[][];
  legalMoves(state: State): unknown[];
  result(state: State): string | null;
};

const core = (): Core => cores["reflection"].ReflectionCore as unknown as Core;

/* The core keeps full precision; only what is printed is rounded. */
const r6 = (v: number): number => {
  if (!Number.isFinite(v)) return NaN;
  const x = Math.round(v * 1e6) / 1e6;
  return x === 0 ? 0 : x;
};
const sig = (v: number): string | null => Number.isFinite(v) ? String(Number(v.toExponential(3))) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const axisView = (axis: Axis | null | undefined): { a: Pt | null; b: Pt | null } | null =>
  axis ? { a: pt(axis.a), b: pt(axis.b) } : null;
const shapeView = (shape: Shape | null | undefined): { vertices: (Pt | null)[]; color: number[] } | null =>
  shape ? { vertices: shape.vertices.map(pt), color: shape.color.map(r6) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: number, b: number, tol = 1e-8): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < tol;
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const dot = (p: Pt, q: Pt): number => p.x * q.x + p.y * q.y;
const signedArea = (vertices: Pt[]): number =>
  vertices.reduce((sum, p, i) => {
    const q = vertices[(i + 1) % vertices.length];
    return sum + p.x * q.y - q.x * p.y;
  }, 0) / 2;

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function pointArg(args: Json, key: string, fallback?: Pt): Pt | null {
  const v = args[key];
  if (v === undefined || v === null) return fallback ? { ...fallback } : null;
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function requirePoint(args: Json, key: string, fallback?: Pt): Pt {
  const p = pointArg(args, key, fallback);
  if (!p) throw new Error(`missing required argument "${key}"`);
  return p;
}

function axisArg(args: Json, key: string): Axis | null {
  const v = args[key];
  if (v === undefined || v === null) return null;
  if (!isPlain(v)) throw new Error(`argument "${key}" must be an axis object { a, b }`);
  const a = requirePoint(v, "a");
  const b = requirePoint(v, "b");
  return { a, b };
}

function requireAxis(args: Json, key: string): Axis {
  const axis = axisArg(args, key);
  if (!axis) throw new Error(`missing required argument "${key}"`);
  if ((axis.b.x - axis.a.x) ** 2 + (axis.b.y - axis.a.y) ** 2 === 0) {
    throw new Error(`argument "${key}" needs two distinct endpoints`);
  }
  return axis;
}

/** One unit direction and its left-hand normal, the applet's two drag modes. */
function frame(angleDeg: number): { d: Pt; n: Pt } {
  if (!Number.isFinite(angleDeg) || Math.abs(angleDeg) > 1e6) {
    throw new Error("angle must be a finite number of degrees");
  }
  const rad = angleDeg * Math.PI / 180;
  const d = { x: Math.cos(rad), y: Math.sin(rad) };
  return { d, n: { x: -d.y, y: d.x } };
}

/** A line through a point with a unit direction, as the core's two endpoints. */
function unitLine(origin: Pt, d: Pt): Axis {
  return { a: { ...origin }, b: { x: origin.x + d.x, y: origin.y + d.y } };
}

const MIRROR_NOTE =
  "The core's reflectPoint is 2*foot - P, where foot is the perpendicular projection of P onto the line; that equals the applet's double-angle rotation. A point on the line stays fixed, PP' is perpendicular to the line and bisected by it, and reflecting twice gives back P, so S_L^2 = I.";
const PAIR_NOTE =
  "Two reflections in parallel lines translate by twice the gap along the normal to the lines; two in lines crossing at O rotate about O through twice the angle between them. Changing the order reverses the translation or the rotation. All the vectors and residuals here are measured by the core's own reflectPoint.";
const PRODUCT_NOTE =
  "The cut-the-knot page's S_L S_M = -S_M S_L is false in general. Two orders of reflection through lines at angles alpha and beta give rotations through 2(beta-alpha) and 2(alpha-beta); negating one makes them agree only when 4(alpha-beta) is an odd multiple of pi, i.e. the lines meet at 45 degrees modulo 90. A 30-degree pair is a direct counterexample, and the core reproduces the corrected condition on the full 24-by-24 sweep used by the logic test.";
const DRAW_NOTE =
  "The applet walks the axes in order, reflecting every polygon in each one, so stage k is the image after k mirrors and the last stage is what is drawn. An even number of mirrors preserves orientation and an odd number flips it, while all edge lengths and corner angles are kept. The port keeps the applet's 1-20 mirror and 3-20 vertex spinner clamps, its seeded opening positions, its one-axis Reset Clear() quirk and the disabled Remove on an empty board; it does not keep the sibling applet's about-box title 'Shapes of Constant Width'. Its SVG board, theme colours, keyboard-draggable dots, seeded random and Reset button are presentation additions. There is no win or loss: the picture counts as explored after the first change.";
const SAVED_NOTE =
  "Track.state saves the axis endpoints in board units, the polygons' vertices and colours, the two option values and the drag-controls flag -- not the seed, move counter or explored flag. The core rebuilds the opening with those options, replaces its axes and shapes with the saved ones, then re-measures every mirror line, the reflection of the board centre, the stage-by-stage images, edge lengths, signed area and legal moves.";

export function actions(): GameActions {
  return {
    reflect_point: {
      describe:
        "Reflect a point P in the line through two endpoints with the core's own reflectPoint, then check the mirror geometry: the image is 2M-P where M is the foot on the line, PP' is perpendicular to the line, a point on the line is fixed, and reflecting the image again returns P (S_L^2 = I). Pass 'point' as [x,y] or {x,y} and 'axis' as {a,b}; a missing or degenerate axis is rejected.",
      args: '{"point":[203,47],"axis":{"a":[51,9],"b":[317,251]}}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const p = requirePoint(args, "point");
        const axis = requireAxis(args, "axis");
        const image = C.reflectPoint(p, axis);
        const back = C.reflectPoint(image, axis);
        const foot = { x: (p.x + image.x) / 2, y: (p.y + image.y) / 2 };
        const d = { x: axis.b.x - axis.a.x, y: axis.b.y - axis.a.y };
        const len2 = d.x * d.x + d.y * d.y;
        const t = ((foot.x - axis.a.x) * d.x + (foot.y - axis.a.y) * d.y) / len2;
        const onLine = { x: axis.a.x + t * d.x, y: axis.a.y + t * d.y };
        const axisPoint = { x: axis.a.x + 0.37 * d.x, y: axis.a.y + 0.37 * d.y };
        const fixed = C.reflectPoint(axisPoint, axis);
        const perpendicularDot = dot({ x: image.x - p.x, y: image.y - p.y }, d);
        const backError = dist(back, p);
        return {
          point: pt(p), axis: axisView(axis), image: pt(image), foot: pt(foot),
          residuals: {
            footOffLine: sig(dist(foot, onLine)),
            perpendicularDot: sig(perpendicularDot),
            reflectedTwiceMinusP: { x: sig(back.x - p.x), y: sig(back.y - p.y) },
            backError: sig(backError),
            axisPointMoved: sig(dist(fixed, axisPoint)),
          },
          checks: {
            midpointOnAxis: close(dist(foot, onLine), 0),
            perpendicular: close(perpendicularDot, 0, 1e-6),
            reflectsBackToP: close(backError, 0, 1e-6),
            axisPointFixed: close(dist(fixed, axisPoint), 0, 1e-6),
            offAxisPointMoved: dist(image, p) > 1e-9,
          },
          distanceMoved: r6(dist(image, p)),
          note: MIRROR_NOTE,
        };
      },
    },

    parallel_axes: {
      describe:
        "Reflect P in two parallel mirror lines, first A then B and then in the reverse order, using the core's reflectPoint. The gap is the signed distance from A to B along A's unit normal; the result is a translation perpendicular to the lines by twice that gap, and reversing the order negates it. Defaults are a horizontal pair 17 units apart through (200,140) and P = (231,97); 'angleDeg' rotates both lines together.",
      args: '{"angleDeg":0,"gap":17,"point":[231,97]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const angleDeg = numArg(args, "angleDeg", 0);
        const gap = numArg(args, "gap", 17);
        if (Math.abs(gap) < 1e-6 || Math.abs(gap) > 1000) {
          throw new Error(`argument "gap" must be nonzero with magnitude at most 1000, got ${gap}`);
        }
        const { d, n } = frame(angleDeg);
        const origin = requirePoint(args, "center", { x: C.WIDTH / 2, y: C.HEIGHT / 2 });
        const p = requirePoint(args, "point", { x: 231, y: 97 });
        const A = unitLine(origin, d);
        const B = unitLine({ x: origin.x + gap * n.x, y: origin.y + gap * n.y }, d);
        const afterAB = C.reflectPoint(C.reflectPoint(p, A), B);
        const afterBA = C.reflectPoint(C.reflectPoint(p, B), A);
        const expectedAB = { x: p.x + 2 * gap * n.x, y: p.y + 2 * gap * n.y };
        const expectedBA = { x: p.x - 2 * gap * n.x, y: p.y - 2 * gap * n.y };
        const translationAB = { x: afterAB.x - p.x, y: afterAB.y - p.y };
        const translationBA = { x: afterBA.x - p.x, y: afterBA.y - p.y };
        return {
          angleDeg: r6(angleDeg), gap: r6(gap), twiceGap: r6(2 * gap),
          lines: { A: axisView(A), B: axisView(B) },
          unitNormal: pt(n), point: pt(p),
          afterAB: pt(afterAB), afterBA: pt(afterBA),
          expectedAB: pt(expectedAB), expectedBA: pt(expectedBA),
          translationAB: pt(translationAB), translationBA: pt(translationBA),
          residuals: {
            abError: sig(dist(afterAB, expectedAB)),
            baError: sig(dist(afterBA, expectedBA)),
            normalComponentAB: sig(dot(translationAB, n)),
            axisComponentAB: sig(dot(translationAB, d)),
          },
          checks: {
            abIsTwiceGapTranslation: dist(afterAB, expectedAB) < 1e-6,
            baIsOppositeTranslation: dist(afterBA, expectedBA) < 1e-6,
            perpendicularToTheLines: Math.abs(dot(translationAB, d)) < 1e-6 &&
              Math.abs(dot(translationBA, d)) < 1e-6,
          },
          note: PAIR_NOTE,
        };
      },
    },

    crossing_axes: {
      describe:
        "Reflect P in a line at alphaDeg through a common centre then in a line at betaDeg, using the core's reflectPoint, and compare with a rotation about that centre through 2(beta-alpha). The reverse order rotates by the negative angle. The default centre is the board's middle and the default angles are 0 and 60 degrees; the two angles must differ. Reports the images, the rotation angle, the distance from the centre before and after, and the residuals.",
      args: '{"alphaDeg":0,"betaDeg":60,"point":[247,98]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const alphaDeg = numArg(args, "alphaDeg", 0);
        const betaDeg = numArg(args, "betaDeg", 60);
        if (Math.abs(alphaDeg - betaDeg) < 1e-6) {
          throw new Error("argument lines must cross at different angles");
        }
        const O = requirePoint(args, "center", { x: C.WIDTH / 2, y: C.HEIGHT / 2 });
        const p = requirePoint(args, "point", { x: 247, y: 98 });
        const { d: da } = frame(alphaDeg);
        const { d: db } = frame(betaDeg);
        const L = unitLine(O, da);
        const M = unitLine(O, db);
        const afterLM = C.reflectPoint(C.reflectPoint(p, L), M);
        const afterML = C.reflectPoint(C.reflectPoint(p, M), L);
        const theta = 2 * (betaDeg - alphaDeg) * Math.PI / 180;
        const relative = { x: p.x - O.x, y: p.y - O.y };
        const rotate = (angle: number): Pt => ({
          x: O.x + relative.x * Math.cos(angle) - relative.y * Math.sin(angle),
          y: O.y + relative.x * Math.sin(angle) + relative.y * Math.cos(angle),
        });
        const expected = rotate(theta);
        const expectedReverse = rotate(-theta);
        return {
          center: pt(O), point: pt(p),
          lines: { L: axisView(L), M: axisView(M) },
          alphaDeg: r6(alphaDeg), betaDeg: r6(betaDeg), rotationDeg: r6(theta * 180 / Math.PI),
          afterLM: pt(afterLM), afterML: pt(afterML),
          expected: pt(expected), expectedReverse: pt(expectedReverse),
          distancesFromCenter: {
            before: r6(dist(p, O)), after: r6(dist(afterLM, O)), afterReverse: r6(dist(afterML, O)),
          },
          residuals: { lmError: sig(dist(afterLM, expected)), mlError: sig(dist(afterML, expectedReverse)) },
          checks: {
            isRotationByTwiceAngle: dist(afterLM, expected) < 1e-6 &&
              dist(afterML, expectedReverse) < 1e-6,
            keepsDistanceFromCenter: close(dist(p, O), dist(afterLM, O), 1e-6),
            reverseOrderReversesAngle: dist(afterLM, afterML) > 1e-9,
          },
          note: PAIR_NOTE,
        };
      },
    },

    product_condition: {
      describe:
        "Test the cut-the-knot page's claim S_L S_M = -S_M S_L against the real core. Each pair of mirror angles through one point is turned into two lines by the core's geometry; the action compares one order with the negated other order and with the corrected condition, 45 degrees modulo 90. With no 'pairsDeg' it sweeps the same 24-by-24 grid of angles as the logic test (576 pairs); with 'pairsDeg': [[0,45],[0,30]] it checks those two pairs and lists each row. The page's blanket claim fails; the corrected condition predicts every core result.",
      args: '{"pairsDeg":[[0,45],[0,30]]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const p = requirePoint(args, "point", { x: 7, y: 3 });
        let pairs: [number, number][];
        const given = args.pairsDeg;
        if (given === undefined || given === null) {
          pairs = [];
          for (let i = 0; i < 24; i++) {
            for (let j = 0; j < 24; j++) pairs.push([i * 180 / 24, j * 180 / 24]);
          }
        } else {
          if (!Array.isArray(given) || given.length === 0 || given.length > 576) {
            throw new Error('argument "pairsDeg" must be an array of 1 to 576 angle pairs');
          }
          pairs = given.map((pair, i) => {
            if (!Array.isArray(pair) || pair.length !== 2) {
              throw new Error(`pairsDeg[${i}] must be [alphaDeg, betaDeg]`);
            }
            const a = Number(pair[0]), b = Number(pair[1]);
            if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 1e6 || Math.abs(b) > 1e6) {
              throw new Error(`pairsDeg[${i}] needs two finite angles in degrees`);
            }
            return [a, b] as [number, number];
          });
        }
        const line = (deg: number): Axis => {
          const { d } = frame(deg);
          return { a: { x: 0, y: 0 }, b: { x: d.x, y: d.y } };
        };
        const rows = pairs.map(([alphaDeg, betaDeg]) => {
          const A = line(alphaDeg), B = line(betaDeg);
          const left = C.reflectPoint(C.reflectPoint(p, A), B);
          const other = C.reflectPoint(C.reflectPoint(p, B), A);
          const negated = { x: -other.x, y: -other.y };
          const delta = (alphaDeg - betaDeg) * Math.PI / 180;
          const expected = close(Math.cos(4 * delta), -1) && close(Math.sin(4 * delta), 0);
          return {
            alphaDeg: r6(alphaDeg), betaDeg: r6(betaDeg), differenceDeg: r6(alphaDeg - betaDeg),
            matches: dist(left, negated) < 1e-8, expected,
            composition: pt(left), negatedOtherOrder: pt(negated),
            mismatchDistance: sig(dist(left, negated)),
            cosFourDelta: r6(Math.cos(4 * delta)), sinFourDelta: r6(Math.sin(4 * delta)),
          };
        });
        const matches = rows.filter((row) => row.matches);
        const counterexamples = rows.filter((row) => !row.matches);
        const exceptions = rows.filter((row) => row.matches !== row.expected);
        return {
          point: pt(p), sampled: rows.length,
          matches: matches.length, predictedBy45Mod90: rows.filter((row) => row.expected).length,
          pageClaimAlwaysTrue: counterexamples.length === 0,
          correctedConditionPredictsAll: exceptions.length === 0,
          firstCounterexample: counterexamples[0] ?? null,
          ...(rows.length <= 100 ? { rows } : { rowsOmitted: rows.length }),
          note: PRODUCT_NOTE,
        };
      },
    },

    draw_stages: {
      describe:
        "Build the applet's opening picture with the core and walk its images() stage by stage: each of the 'axisCount' mirrors reflects every polygon added by Add, so stage k is the picture after k mirrors. Reports the clamped 1-20 and 3-20 option values, the seeded axis endpoints and polygon, its first vertex and colour, the vertices at each stage, preserved edge lengths and signed area (flipped for an odd number of mirrors). Keeps the applet's one-axis Reset quirk and about-box leftover and names this port's presentation additions; there is no win or loss, only an 'explored' record after the first change.",
      args: '{"axisCount":2,"vertexCount":5,"seed":77,"addShape":true}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const axisCount = numArg(args, "axisCount", C.AXIS_DEFAULT);
        const vertexCount = numArg(args, "vertexCount", C.VERTEX_DEFAULT);
        const addShape = boolArg(args, "addShape", true);
        const showHandles = boolArg(args, "showHandles", true);
        const seed = numArg(args, "seed", C.DEFAULT_SEED);
        const s = C.start({ axisCount, vertexCount, showHandles, seed, addShape });
        const stages = C.images(s);
        const original = s.shapes[0]?.vertices ?? null;
        const final = stages.length ? stages[stages.length - 1][0]?.vertices ?? null : null;
        const areaBefore = original ? signedArea(original) : null;
        const areaAfter = final ? signedArea(final) : null;
        let maxEdgeError = 0;
        if (original && final && original.length === final.length) {
          for (let i = 0; i < original.length; i++) {
            const before = dist(original[i], original[(i + 1) % original.length]);
            const after = dist(final[i], final[(i + 1) % final.length]);
            maxEdgeError = Math.max(maxEdgeError, Math.abs(before - after));
          }
        }
        return {
          board: { width: C.WIDTH, height: C.HEIGHT, band: C.BAND },
          options: {
            axisCount: s.axisCount, vertexCount: s.vertexCount, showHandles: s.showHandles,
            seed: s.seed, originSeed: s.originSeed,
            clamped: { axisCount: s.axisCount !== Math.round(axisCount), vertexCount: s.vertexCount !== Math.round(vertexCount) },
            ranges: { axisMin: C.AXIS_MIN, axisMax: C.AXIS_MAX, vertexMin: C.VERTEX_MIN, vertexMax: C.VERTEX_MAX },
          },
          opening: { axes: s.axes.map(axisView), shapes: s.shapes.map(shapeView) },
          stages: stages.map((stage, i) => ({ index: i + 1, shapes: stage.map(shapeView) })),
          polygon: original ? {
            vertexCount: original.length, firstVertex: pt(original[0]),
            center: pt(C.POLY_CENTER), radius: r6(C.POLY_RADIUS),
            color: s.shapes[0].color.map(r6), signedArea: r6(areaBefore!),
          } : null,
          geometry: {
            stageCount: stages.length,
            finalFirstVertex: final ? pt(final[0]) : null,
            signedAreaOriginal: areaBefore === null ? null : r6(areaBefore),
            signedAreaFinal: areaAfter === null ? null : r6(areaAfter),
            maxEdgeError: sig(maxEdgeError),
            edgesPreserved: maxEdgeError < 1e-6,
            orientationFlipped: areaBefore !== null && areaAfter !== null && close(areaAfter, -areaBefore),
            orientationPreserved: areaBefore !== null && areaAfter !== null && close(areaAfter, areaBefore),
          },
          result: C.result(s),
          note: DRAW_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Reflection state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("state must be an object");
  const C = core();
  const axisCount = numArg(state, "axisCount", C.AXIS_DEFAULT);
  const vertexCount = numArg(state, "vertexCount", C.VERTEX_DEFAULT);
  const showHandles = boolArg(state, "showHandles", true);
  const rawAxes: unknown = state.axes ?? [];
  if (!Array.isArray(rawAxes) || rawAxes.length > C.AXIS_MAX) {
    throw new Error(`state.axes must be an array of at most ${C.AXIS_MAX} axes`);
  }
  const rawShapes: unknown = state.shapes ?? [];
  if (!Array.isArray(rawShapes) || rawShapes.length > 100) {
    throw new Error("state.shapes must be an array of at most 100 polygons");
  }
  const savedAxes: Axis[] = rawAxes.map((v, i) => {
    if (!isPlain(v)) throw new Error(`state.axes[${i}] must be an object { a, b }`);
    return { a: requirePoint(v, "a"), b: requirePoint(v, "b") };
  });
  const savedShapes: Shape[] = rawShapes.map((v, i) => {
    if (!isPlain(v)) throw new Error(`state.shapes[${i}] must be a polygon object`);
    const vertices = v.vertices;
    if (!Array.isArray(vertices)) throw new Error(`state.shapes[${i}].vertices must be an array`);
    const color = v.color;
    if (!Array.isArray(color)) throw new Error(`state.shapes[${i}].color must be an array`);
    return {
      vertices: vertices.map((p, j) => {
        if (!isPlain(p)) throw new Error(`state.shapes[${i}].vertices[${j}] must be a point`);
        return { x: Number(p.x), y: Number(p.y) };
      }).map((p) => requirePoint({ p }, "p")),
      color: color.map((c, j) => {
        const n = Number(c);
        if (!Number.isFinite(n)) throw new Error(`state.shapes[${i}].color[${j}] is not a number`);
        return n;
      }),
    };
  });
  let s = C.start({ axisCount, vertexCount, showHandles });
  s = { ...s, axes: savedAxes, shapes: savedShapes };
  const stages = C.images(s);
  const original = s.shapes[0]?.vertices ?? null;
  const final = stages.length ? stages[stages.length - 1][0]?.vertices ?? null : null;
  const areaBefore = original ? signedArea(original) : null;
  const areaAfter = final ? signedArea(final) : null;
  const centre = { x: C.WIDTH / 2, y: C.HEIGHT / 2 };
  return {
    stateVersion,
    // The fields the page saved. The seed, move counter and explored flag are
    // not among them, so the demo's "done" result cannot be inferred here.
    axes: savedAxes.map(axisView),
    shapes: savedShapes.map(shapeView),
    axisCount: r6(axisCount), vertexCount: r6(vertexCount), showHandles: s.showHandles,
    reading: {
      board: { width: C.WIDTH, height: C.HEIGHT, band: C.BAND },
      options: { axisCount: s.axisCount, vertexCount: s.vertexCount, showHandles: s.showHandles },
      axes: s.axes.map((axis) => {
        const dx = axis.b.x - axis.a.x, dy = axis.b.y - axis.a.y;
        const length = Math.hypot(dx, dy);
        return {
          ...axisView(axis)!,
          direction: length > 0 ? pt({ x: dx / length, y: dy / length }) : null,
          angleDeg: length > 0 ? r6(Math.atan2(dy, dx) * 180 / Math.PI) : null,
          length: r6(length),
          midpoint: pt({ x: (axis.a.x + axis.b.x) / 2, y: (axis.a.y + axis.b.y) / 2 }),
          degenerate: !(length > 0),
        };
      }),
      sampleReflection: {
        point: pt(centre),
        images: s.axes.map((axis) => pt(C.reflectPoint(centre, axis))),
        distancesMoved: s.axes.map((axis) => r6(dist(C.reflectPoint(centre, axis), centre))),
      },
      stages: stages.map((stage, i) => ({ index: i + 1, shapes: stage.map(shapeView) })),
      stageCount: stages.length,
      polygon: original ? {
        vertexCount: original.length, firstVertex: pt(original[0]),
        signedArea: r6(areaBefore!),
      } : null,
      geometry: {
        signedAreaOriginal: areaBefore === null ? null : r6(areaBefore),
        signedAreaFinal: areaAfter === null ? null : r6(areaAfter),
        orientationFlipped: areaBefore !== null && areaAfter !== null && close(areaAfter, -areaBefore),
        orientationPreserved: areaBefore !== null && areaAfter !== null && close(areaAfter, areaBefore),
      },
      legalMoves: C.legalMoves(s).length,
      result: C.result(s),
      note: SAVED_NOTE + " " + MIRROR_NOTE + " " + DRAW_NOTE + " " + PRODUCT_NOTE,
    },
  };
}
