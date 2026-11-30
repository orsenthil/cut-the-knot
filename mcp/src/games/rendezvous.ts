/*
 * run_game_logic actions and saved-position reader for Rendezvous.
 *
 * The real core is rendezvous/rendezvous-core.js, copied into
 * src/generated/cores/ at build time. Two walkers head for a crossroads O at
 * constant velocities v_i = A_i - O (the applet's Velocity() = Start - End:
 * the arrows share their END at O, not their tails). Each walker starts at the
 * mirrored tip T_i = 2*O - A_i, so the opening times are both 1. They arrive
 * together exactly when d1/v1 = d2/v2; the core also measures Anderson's
 * constant distance ratio, triangle O-A0-A1 ~ O-T0-T1, Fatland's collinearity
 * test (T2 - T1) x (v1 - v2) = 0, and the animated dots in all three frames.
 * Every number below comes from that core; only what we print is rounded.
 *
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  O: Pt; A: Pt[]; T: Pt[];
  frame: string; fixLines: boolean; showNames: boolean;
  running: boolean; tick: number; explored: boolean; moves: number;
};
type Geometry = {
  O: Pt; A: Pt[]; T: Pt[]; v: Pt[]; rel: Pt; endpointsLine: Pt[];
  relativeLines: Pt[][]; speeds: number[]; distances: number[]; times: number[];
  meeting: boolean; collinear: boolean; angleOnly: boolean; crossRel: number;
  similar: boolean; ratios: { distance: number; speed: number };
};
type Core = {
  WIDTH: number; HEIGHT: number; VIEW: { x: number; y: number; w: number; h: number };
  VECTOR_LENGTH: number; OPENING_CENTER: Pt; OPENING_ANGLES: number[];
  ANIM_SCALE: number; ANIM_MS: number; FRAMES: string[];
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  scale(p: Pt, k: number): Pt;
  cross(p: Pt, q: Pt): number;
  len(p: Pt): number;
  dist(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  close(a: number, b: number, tol?: number): boolean;
  start(options?: Json): State;
  geometry(s: State): Geometry;
  movingDots(s: State, ticks?: number): Array<{ pos: Pt; dir: Pt; id?: string; base?: Pt }>;
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core =>
  (cores as unknown as Record<string, Record<string, unknown>>)["rendezvous"].RendezvousCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN;
const r6n = (v: number): number | null => Number.isFinite(v) ? r6(v) : null;
const sig = (v: number): number | null => Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const pts = (list: Pt[]): Array<Pt | null> => list.map(pt);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: number, b: number, tol = 1e-9): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

const ARROWS_NOTE =
  "The cut-the-knot page describes putting the two velocity arrows tail to tail at the crossing; the applet (and this core) puts their common END at the crossing and their arrowheads at the free tips, so Velocity() = Start - End = A_i - O and each traveller starts at 2*O - A_i. The same triangle, moved to a common origin, is what the page describes. Presentation additions on this port, none of which change the maths: fixed reproducible opening vectors instead of the applet's random ones, a Reset button, a spoken status line, keyboard-focusable handles, a zoomed SVG view and the dashed relative-velocity lines.";
const TIME_NOTE =
  "The arrival time to the crossroads is d_i/v_i. The core says the walkers meet exactly when those two times agree, which is equivalent to d1/d2 = v1/v2: the ratio of their distances is constant because both speeds are constant (Anderson's observation). A drag that changes one distance without the other breaks the equality.";
const TRIANGLE_NOTE =
  "Triangle O-A0-A1 has sides v1, v2 and |v1 - v2|; triangle O-T0-T1 has sides d1, d2 and |T2 - T1|. When the arrival times agree, the second is the first scaled by that common time and turned halfway around the crossroads, so all three side ratios match. The core's similar flag fires exactly on a rendezvous.";
const FATLAND_NOTE =
  "In the frame of walker 2, walker 2 is still and walker 1 moves with velocity v1 - v2, which is exactly the segment joining the two velocity tips. They meet only when the line through walker 1 in that direction passes through walker 2: (T2 - T1) x (v1 - v2) = 0. Reducing v1 - v2 to a unit vector leaves the cross-product test unchanged, so only its angle matters (Fatland's observation).";

/** A point as { x, y } or [x, y], with finite coordinates. */
function pointValue(v: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  return v === undefined || v === null ? { ...fallback } : pointValue(v, `argument "${key}"`);
}

function pairArg(args: Json, key: string, fallback: Pt[]): Pt[] {
  const v = args[key];
  if (v === undefined || v === null) return fallback.map((p) => ({ ...p }));
  if (!Array.isArray(v) || v.length !== 2) throw new Error(`argument "${key}" must be two points`);
  return [pointValue(v[0], `${key}[0]`), pointValue(v[1], `${key}[1]`)];
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function intArg(args: Json, key: string, fallback: number, max?: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < 0 || (max !== undefined && n > max)) {
    throw new Error(`argument "${key}" must be an integer between 0 and ${max ?? "a non-negative number"}, got ${n}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

/** A real core state; omitted handles keep the core's reproducible opening. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points, angles and switches");
  const base = C.start();
  const frame = args.frame === undefined || args.frame === null ? base.frame : args.frame;
  if (typeof frame !== "string" || !C.FRAMES.includes(frame)) {
    throw new Error(`argument "frame" must be one of ${C.FRAMES.join(", ")}, got ${JSON.stringify(frame)}`);
  }
  const s = C.start({
    center: pointArg(args, "O", base.O),
    frame,
    fixLines: boolArg(args, "fixLines", base.fixLines),
    showNames: boolArg(args, "showNames", base.showNames),
  });
  s.A = pairArg(args, "A", base.A);
  s.T = pairArg(args, "T", base.T);
  s.running = boolArg(args, "running", base.running);
  s.tick = intArg(args, "tick", base.tick);
  s.explored = boolArg(args, "explored", base.explored);
  s.moves = intArg(args, "moves", base.moves);
  const drag = args.drag;
  if (drag !== undefined && drag !== null) {
    if (!isPlain(drag)) throw new Error(`argument "drag" must be an object, got ${JSON.stringify(drag)}`);
    if (drag.index !== 0 && drag.index !== 1) {
      throw new Error(`argument "drag.index" must be 0 or 1, got ${JSON.stringify(drag.index)}`);
    }
    const point = pointValue(drag.point, 'argument "drag.point"');
    const moved = C.move(s, { type: "traveler", index: drag.index, point });
    if (!moved) throw new Error("the core refused that traveller drag");
    return moved;
  }
  return s;
}

/** Move walker 2 to twice its distance from O along its road. */
function makeMiss(C: Core, s: State): State {
  const target = C.add(s.O, C.scale(C.sub(s.T[1], s.O), 2));
  const moved = C.move(s, { type: "traveler", index: 1, point: target });
  if (!moved) throw new Error("the core refused the miss layout");
  return moved;
}

/** Between 1 and 8 animation ticks in the applet's 0..100 range. */
function ticksArg(args: Json, fallback = [0, 50, 100]): number[] {
  const v = args.ticks;
  if (v === undefined || v === null) return fallback;
  if (!Array.isArray(v) || v.length < 1 || v.length > 8) {
    throw new Error('argument "ticks" must be an array of 1 to 8 tick counts');
  }
  return v.map((x, i) => {
    const n = Number(x);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0 || n > 100) {
      throw new Error(`ticks[${i}] must be an integer between 0 and 100`);
    }
    return n;
  });
}

/** Everything the core can say about one diagram, with only printed values rounded. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const sep = C.sub(s.T[1], s.T[0]);
  const relLen = C.len(g.rel);
  const unitRel = relLen > 1e-9 ? C.scale(g.rel, 1 / relLen) : null;
  const sidesA = [g.speeds[0], g.speeds[1], C.dist(s.A[0], s.A[1])];
  const sidesT = [g.distances[0], g.distances[1], C.dist(s.T[0], s.T[1])];
  const scale = g.times[0];
  return {
    picture: {
      width: C.WIDTH, height: C.HEIGHT, view: { ...C.VIEW },
      frame: s.frame, fixLines: s.fixLines, showNames: s.showNames,
    },
    points: { O: pt(s.O), A: pts(s.A), T: pts(s.T) },
    velocities: {
      v: [pt(g.v[0]), pt(g.v[1])],
      rel: pt(g.rel),
      tipSegment: pt(C.sub(s.A[0], s.A[1])),
      tipSegmentIsRel: close(g.rel.x, s.A[0].x - s.A[1].x) && close(g.rel.y, s.A[0].y - s.A[1].y),
    },
    travel: {
      speeds: g.speeds.map(r6), distances: g.distances.map(r6), times: g.times.map(r6n),
      meeting: g.meeting,
      ratio: {
        distance: r6n(g.ratios.distance), speed: r6n(g.ratios.speed),
        equal: close(g.ratios.distance, g.ratios.speed),
        difference: sig(g.ratios.distance - g.ratios.speed),
      },
    },
    triangles: {
      sidesA: sidesA.map(r6), sidesT: sidesT.map(r6),
      scale: r6n(scale),
      sideRatios: sidesA.map((a, i) => a > 0 && Number.isFinite(scale) ? r6n(sidesT[i] / a) : null),
      similar: g.similar,
    },
    fatland: {
      separation: pt(sep),
      crossRel: sig(g.crossRel),
      crossUnit: unitRel ? sig(C.cross(sep, unitRel)) : null,
      collinear: g.collinear, angleOnly: g.angleOnly,
      relativeLines: g.relativeLines.map((line) => [pt(line[0]), pt(line[1])]),
    },
    moves: s.moves, explored: s.explored, result: C.result(s),
  };
}

export function actions(): GameActions {
  return {
    arrival_times: {
      describe:
        "Measure the two velocities v_i = A_i - O, the distances d_i = |T_i - O| and the arrival times d1/v1 and d2/v2 with the real core, and report whether they agree. It also checks Anderson's equivalent ratio test d1/d2 = v1/v2 and the segment joining the velocity tips. Pass O, A and T to measure another layout, or drag one traveller to break the rendezvous; the opening has both times equal to 1.",
      args: '{"O":[215,150]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.geometry(s);
        const r = reading(C, s);
        return {
          ...r,
          criterion: {
            sameTimes: g.meeting,
            timeGap: sig(g.times[0] - g.times[1]),
            ratiosEqual: close(g.ratios.distance, g.ratios.speed),
          },
          note: `${TIME_NOTE} ${ARROWS_NOTE}`,
        };
      },
    },

    anderson_ratio: {
      describe:
        "Animate the layout with the core and sample the two moving dots at 'ticks' (default 0, 25, 50, 75, 100, in the stationary frame). In a rendezvous their distances to the crossroads shrink in step, so d1/d2 stays equal to v1/v2 all the way in; a traveller dragged off its right distance makes the ratio drift. Each row reports the core's own dot positions and the measured ratio.",
      args: '{"ticks":[0,25,50,75,100]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        if (s.frame !== "stationary") {
          throw new Error('anderson_ratio uses the stationary frame; pass "frame":"stationary"');
        }
        const ticks = ticksArg(args, [0, 25, 50, 75, 100]);
        const g = C.geometry(s);
        const running = C.move(s, { type: "animate" });
        if (!running) throw new Error("the core refused to animate this layout");
        const rows = ticks.map((tick) => {
          const dots = C.movingDots(running, tick);
          const d0 = C.dist(dots[0].pos, s.O);
          const d1 = C.dist(dots[1].pos, s.O);
          return {
            tick,
            positions: [pt(dots[0].pos), pt(dots[1].pos)],
            distances: [r6(d0), r6(d1)],
            ratio: d1 > 1e-9 ? r6n(d0 / d1) : null,
            timeToCrossroads: [r6n(g.speeds[0] > 1e-9 ? d0 / g.speeds[0] : Infinity),
              r6n(g.speeds[1] > 1e-9 ? d1 / g.speeds[1] : Infinity)],
          };
        });
        const ratios = rows.map((row) => row.ratio).filter((v): v is number => v !== null);
        const spread = ratios.length ? Math.max(...ratios) - Math.min(...ratios) : NaN;
        return {
          meeting: g.meeting,
          speedRatio: r6n(g.ratios.speed),
          distanceRatioNow: r6n(g.ratios.distance),
          rows,
          ratioSpread: sig(spread),
          ratioStaysConstant: ratios.length > 1 && spread <= 1e-6,
          ratioEqualsSpeeds: close(g.ratios.distance, g.ratios.speed),
          note: `${TIME_NOTE} The animation advances each dot by v_i/100 per 20 ms tick, so both dots reach O together after 100 ticks from the mirrored opening positions.`,
        };
      },
    },

    similar_triangles: {
      describe:
        "Compare the core's triangle O-A0-A1, whose sides are the two speeds and the tip-to-tip segment, with triangle O-T0-T1, whose sides are the two distances and the gap between the travellers. It reports all three sides, their ratios and the common scale factor; the triangles are similar exactly when the walkers arrive together. A drag argument can move one traveller along its road to see the ratios part company.",
      args: '{}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        return {
          triangles: r.triangles,
          meeting: r.travel.meeting,
          velocities: r.velocities,
          note: `${TRIANGLE_NOTE} ${ARROWS_NOTE}`,
        };
      },
    },

    fatland_angle: {
      describe:
        "Check Fatland's angle-only test with the core: compute (T2 - T1) x (v1 - v2) from the relative-velocity segment between the two arrow tips, then repeat with that segment reduced to a unit vector. Both cross products vanish exactly on a rendezvous (when the velocities are not parallel), so only the angle of the relative line matters. The example drags walker 2 to twice its distance and makes the line miss.",
      args: '{"drag":{"index":1,"point":[251.769562,215.368183]}}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        return {
          ...r.fatland,
          meeting: r.travel.meeting,
          relativeVelocity: r.velocities.rel,
          tipSegmentIsRelativeVelocity: r.velocities.tipSegmentIsRel,
          collinearityMatchesMeeting: r.fatland.collinear === r.travel.meeting,
          angleOnlyMatchesMeeting: r.fatland.angleOnly === r.travel.meeting,
          note: FATLAND_NOTE,
        };
      },
    },

    animate_meeting: {
      describe:
        "Run the core's Animate move, sample the moving dots at 'ticks' in any of the three frames (stationary, #1 or #2), then Stop so the travellers snap back onto their roads. From the opening mirror positions the dots meet at O after 100 ticks; with 'miss': true walker 2 starts twice as far away and the dots end 37.5 board units apart. Every position, gap and frame drift is measured by the core.",
      args: '{"ticks":[0,50,100],"frame":"stationary","miss":true}',
      run: (args) => {
        const C = core();
        let s = readState(C, args);
        const missed = boolArg(args, "miss", false);
        if (missed) s = makeMiss(C, s);
        const meeting = C.geometry(s).meeting;
        const ticks = ticksArg(args);
        const running = C.move(s, { type: "animate" });
        if (!running) throw new Error("the core refused to animate this layout");
        const rows = ticks.map((tick) => {
          const dots = C.movingDots(running, tick);
          return {
            tick,
            dots: dots.map((d) => ({ id: d.id ?? null, pos: pt(d.pos), dir: pt(d.dir), base: pt(d.base) })),
            gap: r6(C.dist(dots[0].pos, dots[1].pos)),
          };
        });
        const last = ticks[ticks.length - 1];
        const ticked = C.move(running, { type: "tick", n: last });
        const stopped = ticked ? C.move(ticked, { type: "stop" }) : null;
        return {
          frame: s.frame, missed, meeting,
          rows,
          finalGap: rows[rows.length - 1].gap,
          afterStop: stopped ? {
            T: pts(stopped.T), running: stopped.running, tick: stopped.tick,
            moves: stopped.moves, result: C.result(stopped),
          } : null,
          note: `The applet's Start() moves the free dots by v_i/100 every ${C.ANIM_MS} ms; in frames #1 and #2 the velocity diagram drifts by minus the resting traveller's velocity. ${ARROWS_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Rendezvous state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saves: the crossing, two velocity tips, two
    // travellers, the frame, the three switches and the counters.
    O: pt(s.O), A: pts(s.A), T: pts(s.T),
    frame: s.frame, fixLines: s.fixLines, showNames: s.showNames,
    running: s.running, tick: s.tick, explored: s.explored, moves: s.moves,
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves O, the two arrow tips A, the two travellers T, the frame, Fix lines, Show id's, the running flag, tick count and the two counters; the core rebuilds the velocities, arrival times, the two triangles, the relative-velocity test and the animation from them. "
        + `${TIME_NOTE} ${TRIANGLE_NOTE} ${FATLAND_NOTE} ${ARROWS_NOTE}`,
    },
  };
}
