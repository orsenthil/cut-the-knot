/*
 * run_game_logic actions and saved-position reader for Lemoine Homothety.
 *
 * Everything is computed with the game's real core
 * (lemoine-homothety/lemoine-homothety-core.js, copied into src/generated/
 * cores/ at build time as cores["lemoine-homothety"]). ABC has Lemoine point
 * K, the symmedian point (a² : b² : c² in barycentrics); stretching ABC from
 * K by T sends each corner to K + T (P - K), and each side of ABC meets two
 * sides of the image A'B'C', giving six crossings. Tucker's hexagon through
 * them is cyclic: the six always lie on one circle (the applet draws it
 * twice, through P14 P15 P16 and through P17 P18 P19), and the "Base
 * Triangle" picture is the pedal triangle of K in the doubled image - the
 * pedal triangle of K in ABC stretched by 2T, not ABC itself. Board
 * coordinates are the page's: x to the right, y downwards. There is no win
 * or loss: it is a picture to explore. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Show { homothety: boolean; circle: boolean; tucker: boolean; triangle: boolean; }
interface State { ABC: Pt[]; T: number; show: Show; }
interface Circle { center: Pt; radius: number; }

interface Six {
  average: number;
  small: boolean;
  P14: Pt; P15: Pt; P16: Pt; P17: Pt; P18: Pt; P19: Pt;
}

interface Pedal { feet: Pt[]; sides: [Pt, Pt][]; medians: [Pt, Pt][]; }

interface HomotheticScene {
  K: Pt; A2: Pt; B2: Pt; C2: Pt;
  six: Six;
  redCircle: Circle;
  blueCircle: Circle;
  longLines: [Pt, Pt][];
  tuckerHexagon: [Pt, Pt][];
  originalHexagon: [Pt, Pt][];
  homothetyLines: [Pt, Pt][];
  imageLines: [Pt, Pt][];
}

interface Scene extends HomotheticScene { pedal: Pedal; show: Show; }

interface StartOptions {
  width?: number;
  height?: number;
  ABC?: Pt[];
  T?: number;
  show?: Partial<Show>;
}

interface LemoineCoreType {
  T_MIN: number; T_MAX: number; T_START: number;
  start(options?: StartOptions): State;
  result(): null;
  picture(state: State): Scene;
  lemoinePoint(a: Pt, b: Pt, c: Pt): Pt;
  symmedianPoint(a: Pt, b: Pt, c: Pt): Pt;
  homotheticScene(a: Pt, b: Pt, c: Pt, t: number): HomotheticScene;
  tuckerPoints(a: Pt, b: Pt, c: Pt, ap: Pt, bp: Pt, cp: Pt): Six;
  pedalScene(k: Pt, ap: Pt, bp: Pt, cp: Pt): Pedal;
  circumcircle(a: Pt, b: Pt, c: Pt): Circle;
  homothetic(p: Pt, q: Pt, t: number): Pt;
  nearestPoint(p: Pt, a: Pt, b: Pt): Pt;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): LemoineCoreType => {
  const entry = (cores as unknown as Record<string, { LemoineHomothetyCore: LemoineCoreType } | undefined>)["lemoine-homothety"];
  if (!entry?.LemoineHomothetyCore) {
    throw new Error(
      'the generated cores have no "lemoine-homothety" entry yet: add ' +
      '"lemoine-homothety/lemoine-homothety-core.js": ["LemoineHomothetyCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.LemoineHomothetyCore;
};

const SHOW_NAMES = ["homothety", "circle", "tucker", "triangle"] as const;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const r9 = (v: number): number => Math.round(v * 1e9) / 1e9 + 0;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const finitePt = (p: Pt | undefined): boolean => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const DEGENERATE_NOTE =
  "No Lemoine point or Tucker circle for this triangle: it is too small or too flat for the applet's own construction, whose lines meet below its threshold, so K and the six crossings have no place on the board. Drag a corner to give the triangle more shape.";
const NAMING_NOTE =
  "A2, B2 and C2 are A', B' and C'; P14 to P19 are the six crossings of the two triangles' sides; the pedal feet are the feet from K to the doubled image, which is the pedal triangle of K in ABC stretched by 2T, not ABC itself.";
const DEMO_NOTE =
  "This is a picture to explore with no win or loss: the page is a demo, counted as done once explored, and the saved position does not record exploration, so finished is null.";

interface TuckerReading {
  averageImageSide: number;
  tinyImage: boolean;
  points: { P14: Pt; P15: Pt; P16: Pt; P17: Pt; P18: Pt; P19: Pt };
  circle: { centre: Pt; radius: number };
  secondCircle: { centre: Pt; radius: number };
  circleCentreGap: number;
  circleRadiusGap: number;
  circlesAgree: boolean;
  maxDeviationFromCircle: number;
  allSixOnOneCircle: boolean;
}

interface PedalReading {
  feet: Pt[];
  scaleFromK: number;
  feetAreTriangleABC: boolean;
  isPedalOfKTransformed: boolean;
  gapToPedalOfKTransformed: number;
}

interface Reading {
  degenerate: false;
  lemoinePoint: Pt;
  lemoinePointBySideSquares: Pt;
  lemoineGap: number;
  lemoineConstructionAgrees: boolean;
  imageTriangle: { A2: Pt; B2: Pt; C2: Pt };
  tucker: TuckerReading;
  pedal: PedalReading;
}

interface NoFigure {
  degenerate: true;
  lemoinePoint: null;
  imageTriangle: null;
  tucker: null;
  pedal: null;
}

type Picture = Reading | NoFigure;

/** What the core's picture says about a position: K, the image, the six crossings and the pedal feet. */
function describe(C: LemoineCoreType, s: State): Picture {
  const scene = C.picture(s);
  const six = scene.six;
  const sixPoints = [six.P14, six.P15, six.P16, six.P17, six.P18, six.P19];
  const drawn = finitePt(scene.K) && sixPoints.every(finitePt) && scene.pedal.feet.every(finitePt) &&
    finitePt(scene.redCircle.center) && finitePt(scene.blueCircle.center) &&
    Number.isFinite(scene.redCircle.radius) && Number.isFinite(scene.blueCircle.radius);
  if (!drawn) {
    return { degenerate: true, lemoinePoint: null, imageTriangle: null, tucker: null, pedal: null };
  }

  const [a, b, c] = s.ABC;
  const K = scene.K;
  const bySquares = C.symmedianPoint(a, b, c);
  const kGap = dist(K, bySquares);

  const radii = sixPoints.map((p) => dist(p, scene.redCircle.center));
  const maxDeviation = Math.max(...radii.map((r) => Math.abs(r - scene.redCircle.radius)));
  const centreGap = dist(scene.redCircle.center, scene.blueCircle.center);
  const radiusGap = Math.abs(scene.redCircle.radius - scene.blueCircle.radius);

  // The feet from K to the doubled image are the feet from K to ABC moved by 2T about K.
  const pedalABC = [
    C.nearestPoint(K, b, c),
    C.nearestPoint(K, c, a),
    C.nearestPoint(K, a, b),
  ];
  const moved = pedalABC.map((p) => C.homothetic(K, p, 2 * s.T));
  const pedalGap = Math.max(...scene.pedal.feet.map((f, i) => dist(f, moved[i])));
  const abcGap = Math.max(...scene.pedal.feet.map((f, i) => dist(f, s.ABC[i])));

  return {
    degenerate: false,
    lemoinePoint: pt(K),
    lemoinePointBySideSquares: pt(bySquares),
    lemoineGap: r6(kGap),
    lemoineConstructionAgrees: kGap < 1e-3,
    imageTriangle: { A2: pt(scene.A2), B2: pt(scene.B2), C2: pt(scene.C2) },
    tucker: {
      averageImageSide: r6(six.average),
      tinyImage: six.small,
      points: {
        P14: pt(six.P14), P15: pt(six.P15), P16: pt(six.P16),
        P17: pt(six.P17), P18: pt(six.P18), P19: pt(six.P19),
      },
      circle: { centre: pt(scene.redCircle.center), radius: r6(scene.redCircle.radius) },
      secondCircle: { centre: pt(scene.blueCircle.center), radius: r6(scene.blueCircle.radius) },
      circleCentreGap: r9(centreGap),
      circleRadiusGap: r9(radiusGap),
      circlesAgree: centreGap < 1e-3 && radiusGap < 1e-3,
      maxDeviationFromCircle: r9(maxDeviation),
      allSixOnOneCircle: maxDeviation < 1e-3,
    },
    pedal: {
      feet: scene.pedal.feet.map(pt),
      scaleFromK: r6(2 * s.T),
      feetAreTriangleABC: abcGap < 1e-6,
      isPedalOfKTransformed: pedalGap < 1e-6,
      gapToPedalOfKTransformed: r9(pedalGap),
    },
  };
}

function noteFor(pic: Picture): string {
  return pic.degenerate ? DEGENERATE_NOTE : NAMING_NOTE;
}

function argPoint(v: unknown, what: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
      !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
    throw new Error(`${what} must be a point {x, y} with finite coordinates, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

/** ABC from the arguments: a corner left out keeps the applet's opening triangle's. */
function triangleFromArgs(C: LemoineCoreType, args: Json): Pt[] {
  const opening = C.start().ABC;
  return (["A", "B", "C"] as const).map((name, i) => {
    const v = args[name];
    return v === undefined || v === null ? opening[i] : argPoint(v, `argument "${name}"`);
  });
}

function showFromArgs(args: Json): Partial<Show> | undefined {
  const v = args.show;
  if (v === undefined || v === null) return undefined;
  if (!isPlain(v)) throw new Error('argument "show" must be an object of true/false switches');
  for (const key of Object.keys(v)) {
    if (!(SHOW_NAMES as readonly string[]).includes(key)) {
      throw new Error(`argument "show" has no switch "${key}": use ${SHOW_NAMES.join(", ")}`);
    }
  }
  const out: Partial<Show> = {};
  for (const name of SHOW_NAMES) {
    const on = v[name];
    if (on === undefined) continue;
    if (typeof on !== "boolean") throw new Error(`argument "show.${name}" must be true or false, got ${JSON.stringify(on)}`);
    out[name] = on;
  }
  return out;
}

function stateFromArgs(C: LemoineCoreType, args: Json): State {
  const ABC = triangleFromArgs(C, args);
  const [a, b, c] = ABC;
  if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) === 0) {
    throw new Error("A, B and C are on one line, so there is no Lemoine point");
  }
  const T = num(args, "T", C.T_START);
  if (T < C.T_MIN || T > C.T_MAX) {
    throw new Error(`argument "T" must be between ${C.T_MIN} and ${C.T_MAX}, got ${JSON.stringify(args.T)}`);
  }
  return C.start({ ABC, T, show: showFromArgs(args) });
}

export function actions(): GameActions {
  return {
    stretch_image: {
      describe:
        "Stretch triangle ABC from its Lemoine point K by T (A2 = K + T(A - K)) and report the core's picture: K, the image triangle, the six crossings of the two triangles' sides, their circle and the pedal feet. A, B, C are board points (left-out corners keep the opening triangle) and T, from -4 to 4, defaults to -0.5.",
      args: '{ "A": { "x": 440, "y": 240 }, "B": { "x": 260, "y": 343.92304845413264 }, "C": { "x": 260, "y": 136.0769515458674 }, "T": 0.5 }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args);
        const pic = describe(C, s);
        return {
          ABC: s.ABC,
          T: s.T,
          show: s.show,
          ...pic,
          note: noteFor(pic) + (pic.degenerate
            ? ""
            : " tinyImage marks that the image is small enough for the applet's parallel-line fix."),
        };
      },
    },

    sweep_stretch: {
      describe:
        "Sweep T from -4 to 4 in equal steps and check Tucker's theorem at every stretch: how far the six crossings stray from their circle, and how far the applet's two circles (through P14 P15 P16 and through P17 P18 P19) are from each other. ABC is optional and defaults to the opening triangle; steps defaults to 8.",
      args: '{ "steps": 8 }',
      run: (args) => {
        const C = core();
        const [a, b, c] = triangleFromArgs(C, args);
        if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) === 0) {
          throw new Error("A, B and C are on one line, so there is no Lemoine point");
        }
        const steps = num(args, "steps", 8);
        if (!Number.isInteger(steps) || steps < 1 || steps > 64) {
          throw new Error(`argument "steps" must be a whole number from 1 to 64, got ${JSON.stringify(args.steps)}`);
        }
        let checked = 0;
        let withoutFigure = 0;
        let worstDeviation = { T: 0, value: 0 };
        let worstCircle = { T: 0, centreGap: 0, radiusGap: 0 };
        const radii: number[] = [];
        for (let i = 0; i <= steps; i++) {
          const T = r6(C.T_MIN + ((C.T_MAX - C.T_MIN) * i) / steps);
          const scene = C.homotheticScene(a, b, c, T);
          const points = [scene.six.P14, scene.six.P15, scene.six.P16,
            scene.six.P17, scene.six.P18, scene.six.P19];
          if (!points.every(finitePt) || !finitePt(scene.redCircle.center) ||
              !finitePt(scene.blueCircle.center) || !Number.isFinite(scene.redCircle.radius) ||
              !Number.isFinite(scene.blueCircle.radius)) {
            withoutFigure++;
            continue;
          }
          checked++;
          radii.push(scene.redCircle.radius);
          const deviation = Math.max(...points.map(
            (p) => Math.abs(dist(p, scene.redCircle.center) - scene.redCircle.radius)));
          const centreGap = dist(scene.redCircle.center, scene.blueCircle.center);
          const radiusGap = Math.abs(scene.redCircle.radius - scene.blueCircle.radius);
          if (deviation > worstDeviation.value) worstDeviation = { T, value: deviation };
          if (centreGap > worstCircle.centreGap) worstCircle = { T, centreGap, radiusGap };
        }
        if (checked === 0) {
          return {
            ABC: [a, b, c],
            steps,
            stretchesChecked: 0,
            stretchesWithoutFigure: withoutFigure,
            largestDeviation: null,
            largestCircleMismatch: null,
            allConcyclic: null,
            circleRadiusRange: null,
            note: DEGENERATE_NOTE,
          };
        }
        return {
          ABC: [a, b, c],
          steps,
          stretchesChecked: checked,
          stretchesWithoutFigure: withoutFigure,
          largestDeviation: { T: worstDeviation.T, deviation: r9(worstDeviation.value) },
          largestCircleMismatch: {
            T: worstCircle.T,
            centreGap: r9(worstCircle.centreGap),
            radiusGap: r9(worstCircle.radiusGap),
          },
          allConcyclic: worstDeviation.value < 1e-3,
          circleRadiusRange: { smallest: r6(Math.min(...radii)), largest: r6(Math.max(...radii)) },
          note:
            "Tucker's theorem makes the six crossings concyclic for every T, so the deviations listed are floating-point rounding, not counterexamples; they grow with |T| because the image's coordinates do. tinyImage in stretch_image marks where the applet switches to its parallel-line fix for a near-zero image.",
        };
      },
    },
  };
}

const MAX = 1e6;

/** Rebuild the plain-data state the page saved with Track.state, refusing anything the core could not have made. */
function savedState(C: LemoineCoreType, state: Json): State {
  const bad = (why: string): never => {
    throw new Error(`saved Lemoine Homothety position: ${why}`);
  };
  const rawPoints = state.ABC;
  if (!Array.isArray(rawPoints) || rawPoints.length !== 3) {
    bad(`"ABC" must be an array of three points, got ${JSON.stringify(rawPoints)}`);
  }
  const ABC = (rawPoints as unknown[]).map((v, i): Pt => {
    if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
        !Number.isFinite(v.x) || !Number.isFinite(v.y) ||
        Math.abs(v.x) > MAX || Math.abs(v.y) > MAX) {
      bad(`"ABC"[${i}] must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = v as unknown as Pt;
    return { x: p.x, y: p.y };
  });
  const rawT = state.T;
  if (typeof rawT !== "number" || !Number.isFinite(rawT) || rawT < C.T_MIN || rawT > C.T_MAX) {
    bad(`"T" must be the stretch factor between ${C.T_MIN} and ${C.T_MAX}, got ${JSON.stringify(rawT)}`);
  }
  const rawShow = state.show;
  if (!isPlain(rawShow)) {
    bad(`"show" must hold the four true/false switches ${SHOW_NAMES.join(", ")}, got ${JSON.stringify(rawShow)}`);
  }
  const show = {} as Show;
  for (const name of SHOW_NAMES) {
    const on = (rawShow as Json)[name];
    if (typeof on !== "boolean") bad(`"show.${name}" must be true or false, got ${JSON.stringify(on)}`);
    show[name] = on as boolean;
  }
  return { ABC, T: rawT as number, show };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Lemoine Homothety state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Lemoine Homothety position must be an object with ABC, T and show");
  }
  const C = core();
  const s = savedState(C, state);
  const pic = describe(C, s);
  return {
    valid: true,
    stateVersion,
    ABC: s.ABC,
    T: s.T,
    show: s.show,
    ...pic,
    result: C.result(),
    finished: null,
    note: `${noteFor(pic)} ${DEMO_NOTE}`,
  };
}
