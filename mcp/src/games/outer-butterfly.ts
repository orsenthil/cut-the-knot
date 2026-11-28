/*
 * run_game_logic actions and saved-position reader for Outer Butterfly.
 *
 * The page puts a nexus M outside a circle, draws two secants through it and a
 * "classifier" line, and marks where the crossed wings meet that line (X and Y).
 * In the starting position the classifier passes through M at right angles to
 * OM, and the butterfly claim MX = MY (also OX = OY) holds even though M is
 * outside the circle. Sliding M sideways, or sliding the line, destroys the
 * symmetry. Every number below comes from the real core (outer-butterfly/ in
 * the site, copied into src/generated/cores/ at build time). See _shared.ts
 * for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["outer-butterfly"].OuterButterflyCore;

type Point = { x: number; y: number };
type State = ReturnType<ReturnType<typeof core>["start"]>;

const r6 = (v: number): number => Number(v.toFixed(6));
const safeNum = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? r6(v) : null;
const dist = (p: Point, q: Point): number => Math.hypot(p.x - q.x, p.y - q.y);

/** A finite {x, y} from an argument, with a useful error when it is missing. */
function readPoint(value: unknown, label: string): Point {
  const p = value as Json;
  if (!p || typeof p !== "object") {
    throw new Error(`argument "${label}" must be a point with numeric x and y`);
  }
  return { x: num(p, "x"), y: num(p, "y") };
}

/** A finite core point as plain JSON; null for NaN/undefined points. */
function pt(value: unknown): Point | null {
  if (!value || typeof value !== "object") return null;
  const p = value as Json;
  const x = Number(p.x), y = Number(p.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x: r6(x), y: r6(y) } : null;
}

function readLine(value: unknown, label: string): { p: Point; q: Point } {
  const l = value as Json;
  if (!l || typeof l !== "object") {
    throw new Error(`argument "${label}" must have points p and q`);
  }
  return { p: readPoint(l.p, `${label}.p`), q: readPoint(l.q, `${label}.q`) };
}

function readBool(args: Json, key: string, fallback = false): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean`);
  return v;
}

function readFlags(value: unknown) {
  const f = value === undefined || value === null ? ({} as Json) : (value as Json);
  if (typeof f !== "object") throw new Error('argument "flags" must be an object');
  return {
    showPoints: readBool(f, "showPoints"),
    colorIt: readBool(f, "colorIt"),
    xor: readBool(f, "xor"),
  };
}

/** Restore a whole core state from saved fields or from explicit arguments. */
function readState(args: Json): State {
  const C = core();
  return C.start({
    width: num(args, "width", 400),
    height: num(args, "height", 300),
    seed: num(args, "seed", 7072),
    center: args.center !== undefined && args.center !== null ? readPoint(args.center, "center") : undefined,
    P: args.P !== undefined && args.P !== null ? readPoint(args.P, "P") : undefined,
    M: args.M !== undefined && args.M !== null ? readPoint(args.M, "M") : undefined,
    A: args.A !== undefined && args.A !== null ? readPoint(args.A, "A") : undefined,
    C: args.C !== undefined && args.C !== null ? readPoint(args.C, "C") : undefined,
    line: args.line !== undefined && args.line !== null ? readLine(args.line, "line") : undefined,
    flags: readFlags(args.flags),
  });
}

/** Optional drags: dx/dy move M, lineY slides the classifier (as the page does). */
function applyDrag(s: State, args: Json): State {
  const C = core();
  let next = s;
  const dx = num(args, "dx", 0);
  const dy = num(args, "dy", 0);
  if (dx !== 0 || dy !== 0) {
    next = C.withPoint(next, "M", { x: s.M.x + dx, y: s.M.y + dy });
  }
  if (args.lineY !== undefined && args.lineY !== null) {
    next = C.withLine(next, { x: s.center.x, y: num(args, "lineY") });
  }
  return next;
}

/** The saved fields, echoing what Track.state() wrote on the page. */
function saved(s: State) {
  return {
    width: s.width,
    height: s.height,
    seed: s.seed,
    center: pt(s.center),
    P: pt(s.P),
    M: pt(s.M),
    A: pt(s.A),
    C: pt(s.C),
    line: { p: pt(s.line.p), q: pt(s.line.q) },
    flags: { ...s.flags },
  };
}

/** The core's measurements, claims and a short explanation for one position. */
function reading(s: State) {
  const C = core();
  const m = C.measurements(s);
  const cl = C.claims(s);
  const r = C.radius(s);
  const om = dist(s.M, s.center);
  const power = Math.abs(om * om - r * r);
  const spikeProduct = m.defined
    ? Math.abs(dist(s.M, m.A as Point) * dist(s.M, m.B as Point))
    : null;

  let note: string;
  if (!m.defined) {
    note = "Both secants must cut the circle twice before the wing tips X and Y (and the butterfly) exist: move A, C or M.";
  } else if (cl.midpoint && cl.centreEqual) {
    note = `The classifier goes through M at right angles to OM, so the two wing tips are symmetric: MX = MY = ${r6(m.mx)} and OX = OY = ${r6(m.ox)}. M is outside the circle (OM = ${r6(om)} > r = ${r6(r)}), and the equal products MA x MB = MC x MD = |OM^2 - r^2| = ${r6(power)} force the equality.`;
  } else if (!m.aligned) {
    note = `M is no longer the foot of the perpendicular from O to the classifier, so its symmetry is gone: MX = ${r6(m.mx)} while MY = ${r6(m.my)}. Move M back onto the line through O at right angles to the classifier.`;
  } else {
    note = "The classifier is at right angles to OM but no longer passes through M; bring it back onto M to recover MX = MY and OX = OY.";
  }

  return {
    radius: r6(r),
    OM: r6(om),
    MOutsideCircle: om > r,
    power: r6(power),
    powerOnSpikes: cl.powerOnSpikes,
    spikeProduct: spikeProduct === null ? null : r6(spikeProduct),
    defined: m.defined,
    aligned: m.aligned,
    balanced: m.balanced,
    tips: { X: pt(m.X), Y: pt(m.Y), Z: pt(m.Z), W: pt(m.W) },
    distances: {
      MX: safeNum(m.mx), MY: safeNum(m.my),
      OX: safeNum(m.ox), OY: safeNum(m.oy),
      OZ: safeNum(m.oz), OW: safeNum(m.ow),
    },
    midpoint_MXeqMY: cl.midpoint,
    centreEqual_OXeqOY: cl.centreEqual,
    quadrangle: cl.quadrangle,
    note,
  };
}

/** A compact before/after comparison when M or the line has been dragged. */
function shortReading(s: State) {
  const r = reading(s);
  return {
    aligned: r.aligned,
    midpoint_MXeqMY: r.midpoint_MXeqMY,
    centreEqual_OXeqOY: r.centreEqual_OXeqOY,
    MX: r.distances.MX,
    MY: r.distances.MY,
    OX: r.distances.OX,
    OY: r.distances.OY,
  };
}

export function actions(): GameActions {
  return {
    butterfly_claim: {
      describe:
        "For the Outer Butterfly diagram, report the circle, the secants' crossings and the wing tips X, Y, with the distances MX, MY and OX, OY measured by the real core. With the classifier through M perpendicular to OM, MX = MY and OX = OY even though M is outside the circle; pass dx/dy (or lineY) to drag M or the line and see the equalities break, alongside the starting position for comparison.",
      args:
        '{ "center": {"x":200,"y":120}, "P": {"x":275,"y":120}, "M": {"x":200,"y":225}, "seed": 7072 }',
      run: (args) => {
        const base = readState(args);
        const here = applyDrag(base, args);
        const out: Json = { ...saved(here), ...reading(here) };
        if (here !== base) out.baseline = shortReading(base);
        return out;
      },
    },
    presentation_flags: {
      describe:
        "Toggle the panel's Colour and XOR checkboxes through the real core and show its presentation quirk: XOR blending only takes effect while colouring is on, and switching colouring off clears XOR again. The geometry above is unchanged; only the wing fill is affected.",
      args: '{ "colorIt": true, "xor": true }',
      run: (args) => {
        const C = core();
        const base = readState(args);
        const colorIt = readBool(args, "colorIt");
        const xor = readBool(args, "xor");
        const requested = C.withOption(C.withOption(base, "colorIt", colorIt), "xor", xor);
        const colourOff = C.withOption(requested, "colorIt", false);
        const colourOnNoXor = C.withOption(C.withOption(base, "colorIt", true), "xor", false);
        return {
          requested: { colorIt, xor },
          coreFlags: requested.flags,
          afterColourOff: colourOff.flags,
          colourOnXorOff: colourOnNoXor.flags,
          xorBlendActive: requested.flags.xor === true,
          xorClearedWhenColourOff: colourOff.flags.xor === false,
          note:
            "The core keeps xor only when colorIt is on: XOR blending changes how the two coloured wings overlap, not the butterfly geometry. Turning colour off switches XOR off too, so the wings become outlines only.",
        };
      },
    },
  };
}

/** The saved Track.state payload plus the core's reading of that same diagram. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Outer Butterfly state version ${stateVersion}`);
  }
  const s = readState(state);
  return {
    stateVersion,
    ...saved(s),
    reading: reading(s),
  };
}
