"use strict";

/*
 * Three Similar Polygons: drawing and input only. The geometry lives in
 * three-similar-polygons-core.js.
 *
 * Points A, B, C are draggable handles constrained to a shared horizontal line,
 * and X0..X_{N-3} are freely draggable handles. Controls adjust the side count
 * N (3..20), toggle vertex labels, and reset the figure. Nothing to win or lose.
 */

(() => {
  const Core = ThreeSimilarPolygonsCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));
  const nDown = document.getElementById("nDown");
  const nUp = document.getElementById("nUp");
  const nInput = document.getElementById("nInput");
  const nameBox = document.getElementById("nameBox");
  const resetBtn = document.getElementById("resetBtn");

  const MAX_X = Core.MAX_N - 2;
  const SUBS = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

  function sub(n) {
    return String(n).replace(/\d/g, (d) => SUBS[Number(d)]);
  }

  function vtxName(letter, i, n) {
    return n <= 3 ? letter : letter + sub(i);
  }

  let state = Core.start();

  const backLayer = board.layer("back");
  const polyLayer = board.layer("polys");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Reference lines: horizontal line AB and extended line X0 Y0
  const baseLine = board.segment(
    { x: 0, y: state.A.y },
    { x: Core.WIDTH, y: state.A.y },
    "guide-line base-line",
    backLayer
  );
  const x0y0Line = board.line(
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    "guide-line x0y0-line",
    backLayer
  );

  // The three similar polygons
  const poly1 = board.polygon([], "poly poly-x", polyLayer);
  const poly2 = board.polygon([], "poly poly-y", polyLayer);
  const poly3 = board.polygon([], "poly poly-z", polyLayer);

  // Computed vertex markers Y[i] and Z[i]
  const yDots = [];
  const zDots = [];
  for (let i = 0; i < MAX_X; i++) {
    yDots.push(board.point({ x: 0, y: 0 }, "dot dot-y", 4.2, markLayer).show(false));
    zDots.push(board.point({ x: 0, y: 0 }, "dot dot-z", 4.5, markLayer).show(false));
  }

  // Labels
  const aLabel = board.label(state.A, "A", "pt-label pt-label-base", -5, 22, labelLayer);
  const bLabel = board.label(state.B, "B", "pt-label pt-label-base", -5, 22, labelLayer);
  const cLabel = board.label(state.C, "C", "pt-label pt-label-base", -5, 22, labelLayer);
  const xLabels = [];
  const yLabels = [];
  const zLabels = [];
  for (let i = 0; i < MAX_X; i++) {
    xLabels.push(board.label({ x: 0, y: 0 }, "", "pt-label pt-label-x", 10, -10, labelLayer).show(false));
    yLabels.push(board.label({ x: 0, y: 0 }, "", "pt-label pt-label-y", 10, -10, labelLayer).show(false));
    zLabels.push(board.label({ x: 0, y: 0 }, "", "pt-label pt-label-z", 10, -10, labelLayer).show(false));
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Draggable base handles A, B, C (shared horizontal line)
  const baseKeys = ["A", "B", "C"];
  const baseHandles = baseKeys.map((key) =>
    board.handle(key, state[key], {
      r: 9,
      step: 5,
      shift: 20,
      cls: "geom-handle handle-base",
      layer: handleLayer,
      label: `Base point ${key} on line AB. Drag it or use the arrow keys.`,
      describe: () => `(${Math.round(state[key].x)}, ${Math.round(state[key].y)})`,
      clamp: (q) => Core.withBasePoint(state, key, q)[key],
      onMove: (q) => {
        state = Core.withBasePoint(state, key, q);
        render();
      },
    })
  );

  // Pre-created draggable handles for X[0..MAX_X-1]
  const xHandles = [];
  for (let i = 0; i < MAX_X; i++) {
    const idx = i;
    const h = board.handle("X" + idx, { x: 0, y: 0 }, {
      r: 9,
      step: 5,
      shift: 20,
      cls: "geom-handle handle-x",
      layer: handleLayer,
      label: `Vertex X${sub(idx)}. Drag it or use the arrow keys.`,
      describe: () => {
        const p = state.X[idx];
        return p ? `(${Math.round(p.x)}, ${Math.round(p.y)})` : "";
      },
      clamp: (q) => {
        if (idx >= state.X.length) return q;
        return Core.withXPoint(state, idx, q).X[idx];
      },
      onMove: (q) => {
        if (idx >= state.X.length) return;
        state = Core.withXPoint(state, idx, q);
        render();
      },
    });
    h.show(false);
    xHandles.push(h);
  }

  /** Offset a label slightly away from the centroid of its polygon. */
  function labelOffset(pt, poly, fallbackY) {
    if (!poly || poly.length === 0) return { dx: 10, dy: fallbackY };
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < poly.length; i++) {
      cx += poly[i].x;
      cy += poly[i].y;
    }
    cx /= poly.length;
    cy /= poly.length;
    const vx = pt.x - cx;
    const vy = pt.y - cy;
    const len = Math.hypot(vx, vy);
    if (len < 1) return { dx: 10, dy: fallbackY };
    return { dx: (vx / len) * 16 - 5, dy: (vy / len) * 16 + 5 };
  }

  function render() {
    const g = Core.compute(state);
    const count = state.X.length;
    const showPoly2 = !g.degenerate && Boolean(g.poly2);
    const showPoly3 = !g.degenerate && Boolean(g.poly3);

    baseLine.set({ x: 0, y: state.A.y }, { x: Core.WIDTH, y: state.A.y });
    if (g.hasX0Y0 && g.Y && g.Y[0]) {
      x0y0Line.set(state.X[0], g.Y[0]).show(true);
    } else {
      x0y0Line.show(false);
    }

    poly1.set(g.poly1).show(true);
    poly2.set(showPoly2 ? g.poly2 : []).show(showPoly2);
    poly3.set(showPoly3 ? g.poly3 : []).show(showPoly3);

    // Base handles & labels
    baseKeys.forEach((key, k) => baseHandles[k].set(state[key]));
    const baseLabelDy = state.A.y > Core.HEIGHT - 30 ? -14 : 22;
    aLabel.set(state.A, "A", -5, baseLabelDy).show(state.showNames);
    bLabel.set(state.B, "B", -5, baseLabelDy).show(state.showNames);
    cLabel.set(state.C, "C", -5, baseLabelDy).show(state.showNames);

    // X handles, Y & Z dots, and labels
    for (let i = 0; i < MAX_X; i++) {
      const active = i < count;
      if (active) {
        const xp = state.X[i];
        xHandles[i].set(xp).show(true);
        xHandles[i].node.setAttribute("tabindex", "0");
        const xn = vtxName("X", i, state.n);
        xHandles[i].node.setAttribute(
          "aria-label",
          `Vertex ${xn} at (${Math.round(xp.x)}, ${Math.round(xp.y)}). Drag it or use the arrow keys.`
        );
        const xo = labelOffset(xp, g.poly1, -12);
        xLabels[i].set(xp, xn, xo.dx, xo.dy).show(state.showNames);

        const yp = g.Y && g.Y[i];
        if (showPoly2 && yp) {
          yDots[i].set(yp).show(true);
          const yo = labelOffset(yp, g.poly2, -12);
          yLabels[i].set(yp, vtxName("Y", i, state.n), yo.dx, yo.dy).show(state.showNames);
        } else {
          yDots[i].show(false);
          yLabels[i].show(false);
        }

        const zp = g.Z && g.Z[i];
        if (showPoly3 && zp) {
          zDots[i].set(zp).show(true);
          const zo = i === 0
            ? { dx: -6, dy: baseLabelDy }
            : labelOffset(zp, g.poly3, -12);
          zLabels[i].set(zp, vtxName("Z", i, state.n), zo.dx, zo.dy).show(state.showNames);
        } else {
          zDots[i].show(false);
          zLabels[i].show(false);
        }
      } else {
        xHandles[i].show(false);
        xHandles[i].node.setAttribute("tabindex", "-1");
        xLabels[i].show(false);
        yDots[i].show(false);
        yLabels[i].show(false);
        zDots[i].show(false);
        zLabels[i].show(false);
      }
    }

    // Sync controls
    nInput.value = String(state.n);
    nDown.disabled = state.n <= Core.MIN_N;
    nUp.disabled = state.n >= Core.MAX_N;
    nameBox.checked = state.showNames;

    // Status text
    if (g.degenerate) {
      say("Points A and B coincide, so the similar polygons cannot be drawn. Drag A or B apart.");
    } else if (state.n === 3) {
      say("N = 3 (triangles): Z always lies on line AB. Drag A, B, C or X to test.");
    } else if (g.lineHits.length > 0) {
      const hit = g.lineHits[0];
      const s = sub(hit.index);
      if (hit.line === "AB") {
        say(`N = ${state.n}: X${s} and Y${s} lie on line AB, and Z${s} lands on line X₀Y₀. Z₀ stays on line AB.`);
      } else {
        say(`N = ${state.n}: X${s} and Y${s} lie on line X₀Y₀, and Z${s} lands on line AB. Z₀ stays on line AB.`);
      }
    } else {
      say(`N = ${state.n}: Z₀ always lies on line AB. Try dragging X₁ onto line AB or line X₀Y₀ to see where Y₁ and Z₁ land.`);
    }

    if (window.Track) window.Track.state(state);
  }

  function setN(nextN) {
    state = Core.withN(state, nextN);
    render();
  }

  nDown.addEventListener("click", () => setN(state.n - 1));
  nUp.addEventListener("click", () => setN(state.n + 1));
  nInput.addEventListener("change", () => setN(nInput.value));

  nameBox.addEventListener("change", () => {
    state = Core.withShowNames(state, nameBox.checked);
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
