/*
 * Actions and saved-position reader for Sierpinski Gasket Addressing. The core
 * (copied to src/generated/cores/ at build time) turns a string of A/B/C into
 * nested triangles: each letter is a contraction map pulling the triangle
 * halfway toward that corner. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";
type Pt = { x: number; y: number };
type Tri = Pt[];
type St = { A: Pt; B: Pt; C: Pt; address: number[]; mode: string; digits: boolean };
interface Gasket {
  start(): St; vertices(s: St): Tri; addressChain(s: St): { fill: Tri }[];
  transformChain(s: St, f: boolean): { triangles: { fill: Tri }[] };
  addressText(s: St): string; same(p: Pt, q: Pt): boolean; CORNERS: string[];
}
const core = (cores["sierpinski-gasket-addressing"] as unknown as {
  SierpinskiGasketAddressingCore: Gasket;
}).SierpinskiGasketAddressingCore;
const MAX = 12;
const round = (p: Pt): Pt => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });
const rtri = (t: Tri): Tri => t.map(round);
const letters = (s: St): string => s.address.map((i) => core.CORNERS[i]).join("");
const ADDR = "Address: a string of A/B/C (or an array, or indices 0-2), up to 12 letters.";
function parseAddress(v: unknown): number[] {
  let parts: unknown[];
  if (typeof v === "string") parts = v.trim() ? v.trim().split("") : [];
  else if (Array.isArray(v)) parts = v;
  else throw new Error('"address" must be a string of A/B/C or an array');
  if (parts.length > MAX) throw new Error(`"address" too long (max ${MAX})`);
  return parts.map((p, i) => {
    const k = typeof p === "number" ? p : typeof p === "string" && p.length === 1
      ? "ABC123".indexOf(p.toUpperCase()) % 3 : -1;
    if (!Number.isInteger(k) || k < 0 || k > 2) throw new Error(`address[${i}] must be A/B/C or index 0,1,2`);
    return k;
  });
}
const stateFor = (v: unknown): St => ({ ...core.start(), address: parseAddress(v) });
const finalTriangle = (s: St): Tri => {
  const c = core.addressChain(s);
  return rtri(c.length ? c[c.length - 1].fill : core.vertices(s));
};
export function actions(): GameActions {
  return {
    chain: {
      describe: "List the Address-view chain: one nested, half-size triangle per letter, shrinking toward that corner. " + ADDR,
      args: '{ "address": "ABCA" }',
      run: (args) => {
        const s = stateFor(args.address);
        return { address: letters(s), depth: s.address.length, chain: core.addressChain(s).map((st, i) => ({ step: i + 1, letter: core.CORNERS[s.address[i]], triangle: rtri(st.fill) })) };
      },
    },
    resolve: {
      describe: "Resolve an address to its final triangle from both routes: Address view nests corner triangles forwards, Transform view applies the maps in reverse. They always agree. " + ADDR,
      args: '{ "address": "ABCA" }',
      run: (args) => {
        const s = stateFor(args.address), t = core.transformChain(s, false).triangles;
        const a = finalTriangle(s), b = rtri(t.length ? t[t.length - 1].fill : core.vertices(s));
        return { address: letters(s), addressText: core.addressText(s), depth: s.address.length, addressViewFinal: a, transformViewFinal: b, routesAgree: a.every((p, i) => core.same(p, b[i])) };
      },
    },
    describe: {
      describe: "Describe the final triangle for an address: vertices, centroid, nearest corner, shrink/area ratios, and the probability of this letter block in a random A/B/C string. " + ADDR,
      args: '{ "address": "ABCA" }',
      run: (args) => {
        const s = stateFor(args.address), n = s.address.length, tri = finalTriangle(s), v = core.vertices(s);
        const c = round({ x: (tri[0].x + tri[1].x + tri[2].x) / 3, y: (tri[0].y + tri[1].y + tri[2].y) / 3 });
        const d = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y);
        const near = core.CORNERS[[0, 1, 2].reduce((m, i) => d(c, v[i]) < d(c, v[m]) ? i : m, 0)];
        return { address: letters(s), depth: n, finalTriangle: tri, centroid: c, nearestCorner: near, sideShrink: Math.pow(2, -n), areaRatio: Math.pow(4, -n), exactBlockChanceFirstNDraws: Math.pow(3, -n), blockAppearsInInfiniteString: 1, note: `Each letter halves every side; a given ${n}-letter block is the first ${n} random draws with chance (1/3)^${n}, and in an infinite string it appears with probability 1 (after N draws the chance of never seeing one letter is (2/3)^N).` };
      },
    },
  };
}
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported stateVersion ${stateVersion}; expected 1`);
  if (!Array.isArray(state.address)) throw new Error('"address" must be an array');
  const address = parseAddress(state.address);
  const point = (k: string): Pt => {
    const o = state[k] as Json | undefined, x = Number(o && o.x), y = Number(o && o.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`"${k}" needs finite x,y`);
    return { x, y };
  };
  const s: St = { ...core.start(), A: point("A"), B: point("B"), C: point("C"), address, mode: state.mode === "transform" ? "transform" : "address", digits: state.digits === true };
  const n = address.length;
  return { stateVersion: 1, note: n === 0 ? "No letters pressed yet: the full triangle is in view. Press A, B or C to shrink toward a corner; the Address and Transform views always finish on the same small triangle." : `The address ${letters(s)} has ${n} letters; each halves every side, so the final triangle is 2^-${n} as wide. The two routes meet on the same triangle.`, address: letters(s), addressIndices: address, mode: s.mode, digits: s.digits, depth: n, finalTriangle: finalTriangle(s) };
}
