"use strict";

/*
 * Possible Impossible — the geometry of Bogomolny's PossibleImpossible applet,
 * without any DOM. The applet (Java3D) builds five flat checkerboard patches
 * from a 24-by-24 unit grid: two form one upright arm, two form the other arm,
 * and one is the horizontal strip. The two upright arms are rotated +90 and
 * -90 degrees about the x axis, so five pieces of one sheet can look like
 * three rings threaded through each other. The key idea here is that every
 * patch is just a parity-coloured unit square in a coordinate plane; a simple
 * orthographic projection is enough to show why the picture fools the eye.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, PossibleImpossibleCore. Positions are plain data and
 * every function returns a new position rather than changing its argument.
 */
const PossibleImpossibleCore = (() => {
  /* ------------------------------------------- constants from the bytecode */

  // WrapPieces.NSize = 24; the scene's only TransformGroup scales everything 0.4.
  const N_SIZE = 24;
  const HALF = N_SIZE / 2;          // 12
  const QUARTER = N_SIZE / 4;       // 6
  const SCENE_SCALE = 0.4;
  const PI = Math.PI;

  // FlatPiece's two static colours, the Java3D background, and its blend alpha.
  const BLUE = { r: 0, g: 0.1, b: 0.6 };
  const GREEN = { r: 0, g: 0.6, b: 0.1 };
  const BACKGROUND = { r: 1, g: 1, b: 0.92 };
  const ALPHA = 0.5;
  const BLEND = 1;

  // WrapPieces.createSceneGraph(): the five CreatePiece calls, in order, with
  // their rotX transforms. The last argument is x0, x1, y0, y1 (Java order).
  const PIECE_SPECS = [
    { name: "left-lower", rotX: -PI / 2, rect: [-HALF, 0, -HALF, 0] },
    { name: "left-upper", rotX: -PI / 2, rect: [-HALF, -QUARTER, 0, HALF] },
    { name: "right-upper", rotX: PI / 2, rect: [0, HALF, -HALF, 0] },
    { name: "right-lower", rotX: PI / 2, rect: [QUARTER, HALF, 0, HALF] },
    { name: "middle-strip", rotX: 0, rect: [-QUARTER, QUARTER, 0, HALF] },
  ];
  const GROUPS = [
    { name: "left arm", pieces: [0, 1] },
    { name: "right arm", pieces: [2, 3] },
    { name: "middle strip", pieces: [4] },
  ];

  // Presentation choices. The applet's initial camera is at (0,0,20) looking
  // at (0,0,10) with up vector (1,0,1): a quarter-turn of roll about the view
  // axis. OrbitBehavior supplies the drag-to-rotate and Alt-drag zoom.
  const ROLL = PI / 4;
  const CENTRE = { x: 210, y: 160 };
  const PIXELS = 16;
  const RANGES = {
    yaw: { min: -180, max: 180 },
    pitch: { min: -80, max: 80 },
    // At the far end the picture still clears the two dial rails below it.
    zoom: { min: 0.6, max: 1.5 },
  };
  const DIALS = {
    Turn: { y: 330, x0: 30, x1: 390, key: "yaw", range: RANGES.yaw },
    Tilt: { y: 362, x0: 30, x1: 390, key: "pitch", range: RANGES.pitch },
  };
  const DEFAULT = { yaw: -35, pitch: 20, zoom: 1, transparent: false };

  const rad = (deg) => (deg * PI) / 180;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round = (v) => Math.round(v * 1e9) / 1e9;

  /* -------------------------------------- the exact applet's tile geometry */

  /** FlatPiece.createCoords(i,j): the four corners of one unit quad, y = 0. */
  function tileCorners(i, j) {
    return [
      { x: i, y: 0, z: j + 1 },
      { x: i + 1, y: 0, z: j + 1 },
      { x: i + 1, y: 0, z: j },
      { x: i, y: 0, z: j },
    ];
  }

  /** (i + j) % 2 == 0 in Java's irem sense, also for negative indices. */
  function tileColor(i, j) {
    return (i + j) % 2 === 0 ? "blue" : "green";
  }

  /**
   * FlatPiece.CreatePiece(x0,x1,y0,y1): y is the outer loop, x the inner one.
   * The result is two lists of unit quads, one for each coloured QuadArray.
   */
  function pieceTiles(x0, x1, y0, y1) {
    const blue = [];
    const green = [];
    for (let j = y0; j < y1; j++) {
      for (let i = x0; i < x1; i++) {
        (tileColor(i, j) === "blue" ? blue : green).push(tileCorners(i, j));
      }
    }
    return { blue, green };
  }

  /** Transform3D.rotX(theta) applied to a Point3f, as a plain data operation. */
  function rotateX(p, theta) {
    const c = Math.cos(theta), s = Math.sin(theta);
    return { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c };
  }

  /** All 576 tiles in scene coordinates, after rotX and the 0.4 scene scale. */
  function sceneTiles() {
    const tiles = [];
    PIECE_SPECS.forEach((spec, piece) => {
      const rect = pieceTiles(spec.rect[0], spec.rect[1], spec.rect[2], spec.rect[3]);
      for (const color of ["blue", "green"]) {
        for (const quad of rect[color]) {
          const corners = quad.map((p) => {
            const q = rotateX(p, spec.rotX);
            return { x: q.x * SCENE_SCALE, y: q.y * SCENE_SCALE, z: q.z * SCENE_SCALE };
          });
          tiles.push({ piece, name: spec.name, color, corners });
        }
      }
    });
    return tiles;
  }

  /* ------------------------------------------------------------ the camera */

  /** Orthographic projection into the SVG viewBox. Larger depth is nearer. */
  function project(p, state) {
    const y = rad(state.yaw), t = rad(state.pitch), r = ROLL;
    const x1 = p.x * Math.cos(y) + p.z * Math.sin(y);
    const z1 = -p.x * Math.sin(y) + p.z * Math.cos(y);
    const y2 = p.y * Math.cos(t) - z1 * Math.sin(t);
    const z2 = p.y * Math.sin(t) + z1 * Math.cos(t);
    const sx = x1, sy = -y2;
    const dx = sx * Math.cos(r) - sy * Math.sin(r);
    const dy = sx * Math.sin(r) + sy * Math.cos(r);
    return {
      x: CENTRE.x + dx * PIXELS * state.zoom,
      y: CENTRE.y + dy * PIXELS * state.zoom,
      depth: z2,
    };
  }

  /** The 576 projected quads, painted from far to near. */
  function tilesOnScreen(state) {
    return sceneTiles().map((tile) => {
      const pts = tile.corners.map((p) => project(p, state));
      const depth = pts.reduce((sum, p) => sum + p.depth, 0) / pts.length;
      return { piece: tile.piece, name: tile.name, color: tile.color, points: pts, depth };
    }).sort((a, b) => a.depth - b.depth);
  }

  /** A short spoken description of the view; the page adds its own framing. */
  function describe(state) {
    const turn = Math.round(state.yaw), tilt = Math.round(state.pitch);
    const zoom = state.zoom.toFixed(1);
    const see = state.transparent ? "On" : "Off";
    return `Turned ${turn}°, tilted ${tilt}°, zoom ${zoom}×, transparency ${see}.`;
  }

  /* ------------------------------------------------------- state transitions */

  function normalize(options) {
    const src = options || {};
    const s = {
      yaw: clamp(Number(src.yaw) || 0, RANGES.yaw.min, RANGES.yaw.max),
      pitch: clamp(Number(src.pitch) || 0, RANGES.pitch.min, RANGES.pitch.max),
      zoom: clamp(Number(src.zoom) || 1, RANGES.zoom.min, RANGES.zoom.max),
      transparent: src.transparent === true,
      moves: Math.max(0, Math.floor(Number(src.moves) || 0)),
      explored: src.explored === true,
    };
    if (src.seenTransparent === undefined) {
      s.seenTransparent = s.transparent;
      s.seenOpaque = !s.transparent;
    } else {
      s.seenTransparent = src.seenTransparent === true;
      s.seenOpaque = src.seenOpaque === true;
    }
    return s;
  }

  function start(options) {
    return normalize({ ...DEFAULT, ...(options || {}) });
  }

  /** Which controls the illustration offers; useful to the test and the page. */
  function legalMoves() {
    return [
      { type: "dial", name: "Turn" },
      { type: "dial", name: "Tilt" },
      { type: "zoom", delta: 1 },
      { type: "zoom", delta: -1 },
      { type: "transparent", on: true },
      { type: "transparent", on: false },
      { type: "reset" },
    ];
  }

  /** Where a dial's handle belongs for the current angle. */
  function dialPoint(name, state) {
    const d = DIALS[name];
    if (!d) return null;
    const t = (state[d.key] - d.range.min) / (d.range.max - d.range.min);
    return { x: d.x0 + clamp(t, 0, 1) * (d.x1 - d.x0), y: d.y };
  }

  /** The angle a dragged dial handle is asking for. */
  function angleFromDial(name, point) {
    const d = DIALS[name];
    if (!d || !point || !Number.isFinite(point.x)) return null;
    const t = clamp((point.x - d.x0) / (d.x1 - d.x0), 0, 1);
    return Math.round(d.range.min + t * (d.range.max - d.range.min));
  }

  /** Apply validated changes, counting a real change as a move and exploring. */
  function adjust(state, patch) {
    const before = normalize(state);
    const after = normalize({
      ...before,
      ...(patch || {}),
    });
    if (after.yaw === before.yaw && after.pitch === before.pitch &&
        after.zoom === before.zoom && after.transparent === before.transparent) {
      return before;
    }
    after.moves = before.moves + 1;
    if (after.transparent) after.seenTransparent = true;
    else after.seenOpaque = true;
    after.explored = true;
    return after;
  }

  /** One control change; a bad or unknown move leaves the position untouched. */
  function move(state, m) {
    if (!m || typeof m !== "object") return null;
    const s = normalize(state);
    if (m.type === "reset") return start();
    if (m.type === "adjust") return adjust(s, m.patch);
    if (m.type === "dial") {
      const angle = angleFromDial(m.name, m.point);
      if (angle === null) return null;
      return adjust(s, { [DIALS[m.name].key]: angle });
    }
    if (m.type === "zoom") {
      if (m.delta !== 1 && m.delta !== -1) return null;
      return adjust(s, { zoom: s.zoom * (m.delta > 0 ? 1.2 : 1 / 1.2) });
    }
    if (m.type === "transparent") {
      if (typeof m.on !== "boolean") return null;
      return adjust(s, { transparent: m.on });
    }
    return null;
  }

  /** Nothing is won here: a first exploration ends the play as "done". */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    N_SIZE, HALF, QUARTER, SCENE_SCALE, BLUE, GREEN, BACKGROUND, ALPHA, BLEND,
    ROLL, CENTRE, PIXELS, RANGES, DIALS, DEFAULT, PIECE_SPECS, GROUPS,
    tileCorners, tileColor, pieceTiles, rotateX, sceneTiles,
    project, tilesOnScreen, describe, normalize, start, legalMoves,
    dialPoint, angleFromDial, adjust, move, result,
  };
})();
