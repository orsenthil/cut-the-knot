/*
 * run_game_logic actions and saved-position reader for Triangle's Treasures
 * (tri-explorer), the triangle-centres explorer ported from cut-the-knot's Tri.
 *
 * Everything is computed with the game's real core
 * (tri-explorer/tri-explorer-core.js, copied into src/generated/cores/ at build
 * time as cores["tri-explorer"]). The applet's twist is the WRT ("with respect
 * to") menu: the same named element is measured in one of seven triangles -
 * main (ABC), medial, pedal, anticomplementary, tangential, incentral and
 * excentral - and each family keeps its own list of switched-on elements. The
 * triangle in force is the last family with anything on it, or the one chosen
 * in the menu. Many elements play a double role: the medial triangle's
 * orthocenter is ABC's circumcenter, the excentral triangle's orthocenter is
 * ABC's incenter, and so on.
 *
 * Board units: the SVG board is 480 x 400, x to the right and y downwards, so
 * a point is { x, y } in that box. The opening triangle is A(110, 330),
 * B(400, 300), C(250, 70) with P its centroid. See _shared.ts for the module
 * shape.
 */

import { cores } from "../generated/cores.js";
import { numArray, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface Family { id: string; label: string; menu: string; }
interface Item { id: string; label: string; menu: string; }
interface Names { vertices: boolean; otherPoints: boolean; }

interface TriState {
  A: Pt;
  B: Pt;
  C: Pt;
  P: Pt;
  wrt: string;
  sets: Record<string, string[]>;
  names: Names;
}

interface SavedPosition {
  A: Pt;
  B: Pt;
  C: Pt;
  P: Pt;
  wrt: string;
  checked: Record<string, string[]>;
  names: Names;
}

interface FamilyTriangle { id: string; A: Pt; B: Pt; C: Pt; r: number; }

interface TriangleData {
  A: Pt; B: Pt; C: Pt;
  a: number; b: number; c: number; s: number; area: number;
  G: Pt; O: Pt; H: Pt; I: Pt; Ia: Pt; Ib: Pt; Ic: Pt; N: Pt;
  R: number; r: number;
  Ma: Pt; Mb: Pt; Mc: Pt; Sp: Pt; K: Pt;
}

interface FeaturePoint { p: Pt; name?: string | null; cls?: string; }
interface FeatureSegment { a: Pt; b: Pt; cls?: string; }
interface FeatureCircle { c: Pt; r: number; cls?: string; }
interface FeaturePolygon { pts: Pt[]; cls?: string; }

interface Features {
  family: string;
  radius: number;
  triangle: { A: Pt; B: Pt; C: Pt };
  valid: boolean;
  points: FeaturePoint[];
  segments: FeatureSegment[];
  lines: FeatureSegment[];
  circles: FeatureCircle[];
  polygons: FeaturePolygon[];
}

interface TriExplorerCoreType {
  FAMILIES: Family[];
  FAMILY_ORDER: string[];
  ITEMS: Item[];
  ITEM_IDS: string[];
  start(): TriState;
  toggle(state: TriState, id: string): TriState;
  setFamily(state: TriState, id: string): TriState;
  setNames(state: TriState, which: "vertices" | "otherPoints", on: boolean): TriState;
  setPoint(state: TriState, name: string, p: Pt): TriState;
  isChecked(state: TriState, id: string): boolean;
  currentFamily(state: TriState): string;
  familyTriangle(state: TriState): FamilyTriangle;
  triangle(A: Pt, B: Pt, C: Pt): TriangleData;
  features(state: TriState): Features;
  position(state: TriState): SavedPosition;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): TriExplorerCoreType => {
  const entry = (cores as unknown as Record<string, { TriExplorerCore: TriExplorerCoreType } | undefined>)["tri-explorer"];
  if (!entry?.TriExplorerCore) {
    throw new Error(
      'the generated cores have no "tri-explorer" entry yet: add ' +
      '"tri-explorer/tri-explorer-core.js": ["TriExplorerCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.TriExplorerCore;
};

const BOARD_NOTE =
  "Board units: the SVG board is 480 x 400, x to the right and y downwards; a point is { x, y } in that box.";

/*
 * The double roles the page explains, one line per family. They are what makes
 * the WRT menu interesting: the same name is a different point in each family.
 */
const DOUBLE_ROLES: Record<string, string> = {
  main: "The reference triangle ABC itself.",
  medial:
    "In the medial triangle the orthocenter is ABC's circumcenter, the circumcenter is ABC's nine-point center and the incenter is ABC's Spieker center; its centroid is ABC's centroid.",
  pedal:
    "The pedal triangle of P: with P at ABC's circumcenter it is the medial triangle, at ABC's orthocenter the orthic triangle, and at ABC's incenter the Gergonne triangle.",
  anticomplementary:
    "The anticomplementary triangle has ABC as its medial triangle; its incenter is ABC's Nagel point and its orthocenter is ABC's de Longchamps point.",
  tangential:
    "ABC's circumcircle is the tangential triangle's incircle, so the tangential triangle's incenter is ABC's circumcenter.",
  incentral:
    "The incentral triangle joins the feet of ABC's angle bisectors on the opposite sides.",
  excentral:
    "The excentral triangle joins ABC's three excenters; ABC's incenter is its orthocenter and ABC itself is its orthic triangle.",
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const num3 = (v: number): number | null => (Number.isFinite(v) ? r3(v) : null);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt): Pt | null => (finite(p.x) && finite(p.y) ? { x: r3(p.x), y: r3(p.y) } : null);

/** A point argument: [x, y] or { x, y }, in board units. */
const pointArg = (args: Json, key: string): Pt => {
  const raw = args[key];
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
    const [x, y] = numArray(args, key);
    return { x, y };
  }
  if (isPlain(raw)) {
    const x = raw.x;
    const y = raw.y;
    if (finite(x) && finite(y)) return { x, y };
  }
  throw new Error(`argument "${key}" must be [x, y] or { x, y } in board units, got ${JSON.stringify(raw)}`);
};

const familyArg = (C: TriExplorerCoreType, v: unknown): string => {
  if (typeof v === "string" && C.FAMILY_ORDER.includes(v)) return v;
  throw new Error(`argument "family" must be one of ${C.FAMILY_ORDER.join(", ")}, got ${JSON.stringify(v)}`);
};

/** The switches on in the family being drawn, with their menu and label. */
const switchesOf = (C: TriExplorerCoreType, s: TriState): Json[] =>
  s.sets[s.wrt].map((id) => {
    const item = C.ITEMS.find((i) => i.id === id);
    return { id, label: item ? item.label : id, menu: item ? item.menu : null };
  });

/**
 * The picture the core computes from a position: the reference triangle of the
 * family in force, its centres and measures, and what is switched on.
 */
function summary(C: TriExplorerCoreType, s: TriState) {
  const fam = C.familyTriangle(s);
  const info = C.FAMILIES.find((f) => f.id === fam.id);
  const t = C.triangle(fam.A, fam.B, fam.C);
  const g = C.features(s);
  return {
    family: fam.id,
    familyLabel: info ? info.label : fam.id,
    familyMenu: info ? info.menu : fam.id,
    doubleRole: DOUBLE_ROLES[fam.id] ?? null,
    referenceTriangle: {
      A: pt(fam.A),
      B: pt(fam.B),
      C: pt(fam.C),
      dotRadius: fam.r,
    },
    centres: {
      centroid: pt(t.G),
      circumcenter: pt(t.O),
      orthocenter: pt(t.H),
      incenter: pt(t.I),
      ninePointCenter: pt(t.N),
      spiekerCenter: pt(t.Sp),
      symmedianPoint: pt(t.K),
      excenters: { Ia: pt(t.Ia), Ib: pt(t.Ib), Ic: pt(t.Ic) },
    },
    measures: {
      sides: { a: num3(t.a), b: num3(t.b), c: num3(t.c) },
      area: num3(t.area),
      circumradius: num3(t.R),
      inradius: num3(t.r),
    },
    drawingIsValid: g.valid,
    activeSwitches: switchesOf(C, s),
    featureCounts: {
      points: g.points.length,
      segments: g.segments.length,
      lines: g.lines.length,
      circles: g.circles.length,
      polygons: g.polygons.length,
    },
  };
}

export function actions(): GameActions {
  return {
    family_triangle: {
      describe:
        "Measure a triangle with corners A, B, C (and optionally the pedal point P) in one of the seven WRT families, and report the family triangle the core draws with its centres: centroid, circumcenter, orthocenter, incenter, nine-point center, Spieker center, symmedian point and the three excenters. Give points as [x, y] or { x, y } in board units on the 480 x 400 board.",
      args: '{ "family": "medial", "A": [110, 330], "B": [400, 300], "C": [250, 70] }',
      run: (args) => {
        const C = core();
        const family = familyArg(C, args["family"]);
        let s = C.start();
        s = C.setPoint(s, "A", pointArg(args, "A"));
        s = C.setPoint(s, "B", pointArg(args, "B"));
        s = C.setPoint(s, "C", pointArg(args, "C"));
        s = C.setPoint(
          s,
          "P",
          args["P"] !== undefined && args["P"] !== null ? pointArg(args, "P") : C.triangle(s.A, s.B, s.C).G,
        );
        s = C.setFamily(s, family);
        return { ...summary(C, s), note: BOARD_NOTE };
      },
    },

    set_family: {
      describe:
        "Choose one of the seven WRT families on the opening position. Returns the reference triangle now in force, its centres, and the elements switched on in that family, since every family keeps its own list.",
      args: '{ "family": "pedal" }',
      run: (args) => {
        const C = core();
        const family = familyArg(C, args["family"]);
        const s = C.setFamily(C.start(), family);
        return {
          chosenFamily: C.currentFamily(s),
          ...summary(C, s),
          note:
            "Each family keeps its own switch list, and the reference triangle is the last family with anything switched on (or the one chosen here). " +
            BOARD_NOTE,
        };
      },
    },

    toggle_item: {
      describe:
        "Switch one menu entry on or off in a chosen family, starting from the opening position. Returns the entry's menu and label, whether it is now on, and the reference triangle and centres that result.",
      args: '{ "family": "main", "item": "orthocenter" }',
      run: (args) => {
        const C = core();
        const family = familyArg(C, args["family"]);
        const id = String(args["item"] ?? "");
        const item = C.ITEMS.find((i) => i.id === id);
        if (!item) {
          throw new Error(`argument "item" must be one of ${C.ITEM_IDS.join(", ")}, got ${JSON.stringify(args["item"])}`);
        }
        let s = C.setFamily(C.start(), family);
        const wasOn = C.isChecked(s, id);
        s = C.toggle(s, id);
        return {
          chosenFamily: family,
          item: { id: item.id, label: item.label, menu: item.menu },
          wasOn,
          nowOn: C.isChecked(s, id),
          ...summary(C, s),
          note: BOARD_NOTE,
        };
      },
    },
  };
}

/**
 * What the core says about the position the page saved with Track.state:
 * A, B, C, P, the WRT family, each family's switch list and the names flags
 * (the core's own position() wrapper), plus the reference triangle, its
 * centres and what is switched on. An exploration has no result.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Triangle's Treasures state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Triangle's Treasures position must be an object");
  const C = core();
  function bad(why: string): never {
    throw new Error(`saved Triangle's Treasures position: ${why}`);
  }

  const wrt = state.wrt;
  if (typeof wrt !== "string" || !C.FAMILY_ORDER.includes(wrt)) {
    bad(`"wrt" must be one of ${C.FAMILY_ORDER.join(", ")}, got ${JSON.stringify(wrt)}`);
  }

  const rawChecked = state.checked;
  if (!isPlain(rawChecked)) bad(`"checked" must be an object with one list of menu entries per family`);
  const checked: Record<string, string[]> = {};
  for (const f of C.FAMILY_ORDER) {
    const list = (rawChecked as Json)[f];
    if (!Array.isArray(list)) bad(`"checked.${f}" must be an array of menu entries, got ${JSON.stringify(list)}`);
    const ids: string[] = [];
    for (const id of list) {
      if (typeof id !== "string" || !C.ITEM_IDS.includes(id)) {
        bad(`"checked.${f}" has ${JSON.stringify(id)}, which is not one of ${C.ITEM_IDS.join(", ")}`);
      }
      if (!ids.includes(id)) ids.push(id);
    }
    checked[f] = ids;
  }

  const points: Record<string, Pt> = {};
  for (const key of ["A", "B", "C", "P"]) {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    points[key] = { x: (v as Json).x as number, y: (v as Json).y as number };
  }

  const rawNames = isPlain(state.names) ? state.names : {};
  for (const key of ["vertices", "otherPoints"]) {
    if (rawNames[key] !== undefined && typeof rawNames[key] !== "boolean") {
      bad(`"names.${key}" must be true or false, got ${JSON.stringify(rawNames[key])}`);
    }
  }
  const names: Names = {
    vertices: rawNames.vertices !== false,
    otherPoints: rawNames.otherPoints !== false,
  };

  /* Rebuild the page's state through the core: points, then every family's
     list, then the family the menu has selected. */
  let s = C.start();
  for (const key of ["A", "B", "C", "P"]) s = C.setPoint(s, key, points[key]);
  for (const f of C.FAMILY_ORDER) {
    s = C.setFamily(s, f);
    for (const id of C.ITEM_IDS) {
      if (C.isChecked(s, id) !== checked[f].includes(id)) s = C.toggle(s, id);
    }
  }
  s = C.setFamily(s, wrt);
  s = C.setNames(s, "vertices", names.vertices);
  s = C.setNames(s, "otherPoints", names.otherPoints);

  const reading = summary(C, s);
  return {
    valid: true,
    stateVersion,
    ...C.position(s),
    ...reading,
    result: null,
    finished: null,
    note:
      `Each family keeps its own switch list, and the reference triangle is the last family with anything switched on ` +
      `(or the saved WRT family), so the reading's "family" can differ from the saved "wrt". ` +
      BOARD_NOTE,
  };
}
