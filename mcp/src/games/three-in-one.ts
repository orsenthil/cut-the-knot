/*
 * run_game_logic actions and saved-position reader for Three in One.
 *
 * Everything is computed with the game's real core
 * (three-in-one/three-in-one-core.js, copied into src/generated/cores/ at build
 * time as cores["three-in-one"]).
 *
 * A triangle ABC and a point K. The lines AK, BK, CK meet the opposite sides
 * at D (on BC), E (on CA) and F (on AB). One diagram, three classical facts:
 *
 *   Ceva      (AF/FB)(BD/DC)(CE/EA) = 1 exactly when AD, BE, CF meet at K.
 *   Menelaus  the line F-C-K across triangle ABD gives
 *             (AF/FB)(BC/CD)(DK/KA) = -1.
 *   van Obel  AK/KD = AE/EC + AF/FB.
 *
 * The applet's two proof modes draw the standard auxiliary lines:
 *   Proof #1: through A parallel to BC, meeting BE at G and CF at H.
 *   Proof #2: through C parallel to BK, meeting AK at D′.
 *
 * Ratios are signed, as on the page: positive when the point between the two
 * ends, negative on an extension, so Ceva's product is +1 and Menelaus's -1
 * wherever K is dragged (K off the sides, where a ratio is 0 or infinite).
 * Coordinates are board units: x to the right, y downwards, canvas 400 x 300.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import type { GameActions, Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface ThreeInOneState { A: Pt; B: Pt; C: Pt; K: Pt; }
interface Feet { D: Pt | null; E: Pt | null; F: Pt | null; }
interface Ratios {
  finite: boolean;
  inside: boolean;
  ceva: number;
  cevaLengths: number;
  vanObelLeft: number;
  vanObelRight: number;
  menelaus: number;
}
interface Claims {
  feetFinite: boolean;
  feetOnCevians: boolean;
  feetOnSides: boolean;
  ceva: boolean;
  vanObel: boolean;
  menelaus: boolean;
  proof1: boolean;
  proof2: boolean;
}

interface ThreeInOneCoreType {
  PARALLEL: number;
  PARALLEL_EPS: number;
  start(options?: { width?: number; height?: number }): ThreeInOneState;
  clone(s: ThreeInOneState): ThreeInOneState;
  feet(s: ThreeInOneState): Feet;
  proof1(s: ThreeInOneState): { P: Pt; G: Pt | null; H: Pt | null };
  proof2(s: ThreeInOneState): { P: Pt | null; Dp: Pt | null };
  ratios(s: ThreeInOneState): Ratios;
  claims(s: ThreeInOneState): Claims;
  intersect(p1: Pt, p2: Pt, p3: Pt, p4: Pt): Pt | null;
  parallelTo(p: Pt, q: Pt, r: Pt): Pt;
  signedRatio(P: Pt, Q: Pt, R: Pt): number;
  insideTriangle(s: ThreeInOneState): boolean;
  legalMoves(): string[];
  movePoint(s: ThreeInOneState, name: string, p: Pt): ThreeInOneState;
  move(s: ThreeInOneState, m: { name: string; point: Pt }): ThreeInOneState | null;
  dist(p: Pt, q: Pt): number;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): ThreeInOneCoreType => {
  const entry = (cores as unknown as Record<string, { ThreeInOneCore: ThreeInOneCoreType } | undefined>)["three-in-one"];
  if (!entry?.ThreeInOneCore) {
    throw new Error(
      'the generated cores have no "three-in-one" entry yet: add ' +
      '"three-in-one/three-in-one-core.js": ["ThreeInOneCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.ThreeInOneCore;
};

const MODES = ["plain", "proof1", "proof2"] as const;
type Mode = (typeof MODES)[number];

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const maybePt = (p: Pt | null | undefined): Pt | null => (p && finite(p.x) && finite(p.y) ? pt(p) : null);
const maybeNum = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);

const NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 300. D = AK ∩ BC, E = BK ∩ CA, F = CK ∩ AB. " +
  "Ceva's product (AF/FB)(BD/DC)(CE/EA) is +1 when the three cevians meet; Menelaus's product along the line " +
  "F-C-K in triangle ABD is -1; van Obel says AK/KD = AE/EC + AF/FB. Ratios are signed: positive when K is " +
  "inside the triangle, negative on an extension, and not finite when a cevian is parallel to a side.";

/** The picture the core computes from a position, rounded for reading. */
function reading(Core: ThreeInOneCoreType, s: ThreeInOneState): Json {
  const feet = Core.feet(s);
  const r = Core.ratios(s);
  const c = Core.claims(s);
  const p1 = Core.proof1(s);
  const p2 = Core.proof2(s);
  return {
    A: pt(s.A),
    B: pt(s.B),
    C: pt(s.C),
    K: pt(s.K),
    KInsideTriangle: r.inside,
    feetFinite: r.finite,
    feet: { D: maybePt(feet.D), E: maybePt(feet.E), F: maybePt(feet.F) },
    ratios: {
      ceva: maybeNum(r.ceva),
      cevaWithLengths: maybeNum(r.cevaLengths),
      menelaus: maybeNum(r.menelaus),
      vanObelLeft: maybeNum(r.vanObelLeft),
      vanObelRight: maybeNum(r.vanObelRight),
    },
    cevaHolds: c.ceva,
    menelausHolds: c.menelaus,
    vanObelHolds: c.vanObel,
    proof1: { P: maybePt(p1.P), G: maybePt(p1.G), H: maybePt(p1.H), holds: c.proof1 },
    proof2: { P: maybePt(p2.P), Dp: maybePt(p2.Dp), holds: c.proof2 },
  };
}

/** One point argument: [x, y] or {x, y}; a missing one keeps the opening position's. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  const pair: unknown[] | null = Array.isArray(v) ? v : isPlain(v) ? [v["x"], v["y"]] : null;
  if (!pair || pair.length !== 2) {
    throw new Error(`argument "${key}" must be an [x, y] pair, got ${JSON.stringify(v)}`);
  }
  const [x, y] = pair.map(Number);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" must be an [x, y] pair of finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function stateFrom(Core: ThreeInOneCoreType, args: Json): ThreeInOneState {
  const base = Core.start();
  return {
    A: pointArg(args, "A", base.A),
    B: pointArg(args, "B", base.B),
    C: pointArg(args, "C", base.C),
    K: pointArg(args, "K", base.K),
  };
}

/** "proof1" or "proof2", also accepting 1, 2, "1", "2" and the page's "Proof #1" spelling. */
function whichProof(v: unknown): "proof1" | "proof2" {
  if (v === undefined || v === null) return "proof1";
  const s = String(v).toLowerCase().replace(/[\s#_-]/g, "");
  if (s === "1" || s === "proof1") return "proof1";
  if (s === "2" || s === "proof2") return "proof2";
  throw new Error(`argument "which" must be "proof1" or "proof2", got ${JSON.stringify(v)}`);
}

/**
 * The page saves only the four points (Track.state(state)), so a saved mode is
 * optional; when it is there, accept 0-2 or the mode's name.
 */
function modeOf(v: unknown): Mode {
  if (v === undefined || v === null) return "plain";
  if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < MODES.length) return MODES[v];
  if (typeof v === "string") {
    const i = (MODES as readonly string[]).indexOf(v.toLowerCase());
    if (i >= 0) return MODES[i];
  }
  throw new Error(
    `saved Three in One position: "mode" must be one of ${MODES.join(", ")} or 0-2, got ${JSON.stringify(v)}`,
  );
}

export function actions(): GameActions {
  return {
    ratios: {
      describe:
        "For a triangle A, B, C and a point K, compute the feet D = AK ∩ BC, E = BK ∩ CA, F = CK ∩ AB and the numbers behind the three theorems in the picture: Ceva's product (AF/FB)(BD/DC)(CE/EA), Menelaus's product (AF/FB)(BC/CD)(DK/KA) along the line F-C-K in triangle ABD, and van Obel's AK/KD against AE/EC + AF/FB. Also says whether each identity holds and whether K is inside the triangle. Points are [x, y] in board units; omit one to keep the opening position's.",
      args: '{ "A": [174, 99], "B": [260, 150], "C": [171, 201], "K": [200.667, 150] }',
      run: (args) => {
        const Core = core();
        const s = stateFrom(Core, args);
        return { ...reading(Core, s), note: NOTE };
      },
    },

    proof: {
      describe:
        "Draw one of the applet's two proofs for a triangle and point K. Proof #1 is the line through A parallel to BC, meeting BE at G and CF at H; Proof #2 is the line through C parallel to BK, meeting AK at D′. Returns the auxiliary points (P is on the parallel) and whether the proof's ratio equalities check out numerically. `which` is \"proof1\" or \"proof2\"; points are [x, y] in board units.",
      args: '{ "which": "proof1", "A": [174, 99], "B": [260, 150], "C": [171, 201], "K": [200.667, 150] }',
      run: (args) => {
        const Core = core();
        const which = whichProof(args["which"]);
        const s = stateFrom(Core, args);
        const r = reading(Core, s);
        const proof = r[which] as Json;
        return {
          which,
          ...r,
          holds: proof["holds"],
          note: which === "proof1"
            ? "Proof #1: GH runs through A parallel to BC, so AF/FB = AH/BC and CE/EA = BC/AG; with BD/DC = AG/AH the product is 1. " + NOTE
            : "Proof #2: CD′ is parallel to BK, so AE/EC = AK/KD′; adding AF/FB gives van Obel, AK/KD = AE/EC + AF/FB. " + NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three in One state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Three in One position must be an object");
  const Core = core();
  const bad = (why: string): never => {
    throw new Error(`saved Three in One position: ${why}`);
  };
  const point = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };
  const s: ThreeInOneState = { A: point("A"), B: point("B"), C: point("C"), K: point("K") };
  const mode = modeOf(state.mode);
  return {
    valid: true,
    mode,
    ...reading(Core, s),
    result: null,
    finished: null,
    note:
      "An exploration with no win or loss: Three in One is a demonstration of Ceva, Menelaus and van Obel. " +
      "mode is the proof picture the page was showing; it defaults to plain because the page saves only the four points. " +
      NOTE,
  };
}
