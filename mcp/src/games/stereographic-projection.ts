/*
 * run_game_logic actions and saved-position reader for Stereographic Projection.
 * Real core: stereographic-projection/stereographic-projection-core.js ->
 * src/generated/cores/ at build time; the projection, the circle on the sphere
 * and the status line come from StereographicProjectionCore. This file
 * validates and reports. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type P3 = { x: number; y: number; z: number };
type Name = "dist" | "radius" | "h";
type S = { dist: number; radius: number; h: number; transparent: boolean; moved: Name[] };
type Computed = {
  values: { dist: number; radius: number; h: number };
  apex: P3; centre: P3; plane: P3[]; onSphere: P3[]; sphereRadius: number;
};
type Core = {
  LIMITS: Record<Name, { min: number; max: number; div: number; def: number }>;
  NAMES: Name[];
  start(): S; explored(s: S): boolean; compute(s: S): Computed; describe(s: S): string;
  project(p: P3, h: number): P3; unproject(q: P3, h: number): P3;
};
const core = (): Core =>
  (cores as unknown as Record<string, { StereographicProjectionCore: Core }>)["stereographic-projection"].StereographicProjectionCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: P3) => ({ x: r6(p.x), y: r6(p.y), z: r6(p.z) });

function whole(C: Core, name: Name, v: unknown, label: string): number {
  const L = C.LIMITS[name];
  if (typeof v !== "number" || !Number.isInteger(v) || v < L.min || v > L.max) {
    throw new Error(`${label} must be a whole number from ${L.min} to ${L.max}`);
  }
  return v;
}

/** A picture from action arguments: the opening one with any slider reading replaced. */
function picture(C: Core, a: Json): S {
  const s = C.start();
  for (const k of C.NAMES) if (a[k] != null) s[k] = whole(C, k, Number(a[k]), `argument "${k}"`);
  return s;
}

function report(C: Core, s: S) {
  const d = C.compute(s), v = d.values;
  // Everything on the sphere should be at distance 1 from its centre.
  const offSphere = Math.max(...d.onSphere.map((q) => Math.abs(Math.hypot(q.x - d.centre.x, q.y - d.centre.y, q.z - d.centre.z) - 1)));
  return {
    sliders: { dist: s.dist, radius: s.radius, h: s.h },
    distanceFromO: r6(v.dist), circleRadius: r6(v.radius), sphereLift: r6(v.h),
    topPointN: pt(d.apex), sphereCentre: pt(d.centre),
    circleRadiusOnSphere: r6(d.sphereRadius),
    circleOnSphereIsGreat: Math.abs(d.sphereRadius - 1) < 1e-6,
    planeCircleRelationToO: v.radius === 0 ? "a single point"
      : v.dist < v.radius ? "goes around O" : v.dist === v.radius ? "passes through O" : "stays clear of O",
    cornersProjected: d.onSphere.length, largestDistanceFromSphereSurface: r6(offSphere),
    says: C.describe(s),
  };
}

const SLIDERS = "dist 0..90 (circle centre from O, in tenths), radius 0..190 (in fiftieths), h -100..190 (sphere lift, in hundredths), all whole numbers. Anything omitted is as the page opens.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the picture for slider readings: the circle in the plane, its image on the sphere, the radius of that image and where the circle sits relative to O, with the page's own sentence. " + SLIDERS,
      args: '{"dist":36,"radius":50,"h":0}',
      run: (args) => report(core(), picture(core(), args)),
    },
    project_point: {
      describe: "Project a point (x, z) of the plane up onto the sphere with the core and bring it back down the same ray. h is the sphere lift in real units (-1..1.9).",
      args: '{"x":1.5,"z":0.5,"h":0}',
      run: (args) => {
        const C = core(), x = num(args, "x"), z = num(args, "z"), h = num(args, "h", 0);
        if (Math.abs(x) > 1e4 || Math.abs(z) > 1e4) throw new Error('arguments "x" and "z" must be within 10000');
        if (h < -1 || h > 1.9) throw new Error('argument "h" must be from -1 to 1.9');
        const q = C.project({ x, y: 0, z }, h), back = C.unproject(q, h), c = { x: 0, y: 1 + h, z: 0 };
        return {
          planePoint: { x, z }, sphereImage: pt(q),
          distanceFromSphereCentre: r6(Math.hypot(q.x - c.x, q.y - c.y, q.z - c.z)),
          backInPlane: pt(back), roundTripError: r6(Math.hypot(back.x - x, back.z - z)),
          note: "A point's image is the one other place the ray from N meets the sphere; the way back is the same ray run in reverse.",
        };
      },
    },
    sweep_distance: {
      describe: "Hold the radius and the lift fixed and move the circle's centre from 0 to 90 on the distance slider in steps; report the radius of its image on the sphere each time and whether the circle goes around, through or clear of O. radius and h as slider readings; step 1..90.",
      args: '{"radius":50,"h":0,"step":10}',
      run: (args) => {
        const C = core(), s = picture(C, args);
        const step = num(args, "step", 10);
        if (!Number.isInteger(step) || step < 1 || step > 90) throw new Error('argument "step" must be a whole number from 1 to 90');
        const rows: unknown[] = [];
        for (let dist = C.LIMITS.dist.min; dist <= C.LIMITS.dist.max; dist += step) {
          const r = report(C, { ...s, dist });
          rows.push({ dist, circleRadiusOnSphere: r.circleRadiusOnSphere, circleOnSphereIsGreat: r.circleOnSphereIsGreat, relationToO: r.planeCircleRelationToO });
        }
        return { radius: s.radius, h: s.h, rows };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Stereographic Projection state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Stereographic Projection position must be an object");
  const C = core(), s = C.start();
  for (const k of C.NAMES) s[k] = whole(C, k, state[k], `saved ${k}`);
  if (typeof state.transparent !== "boolean") throw new Error("saved transparent must be a boolean");
  s.transparent = state.transparent;
  const moved = state.moved;
  if (!Array.isArray(moved)) throw new Error("saved moved must be a list");
  const seen: Name[] = [];
  for (const m of moved) {
    if (typeof m !== "string" || !(C.NAMES as string[]).includes(m)) throw new Error("saved moved must name only dist, radius or h");
    if (seen.includes(m as Name)) throw new Error(`saved moved lists ${m} twice`);
    seen.push(m as Name);
  }
  for (const k of C.NAMES) {
    if (s[k] !== C.LIMITS[k].def && !seen.includes(k)) throw new Error(`saved ${k} was changed but is not in moved`);
  }
  s.moved = seen;
  const explored = C.explored(s);
  return {
    stateVersion, kind: "demo", explored, slidersMoved: seen, slidersNotYetMoved: C.NAMES.filter((k) => !seen.includes(k)),
    sphereDrawn: s.transparent ? "transparent" : "solid",
    openingPicture: C.NAMES.every((k) => s[k] === C.LIMITS[k].def) && seen.length === 0,
    ...report(C, s),
    note: "A picture to explore, with no win or loss; it counts as done once all three sliders have been moved.",
  };
}
