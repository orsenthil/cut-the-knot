/*
 * run_game_logic actions and saved-position reader for Schwarz Lantern.
 *
 * The real core is schwarz-lantern/schwarz-lantern-core.js (global
 * SchwarzLanternCore), copied into src/generated/cores/ at build time. A
 * cylinder of radius R and height H is cut into M rings, N points are marked
 * on every rim (each rim turned by pi/N), and zig-zags make 2MN congruent
 * isosceles triangles. The page draws R = 1/2, H = 1, N from 5 to 50 and M
 * from 1 to 50. The lantern closes in on the cylinder as N grows, whatever M
 * does, but its area depends on how M compares with N^2.
 *
 * The saved position holds the sizes, the way of drawing, the zoom, whether it
 * spins, the removed triangles (the latest 200 of them) and the areas shown;
 * it does not hold which way the lantern is turned. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Core = {
  N_MIN: number; N_MAX: number; M_MIN: number; M_MAX: number;
  RADIUS: number; HEIGHT: number; ZOOM: number; ZOOM_MIN: number; ZOOM_MAX: number;
  lanternArea(n: number, m: number, r?: number, l?: number): number;
  cylinderArea(r?: number, l?: number): number;
  prismArea(n: number, r?: number, l?: number): number;
  approxArea(n: number, m: number): number;
  limitArea(c: number, r?: number, l?: number): number;
  lean(n: number, m: number, r?: number, l?: number): number;
  gap(n: number, r?: number): number;
  lanternVolume(n: number, r?: number, l?: number): number;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's line is in build-index. */
const core = (): Core =>
  (cores as unknown as Record<string, { SchwarzLanternCore: Core }>)["schwarz-lantern"].SchwarzLanternCore;

/* A lantern needs at least three points on a rim. The upper limits only keep
 * the arithmetic accurate; every formula takes constant time. */
const ANY_N_MIN = 3;
const ANY_N_MAX = 100000;
const ANY_M_MAX = 1e12;
const SIZE_MIN = 0.001;
const SIZE_MAX = 1000;
/** The page saves at most this many removed triangle numbers. */
const SAVED_REMOVED = 200;
/** How many removed triangles a reading places one by one. */
const REMOVED_LISTED = 12;

const sig = (v: number): number => Number(v.toPrecision(8)) + 0;
const degrees = (radians: number): number => sig((radians * 180) / Math.PI);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function finite(v: unknown, label: string, lo: number, hi: number): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi) {
    throw new Error(`${label} must be a number from ${lo} to ${hi}, got ${JSON.stringify(v) ?? "nothing"}`);
  }
  return v;
}

function whole(v: unknown, label: string, lo: number, hi: number): number {
  const n = finite(v, label, lo, hi);
  if (!Number.isInteger(n)) throw new Error(`${label} must be a whole number, got ${n}`);
  return n + 0;
}

function object(v: unknown): Json {
  if (!isPlain(v)) throw new Error("arguments must be an object");
  return v;
}

/** Radius and height from the arguments; the page's own when left out. */
function sizes(C: Core, args: Json): { R: number; H: number } {
  return {
    R: args.radius === undefined ? C.RADIUS : finite(args.radius, 'argument "radius"', SIZE_MIN, SIZE_MAX),
    H: args.height === undefined ? C.HEIGHT : finite(args.height, 'argument "height"', SIZE_MIN, SIZE_MAX),
  };
}

const onSliders = (C: Core, n: number, m: number): boolean =>
  n >= C.N_MIN && n <= C.N_MAX && m >= C.M_MIN && m <= C.M_MAX;

/** Everything the core can say about one lantern. */
function measure(C: Core, n: number, m: number, R: number, H: number) {
  const area = C.lanternArea(n, m, R, H);
  const cylinder = C.cylinderArea(R, H);
  const triangles = 2 * n * m;
  const halfBase = R * Math.sin(Math.PI / n);
  const one = area / triangles;
  const altitude = one / halfBase;
  const c = m / (n * n);
  return {
    n, m, radius: R, height: H,
    triangles,
    eachTriangle: {
      kind: "isosceles, all congruent",
      base: sig(2 * halfBase),
      altitude: sig(altitude),
      equalSides: sig(Math.hypot(halfBase, altitude)),
      area: sig(one),
    },
    area: sig(area),
    cylinderArea: sig(cylinder),
    areaOverCylinder: sig(area / cylinder),
    comparedWithCylinder: area < cylinder ? "smaller than the cylinder" : "bigger than the cylinder",
    inscribedPrismArea: sig(C.prismArea(n, R, H)),
    leanFromTheWallDegrees: degrees(C.lean(n, m, R, H)),
    mOverNSquared: sig(c),
    ifMOverNSquaredStayedAtThisValue: {
      areaTendsTo: sig(C.limitArea(c, R, H)),
      areaOverCylinderTendsTo: sig(C.limitArea(c, R, H) / cylinder),
    },
    greatestDistanceFromCylinder: sig(C.gap(n, R)),
    volumeWithFlatLids: sig(C.lanternVolume(n, R, H)),
    volumeOverCylinder: sig(C.lanternVolume(n, R, H) / (Math.PI * R * R * H)),
  };
}

const WHY =
  "The greatest distance from the cylinder and the volume depend on N but not on M. The area also depends on how steeply the triangles lean, which is governed by M/N^2.";

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "Measure one lantern with the real core: triangle count and shape, area against the cylinder's, lean of the triangles from the wall, greatest distance from the cylinder, and volume. N is 3 to 100000 (the page offers 5 to 50), M at least 1 (the page offers 1 to 50). Radius and height default to the page's 0.5 and 1; with both set to 1 it also gives the explaining page's large-N shortcut.",
      args: '{"n":10,"m":15}',
      run: (raw) => {
        const args = object(raw);
        const C = core();
        const n = whole(args.n, 'argument "n"', ANY_N_MIN, ANY_N_MAX);
        const m = whole(args.m, 'argument "m"', 1, ANY_M_MAX);
        const { R, H } = sizes(C, args);
        const exact = C.lanternArea(n, m, R, H);
        return {
          ...measure(C, n, m, R, H),
          canBeBuiltOnThePage: onSliders(C, n, m) && R === C.RADIUS && H === C.HEIGHT,
          ...(R === 1 && H === 1
            ? {
                largeNShortcut: {
                  formula: "2π √(π⁴M²/(4N⁴) + 1), for radius 1 and height 1",
                  value: sig(C.approxArea(n, m)),
                  exact: sig(exact),
                  note: "The shortcut is never below the exact area; it gets relatively closer as N grows.",
                },
              }
            : {}),
          note: WHY,
        };
      },
    },

    grow: {
      describe:
        "Make a lantern finer and finer with M = c·N^power (rounded to a whole number, at least 1) and watch the area, the lean and the distance from the cylinder. power below 2: the area tends to the cylinder's; power 2: to a bigger limit set by c; above 2: without bound. c is above 0 up to 100, power 0 to 3, n a list of up to 12 values from 3 to 100000.",
      args: '{"c":1,"power":2,"n":[5,10,50,100,1000]}',
      run: (raw) => {
        const args = object(raw);
        const C = core();
        const c = args.c === undefined ? 1 : finite(args.c, 'argument "c"', 1e-6, 100);
        const power = args.power === undefined ? 2 : finite(args.power, 'argument "power"', 0, 3);
        const list = args.n === undefined ? [5, 10, 50, 100, 1000, 10000] : args.n;
        if (!Array.isArray(list) || list.length < 1 || list.length > 12) {
          throw new Error('argument "n" must be a list of 1 to 12 whole numbers');
        }
        const { R, H } = sizes(C, args);
        const cylinder = C.cylinderArea(R, H);
        const rows = list.map((v, i) => {
          const n = whole(v, `n[${i}]`, ANY_N_MIN, ANY_N_MAX);
          const m = Math.max(1, Math.round(c * Math.pow(n, power)));
          if (!Number.isSafeInteger(m)) throw new Error(`M is too large at n = ${n}; use a smaller c, power or n`);
          const area = C.lanternArea(n, m, R, H);
          return {
            n, m,
            area: sig(area),
            areaOverCylinder: sig(area / cylinder),
            leanFromTheWallDegrees: degrees(C.lean(n, m, R, H)),
            greatestDistanceFromCylinder: sig(C.gap(n, R)),
          };
        });
        const limit = power < 2
          ? { areaTendsTo: sig(cylinder), areaOverCylinderTendsTo: 1, because: "M/N^2 tends to 0" }
          : power === 2
            ? {
                areaTendsTo: sig(C.limitArea(c, R, H)),
                areaOverCylinderTendsTo: sig(C.limitArea(c, R, H) / cylinder),
                because: `M/N^2 tends to ${c}`,
              }
            : { areaTendsTo: "no limit: the area grows without bound", because: "M/N^2 grows without bound" };
        return {
          rule: `M = ${c} × N^${power}, rounded, at least 1`,
          radius: R, height: H,
          cylinderArea: sig(cylinder),
          rows,
          asNGrows: limit,
          theShape: "In every one of these cases the greatest distance from the cylinder tends to 0.",
        };
      },
    },

    rings_for_area: {
      describe:
        "For a given N, find the fewest rings M whose lantern has at least a chosen multiple of the cylinder's area (more rings always add area), and say what M/N^2 would give exactly that multiple in the limit. n is 3 to 1000, times is from 1 to 1000.",
      args: '{"n":10,"times":2}',
      run: (raw) => {
        const args = object(raw);
        const C = core();
        const n = whole(args.n, 'argument "n"', ANY_N_MIN, 1000);
        const times = finite(args.times, 'argument "times"', 1, 1000);
        const { R, H } = sizes(C, args);
        const cylinder = C.cylinderArea(R, H);
        const ratio = (m: number) => C.lanternArea(n, m, R, H) / cylinder;
        const prism = C.prismArea(n, R, H) / cylinder;
        const sag = 2 * R * Math.sin(Math.PI / (2 * n)) ** 2;
        let m = times <= prism ? 1 : Math.max(1, Math.ceil((H / sag) * Math.sqrt((times / prism) ** 2 - 1)));
        // Settle the rounding of the closed form against the core itself.
        for (let i = 0; i < 4 && m > 1 && ratio(m - 1) >= times; i++) m--;
        for (let i = 0; i < 4 && ratio(m) < times; i++) m++;
        if (m > ANY_M_MAX) throw new Error("that needs more than a million million rings; ask for a smaller multiple or n");
        return {
          n, times, radius: R, height: H,
          fewestRings: m,
          areaOverCylinderThere: sig(ratio(m)),
          areaOverCylinderWithOneRingFewer: m > 1 ? sig(ratio(m - 1)) : null,
          canBeBuiltOnThePage: onSliders(C, n, m) && R === C.RADIUS && H === C.HEIGHT,
          limitRule: {
            mOverNSquared: sig(((2 * H) / (Math.PI ** 2 * R)) * Math.sqrt(times ** 2 - 1)),
            meaning: "With M held near this multiple of N^2 and N growing, the area tends to the chosen multiple of the cylinder's.",
          },
        };
      },
    },

    survey_page_sizes: {
      describe:
        "Measure all 2300 lanterns the page can build (N 5 to 50, M 1 to 50) with the real core: how many have less area than the cylinder, and the smallest and largest.",
      args: "{}",
      run: () => {
        const C = core();
        const cylinder = C.cylinderArea();
        let count = 0, below = 0;
        let low = { n: 0, m: 0, area: Infinity };
        let high = { n: 0, m: 0, area: 0 };
        for (let n = C.N_MIN; n <= C.N_MAX; n++) {
          for (let m = C.M_MIN; m <= C.M_MAX; m++) {
            const area = C.lanternArea(n, m);
            count++;
            if (area < cylinder) below++;
            if (area < low.area) low = { n, m, area };
            if (area > high.area) high = { n, m, area };
          }
        }
        const show = (s: typeof low) => ({ n: s.n, m: s.m, area: sig(s.area), areaOverCylinder: sig(s.area / cylinder) });
        return {
          radius: C.RADIUS, height: C.HEIGHT,
          cylinderArea: sig(cylinder),
          lanterns: count,
          smallerThanTheCylinder: below,
          biggerThanTheCylinder: count - below,
          smallest: show(low),
          largest: show(high),
          note: "The cylinder's area is the lowest limit the area can approach as the lantern is refined, not the lowest area a lantern can have.",
        };
      },
    },
  };
}

/** Where triangle number k sits in the mesh. */
function place(n: number, k: number) {
  const ring = Math.floor(k / (2 * n));
  const within = k % (2 * n);
  const first = within < n;
  return {
    triangle: k,
    ring: ring + 1,
    placeInRing: (within % n) + 1,
    levelEdgeOn: `rim ${first ? ring : ring + 1}`,
    pointOn: `rim ${first ? ring + 1 : ring}`,
  };
}

/** Rebuild the saved lantern and let the core measure it. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Schwarz Lantern state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved Schwarz Lantern position must be an object");
  const C = core();
  const n = whole(state.n, "saved n", C.N_MIN, C.N_MAX);
  const m = whole(state.m, "saved m", C.M_MIN, C.M_MAX);
  const { mode, generators, transparent, spinning } = state;
  if (mode !== "solid" && mode !== "frame") throw new Error('saved mode must be "solid" or "frame"');
  if (typeof generators !== "boolean" || typeof transparent !== "boolean" || typeof spinning !== "boolean") {
    throw new Error("saved generators, transparent and spinning must be true or false");
  }
  const zoom = finite(state.zoom, "saved zoom", C.ZOOM_MIN, C.ZOOM_MAX);
  const total = 2 * n * m;
  const removedCount = whole(state.removedCount, "saved removedCount", 0, total);
  const saved = state.removed;
  if (!Array.isArray(saved) || saved.length !== Math.min(removedCount, SAVED_REMOVED)) {
    throw new Error(`saved removed must list the latest ${SAVED_REMOVED} (or all) of the removed triangles`);
  }
  const removed = saved.map((v, i) => whole(v, `saved removed[${i}]`, 0, total - 1));
  if (new Set(removed).size !== removed.length) throw new Error("saved removed lists a triangle twice");

  const area = C.lanternArea(n, m);
  const cylinder = C.cylinderArea();
  for (const [key, value] of [["area", area], ["cylinderArea", cylinder], ["ratio", area / cylinder]] as const) {
    // The page rounds these to four places.
    if (Math.abs(finite(state[key], `saved ${key}`, 0, 1000) - value) > 1e-4) {
      throw new Error(`saved ${key} does not match a lantern with N = ${n} and M = ${m}`);
    }
  }

  const facts = measure(C, n, m, C.RADIUS, C.HEIGHT);
  const latest = removed.slice(-REMOVED_LISTED);
  const other = (a: number, b: number) => ({
    n: a, m: b, areaOverCylinder: sig(C.lanternArea(a, b) / cylinder),
  });

  return {
    ...facts,
    display: {
      mode: mode === "solid" ? "solid triangles" : "frame only",
      generatorsDrawn: mode === "solid" && generators,
      seeThrough: mode === "solid" && transparent,
      zoomPercent: Math.round((zoom / C.ZOOM) * 100),
      spinning,
    },
    removed: {
      count: removedCount,
      stillInPlace: total - removedCount,
      areaTakenOut: sig(removedCount * (area / total)),
      areaLeft: sig((total - removedCount) * (area / total)),
      numbersSaved: removed.length,
      latest: latest.map((k) => place(n, k)),
      numbering: "Rims are counted 0 to M from one end of the can; ring i lies between rims i-1 and i. The area on the page is that of the whole lantern, removed triangles included.",
    },
    compare: {
      mostRingsOnThePage: other(n, C.M_MAX),
      oneRing: other(n, C.M_MIN),
      mostSidesOnThePage: other(C.N_MAX, m),
      fewestSidesOnThePage: other(C.N_MIN, m),
    },
    note: `${WHY} The saved position does not say which way the lantern is turned. Schwarz Lantern is a demonstration: there is nothing to win or lose.`,
  };
}
