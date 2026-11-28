/*
 * run_game_logic actions and saved-position reader for Ortho Circle Triad.
 * The core (ortho-circle-triad/ in the site, copied into src/generated/cores/
 * at build time) does the whole construction: the three reflected circles,
 * the mirror images X, Y, Z of the circumcenter, and the article's claims.
 * Every number below comes from that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import type { GameActions, Json } from "./_shared.js";

const core = () => cores["ortho-circle-triad"].OrthoCircleTriadCore;

type Point = { x: number; y: number };

function readPoint(value: unknown, label: string): Point {
  const p = value as Json;
  if (!p || typeof p !== "object" || Array.isArray(p)
      || !Number.isFinite(Number(p.x)) || !Number.isFinite(Number(p.y))) {
    throw new Error(`${label} must be an object with numeric x and y`);
  }
  return { x: Number(p.x), y: Number(p.y) };
}

/** The three draggable corners; missing corners fall back to the core's start. */
function readTriangle(args: Json) {
  const base = core().start();
  return {
    A: args.A !== undefined && args.A !== null ? readPoint(args.A, "A") : base.A,
    B: args.B !== undefined && args.B !== null ? readPoint(args.B, "B") : base.B,
    C: args.C !== undefined && args.C !== null ? readPoint(args.C, "C") : base.C,
  };
}

const radius = (c: unknown): number | null =>
  c && typeof c === "object" && Number.isFinite((c as Json).radius as number)
    ? ((c as Json).radius as number)
    : null;

export function actions(): GameActions {
  return {
    congruent_circles: {
      describe:
        "For a triangle ABC with orthocenter H and circumcenter O, build the three circles through A·Cb·Bc, B·Ac·Ca and C·Ba·Ab and report their centres and radii. Check the theorem's headline: all three radii equal |HO|, and the mirror images X, Y, Z of O in the altitudes lie on a circle about H with that same radius.",
      args: '{ "A": {"x":200,"y":60}, "B": {"x":130,"y":200}, "C": {"x":300,"y":200} }',
      run: (args) => {
        const C = core();
        const s = readTriangle(args);
        const d = C.compute(s);
        if (!d.valid) {
          return {
            valid: false, A: s.A, B: s.B, C: s.C,
            note: "The corners are collinear or coincident, so there is no triangle and no circle to measure. Move a corner to open up the triangle.",
          };
        }
        const cl = C.claims(s);
        const HO = C.distance(d.H, d.O);
        const trio = { ACbBc: d.circles?.A, BAcCa: d.circles?.B, CBaAb: d.circles?.C };
        return {
          valid: true, A: s.A, B: s.B, C: s.C,
          circumcenter: d.O, circumradius: d.R, orthocenter: d.H,
          HO,
          circles: trio,
          radii: { ACbBc: radius(trio.ACbBc), BAcCa: radius(trio.BAcCa), CBaAb: radius(trio.CBaAb) },
          congruent: cl.headline,
          radiusIsHO: cl.radiusIsHO,
          reflectedCenters: { X: d.X, Y: d.Y, Z: d.Z },
          commonCircle: d.circles?.H,
          commonRadius: radius(d.circles?.H),
          distancesFromH: {
            HO, HX: C.distance(d.H, d.X), HY: C.distance(d.H, d.Y), HZ: C.distance(d.H, d.Z),
          },
          HOequalsHXHYHZ: cl.HOequalsHXHYHZ,
          auxiliary: d.auxiliary,
          note: cl.headline && cl.radiusIsHO
            ? `All three reflected circles have radius ${radius(trio.ACbBc)?.toFixed(2)} = |HO|. The reflected centres X, Y, Z are ${cl.HOequalsHXHYHZ ? "equidistant from H, so they share a circle centred at H" : "not all available here (a right triangle puts H on a corner)"}.`
            : "The reflected circles have collapsed for this triangle; drag a corner and try again.",
        };
      },
    },
    check_claims: {
      describe:
        "Verify every statement in the article for a triangle ABC: the circumcentre, the altitude feet, the six reflections, the three congruent circles with radius |HO|, the six length identities and the three triangle congruences. Each claim is reported as true or false.",
      args: '{ "A": {"x":200,"y":60}, "B": {"x":130,"y":200}, "C": {"x":300,"y":200} }',
      run: (args) => {
        const C = core();
        const s = readTriangle(args);
        const d = C.compute(s);
        const cl = C.claims(s);
        return {
          A: s.A, B: s.B, C: s.C,
          valid: d.valid,
          claims: cl,
          allTrue: Object.values(cl).every(Boolean),
          note: !d.valid
            ? "No triangle: every claim is false because the construction cannot be drawn."
            : Object.values(cl).every(Boolean)
              ? "Every statement in the article holds for this triangle."
              : "Some claims fail here; the auxiliary claims need X, Y, Z to exist, which a right triangle prevents.",
        };
      },
    },
  };
}

/** What the core says about the three corners saved on the page. */
export function position(state: Json, stateVersion: number): unknown {
  const C = core();
  const s = readTriangle(state);
  const d = C.compute(s);
  const cl = C.claims(s);
  const trio = d.valid ? { A: d.circles?.A, B: d.circles?.B, C: d.circles?.C } : null;
  return {
    stateVersion,
    A: s.A, B: s.B, C: s.C,
    valid: d.valid,
    circumcenter: d.valid ? d.O : null,
    circumradius: d.valid ? d.R : null,
    orthocenter: d.valid ? d.H : null,
    HO: d.valid ? C.distance(d.H, d.O) : null,
    triadRadii: trio
      ? { A: radius(trio.A), B: radius(trio.B), C: radius(trio.C) }
      : null,
    reflectedCenters: d.valid ? { X: d.X, Y: d.Y, Z: d.Z } : null,
    commonCircleRadius: d.valid ? radius(d.circles?.H) : null,
    congruent: cl.headline,
    radiusIsHO: cl.radiusIsHO,
    note: !d.valid
      ? "The saved corners do not make a triangle, so there is nothing to measure."
      : cl.headline && cl.radiusIsHO
        ? `The saved triangle shows the three congruent circles, each of radius |HO| = ${radius(trio?.A)?.toFixed(2)}.`
        : "The saved triangle is in a collapsed position where the three circles do not form.",
  };
}
