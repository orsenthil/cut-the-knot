/*
 * Actions and saved-position reader for Similar Triangles. Every figure comes
 * from the page's core (copied into src/generated at build time). See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type T = [P, P, P];
type S = { width: number; height: number; points: [T, T]; lambda: number; hint: boolean };
type Core = {
  WIDTH: number; HEIGHT: number;
  start(): S; option(p: S, k: string, v: number): S; midpoints(p: S): T;
  dist(a: P, b: P): number; shape(t: T): P; similarityError(p: S): number; describe(p: S): string;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SimilarTrianglesCore: Core }>)["similar-triangles"].SimilarTrianglesCore;
const safe = (n: number): number | null => (Number.isFinite(n) ? n : null);
const ratioOf = (c: Core, t: T) => { const r = c.shape(t); return { re: safe(r.x), im: safe(r.y) }; };
function point(v: unknown, label: string): P {
  const o = v as { x?: unknown; y?: unknown } | null;
  if (!o || typeof o !== "object" || typeof o.x !== "number" || !Number.isFinite(o.x) || typeof o.y !== "number" || !Number.isFinite(o.y)) throw new Error(`${label} needs finite x and y`);
  return { x: o.x, y: o.y };
}
function triangle(v: unknown, label: string): T {
  if (!Array.isArray(v) || v.length !== 3) throw new Error(`${label} must be three points`);
  return [point(v[0], `${label}[0]`), point(v[1], `${label}[1]`), point(v[2], `${label}[2]`)];
}

export function actions(): GameActions {
  const c = core();
  return {
    complex_ratio: {
      describe: "Compute the single complex number r = (B-A)/(C-A) that records a triangle's shape: its size is AB/AC, its angle the signed turn from AC to AB. Two triangles are directly similar exactly when their r agree; a mirror image has the conjugate ratio conj(r).",
      args: '{ "triangle": [{"x":0,"y":0},{"x":100,"y":0},{"x":0,"y":100}] }',
      run: (args) => {
        const r = c.shape(triangle(args.triangle, "triangle"));
        const finite = Number.isFinite(r.x) && Number.isFinite(r.y);
        return {
          ratio: { re: safe(r.x), im: safe(r.y) },
          magnitude: finite ? safe(Math.hypot(r.x, r.y)) : null, argumentRadians: finite ? safe(Math.atan2(r.y, r.x)) : null,
          note: finite ? "r = (B-A)/(C-A) encodes side-length ratio and signed angle together; equal r means directly similar, a mirror image gives the conjugate." : "The triangle is degenerate (two corners coincide), so r has no finite value.",
        };
      },
    },
    directly_similar: {
      describe: "Verify two triangles are directly similar (same orientation, corners in the same order) by comparing their complex ratios, then confirm the Fundamental Theorem: mixing them at fraction 1/2 still yields a directly similar third triangle. A mirror image keeps the side lengths but has the conjugate ratio and fails this direct test.",
      args: '{ "a": [{"x":0,"y":0},{"x":100,"y":0},{"x":0,"y":100}], "b": [{"x":10,"y":10},{"x":60,"y":10},{"x":10,"y":60}] }',
      run: (args) => {
        const a = triangle(args.a, "a"), b = triangle(args.b, "b");
        const ra = c.shape(a), rb = c.shape(b);
        const finite = [ra.x, ra.y, rb.x, rb.y].every((z) => Number.isFinite(z));
        const err = finite ? Math.max(Math.abs(ra.x - rb.x), Math.abs(ra.y - rb.y)) : Infinity;
        const p: S = { width: c.WIDTH, height: c.HEIGHT, points: [a, b], lambda: 0.5, hint: false };
        return {
          ratioA: ratioOf(c, a), ratioB: ratioOf(c, b), ratioDifference: safe(err), directlySimilar: finite && err < 1e-9,
          thirdTriangle: c.midpoints(p), threeTriangleShapeError: safe(c.similarityError(p)),
          note: "Equal complex ratios (to rounding) mean direct similarity: equal side ratios AND equal signed angles. The midpoint triangle keeps the shape (Fundamental Theorem); a mirror image has the conjugate ratio and is not directly similar.",
        };
      },
    },
    slide: {
      describe: "Apply the page's slider (0..200, where value/200 = lambda) to the opening figure and report the rebuilt corners of the divided third triangle. Because lambda + (1-lambda) = 1, it stays directly similar to both triangles at every slider position.",
      args: '{ "lambda": 150 }',
      run: (args) => {
        const v = num(args, "lambda");
        if (v < 0 || v > 200) throw new Error('"lambda" must be 0..200 (slider; value/200 = lambda)');
        const p = c.option(c.start(), "lambda", v);
        return { slider: v, lambda: p.lambda, first: p.points[0], second: p.points[1],
          thirdTriangle: c.midpoints(p), threeTriangleShapeError: safe(c.similarityError(p)), note: c.describe(p) };
      },
    },
  };
}
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Similar Triangles state version ${stateVersion}`);
  const c = core();
  const width = num(state, "width"), height = num(state, "height"), raw = state.points;
  if (!Array.isArray(raw) || raw.length !== 2) throw new Error("saved points must be two triangles");
  const points: [T, T] = [triangle(raw[0], "points[0]"), triangle(raw[1], "points[1]")];
  const lambda = num(state, "lambda");
  if (lambda < 0 || lambda > 1) throw new Error("saved lambda must be 0..1");
  const p: S = { width, height, points, lambda, hint: Boolean(state.hint) };
  const sides = (t: T) => [safe(c.dist(t[0], t[1])), safe(c.dist(t[1], t[2])), safe(c.dist(t[2], t[0]))];
  return {
    stateVersion, board: { width, height }, lambda, hint: p.hint,
    sideLengths: { first: sides(points[0]), second: sides(points[1]) }, ratioFirst: ratioOf(c, points[0]), ratioSecond: ratioOf(c, points[1]),
    thirdTriangle: c.midpoints(p), threeTriangleShapeError: safe(c.similarityError(p)),
    note: c.describe(p) + " The two given triangles are directly similar (their complex ratios agree), and the divided triangle joins corresponding corners at fraction lambda so it keeps that shape too: the Fundamental Theorem. A mirror image would carry the conjugate ratio instead.",
  };
}
