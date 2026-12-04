/*
 * run_game_logic actions and saved-position reader for Secant, Tangents and
 * Orthogonality.
 *
 * The real core is secant-and-tangents-2/secant-and-tangents-2-core.js (global
 * SecantAndTangents2Core), copied into src/generated/cores/ at build time.
 * A, B, C fix a circle with centre O. The tangent at A meets line BC at P, the
 * tangents at B and C meet at X, and AX is at right angles to OP; D is where
 * those two lines cross. It is a demonstration: no win or loss.
 *
 * The core keeps the applet's cut-off (two lines whose direction cross product
 * is under 1 do not meet), so it also leaves points out when they are only
 * nearly impossible; its status line says "or nearly". This module tests the
 * exact conditions itself: P is truly missing only when AB = AC, X only when
 * angle BAC is a right angle.
 *
 * The page's maths section notes that the original proof misnames two angles:
 * phi is angle APO (not AOP) and beta is angle CPO (not COP). See _shared.ts
 * for the shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Name = "A" | "B" | "C";
type State = { A: Pt; B: Pt; C: Pt; showNames: boolean; showHint: boolean };
type Line = [Pt, Pt] | null;
type Geometry = {
  shape: "ok" | "line" | "no-p" | "no-x" | "neither";
  circle: (Pt & { r: number }) | null;
  tangentA: Line; tangentB: Line; tangentC: Line; BC: Line; OP: Line; AX: Line;
  X: Pt | null; P: Pt | null; D: Pt | null; angle: number | null;
};
type Core = {
  VIEW: { width: number; height: number };
  start(options?: Json): State;
  lineAngle(a: Pt, b: Pt, c: Pt, d: Pt): number;
  geometry(state: State): Geometry;
  hintMarks(g: Geometry): Pt[][];
  status(g: Geometry): string;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { SecantAndTangents2Core: Core }>)["secant-and-tangents-2"]
    .SecantAndTangents2Core;

const NAMES: Name[] = ["A", "B", "C"];
/** Relative tolerance for "exactly": rounding noise only. */
const EXACT = 1e-9;

const r6 = (v: number): number => {
  const n = Math.round(v * 1e6) / 1e6;
  return n === 0 ? 0 : n;
};
const pt = (p: Pt | null): Pt | null => (p ? { x: r6(p.x), y: r6(p.y) } : null);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const sub = (p: Pt, q: Pt): Pt => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (u: Pt, v: Pt): number => u.x * v.x + u.y * v.y;
const cross = (u: Pt, v: Pt): number => u.x * v.y - u.y * v.x;
const len = (u: Pt): number => Math.hypot(u.x, u.y);
const dist = (p: Pt, q: Pt): number => len(sub(p, q));
/** The angle at v between the directions to p and q, in degrees, 0 to 180. */
const angleAt = (v: Pt, p: Pt, q: Pt): number => {
  const a = sub(p, v), b = sub(q, v);
  return Math.atan2(Math.abs(cross(a, b)), dot(a, b)) * 180 / Math.PI;
};

/** A point of the board given by a caller or a saved record. */
function boardPoint(C: Core, v: unknown, name: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
      !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
    throw new Error(`${name} must be { x, y } with finite numbers, got ${JSON.stringify(v)}`);
  }
  const { width, height } = C.VIEW;
  if (v.x < 0 || v.x > width || v.y < 0 || v.y > height) {
    throw new Error(`${name} must be on the board (x 0 to ${width}, y 0 to ${height}), got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

/** A, B, C from the arguments; any left out are those of the opening picture. */
function pictureArg(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const s = C.start();
  for (const n of NAMES) {
    if (args[n] !== undefined && args[n] !== null) s[n] = boardPoint(C, args[n], `argument "${n}"`);
  }
  return s;
}

/** The exact facts about three points, free of the applet's cut-off. */
function facts(s: State) {
  const AB = dist(s.A, s.B), AC = dist(s.A, s.C), BC = dist(s.B, s.C);
  const coinciding: string[] = [];
  if (AB <= EXACT) coinciding.push("A and B");
  if (BC <= EXACT) coinciding.push("B and C");
  if (AC <= EXACT) coinciding.push("A and C");
  const twiceArea = Math.abs(cross(sub(s.B, s.A), sub(s.C, s.A)));
  const distinct = coinciding.length === 0;
  const inLine = !distinct || twiceArea <= EXACT * AB * AC;
  return {
    AB, AC, BC, coinciding, twiceArea, inLine,
    angleBAC: distinct ? angleAt(s.A, s.B, s.C) : null,
    tangentParallel: !inLine && Math.abs(AB - AC) <= EXACT * Math.max(AB, AC),
    diameter: !inLine && Math.abs(dot(sub(s.B, s.A), sub(s.C, s.A))) <= EXACT * AB * AC,
  };
}

/** Why the picture lacks a circle, P or X, in words that are exactly true. */
function missing(s: State, g: Geometry): { what: string; exact: boolean; why: string }[] {
  const f = facts(s);
  if (!g.circle) {
    if (f.coinciding.length) {
      return [{ what: "circle", exact: true, why: `${f.coinciding.join(", ")} are at the same place, so the three points do not fix one circle.` }];
    }
    if (f.inLine) return [{ what: "circle", exact: true, why: "A, B and C lie on one straight line, so no circle goes through them." }];
    return [{
      what: "circle", exact: false,
      why: `A, B and C are not exactly in line, so a circle does go through them, but triangle ABC is so flat or small (twice its area is ${f.twiceArea.toPrecision(3)} square units, under the old applet's limit of 1) that the page draws none.`,
    }];
  }
  const out: { what: string; exact: boolean; why: string }[] = [];
  if (!g.P) {
    out.push(f.tangentParallel
      ? { what: "P", exact: true, why: "AB = AC: A is halfway round an arc from B to C, so the tangent at A is parallel to line BC and there is no P." }
      : {
        what: "P", exact: false,
        why: `AB and AC are not exactly equal (they differ by ${Math.abs(f.AB - f.AC).toPrecision(3)} board units), so in exact geometry the tangent at A does meet line BC. The page leaves P out because of the old applet's cut-off (lines whose direction cross product is under 1 are treated as parallel), which also catches short or nearly parallel lines.`,
      });
  }
  if (!g.X) {
    out.push(f.diameter
      ? { what: "X", exact: true, why: "Angle BAC is a right angle, so BC is a diameter: the tangents at B and C are parallel and there is no X." }
      : {
        what: "X", exact: false,
        why: `Angle BAC is not exactly 90° (it is ${Math.abs((f.angleBAC as number) - 90).toPrecision(3)}° away), so BC is not a diameter and in exact geometry the tangents at B and C do meet. The page leaves X out because of the old applet's cut-off (lines whose direction cross product is under 1 are treated as parallel), which also catches a small circle or B very close to C.`,
      });
  }
  return out;
}

const onBoard = (C: Core, p: Pt): boolean => p.x >= 0 && p.x <= C.VIEW.width && p.y >= 0 && p.y <= C.VIEW.height;

/** Everything about one picture, from the core's geometry. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const O: Pt | null = g.circle ? { x: g.circle.x, y: g.circle.y } : null;
  const gone = missing(s, g);
  const drawn = ([
    ["the circle", g.circle], ["line BC", g.BC], ["the tangent at A", g.tangentA],
    ["the tangent at B", g.tangentB], ["the tangent at C", g.tangentC],
    ["line OP", g.OP], ["line AX", g.AX],
  ] as [string, unknown][]).filter(([, v]) => v).map(([k]) => k);
  const named = { O, P: g.P, X: g.X, crossing: g.D };
  return {
    shape: g.shape,
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    O: pt(O), radius: g.circle ? r6(g.circle.r) : null,
    P: pt(g.P), X: pt(g.X), D: pt(g.D),
    angleBetweenAXandOP: g.angle === null ? null : r6(g.angle),
    linesInThePicture: drawn,
    offTheBoard: Object.entries(named).filter(([, p]) => p && !onBoard(C, p)).map(([k]) => k),
    missing: gone,
    lineUnderThePicture: C.status(g),
  };
}

const gapText = (s: State, g: Geometry): string =>
  missing(s, g).map((m) => m.why).join(" ") || "the point is missing";

/** The numbers behind the proof with poles and polars. */
function polar(C: Core, s: State) {
  const g = C.geometry(s);
  if (g.shape !== "ok" || !g.circle || !g.P || !g.X || !g.D) {
    throw new Error(`this needs both P and X and the crossing of AX with OP. ${gapText(s, g)}`);
  }
  const O = { x: g.circle.x, y: g.circle.y };
  const OP = sub(g.P, O);
  const other = { x: 2 * g.D.x - s.A.x, y: 2 * g.D.y - s.A.y };
  const toOther = sub(other, O), along = sub(g.P, other);
  return {
    radiusSquared: r6(g.circle.r ** 2),
    OAdotOP: r6(dot(sub(s.A, O), OP)),
    OXdotOP: r6(dot(sub(g.X, O), OP)),
    OPtimesOD: r6(len(OP) * dist(O, g.D)),
    D: pt(g.D),
    otherTangentPointFromP: pt(other),
    itsDistanceFromO: r6(dist(O, other)),
    angleBetweenItsRadiusAndItsLineToP: len(along) > 0 && len(toOther) > 0
      ? r6(C.lineAngle(O, other, other, g.P)) : null,
    note: "A point Q is on the polar of P when OQ dot OP = radius squared. A and X both pass the test, so AX is the polar of P, which stands at right angles to OP. The same line goes through the other point where a tangent from P touches the circle.",
  };
}

/** The page's proof with sines, with the corrected and the original angle names. */
function sines(C: Core, s: State) {
  const g = C.geometry(s);
  if (g.shape !== "ok" || !g.circle || !g.P || !g.X) {
    throw new Error(`the proof needs both P and X. ${gapText(s, g)}`);
  }
  const O = { x: g.circle.x, y: g.circle.y }, P = g.P, X = g.X, R = g.circle.r;
  const OP = dist(O, P), OX = dist(O, X);
  const rad = Math.PI / 180;
  const phi = angleAt(P, s.A, O) * rad, alpha = angleAt(s.C, P, O) * rad, beta = angleAt(P, s.C, O) * rad;
  const fromP = (q: Pt) => dot(sub(q, P), sub(O, P)) / OP;
  const printedPhi = angleAt(O, s.A, P) * rad, printedBeta = angleAt(O, s.C, P) * rad;
  return {
    anglesInDegrees: { APO: r6(phi / rad), PCO: r6(alpha / rad), CPO: r6(beta / rad) },
    OA: r6(R), OPsinAPO: r6(OP * Math.sin(phi)),
    OPoverSinPCO: r6(OP / Math.sin(alpha)), OCoverSinCPO: r6(R / Math.sin(beta)),
    OX: r6(OX), OCoverSinPCO: r6(R / Math.sin(alpha)),
    PAfoot: r6(fromP(s.A)), PXfoot: r6(fromP(X)), OPcosSquaredAPO: r6(OP * Math.cos(phi) ** 2),
    withTheOriginalPagesNames: {
      AOPinDegrees: r6(printedPhi / rad), COPinDegrees: r6(printedBeta / rad),
      OPsinAOP: r6(OP * Math.sin(printedPhi)), shouldEqualOA: r6(R),
      OCoverSinCOP: Math.sin(printedBeta) > EXACT ? r6(R / Math.sin(printedBeta)) : null,
      shouldEqualOPoverSinPCO: r6(OP / Math.sin(alpha)),
    },
    note: "With phi = angle APO and beta = angle CPO the feet of A and X on OP are the same point, OP cos^2(phi) from P. The original page names these angles AOP and COP; with those names its first two formulas fail except in special positions.",
  };
}

/** Pictures on the opening circle that close in on a missing X or P. */
function approach(C: Core, which: "X" | "P", offsets: number[]) {
  const s0 = C.start();
  const c = C.geometry(s0).circle as Pt & { r: number };
  const on = (a: number): Pt => ({ x: c.x + c.r * Math.cos(a), y: c.y + c.r * Math.sin(a) });
  const B = 1.2; // radians, where the opening picture puts B
  return offsets.map((degrees) => {
    const d = degrees * Math.PI / 180;
    const s: State = which === "X"
      ? { ...s0, B: on(B), C: on(B + Math.PI - d) }
      : { ...s0, A: on((B + 2.9) / 2 + Math.PI + d), B: on(B), C: on(2.9) };
    const g = C.geometry(s);
    const O = { x: c.x, y: c.y };
    const far = which === "X" ? g.X : g.P;
    return {
      degreesFromTheMissingPlace: degrees,
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      shape: g.shape,
      distanceFromOto: which,
      distance: far ? r6(dist(O, far)) : null,
      angleBetweenAXandBC: g.AX ? r6(C.lineAngle(g.AX[0], g.AX[1], s.B, s.C)) : null,
      distanceFromOtoLineAX: g.AX
        ? r6(Math.abs(cross(sub(g.AX[1], g.AX[0]), sub(O, g.AX[0]))) / dist(g.AX[0], g.AX[1])) : null,
      angleBetweenAXandOP: g.angle === null ? null : r6(g.angle),
    };
  });
}

export function actions(): GameActions {
  return {
    construct: {
      describe:
        "Build the picture with the real core from A, B, C (each { x, y } on the 500 x 450 board, y down; any left out are as in the opening picture): circle, centre O, P, X, the crossing D of AX with OP, the angle between those lines, the page's status line, and the exact reason for anything missing. This shows the right angle.",
      args: '{"A":{"x":250,"y":280},"B":{"x":200,"y":330},"C":{"x":80,"y":265}}',
      run: (args) => {
        const C = core();
        return reading(C, pictureArg(C, args));
      },
    },

    try_random_pictures: {
      describe:
        "Test the theorem with the real core on pseudo-random pictures (trials 1 to 40, default 8; seed a whole number from 1 to 1000000): the angle between AX and OP in each. Evidence, not a proof.",
      args: '{"trials":8,"seed":1}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const trials = num(args, "trials", 8), seed = num(args, "seed", 1);
        if (!Number.isInteger(trials) || trials < 1 || trials > 40) throw new Error('argument "trials" must be a whole number from 1 to 40');
        if (!Number.isInteger(seed) || seed < 1 || seed > 1000000) throw new Error('argument "seed" must be a whole number from 1 to 1000000');
        const C = core();
        let x = seed;
        const random = () => (x = (x * 48271) % 2147483647) / 2147483647;
        for (let i = 0; i < 5; i++) random();
        const pick = (): Pt => ({ x: r6(random() * C.VIEW.width), y: r6(random() * C.VIEW.height) });
        const rows = [];
        for (let i = 0; i < trials; i++) {
          const s: State = { ...C.start(), A: pick(), B: pick(), C: pick() };
          const g = C.geometry(s);
          rows.push({
            A: s.A, B: s.B, C: s.C, shape: g.shape,
            angleBetweenAXandOP: g.angle === null ? null : r6(g.angle),
          });
        }
        return { rows };
      },
    },

    polar_facts: {
      describe:
        "The numbers behind the pole and polar proof at one picture (A, B, C as in construct): OA dot OP, OX dot OP and OP times OD against the radius squared, and the other point where a tangent from P touches the circle. This gives the proof away, so let the learner think first.",
      args: '{"A":{"x":250,"y":280},"B":{"x":200,"y":330},"C":{"x":80,"y":265}}',
      run: (args) => {
        const C = core();
        return polar(C, pictureArg(C, args));
      },
    },

    sine_proof: {
      describe:
        "Evaluate each step of the page's proof with sines at one picture (A, B, C as in construct; both P and X are needed), and show that the angle names printed on the original cut-the-knot page do not satisfy its formulas. This gives the proof away.",
      args: "{}",
      run: (args) => {
        const C = core();
        return sines(C, pictureArg(C, args));
      },
    },

    approach_missing: {
      describe:
        'What happens near a missing point, on the opening circle. missing: "X" turns C towards the far end of the diameter through B; "P" moves A towards the middle of an arc from B to C. offsets: 1 to 12 angles in degrees (0 to 60) from that place; 0 is the missing case itself.',
      args: '{"missing":"X","offsets":[20,5,1,0.1,0]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const which = args.missing ?? "X";
        if (which !== "X" && which !== "P") throw new Error('argument "missing" must be "X" or "P"');
        const v = args.offsets ?? [20, 5, 1, 0.1, 0];
        if (!Array.isArray(v) || v.length < 1 || v.length > 12 ||
            !v.every((x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 60)) {
          throw new Error('argument "offsets" must be an array of 1 to 12 numbers from 0 to 60');
        }
        return { missing: which, rows: approach(core(), which, v as number[]) };
      },
    },
  };
}

/** The saved picture, checked, then rebuilt by the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Secant, Tangents and Orthogonality state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const C = core();
  const { showNames, showHint } = state;
  if (typeof showNames !== "boolean" || typeof showHint !== "boolean") {
    throw new Error("saved showNames and showHint must be true or false");
  }
  const s: State = {
    A: boardPoint(C, state.A, "saved A"),
    B: boardPoint(C, state.B, "saved B"),
    C: boardPoint(C, state.C, "saved C"),
    showNames, showHint,
  };
  const g = C.geometry(s);
  const marks = C.hintMarks(g).length;
  const picture = reading(C, s);
  return {
    ...picture,
    showNames, showHint,
    hintMarksInThePicture: showHint ? marks : 0,
    colours: "Green: the tangent at A and line BC. Grey: the tangents at B and C. Red: lines OP and AX. Only A, B and C can be moved.",
    forTheTutor:
      "A demonstration with nothing to win. " +
      (g.shape === "ok"
        ? "The line under the picture already reports the angle between the red lines, so ask the learner to move the blue points, say what stays the same, and then why. For a hint, ask which lines go through P and what the tangents from X have to do with line BC."
        : "Something is missing in this picture (see 'missing'). Ask the learner why it has run away, then suggest moving a point slightly and watching what returns.") +
      " construct, approach_missing, polar_facts and sine_proof compute from the game's core.",
  };
}
