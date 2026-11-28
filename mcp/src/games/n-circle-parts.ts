/*
 * run_game_logic actions and saved-position reader for NCircle Parts.
 *
 * The applet NCircleParts divides a circle into N equal-area regions with
 * S-shaped dividing curves, each a lower semicircle followed by an upper one.
 * In the ideal picture every interior curve has length pi*R and every region
 * has area pi*R^2/N and perimeter 2*pi*R; the applet rounds its semicircle
 * radii to whole pixels, so the drawn picture drifts slightly from that ideal.
 * This is the equal-area partition (NCircleParts), not the draggable wine-rack
 * stacking applet NCircleRack.
 *
 * Every number below comes from the game's real core
 * (n-circle-parts/n-circle-parts-core.js), copied into src/generated/cores/ at
 * build time. See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["n-circle-parts"].NCirclePartsCore;

type Point = { x: number; y: number };

/** Read the applet's integer spinner (2..100, opening value 4). */
function readN(args: Json, key = "n", fallback = 4): number {
  const C = core();
  const n = num(args, key, fallback);
  if (!Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`"${key}" must be a whole number from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

const round = (v: number, places = 3): number => Number(v.toFixed(places));

/** Accept the page's saved { x, y } and the tutor's [x, y] alike. */
function readPoint(value: unknown, label: string, fallback: Point): Point {
  if (value === undefined || value === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    x = Number(value[0]); y = Number(value[1]);
  } else if (typeof value === "object") {
    const o = value as Json;
    x = num(o, "x"); y = num(o, "y");
  } else {
    throw new Error(`"${label}" must be [x, y] or { "x": ..., "y": ... }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite x and y`);
  }
  return { x, y };
}

/**
 * One complete partition, measured with the core: whole-pixel radii against
 * the unrounded radii, every S-curve length, and every region's area and
 * perimeter, each paired with its ideal value.
 */
function partition(n: number) {
  const C = core();
  const g = C.geometry({ n });
  const idealRadii = g.r.map((_r: number, i: number) => (g.R * (n - i)) / n);
  const radialDrift = g.r.map((r: number, i: number) => r - idealRadii[i]);
  const curveLengths: number[] = [];
  for (let j = 0; j <= n; j++) curveLengths.push(C.curveLength(g, j));
  const bandAreas: number[] = [];
  const bandPerimeters: number[] = [];
  for (let j = 0; j < n; j++) {
    bandAreas.push(C.bandArea(g, j));
    bandPerimeters.push(curveLengths[j] + curveLengths[j + 1]);
  }
  const idealArea = (Math.PI * g.R * g.R) / n;
  const idealCurveLength = Math.PI * g.R;
  const idealPerimeter = 2 * Math.PI * g.R;
  const totalDrawnArea = bandAreas.reduce((sum, a) => sum + a, 0);
  return {
    g, n, idealRadii, radialDrift, curveLengths, bandAreas, bandPerimeters,
    idealArea, idealCurveLength, idealPerimeter, totalDrawnArea,
    maxRadialDriftPx: Math.max(...radialDrift.map(Math.abs)),
    maxCurveDrift: Math.max(...curveLengths.map((L) => Math.abs(L - idealCurveLength))),
    maxAreaErrorPercent: Math.max(...bandAreas.map((a) => Math.abs(a / idealArea - 1) * 100)),
    radiiAreWholePixels: g.r.every((r: number) => Number.isInteger(r)),
    areaConserved: Math.abs(totalDrawnArea - Math.PI * g.R * g.R) < 1e-9,
  };
}

export function actions(): GameActions {
  return {
    divide_circle: {
      describe:
        "Divide a circle into n equal-area parts (the applet's spinner allows 2 to 100, opening at 4) and report the whole-pixel semicircle radii, every dividing S-curve's length and every region's area and perimeter alongside the ideal pi*R, pi*R^2/n and 2*pi*R, plus the rounding drift. This is the NCircleParts equal-area partition, not the draggable NCircleRack wine rack.",
      args: '{ "n": 4 }',
      run: (args) => {
        const p = partition(readN(args));
        return {
          n: p.n,
          radius: p.g.R,
          diameter: p.g.D,
          spinnerRange: [core().MIN_N, core().MAX_N],
          wholeCircleArea: Math.PI * p.g.R * p.g.R,
          radii: p.g.r,
          idealRadii: p.idealRadii.map((v) => round(v)),
          radialDriftPx: p.radialDrift.map((v) => round(v)),
          maxRadialDriftPx: round(p.maxRadialDriftPx),
          radiiAreWholePixels: p.radiiAreWholePixels,
          curveLengths: p.curveLengths.map((v) => round(v)),
          idealCurveLength: round(p.idealCurveLength),
          maxCurveDrift: round(p.maxCurveDrift),
          bandAreas: p.bandAreas.map((v) => round(v)),
          idealAreaPerPart: round(p.idealArea),
          maxAreaErrorPercent: round(p.maxAreaErrorPercent, 2),
          bandPerimeters: p.bandPerimeters.map((v) => round(v)),
          idealPerimeter: round(p.idealPerimeter),
          totalDrawnArea: round(p.totalDrawnArea),
          areaConserved: p.areaConserved,
          note:
            `N = ${p.n} draws ${p.n} regions with ${p.n + 1} semicircle radii rounded to whole pixels, drifting by up to ${round(p.maxRadialDriftPx)} px from the ideal R*(n-i)/n. ` +
            `Each S curve is a lower plus an upper semicircle: ideal length pi*R = ${round(p.idealCurveLength)}, so every region ideally has area pi*R^2/${p.n} = ${round(p.idealArea)} and perimeter 2*pi*R = ${round(p.idealPerimeter)}. ` +
            `Rounding redistributes the areas but they still sum to the whole circle (${round(p.totalDrawnArea)}). This is the equal-area circle partition, not the NCircleRack wine rack.`,
        };
      },
    },
    compare_divisions: {
      describe:
        "For several values of n (each in the spinner's 2..100 range) compare how the applet's whole-pixel radius rounding affects the ideal equal-area picture: largest radial drift in pixels, longest dividing S-curve, worst region area error and the total drawn area. Exact and drifting values of n can be seen side by side, and the drawn areas always add up to the whole circle.",
      args: '{ "n": [2, 4, 6, 8, 100] }',
      run: (args) => {
        const counts = Array.isArray(args.n) ? args.n : [2, 4, 6, 8, 100];
        if (counts.length === 0) throw new Error('"n" must be a non-empty array of whole numbers from 2 to 100');
        const steps = counts.map((value) => {
          const n = readN({ n: value });
          const p = partition(n);
          return {
            n,
            radii: p.g.r,
            maxRadialDriftPx: round(p.maxRadialDriftPx),
            longestCurve: round(Math.max(...p.curveLengths)),
            idealCurveLength: round(p.idealCurveLength),
            maxCurveDrift: round(p.maxCurveDrift),
            smallestBandArea: round(Math.min(...p.bandAreas)),
            largestBandArea: round(Math.max(...p.bandAreas)),
            idealAreaPerPart: round(p.idealArea),
            maxAreaErrorPercent: round(p.maxAreaErrorPercent, 2),
            totalDrawnArea: round(p.totalDrawnArea),
            areaConserved: p.areaConserved,
          };
        });
        const exact = steps.filter((s) => s.maxRadialDriftPx === 0).map((s) => s.n);
        return {
          radius: core().R,
          wholeCircleArea: round(Math.PI * core().R * core().R),
          steps,
          exactDivisions: exact,
          note:
            `Every interior curve is meant to be pi*R long and every region pi*R^2/n in area, but rounding the radii to whole pixels shifts both: the drift here runs from ${round(Math.min(...steps.map((s) => s.maxRadialDriftPx)))} to ${round(Math.max(...steps.map((s) => s.maxRadialDriftPx)))} px. ` +
            `${exact.length ? `N = ${exact.join(", ")} ${exact.length === 1 ? "lands" : "land"} on whole pixels exactly.` : "None of these divisions land on whole pixels exactly."} In every case the region areas still add up to pi*R^2; only their split changes.`,
        };
      },
    },
  };
}

/** The fields the page saved with Track.state, plus a fresh core reading. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported NCircle Parts state version ${stateVersion}`);
  const C = core();
  const n = readN(state);
  const probeBand = Math.max(0, Math.min(n - 1, Math.floor(num(state, "probeBand", 0))));
  const showCentres = state.showCentres === true;

  const saved = {
    n,
    probeBand,
    showCentres,
    probe: readPoint(state.probe, "probe", C.probePoint(C.geometry({ n }), probeBand)),
    A: readPoint(state.A, "A", C.A),
    B: readPoint(state.B, "B", C.B),
    radius: num(state, "radius", C.R),
  };

  // Rebuild the same picture from the saved n: geometry() only needs n.
  const here = { ...C.start({ n, showCentres }), probeBand };
  const p = partition(n);
  const g = p.g;
  const probePoint = C.probePoint(g, probeBand);
  const bandAtProbe = C.bandAt(g, saved.probe);
  const highlightedArea = C.bandArea(g, probeBand);
  const highlightCurve = C.curveLength(g, probeBand);

  return {
    stateVersion,
    ...saved,
    probePoint,
    partHighlighted: n - probeBand,
    partCount: n,
    radiusFromCore: g.R,
    savedRadiusAgrees: Math.abs(saved.radius - g.R) < 1e-9,
    diameter: g.D,
    spinnerRange: [C.MIN_N, C.MAX_N],
    wholePixelRadii: g.r,
    maxRadialDriftPx: round(p.maxRadialDriftPx),
    idealAreaPerPart: round(p.idealArea),
    idealCurveLength: round(p.idealCurveLength),
    idealPerimeter: round(p.idealPerimeter),
    highlightedBand: {
      indices: [probeBand, probeBand + 1],
      area: round(highlightedArea),
      idealArea: round(p.idealArea),
      areaErrorPercent: round((highlightedArea / p.idealArea - 1) * 100, 2),
      perimeter: round(p.bandPerimeters[probeBand]),
      idealPerimeter: round(p.idealPerimeter),
      lowerCurveLength: round(highlightCurve),
      upperCurveLength: round(C.curveLength(g, probeBand + 1)),
    },
    probeMatchesBand: bandAtProbe === probeBand,
    bandAtProbe,
    areaConserved: p.areaConserved,
    note:
      `N = ${n} cuts a radius-${g.R} circle into ${n} equal-area regions. Part ${n - probeBand} of ${n} is highlighted; ideally its area is pi*R^2/${n} = ${round(p.idealArea)} and each dividing curve is pi*R = ${round(p.idealCurveLength)} long, giving a perimeter of 2*pi*R = ${round(p.idealPerimeter)}. ` +
      `The applet's whole-pixel radii drift by up to ${round(p.maxRadialDriftPx)} px from that ideal, though the areas still add up to the whole circle. This is the equal-area partition, not the NCircleRack wine rack.`,
  };
}
