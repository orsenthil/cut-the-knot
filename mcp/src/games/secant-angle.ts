/*
 * run_game_logic actions and saved-position reader for Secant Angle.
 *
 * The real core is secant-angle/secant-angle-core.js (global SecantAngleCore),
 * copied into src/generated/cores/ at build time. Two lines from A go through
 * B and C on a circle and meet it again at D and E (outside the circle B and C
 * are the farther points; the names change places if need be). Angle A is half
 * of arc BC plus arc DE when A is inside, half of arc BC minus arc DE when A is
 * outside, and half of arc BC when A is on the circle. An arc is measured by
 * its angle at the centre O. See _shared.ts for the shape.
 *
 * The page's own status line states the rule for the picture on screen, so the
 * reading does not hide it. Coordinates are the 400 x 320 board's, y down.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt;
  showNames: boolean; showArcs: boolean; showAngles: boolean; moves: number; explored: boolean;
};
type Arc = { start: number; sweep: number; measure: number };
type Picture = {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt;
  position: "inside" | "on" | "outside";
  touching: "B" | "C" | null;
  tangentB: boolean; tangentC: boolean; oneLine: boolean;
  arcBC: Arc; arcDE: Arc;
  angleA: number | null; angleD: number | null; angleC: number | null; formula: number | null;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; RADIUS: number; CENTER: Pt;
  start(options?: Json): State;
  move(state: State, m: Json): State | null;
  compute(state: State): Picture;
  result(state: State): string | null;
  projectToCircle(p: Pt): Pt;
  pointOnCircle(theta: number): Pt;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { SecantAngleCore: Core }>)["secant-angle"].SecantAngleCore;

const r6 = (v: number): number => {
  const n = Math.round(v * 1e6) / 1e6;
  return n === 0 ? 0 : n;
};
const deg = (a: number | null): number | null => (a === null ? null : r6((a * 180) / Math.PI));
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPoint = (v: unknown): v is Pt => isPlain(v) && isNumber(v.x) && isNumber(v.y);
const given = (v: unknown): boolean => v !== undefined && v !== null;

function plainArgs(args: unknown): Json {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  return args;
}

/** A place for A: anywhere the page lets it go. */
function aPlace(C: Core, v: unknown, name: string): Pt {
  if (!isPoint(v)) throw new Error(`${name} must be { x, y } with finite numbers, got ${JSON.stringify(v)}`);
  const right = C.WIDTH - C.MARGIN, bottom = C.HEIGHT - C.MARGIN;
  if (v.x < C.MARGIN || v.x > right || v.y < C.MARGIN || v.y > bottom) {
    throw new Error(`${name} must be on the board: x from ${C.MARGIN} to ${right}, y from ${C.MARGIN} to ${bottom}`);
  }
  return { x: v.x, y: v.y };
}

/** B or C: degrees round the circle, or a pointer { x, y } dropped onto it as a drag is. */
function rimPlace(C: Core, v: unknown, name: string): Pt {
  if (isNumber(v) && Math.abs(v) <= 3600) return C.pointOnCircle((v * Math.PI) / 180);
  if (isPoint(v)) return C.projectToCircle({ x: v.x, y: v.y });
  throw new Error(`${name} must be degrees round the circle (-3600 to 3600) or { x, y }, got ${JSON.stringify(v)}`);
}

/** The points asked for; anything left out is as in the middle opening picture. */
function picked(C: Core, args: Json): { A: Pt; B: Pt; C: Pt } {
  const open = C.start();
  return {
    A: given(args.A) ? aPlace(C, args.A, 'argument "A"') : open.A,
    B: given(args.B) ? rimPlace(C, args.B, 'argument "B"') : open.B,
    C: given(args.C) ? rimPlace(C, args.C, 'argument "C"') : open.C,
  };
}

/** Which of the chosen B and C had to change names with D or E. */
function renamed(C: Core, asked: { B: Pt; C: Pt }, s: State): string[] {
  const out: string[] = [];
  if (dist(asked.B, s.B) > 1e-6) out.push("B and D changed places: the point asked for as B is now D");
  if (dist(asked.C, s.C) > 1e-6) out.push("C and E changed places: the point asked for as C is now E");
  return out;
}

const RULES = {
  inside: "A inside the circle: angle A = (arc BC + arc DE) / 2",
  outside: "A outside the circle: angle A = (arc BC - arc DE) / 2",
  on: "A on the circle: D and E are A, and angle A = arc BC / 2 (the inscribed angle theorem)",
};

/** Everything the core finds in one picture, with angles and arcs in degrees. */
function describe(C: Core, s: State) {
  const g = C.compute(s);
  const points = { O: pt(C.CENTER), A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D), E: pt(g.E) };
  if (g.touching) {
    return {
      position: g.position, points, radius: C.RADIUS, touching: g.touching,
      arcBC: null, arcDE: null, angleA: null, angleBDC: null, angleDCA: null, formula: null, rule: null,
      notes: [`A is sitting on ${g.touching} (less than 0.75 board units apart), so there is no line to draw through them and nothing is worked out.`],
    };
  }
  const notes: string[] = [];
  const exactB = g.tangentB && dist(g.B, g.D) < 1e-3;
  const exactC = g.tangentC && dist(g.C, g.E) < 1e-3;
  for (const [near, exact, line, gap] of [
    [g.tangentB, exactB, "AB", dist(g.B, g.D)], [g.tangentC, exactC, "AC", dist(g.C, g.E)],
  ] as [boolean, boolean, string, number][]) {
    if (!near) continue;
    notes.push(exact
      ? `Line ${line} only touches the circle: it is a tangent.`
      : `The page calls line ${line} a tangent here, but it still cuts the circle in two points ${r6(gap)} board units apart (its allowance is 2).`);
  }
  if (g.oneLine) notes.push("The two lines are one straight line.");
  if (g.position === "inside" && !g.oneLine) notes.push("Triangle ADC: the exterior angle at A is angle BAC = angle BDC + angle DCA.");
  if (g.position === "outside" && !g.oneLine) notes.push("Triangle ADC: the exterior angle at D is angle BDC = angle A + angle DCA.");
  if (exactB) notes.push("With D at B, angleBDC is the angle at B between BC and the line AB carried on past B.");
  return {
    position: g.position, points, radius: C.RADIUS, touching: null,
    arcBC: deg(g.arcBC.measure), arcDE: deg(g.arcDE.measure),
    angleA: deg(g.angleA),
    // With A on the circle D is A, so BDC is angle A and nothing is left at C.
    angleBDC: deg(g.angleD), angleDCA: deg(g.angleC),
    formula: deg(g.formula),
    rule: RULES[g.position],
    notes,
  };
}

/** The tangent-and-diameter picture the page ends on, measured on its points. */
function tangentCase(C: Core, s: State) {
  const g = C.compute(s);
  const at = (v: Pt, p: Pt, q: Pt): number => {
    const ax = p.x - v.x, ay = p.y - v.y, bx = q.x - v.x, by = q.y - v.y;
    return Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by);
  };
  // E lies between B's side and C's side of the diameter, so arc BE is the central angle BOE.
  const arcBE = at(C.CENTER, g.B, g.E);
  return {
    angleABC: deg(at(g.B, g.A, g.C)),
    angleBEC: deg(at(g.E, g.B, g.C)),
    angleABE: deg(at(g.B, g.A, g.E)),
    angleBCE: deg(at(g.C, g.B, g.E)),
    arcBE: deg(arcBE),
    note:
      "AB is a tangent and BC a diameter, so angles ABC and BEC are right angles, and angle ABE = angle BCE = half of arc BE. " +
      "The original cut-the-knot page says angle ABE has the same measure as arc BE; it is half of it.",
  };
}

const isTangentDiameter = (C: Core, g: Picture): boolean =>
  !g.touching && g.position === "outside" && dist(g.B, g.D) < 1e-3 &&
  Math.abs(dist(g.B, g.C) - 2 * C.RADIUS) < 1e-6;

const PRESETS = ["onCircle", "tangent", "diameter"];

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "Set up the picture with the real core and get D, E, where A is, arcs BC and DE, angle A, angles BDC and DCA (degrees) and the rule that applies. A is { x, y } on the 400 x 320 board (centre 200,160, radius 93, y down); B and C are degrees round the circle (0 is three o'clock, turning clockwise on screen) or { x, y }. Anything left out is as in the middle opening picture. The result states the rule, so let the learner guess first.",
      args: '{"A":{"x":230,"y":180},"B":225,"C":0}',
      run: (args) => {
        const C = core();
        const asked = picked(C, plainArgs(args));
        const s = C.start(asked);
        return { ...describe(C, s), renamed: renamed(C, asked, s) };
      },
    },

    slide_a: {
      describe:
        "For the page's tip: move A along a straight line from \"from\" to \"to\" in equal steps (steps 1 to 24) with B and C chosen afresh at each place, and list arcs BC and DE and angle A, so the learner can watch the sum turn into a difference. The outside renaming (B, C are the farther points) is applied at each place. By default A runs from the centre out to the right, away from B and C, crossing the circle half way.",
      args: '{"from":{"x":200,"y":160},"to":{"x":386,"y":160},"B":225,"C":135,"steps":10}',
      run: (args) => {
        const C = core();
        const a = plainArgs(args);
        const from = given(a.from) ? aPlace(C, a.from, 'argument "from"') : { ...C.CENTER };
        const to = given(a.to) ? aPlace(C, a.to, 'argument "to"') : { x: 386, y: C.CENTER.y };
        const B = rimPlace(C, given(a.B) ? a.B : 225, 'argument "B"');
        const Cp = rimPlace(C, given(a.C) ? a.C : 135, 'argument "C"');
        const steps = given(a.steps) ? a.steps : 10;
        if (!isNumber(steps) || !Number.isInteger(steps) || steps < 1 || steps > 24) {
          throw new Error('argument "steps" must be a whole number from 1 to 24');
        }
        const rows = Array.from({ length: steps + 1 }, (_, i) => {
          const f = i / steps;
          const A = { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f };
          const s = C.start({ A, B, C: Cp });
          const d = describe(C, s);
          return {
            A: d.points.A, position: d.position, touching: d.touching,
            arcBC: d.arcBC, arcDE: d.arcDE, angleA: d.angleA, formula: d.formula,
            renamed: renamed(C, { B, C: Cp }, s),
          };
        });
        return { rows, rules: RULES };
      },
    },

    special_picture: {
      describe:
        "Press one of the page's buttons on a picture: which = \"onCircle\" (Put A on the circle), \"tangent\" (Make AB touch) or \"diameter\" (Touch, with C across). A, B, C as in measure. The diameter picture also reports angles ABC, BEC, ABE, BCE and arc BE; it answers how angle ABE compares with arc BE.",
      args: '{"which":"diameter"}',
      run: (args) => {
        const C = core();
        const a = plainArgs(args);
        if (typeof a.which !== "string" || !PRESETS.includes(a.which)) {
          throw new Error(`argument "which" must be one of ${PRESETS.join(", ")}`);
        }
        const next = C.move(C.start(picked(C, a)), { type: "preset", which: a.which });
        if (!next) throw new Error("the page cannot make that picture from these points");
        return {
          which: a.which,
          ...describe(C, next),
          ...(a.which === "diameter" ? { tangentAndDiameter: tangentCase(C, next) } : {}),
        };
      },
    },

    check_rules: {
      describe:
        "Test the page's rules numerically on many pseudo-random pictures (count 10 to 2000, whole-number seed): angle A against the sum or difference rule, angles BDC and DCA against half their arcs, and the exterior angle relation in triangle ADC. Reports the largest miss in degrees. Evidence, not a proof; it gives the rules away.",
      args: '{"count":500,"seed":1}',
      run: (args) => {
        const C = core();
        const a = plainArgs(args);
        const count = given(a.count) ? a.count : 500;
        const seed = given(a.seed) ? a.seed : 1;
        if (!isNumber(count) || !Number.isInteger(count) || count < 10 || count > 2000) {
          throw new Error('argument "count" must be a whole number from 10 to 2000');
        }
        if (!isNumber(seed) || !Number.isInteger(seed) || seed < 0 || seed > 1e9) {
          throw new Error('argument "seed" must be a whole number from 0 to 1000000000');
        }
        let x = seed % 2147483646 + 1;
        const random = (): number => (x = (x * 48271) % 2147483647) / 2147483647;
        const tally = { inside: 0, outside: 0, on: 0 };
        let skipped = 0, rule = 0, inscribed = 0, exterior = 0;
        for (let i = 0; i < count; i++) {
          // Every fifth picture puts A on the circle, which chance would never do.
          const A = i % 5 === 4
            ? C.pointOnCircle(random() * 2 * Math.PI)
            : { x: C.MARGIN + random() * (C.WIDTH - 2 * C.MARGIN), y: C.MARGIN + random() * (C.HEIGHT - 2 * C.MARGIN) };
          const g = C.compute(C.start({ A, B: C.pointOnCircle(random() * 2 * Math.PI), C: C.pointOnCircle(random() * 2 * Math.PI) }));
          const { angleA, angleD, angleC, formula } = g;
          if (g.touching || g.oneLine || angleA === null || angleD === null || angleC === null || formula === null) {
            skipped++;
            continue;
          }
          tally[g.position]++;
          rule = Math.max(rule, Math.abs(angleA - formula));
          inscribed = Math.max(inscribed, Math.abs(angleD - g.arcBC.measure / 2), Math.abs(angleC - g.arcDE.measure / 2));
          const whole = g.position === "outside" ? angleD - angleC : angleD + angleC;
          exterior = Math.max(exterior, Math.abs(angleA - whole));
        }
        return {
          tested: tally, skipped,
          largestMissDegrees: { angleARule: deg(rule), inscribedAngles: deg(inscribed), exteriorAngle: deg(exterior) },
          rules: RULES,
        };
      },
    },
  };
}

/** The saved picture, checked, then read by the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Secant Angle state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const C = core();
  const A = aPlace(C, state.A, "saved A");
  const { B, C: Cp, showNames, showArcs, showAngles, moves, explored } = state;
  if (!isPoint(B) || !isPoint(Cp)) throw new Error("saved B and C must be { x, y } with finite numbers");
  if (typeof showNames !== "boolean" || typeof showArcs !== "boolean" || typeof showAngles !== "boolean" ||
      typeof explored !== "boolean") {
    throw new Error("saved showNames, showArcs, showAngles and explored must be true or false");
  }
  if (!isNumber(moves) || !Number.isInteger(moves) || moves < 0) {
    throw new Error("saved moves must be a whole number, 0 or more");
  }
  if (explored !== moves > 0) throw new Error("saved explored does not agree with saved moves");
  const s: State = {
    A, B: { x: B.x, y: B.y }, C: { x: Cp.x, y: Cp.y }, showNames, showArcs, showAngles, moves, explored,
  };
  // The core settles every picture it saves: B and C on the circle, the farther
  // points when A is outside, and an A that is all but on the circle put on it.
  const settled = C.start({ A: s.A, B: s.B, C: s.C });
  if (dist(settled.A, s.A) > 1e-6) throw new Error("saved A is almost on the circle but not on it");
  if (dist(settled.B, s.B) > 1e-6 || dist(settled.C, s.C) > 1e-6) {
    throw new Error("saved B and C must be on the circle, and the farther points when A is outside it");
  }
  const picture = describe(C, s);
  const g = C.compute(s);
  return {
    ...picture,
    showNames, showArcs, showAngles, moves, explored,
    result: C.result(s),
    ...(isTangentDiameter(C, g) ? { tangentAndDiameter: tangentCase(C, s) } : {}),
    forTheTutor:
      "There is nothing to win or lose. " +
      (g.touching
        ? "Ask the learner to move A off that point first."
        : "The status line on the page shows the rule for this picture. Ask why it holds: draw DC and ask which arc angle BDC stands on, " +
          "then which arc angle DCA stands on, then how the angles of triangle ADC fit together. " +
          (g.position === "on"
            ? "Then ask what changes when A leaves the circle, inwards or outwards."
            : "Then ask what changes when A crosses to the other side of the circle.")),
  };
}
