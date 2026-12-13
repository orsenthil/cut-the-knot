/*
 * run_game_logic actions and saved-position reader for Three Circles And Ceva.
 *
 * Three circles sit at the corners A, B and C of a triangle. The two internal
 * common tangents of a pair of circles cross at their internal centre of
 * similitude: D for the circles at B and C, E for C and A, F for A and B. That
 * point divides the segment of centres in the ratio of the radii, so
 * BD/DC = rB/rC, CE/EA = rC/rA and AF/FB = rA/rB; their product is 1 and, by
 * Ceva's theorem, the lines AD, BE and CF meet in one point K.
 *
 * Everything is computed with the game's real core
 * (three-circles-and-ceva/three-circles-and-ceva-core.js, copied into
 * src/generated/cores/ at build time as cores["three-circles-and-ceva"]).
 * Coordinates are the page's board units: x to the right, y downwards, canvas
 * 580 x 460, the applet's layout unit being 40. A circle is given by its centre
 * (A, B, C) and one point on it (A2, B2, C2), so its radius is that distance.
 * When two circles touch or overlap the internal tangents do not exist and the
 * core draws none of the Ceva picture. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface TccState {
  A: Pt; A2: Pt; B: Pt; B2: Pt; C: Pt; C2: Pt;
  showTangents: boolean; showMeeting: boolean;
}
interface Circle { c: Pt; r: number; }
interface Cevians { D: Pt; E: Pt; F: Pt; K: Pt | null; }
interface RatioPairs { BD_DC: number; CE_EA: number; AF_FB: number; }
interface RatioReport { measured: RatioPairs; radius: RatioPairs; }
interface TangentLine { a: Pt; b: Pt; }
interface Measurements {
  circles: Circle[];
  separated: boolean;
  cevians: Cevians | null;
  ratios: RatioReport | null;
  product: number | null;
  concurrent: boolean;
  tangents: (TangentLine[] | null)[];
}

interface ThreeCirclesAndCevaCoreType {
  WIDTH: number;
  HEIGHT: number;
  UNIT: number;
  start(): TccState;
  result(s: TccState): null;
  measurements(s: TccState): Measurements;
  withPoint(s: TccState, key: string, p: Pt): TccState;
  withOption(s: TccState, key: string, value: boolean): TccState;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): ThreeCirclesAndCevaCoreType => {
  const entry = (cores as unknown as Record<string, { ThreeCirclesAndCevaCore: ThreeCirclesAndCevaCoreType } | undefined>)["three-circles-and-ceva"];
  if (!entry?.ThreeCirclesAndCevaCore) {
    throw new Error(
      'the generated cores have no "three-circles-and-ceva" entry yet: add ' +
      '"three-circles-and-ceva/three-circles-and-ceva-core.js": ["ThreeCirclesAndCevaCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.ThreeCirclesAndCevaCore;
};

const POINT_KEYS: string[] = ["A", "A2", "B", "B2", "C", "C2"];
const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt, f: (v: number) => number = r3): Pt | null =>
  finite(p.x) && finite(p.y) ? { x: f(p.x), y: f(p.y) } : null;

const NOTE =
  "Board units: x to the right, y downwards, canvas 580 x 460 (the applet's own size), one layout unit being 40. " +
  "Each circle is given by its centre (A, B, C) and one point on it (A2, B2, C2), so its radius is the distance between them. " +
  "D, E and F are the crossings of the internal common tangents of the circles at B and C, C and A, and A and B; " +
  "BD/DC, CE/EA and AF/FB are the drawn segment ratios and rB/rC, rC/rA, rA/rB the radius ratios they equal. " +
  "Their product is 1, and Ceva's theorem turns that into AD, BE and CF meeting at K. " +
  "If two circles touch or overlap, the internal tangents do not exist and the crossings, ratios and product are null.";

const ratioPair = (p: RatioPairs): Json => ({ BD_DC: r6(p.BD_DC), CE_EA: r6(p.CE_EA), AF_FB: r6(p.AF_FB) });

/** The picture the core computes from a position, rounded for reading. */
function summary(C: ThreeCirclesAndCevaCoreType, s: TccState): Json {
  const m = C.measurements(s);
  const [a, b, c] = m.circles;
  const cvs = m.cevians;
  return {
    board: { width: C.WIDTH, height: C.HEIGHT, unit: C.UNIT },
    points: {
      A: pt(s.A), A2: pt(s.A2), B: pt(s.B), B2: pt(s.B2), C: pt(s.C), C2: pt(s.C2),
    },
    switches: { showTangents: s.showTangents, showMeeting: s.showMeeting },
    centres: { A: pt(a.c), B: pt(b.c), C: pt(c.c) },
    radii: { A: r3(a.r), B: r3(b.r), C: r3(c.r) },
    separated: m.separated,
    crossings: cvs ? { D: pt(cvs.D), E: pt(cvs.E), F: pt(cvs.F) } : null,
    meetingPoint: cvs && cvs.K ? pt(cvs.K) : null,
    ratios: m.ratios ? { measured: ratioPair(m.ratios.measured), radius: ratioPair(m.ratios.radius) } : null,
    product: m.product === null ? null : r6(m.product),
    productIsOne: m.product === null ? null : Math.abs(m.product - 1) <= 1e-9,
    concurrent: m.concurrent,
    tangentPairs: [
      { circles: "B and C", crossing: "D", exists: m.tangents[0] !== null },
      { circles: "C and A", crossing: "E", exists: m.tangents[1] !== null },
      { circles: "A and B", crossing: "F", exists: m.tangents[2] !== null },
    ],
  };
}

/** Six [x, y] pairs as the page's points, in the order A, A2, B, B2, C, C2. */
function pointsFrom(C: ThreeCirclesAndCevaCoreType, base: TccState, raw: unknown): TccState {
  if (raw === undefined || raw === null) return base;
  if (!Array.isArray(raw) || raw.length !== 6) {
    throw new Error(`argument "points" must be 6 [x, y] pairs in the order A, A2, B, B2, C, C2, got ${JSON.stringify(raw)}`);
  }
  let s = base;
  raw.forEach((v, i) => {
    if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
      throw new Error(`points[${i}] must be a pair of finite numbers, got ${JSON.stringify(v)}`);
    }
    s = C.withPoint(s, POINT_KEYS[i], { x: v[0] as number, y: v[1] as number });
  });
  return s;
}

const bool = (args: Json, key: string, fallback: boolean): boolean => {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
};

export function actions(): GameActions {
  return {
    drawing: {
      describe:
        "Draw a Three Circles And Ceva picture from six points: A, A2, B, B2, C, C2 as [x, y] pairs in board units (x right, y down, canvas 580 x 460), where A2, B2, C2 lie on the circles at A, B, C and set their radii; omit `points` for the applet's opening picture, and optionally set the display switches showTangents and showMeeting. Returns the centres and radii, the internal-tangent crossings D (circles B and C), E (C and A), F (A and B), their meeting point K, the drawn ratios BD/DC, CE/EA, AF/FB beside the radius ratios rB/rC, rC/rA, rA/rB, their product and whether the three lines meet (Ceva). When two circles touch or overlap, no tangent exists and the crossings, ratios and product are null.",
      args: '{ "points": [[134, 230], [170, 230], [370, 310], [430, 310], [290, 150], [370, 150]] }',
      run: (args) => {
        const C = core();
        let s = pointsFrom(C, C.start(), args["points"]);
        s = C.withOption(s, "showTangents", bool(args, "showTangents", s.showTangents));
        s = C.withOption(s, "showMeeting", bool(args, "showMeeting", s.showMeeting));
        return { ...summary(C, s), result: C.result(s), note: NOTE };
      },
    },

    drag_point: {
      describe:
        "From the opening picture, drag one of A, A2, B, B2, C, C2 to board x, y; A2, B2 and C2 set the radius of the circle at A, B and C. Returns the picture before and after the drag: a drag that keeps the circles mutually external keeps the drawn ratios equal to the radius ratios with product 1, while a drag that makes two circles touch or overlap shows the branch where the tangents, crossings and ratios disappear.",
      args: '{ "point": "C2", "x": 400, "y": 150 }',
      run: (args) => {
        const C = core();
        const name = String(args["point"] ?? "").toUpperCase();
        if (POINT_KEYS.indexOf(name) < 0) {
          throw new Error(`argument "point" must be one of ${POINT_KEYS.join(", ")}, got ${JSON.stringify(args["point"])}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const before = C.start();
        const after = C.withPoint(before, name, { x, y });
        return {
          dragged: name,
          to: { x, y },
          before: summary(C, before),
          after: summary(C, after),
          result: C.result(after),
          note: "Every coordinate is a board unit, not a screen pixel. " + NOTE,
        };
      },
    },
  };
}

/** Echo the saved fields, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Circles And Ceva state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Three Circles And Ceva position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Three Circles And Ceva position: ${why}`);
  };
  const saved: Record<string, Pt> = {};
  for (const key of POINT_KEYS) {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    const p = v as Json;
    saved[key] = { x: p.x as number, y: p.y as number };
  }
  if (typeof state.showTangents !== "boolean") bad(`"showTangents" must be true or false, got ${JSON.stringify(state.showTangents)}`);
  if (typeof state.showMeeting !== "boolean") bad(`"showMeeting" must be true or false, got ${JSON.stringify(state.showMeeting)}`);
  let s = C.start();
  for (const key of POINT_KEYS) s = C.withPoint(s, key, saved[key]);
  s = C.withOption(s, "showTangents", state.showTangents as boolean);
  s = C.withOption(s, "showMeeting", state.showMeeting as boolean);
  return {
    valid: true,
    stateVersion,
    ...summary(C, s),
    result: C.result(s),
    finished: null,
    note:
      "An illustration with no win or loss. The six saved points and the two switches are re-measured by the core, so the " +
      "radii, crossings, ratios, product, concurrency and tangent existence are recomputed from the saved picture. " +
      NOTE,
  };
}
