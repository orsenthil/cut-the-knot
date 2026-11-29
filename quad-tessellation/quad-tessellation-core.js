"use strict";

/*
 * Quad Tessellation — the geometry of Alexander Bogomolny's Java applet
 * QuadTessellation (cut-the-knot.org/Curriculum/Geometry/QuadTessellation.shtml;
 * the live page still embeds CODE="QuadTessellation" WIDTH=600 HEIGHT=550, so
 * this port follows that page and that bytecode).
 *
 * The applet opens with one quadrilateral A,B,C,D. Its vertices can be dragged;
 * Copy adds a copy shifted (+10,+10), and Copy and rotate adds the half-turn
 * of the quadrilateral about the midpoint of its first two vertices, also
 * shifted (+10,+10). Clear removes every copy. Show angles and Show medians
 * add guides. There is no opponent and no win or loss: the picture counts as
 * explored once the player changes it.
 *
 * The mathematical idea is that a quadrilateral and a half-turn copy share a
 * side and form a hexagon with opposite sides parallel and equal, so such
 * hexagons tile by translation; four copies around one vertex also tile, with
 * a fundamental parallelogram of four times the original area.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, QuadTessellationCore. A position is plain data, so the page and
 * the tutor can share it. Functions return new positions; they never mutate
 * what they are given.
 */
const QuadTessellationCore = (() => {
  const WIDTH = 600;                 // the applet's WIDTH parameter
  const HEIGHT = 550;                // the applet's HEIGHT parameter
  const EDGE = 2;                    // MoveableNicePoint's drag margin
  const OFFSET = 10;                 // both copy buttons add (10,10)
  const HANDLES = ["A", "B", "C", "D"];
  const TOGGLES = ["angles", "medians", "four"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const centroid3 = (a, b, c) => ({
    x: (a.x + b.x + c.x) / 3,
    y: (a.y + b.y + c.y) / 3,
  });
  /** QuadTessellationCanvas.Reflect(p,q) = 2q - p. */
  const reflect = (p, q) => ({ x: 2 * q.x - p.x, y: 2 * q.y - p.y });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function clampPoint(p, width, height) {
    if (!finite(p)) return null;
    return {
      x: clamp(p.x, EDGE, (width === undefined ? WIDTH : width) - EDGE),
      y: clamp(p.y, EDGE, (height === undefined ? HEIGHT : height) - EDGE),
    };
  }

  /** The opening A,B,C,D of QuadTessellationCanvas.init(). */
  function openingVertices(width, height) {
    const w = width === undefined ? WIDTH : width;
    const h = height === undefined ? HEIGHT : height;
    const cx = w / 2, cy = h / 2, s = w / 8;
    const A = { x: cx - s, y: cy + OFFSET * 2 };
    const B = { x: cx + s, y: cy + OFFSET * 2 };
    const C = {
      x: cx + s * Math.cos(Math.PI / 3),
      y: cy - s * Math.sin(Math.PI / 3) - OFFSET,
    };
    const D = reflect(B, centroid3(A, B, C));
    return [A, B, C, D];
  }

  /** The position a new picture starts from. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? WIDTH : o.width;
    const height = o.height === undefined ? HEIGHT : o.height;
    return {
      width: width,
      height: height,
      quads: [{ id: 0, v: openingVertices(width, height), upright: 0 }],
      nextId: 1,
      selected: 0,
      showAngles: false,
      showMedians: false,
      showFour: false,
      showDrags: true,
      moves: 0,
      explored: false,
    };
  }

  /** Quad vertices of the ordinary Copy button: each corner + (10,10). */
  function copyVertices(v) {
    return v.map((p) => add(p, { x: OFFSET, y: OFFSET }));
  }

  /** Quad.CopyAndRotate: half-turn about mid(v0,v1), then + (10,10). */
  function rotateVertices(v) {
    const pivot = midpoint(v[0], v[1]);
    return v.map((p) => add(reflect(p, pivot), { x: OFFSET, y: OFFSET }));
  }

  /** The moves the illustration accepts. */
  function legalMoves(state) {
    const moves = HANDLES.map((name) => ({ type: "point", name: name }));
    for (const q of state.quads) moves.push({ type: "quad", id: q.id });
    moves.push(
      { type: "copy" }, { type: "rotate" }, { type: "clear" }, { type: "reset" },
    );
    for (const name of TOGGLES) moves.push({ type: "toggle", name: name });
    return moves;
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!m || !state) return null;
    const next = {
      ...state,
      quads: state.quads.map((q) => ({ ...q, v: q.v.map((p) => ({ ...p })) })),
    };
    const finish = () => {
      next.moves = state.moves + 1;
      next.explored = true;
      return next;
    };
    switch (m.type) {
      case "point": {
        const i = HANDLES.indexOf(m.name);
        if (i < 0 || !next.quads.length) return null;
        const p = clampPoint(m.point, state.width, state.height);
        if (!p) return null;
        // The applet calls Clear() when a vertex is pressed: the copies go,
        // the original stays and its handles come back.
        next.quads = [next.quads[0]];
        next.quads[0].v[i] = p;
        next.selected = 0;
        next.showDrags = true;
        return finish();
      }
      case "quad": {
        const q = next.quads.find((x) => x.id === m.id);
        if (!q || !finite({ x: m.dx, y: m.dy })) return null;
        q.v = q.v.map((p) => ({ x: p.x + m.dx, y: p.y + m.dy }));
        next.selected = q.id;
        return finish();
      }
      case "copy":
      case "rotate": {
        if (!next.quads.length) return null;
        const base = next.quads[0]; // applet: MOQuads.GetMoveables().elementAt(0)
        const v = m.type === "copy" ? copyVertices(base.v) : rotateVertices(base.v);
        next.quads.push({
          id: next.nextId,
          v: v,
          upright: m.type === "copy" ? base.upright : 1 - base.upright,
        });
        next.nextId++;
        next.selected = next.nextId - 1;
        next.showDrags = false; // applet sets ShowDrags = false on both buttons
        return finish();
      }
      case "clear":
        if (!next.quads.length) return null;
        next.quads = [next.quads[0]];
        next.selected = 0;
        next.showDrags = true;
        return finish();
      case "toggle":
        if (TOGGLES.indexOf(m.name) < 0) return null;
        next[m.name === "angles" ? "showAngles" :
             m.name === "medians" ? "showMedians" : "showFour"] =
          !next[m.name === "angles" ? "showAngles" :
                m.name === "medians" ? "showMedians" : "showFour"];
        return finish();
      case "reset": {
        const fresh = start({ width: state.width, height: state.height });
        fresh.showAngles = state.showAngles;
        fresh.showMedians = state.showMedians;
        fresh.showFour = state.showFour;
        fresh.moves = state.moves + 1;
        fresh.explored = true;
        return fresh;
      }
      default:
        return null;
    }
  }

  /** A picture cannot be won or lost; once changed it is "done". */
  function result(state) {
    return state.explored ? "done" : null;
  }

  /* -------------------------------------------------- pure geometry helpers */

  /** Signed shoelace area; positive means counter-clockwise in board axes. */
  function signedArea(v) {
    let sum = 0;
    for (let i = 0; i < v.length; i++) sum += cross(v[i], v[(i + 1) % v.length]);
    return sum / 2;
  }
  const area = (v) => Math.abs(signedArea(v));

  const sideLengths = (v) => v.map((p, i) =>
    Math.hypot(v[(i + 1) % v.length].x - p.x, v[(i + 1) % v.length].y - p.y));

  /** Interior angles of a simple quadrilateral, including concave corners. */
  function angles(v) {
    const sign = signedArea(v) >= 0 ? 1 : -1;
    return v.map((p, i) => {
      const a = sub(v[(i + v.length - 1) % v.length], p);
      const b = sub(v[(i + 1) % v.length], p);
      const na = Math.hypot(a.x, a.y), nb = Math.hypot(b.x, b.y);
      if (!na || !nb) return 0;
      const small = Math.acos(clamp((a.x * b.x + a.y * b.y) / (na * nb), -1, 1));
      return cross(a, b) * sign > 0 ? 2 * Math.PI - small : small;
    });
  }

  const angleSum = (v) => angles(v).reduce((s, a) => s + a, 0);

  /** The two bimedians between opposite side midpoints, as the applet draws them. */
  const medians = (v) => [
    { a: midpoint(v[0], v[1]), b: midpoint(v[2], v[3]) },
    { a: midpoint(v[1], v[2]), b: midpoint(v[3], v[0]) },
  ];

  /** The third bimedian joins the diagonal midpoints (AnyQuadri's Newton line). */
  const bimedians = (v) => medians(v).concat([
    { a: midpoint(v[0], v[2]), b: midpoint(v[1], v[3]) },
  ]);

  /** Barycentre of the four vertices; the point where all three bimedians meet. */
  const medianCentre = (v) => ({
    x: (v[0].x + v[1].x + v[2].x + v[3].x) / 4,
    y: (v[0].y + v[1].y + v[2].y + v[3].y) / 4,
  });

  /** The four side midpoints: always a parallelogram (Varignon). */
  const varignon = (v) => [
    midpoint(v[0], v[1]), midpoint(v[1], v[2]),
    midpoint(v[2], v[3]), midpoint(v[3], v[0]),
  ];

  /** Quad + its half-turn about mid(A,B): a hexagon with opposite sides equal. */
  function pairHexagon(v) {
    const A = v[0], B = v[1], C = v[2], D = v[3];
    return [A, add(sub(A, C), B), add(sub(A, D), B), B, C, D];
  }

  /** Translation steps of that hexagon's lattice: adjacent copies share sides. */
  function pairLattice(v) {
    return [sub(v[0], v[2]), sub(v[1], v[3])];
  }

  /** Douglas Rogers' four copies around a vertex, in the same orientation. */
  function fourCluster(v) {
    const t = v.map((p) => sub(p, v[0]));
    const z = { x: 0, y: 0 }, b = t[1], c = t[2], d = t[3];
    return [
      [z, b, c, d],
      [b, z, sub(b, c), sub(b, d)],
      [mul(c, -1), sub(b, c), z, sub(d, c)],
      [d, sub(d, b), sub(d, c), z],
    ].map((q) => q.map((p) => add(p, v[0])));
  }

  /** The lattice of that four-copy tile; its cell has four times the area. */
  function fourLattice(v) {
    return [
      add(sub(add(v[2], v[3]), v[0]), mul(v[1], -1)),
      add(sub(add(v[0], v[3]), v[1]), mul(v[2], -1)),
    ];
  }

  /** Even-odd test, used to drag whichever polygon the pointer lands in. */
  function pointInPolygon(p, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if (((a.y > p.y) !== (b.y > p.y)) &&
          (p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x)) inside = !inside;
    }
    return inside;
  }

  /** The topmost quad hit by a point, or null. */
  function hitQuad(state, p) {
    for (let i = state.quads.length - 1; i >= 0; i--) {
      if (pointInPolygon(p, state.quads[i].v)) return state.quads[i].id;
    }
    return null;
  }

  /** Everything the page draws, derived from the plain-data position. */
  function compute(state) {
    return {
      quads: state.quads.map((q) => ({
        id: q.id,
        v: q.v,
        upright: q.upright,
        angles: angles(q.v),
        area: area(q.v),
        medians: medians(q.v),
      })),
      original: {
        v: state.quads[0].v,
        angles: angles(state.quads[0].v),
        area: area(state.quads[0].v),
        medians: medians(state.quads[0].v),
        bimedians: bimedians(state.quads[0].v),
        centre: medianCentre(state.quads[0].v),
        varignon: varignon(state.quads[0].v),
        hexagon: pairHexagon(state.quads[0].v),
        pairSteps: pairLattice(state.quads[0].v),
        fourCluster: fourCluster(state.quads[0].v),
        fourSteps: fourLattice(state.quads[0].v),
      },
    };
  }

  return {
    WIDTH: WIDTH, HEIGHT: HEIGHT, EDGE: EDGE, OFFSET: OFFSET,
    HANDLES: HANDLES, TOGGLES: TOGGLES,
    add: add, sub: sub, mul: mul, midpoint: midpoint, centroid3: centroid3,
    reflect: reflect, cross: cross, clamp: clamp, clampPoint: clampPoint,
    start: start, openingVertices: openingVertices, copyVertices: copyVertices,
    rotateVertices: rotateVertices, legalMoves: legalMoves, move: move,
    result: result, signedArea: signedArea, area: area, sideLengths: sideLengths,
    angles: angles, angleSum: angleSum, medians: medians, bimedians: bimedians,
    medianCentre: medianCentre, varignon: varignon, pairHexagon: pairHexagon,
    pairLattice: pairLattice, fourCluster: fourCluster, fourLattice: fourLattice,
    pointInPolygon: pointInPolygon, hitQuad: hitQuad, compute: compute,
  };
})();
