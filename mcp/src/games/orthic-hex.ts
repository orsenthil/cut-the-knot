/*
 * run_game_logic actions and saved-position reader for Orthic Hex.
 *
 * Everything is computed with the game's real core
 * (orthic-hex/orthic-hex-core.js, copied into src/generated/cores/ at build
 * time as cores["orthic-hex"]). A triangle ABC is rolled five times over its
 * sides into a stripe; a point P on AB travels to P' = P + v, and folding the
 * stripe back turns the straight segment PP' into a closed hexagon inside ABC.
 * Coordinates are the page's board units: x to the right, y downwards, canvas
 * 550 x 400. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Tri { A: Pt; B: Pt; C: Pt; }
interface OrthicState extends Tri { t: number; showAltitudes: boolean; showReflections: boolean; }
interface FoldResult { valid: boolean; why: string | null; P: Pt; P6: Pt; v: Pt; verts: Pt[]; back?: Pt; }
interface OrthicCompute {
  A: Pt;
  B: Pt;
  C: Pt;
  P: Pt;
  t: number;
  stripe: Tri[];
  v: Pt;
  P6: Pt;
  fold: FoldResult;
  orthic: Pt[];
  altitudes: [Pt, Pt][];
}

interface OrthicHexCoreType {
  WIDTH: number;
  HEIGHT: number;
  START_T: number;
  start(): OrthicState;
  withCorner(s: OrthicState, name: string, p: Pt): OrthicState;
  withPoint(s: OrthicState, p: Pt): OrthicState;
  pointOnAB(s: OrthicState): Pt;
  orthic(tri: Tri): Pt[];
  fold(s: OrthicState): FoldResult;
  compute(s: OrthicState): OrthicCompute;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): OrthicHexCoreType => {
  const entry = (cores as unknown as Record<string, { OrthicHexCore: OrthicHexCoreType } | undefined>)["orthic-hex"];
  if (!entry?.OrthicHexCore) {
    throw new Error(
      'the generated cores have no "orthic-hex" entry yet: add ' +
      '"orthic-hex/orthic-hex-core.js": ["OrthicHexCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.OrthicHexCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt): Pt | null => (finite(p.x) && finite(p.y) ? { x: r3(p.x), y: r3(p.y) } : null);

const note = (C: OrthicHexCoreType): string =>
  `Board units: x to the right, y downwards, canvas ${C.WIDTH} x ${C.HEIGHT}. ` +
  "fA, fB, fC are the feet of the altitudes from A, B, C (the orthic triangle). " +
  "ppVector is P' - P and hexagon lists the six corners when the fold is valid.";

/**
 * Which side of the orthic triangle the vector v is parallel to, as a pair of
 * foot names, or null when v is zero or parallel to none of them.
 */
function parallelSide(v: Pt, feet: Pt[]): string | null {
  const names = ["fA", "fB", "fC"];
  const len = Math.hypot(v.x, v.y);
  if (!(len > 1e-9)) return null;
  for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
    const d = { x: feet[j].x - feet[i].x, y: feet[j].y - feet[i].y };
    const dl = Math.hypot(d.x, d.y);
    if (dl > 1e-9 && Math.abs(v.x * d.y - v.y * d.x) / (len * dl) < 1e-6) return `${names[i]}-${names[j]}`;
  }
  return null;
}

/** The picture the core computes from a position, rounded for reading. */
function summary(C: OrthicHexCoreType, s: OrthicState): Json {
  const m = C.compute(s);
  const f = m.fold;
  const closed = f.valid && f.back !== undefined && Math.hypot(f.back.x - f.P.x, f.back.y - f.P.y) < 1e-6;
  return {
    A: pt(s.A),
    B: pt(s.B),
    C: pt(s.C),
    t: r3(s.t),
    P: pt(m.P),
    P6: pt(m.P6),
    ppVector: pt(f.v),
    ppLength: r3(Math.hypot(f.v.x, f.v.y)),
    foldsIntoHexagon: f.valid,
    why: f.why,
    hexagon: f.valid ? f.verts.map((p) => pt(p)) : [],
    closesBackOnP: closed,
    parallelSide: parallelSide(f.v, m.orthic),
    orthic: m.orthic.map((p) => pt(p)),
    showAltitudes: s.showAltitudes,
    showReflections: s.showReflections,
  };
}

/** The opening picture with any corners and t the arguments give. */
function stateFrom(C: OrthicHexCoreType, args: Json): OrthicState {
  let s = C.start();
  for (const name of ["A", "B", "C"]) {
    const v = args[name];
    if (v === undefined || v === null) continue;
    if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
      throw new Error(`argument "${name}" must be an [x, y] pair of numbers, got ${JSON.stringify(v)}`);
    }
    s = C.withCorner(s, name, { x: v[0], y: v[1] });
  }
  if (args["t"] !== undefined && args["t"] !== null) {
    const t = num(args, "t");
    if (!(t >= 0 && t <= 1)) throw new Error(`argument "t" must be between 0 and 1, got ${t}`);
    s = C.withPoint(s, C.pointOnAB({ ...s, t }));
  }
  return s;
}

export function actions(): GameActions {
  return {
    fold: {
      describe:
        "Fold the rolled stripe for triangle ABC with the point P at fraction t of the way from B to A. Returns P and its image P', the vector PP' and its length, whether the segment stays in the stripe and folds into a closed hexagon, the six hexagon corners, and which side of the orthic triangle is parallel to PP'. Omit a corner or t for the opening picture.",
      args: '{ "A": [104, 200], "B": [50, 350], "C": [200, 300], "t": 0.3 }',
      run: (args) => {
        const C = core();
        return { ...summary(C, stateFrom(C, args)), note: note(C) };
      },
    },

    drag_point: {
      describe:
        "From the opening picture, drag one of the corners A, B, C or the point P to board x, y, and report the fold before and after the drag.",
      args: '{ "point": "P", "x": 60, "y": 320 }',
      run: (args) => {
        const C = core();
        const name = String(args["point"] ?? "").toUpperCase();
        if (!["A", "B", "C", "P"].includes(name)) {
          throw new Error(`argument "point" must be one of A, B, C, P, got ${JSON.stringify(args["point"])}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const before = C.start();
        const after = name === "P" ? C.withPoint(before, { x, y }) : C.withCorner(before, name, { x, y });
        return {
          dragged: name,
          to: { x, y },
          fractionBefore: r3(before.t),
          fractionAfter: r3(after.t),
          before: summary(C, before),
          after: summary(C, after),
          note: "P slides along AB, so dragging it keeps only the nearest fraction of the segment. " + note(C),
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Orthic Hex state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Orthic Hex position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Orthic Hex position: ${why}`);
  };
  const point = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };
  const A = point("A");
  const B = point("B");
  const cornerC = point("C");
  const t = state["t"];
  if (!finite(t) || t < 0 || t > 1) bad(`"t" must be a number between 0 and 1, got ${JSON.stringify(t)}`);
  const alt = state["showAltitudes"];
  const refl = state["showReflections"];
  if (typeof alt !== "boolean") bad(`"showAltitudes" must be true or false, got ${JSON.stringify(alt)}`);
  if (typeof refl !== "boolean") bad(`"showReflections" must be true or false, got ${JSON.stringify(refl)}`);
  const s: OrthicState = {
    A,
    B,
    C: cornerC,
    t: t as number,
    showAltitudes: alt as boolean,
    showReflections: refl as boolean,
  };
  return {
    valid: true,
    ...summary(C, s),
    result: null,
    finished: null,
    note: "An exploration with no win or loss, so result and finished are null. " + note(C),
  };
}
