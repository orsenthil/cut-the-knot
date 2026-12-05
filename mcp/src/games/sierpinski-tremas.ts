/*
 * run_game_logic actions and saved-position reader for Sierpinski Tremas.
 * The real core (global SierpinskiTremasCore) is copied into
 * src/generated/cores/ at build time. After k rounds: 3^k triangles of area
 * 4^-k, area (3/4)^k, perimeter (3/2)^k, dimension log3/log2; a click
 * reveals a triangle's address, a string of 1/2/3. See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Tri = { v: Pt[]; id: string };
type Counts = { triangles: number; areaEach: number; area: number; removed: number; perimeterFactor: number };
type Pos = { steps: number; colorful: boolean; A: Pt; B: Pt; C: Pt; address: string | null; addressAt: Pt | null; probe: Pt };
type Core = {
  clampSteps(v: unknown): number; start(o?: { steps?: number }): Pos;
  root(s: Pos): Tri; shrink(t: Tri): Tri[]; midpoint(p: Pt, q: Pt): Pt; centroid(t: Tri): Pt;
  reveal(s: Pos, p: Pt): Pos; addressAt(s: Pos, p: Pt, n?: number): string | null;
  inGasket(s: Pos, p: Pt): boolean; triangleForPath(s: Pos, path: string): Tri | null;
  counts(k: number): Counts; describe(s: Pos): string;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SierpinskiTremasCore: Core }>)["sierpinski-tremas"].SierpinskiTremasCore;
const DIM = Number((Math.log(3) / Math.log(2)).toFixed(6));
const stepsArg = (args: Json): number => {
  const k = num(args, "steps", 5);
  if (!Number.isInteger(k) || k < 0 || k > 8) throw new Error("steps must be an integer from 0 to 8");
  return k;
};
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
function pt(v: unknown, name: string): Pt {
  if (!isPlain(v) || !isNumber(v.x) || !isNumber(v.y)) throw new Error(`${name} must be { x, y } with finite numbers`);
  return { x: v.x, y: v.y };
}
const optPt = (v: unknown, name: string): Pt | null => v === null || v === undefined ? null : pt(v, name);

export function actions(): GameActions {
  return {
    measure: {
      describe: "Exact figures for rounds k = 0..8: 3^k triangles of area 4^-k each, area (3/4)^k left, perimeter (3/2)^k times the original; also the figures at 'steps' and the dimension log 3 / log 2 ~ 1.585.",
      args: '{ "steps": 5 }',
      run: (args) => {
        const C = core(), steps = stepsArg(args);
        return { steps, ...C.counts(steps), dimension: DIM,
          note: "Area (3/4)^k tends to 0 while perimeter (3/2)^k grows without bound.",
          table: Array.from({ length: 9 }, (_, k) => ({ steps: k, ...C.counts(k) })) };
      },
    },
    address: {
      describe: "Resolve a clicked board point (x, y in the 420x320 picture) to the address the applet reveals: the string of 1/2/3 naming the level-'steps' triangle under it. Also the barycentric reading; a null address means the point fell in a removed trema.",
      args: '{ "steps": 5, "x": 50, "y": 285 }',
      run: (args) => {
        const C = core(), steps = stepsArg(args), p = { x: num(args, "x"), y: num(args, "y") };
        const s = C.start({ steps }), revealed = C.reveal(s, p);
        return { steps, point: p, address: revealed.address,
          addressByBarycentric: C.addressAt(s, p), inInfiniteGasket: C.inGasket(s, p),
          note: revealed.address === null
            ? "The point is in a removed middle triangle (a trema), so no triangle is revealed."
            : `Address ${revealed.address}: every gasket point here has an address beginning ${revealed.address}.` };
      },
    },
    tremas: {
      describe: "List the middle triangles (tremas) removed during 'steps' rounds: one per parent at each level, with the parent's address, the round, its centroid and its share 4^-level of the original area. Round m removes 3^(m-1) tremas.",
      args: '{ "steps": 3 }',
      run: (args) => {
        const C = core(), steps = stepsArg(args), s = C.start({ steps });
        const list: { address: string; round: number; centroid: Pt; areaFraction: number }[] = [];
        let parents = [C.root(s)], round = 1, total = 0;
        const CAP = 40;
        while (round <= steps && parents.length) {
          const next: Tri[] = [];
          for (const t of parents) {
            total++;
            const [v0, v1, v2] = t.v;
            const trema: Tri = { v: [C.midpoint(v0, v1), C.midpoint(v1, v2), C.midpoint(v2, v0)], id: t.id };
            if (list.length < CAP) list.push({ address: t.id || "(the whole triangle)", round, centroid: C.centroid(trema), areaFraction: 4 ** -round });
            next.push(...C.shrink(t));
          }
          parents = next; round++;
        }
        return { steps, totalRemoved: total,
          perRound: Array.from({ length: steps }, (_, i) => 3 ** i),
          removedArea: C.counts(steps).removed, listed: list.length, truncated: total > list.length, tremas: list };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Sierpinski Tremas state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const C = core();
  if (state.steps === undefined || state.steps === null) throw new Error("saved position is missing steps");
  const steps = C.clampSteps(state.steps), colorful = state.colorful === true;
  const A = pt(state.A, "saved A"), B = pt(state.B, "saved B"), Cc = pt(state.C, "saved C");
  const probe = pt(state.probe, "saved probe"), addressAt = optPt(state.addressAt, "saved addressAt");
  const a = state.address;
  if (a !== null && a !== undefined && typeof a !== "string") throw new Error("saved address must be a string or null");
  const address = a === null || a === undefined || a === "" ? null : (a as string);
  const s: Pos = { steps, colorful, A, B, C: Cc, address, addressAt, probe }, c = C.counts(steps);
  const shown = address !== null ? C.triangleForPath(s, address) : null;
  return {
    stateVersion, steps, colorful, address, addressAt, probe,
    triangles: c.triangles, areaEach: c.areaEach, areaLeft: c.area, areaRemoved: c.removed,
    perimeterFactor: c.perimeterFactor, dimension: DIM, description: C.describe(s),
    revealedTriangleCentroid: shown ? C.centroid(shown) : null,
    note: `${steps} step${steps === 1 ? "" : "s"}: ${c.triangles} triangles cover ${c.area.toPrecision(3)} of the area, perimeter ${c.perimeterFactor.toPrecision(3)}x, dimension ~${DIM}. ${address ? `A click revealed address ${address}...` : "No triangle clicked yet"}; a click in a middle trema reveals no address.`,
  };
}
