"use strict";

/*
 * The page for Vecten Mesh: drawing and input only; the geometry is in
 * vecten-mesh-core.js. One SVG holds the triangle ABC with up to eight
 * layers of squares on the joins between neighbouring squares. A, B and
 * C are draggable handles (arrow keys work too), and the triangle
 * itself can be dragged as a whole. The controls set the number of
 * layers (0 to 8) and tick the guides, as the picture's own options do.
 */

(function () {
  const Core = VectenMeshCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const layersRange = document.getElementById("layersRange");
  const layersOut = document.getElementById("layersOut");
  const checks = {
    showMedians: document.getElementById("mediansChk"),
    showQDiagonals: document.getElementById("qDiagChk"),
    showSDiagonals: document.getElementById("sDiagChk"),
    showLDiagonals: document.getElementById("lDiagChk"),
    showMidlines: document.getElementById("midlinesChk"),
  };

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 8, view.x + view.width - 8),
    y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8),
  });
  const finitePt = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const allFinite = (pts) => pts.every(finitePt);
  const fmtRatio = (r) => (r === null || !Number.isFinite(r) ? "" : `${Math.round(r)} times`);

  let state = Core.start({});
  let message = "";

  const dragLayer = board.layer("drag");
  const shapes = board.layer("shapes");
  const guides = board.layer("guides");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  /* Every drawing object is made once at its largest count below. */
  const dragArea = board.polygon([state.A, state.B, state.C], "drag-area", dragLayer);
  const baseTri = board.polygon([state.A, state.B, state.C], "base-tri", shapes);
  const squares = [];
  for (let i = 0; i < 24; i++) squares.push(board.polygon([state.A, state.B, state.C, state.A], "square", shapes));
  const sDiags = [];
  for (let i = 0; i < 48; i++) sDiags.push(board.segment(state.A, state.B, "sdiag", shapes));
  const outerSegs = [];
  for (let i = 0; i < 3; i++) outerSegs.push(board.segment(state.A, state.B, "outer", shapes));

  const medians = [];
  for (let i = 0; i < 3; i++) medians.push(board.line(state.A, state.B, "median", guides));
  const qDiags = [];
  for (let i = 0; i < 84; i++) qDiags.push(board.segment(state.A, state.B, "qdiag", guides));
  const midlines = [];
  for (let l = 0; l < 8; l++) {
    const cls = (l + 1) % 2 === 1 ? "midline midline-odd" : "midline midline-even";
    for (let i = 0; i < 3; i++) midlines.push(board.line(state.A, state.B, cls, guides));
  }
  const lSegs = [];
  for (let i = 0; i < 3; i++) lSegs.push(board.segment(state.A, state.B, "lamoen", guides));
  const centreDots = [];
  for (let i = 0; i < 24; i++) centreDots.push(board.point(state.A, "centre-dot", 3.5, guides));

  const labels = {
    A: board.label(state.A, "A", "glabel", -20, -8, labelsLayer),
    B: board.label(state.B, "B", "glabel", 10, -8, labelsLayer),
    C: board.label(state.C, "C", "glabel", -8, -14, labelsLayer),
  };

  /** Shows the status line; "done" is how the record learns a demo was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function showSeg(seg, a, b, on) {
    seg.show(Boolean(on && finitePt(a) && finitePt(b)));
    if (finitePt(a) && finitePt(b)) seg.set(a, b);
  }
  function showLine(lineObj, a, b, on) {
    lineObj.show(Boolean(on && finitePt(a) && finitePt(b)));
    if (finitePt(a) && finitePt(b)) lineObj.set(a, b);
  }
  function showPoly(poly, pts, on) {
    poly.show(Boolean(on && allFinite(pts)));
    if (allFinite(pts)) poly.set(pts);
  }

  function render() {
    const g = Core.geometry(state);
    const info = Core.describe(state);

    layersRange.value = String(state.layers);
    layersOut.textContent = String(state.layers);
    for (const key of Object.keys(checks)) {
      checks[key].checked = Boolean(state[key]);
      checks[key].disabled = !Core.optionEnabled(state, key);
    }

    showPoly(dragArea, [g.A, g.B, g.C], true);
    showPoly(baseTri, [g.A, g.B, g.C], true);

    let si = 0, di = 0, mi = 0, ci = 0;
    for (let l = 0; l < 8; l++) {
      for (let i = 0; i < 3; i++) {
        const sq = g.layers[l] && g.layers[l][i];
        showPoly(squares[si], sq ? sq.points.slice(0, 4) : [g.A, g.B, g.C, g.A], Boolean(sq));
        if (sq && state.showSDiagonals) {
          showSeg(sDiags[di++], sq.points[0], sq.points[2], true);
          showSeg(sDiags[di++], sq.points[1], sq.points[3], true);
        } else {
          di += 2;
          if (di <= 48) { sDiags[di - 2].show(false); sDiags[di - 1].show(false); }
        }
        const line = g.midlines[l] && g.midlines[l][i];
        showLine(midlines[mi], line ? line.from : g.A, line ? line.to : g.B,
          Boolean(line && state.showMidlines));
        mi++;
        const centreOn = Boolean(sq && state.showLDiagonals && finitePt(sq.centre));
        centreDots[ci].show(centreOn);
        if (centreOn) centreDots[ci].set(sq.centre);
        ci++;
        si++;
      }
    }
    for (let i = di; i < sDiags.length; i++) sDiags[i].show(false);

    for (let i = 0; i < 3; i++) {
      showSeg(outerSegs[i], g.outerSegments[i].from, g.outerSegments[i].to, true);
      showLine(medians[i], g.medians[i].from, g.medians[i].to, state.showMedians);
      const ls = g.lSegments[i];
      if (ls) showSeg(lSegs[i], ls.from, ls.to, state.showLDiagonals);
      else lSegs[i].show(false);
    }
    for (let i = 0; i < qDiags.length; i++) {
      const d = g.qDiagonals[i];
      if (d && state.showQDiagonals) showSeg(qDiags[i], d.from, d.to, true);
      else qDiags[i].show(false);
    }

    labels.A.set(g.A); labels.B.set(g.B); labels.C.set(g.C);
    hA.set(state.A); hB.set(state.B); hC.set(state.C);

    if (!g.wellFormed || g.areaABC < 1e-9) {
      say("Two points are together, so some squares have shrunk to nothing. Drag A, B and C apart.", null);
    } else {
      const words = message ||
        "Drag A, B or C, or drag the triangle itself. Change the number of layers and tick the guides to explore.";
      say(words, state.explored ? "done" : null);
    }
    if (window.Track) window.Track.state(Core.snapshot(state));
    void info;
  }

  function act(next, words) {
    if (!next) return;
    state = next;
    message = words;
    render();
  }

  /* ---------------------------------------------------------- input */

  function moveHandle(name, p) {
    act(Core.move(state, { type: "vertex", name, point: inside(p) }),
      `You moved ${name}, so every layer of squares was rebuilt on the new triangle.`);
  }
  const hA = board.handle("A", state.A, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: inside,
    label: "Point A. Drag it, or focus it and use the arrow keys to move it.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => moveHandle("A", p),
  });
  const hB = board.handle("B", state.B, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: inside,
    label: "Point B. Drag it, or focus it and use the arrow keys to move it.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => moveHandle("B", p),
  });
  const hC = board.handle("C", state.C, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: inside,
    label: "Point C. Drag it, or focus it and use the arrow keys to move it.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => moveHandle("C", p),
  });

  /* Dragging the triangle itself moves all three corners together. */
  let wholeDrag = null;
  dragArea.node.addEventListener("pointerdown", (e) => {
    wholeDrag = { origin: Core.snapshot(state), start: board.toLocal(e.clientX, e.clientY) };
    if (dragArea.node.setPointerCapture) dragArea.node.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  dragArea.node.addEventListener("pointermove", (e) => {
    if (!wholeDrag) return;
    const now = board.toLocal(e.clientX, e.clientY);
    const base = Core.start({ ...wholeDrag.origin, layers: wholeDrag.origin.layers });
    const next = Core.move(base, {
      type: "translate",
      dx: now.x - wholeDrag.start.x,
      dy: now.y - wholeDrag.start.y,
    });
    act(next, "You dragged the whole triangle, so all three corners moved together.");
    e.preventDefault();
  });
  const endWhole = () => { wholeDrag = null; };
  dragArea.node.addEventListener("pointerup", endWhole);
  dragArea.node.addEventListener("pointercancel", endWhole);

  function layersMessage(n) {
    if (n === 0) return "0 layers: only triangle ABC is drawn. Add a layer to build a square on each side.";
    if (n === 1) return "1 layer: a square on each side. Each flank triangle, between two squares, has exactly the same area as ABC.";
    const info = Core.describe(Core.move(state, { type: "layers", value: n }));
    const ratio = fmtRatio(info.trapezoidRatio);
    return `${n} layers: the three trapezoids between the last two layers each cover ${ratio} the area of ABC.`;
  }
  layersRange.addEventListener("input", () => {
    const n = Number(layersRange.value);
    act(Core.move(state, { type: "layers", value: n }), layersMessage(n));
  });

  const optionWords = {
    showMedians: ["Medians are on: each dashed line joins a corner to the midpoint of the opposite side.",
      "Medians are off."],
    showQDiagonals: ["QDiagonals are on: they are the two diagonals of every trapezoid between layers.",
      "QDiagonals are off."],
    showSDiagonals: ["SDiagonals are on: the two diagonals of every square cross at its centre.",
      "SDiagonals are off."],
    showLDiagonals: ["Van Lamoen lines are on: they join centres of opposite squares in the last two layers, and all three meet at one point.",
      "Van Lamoen lines are off."],
    showMidlines: ["Midlines are on: each dashed line passes through a square's centre, parallel to its base. In odd layers they form a triangle like ABC; in even layers they do not.",
      "Midlines are off."],
  };
  for (const key of Object.keys(checks)) {
    checks[key].addEventListener("change", () => {
      const on = checks[key].checked;
      act(Core.move(state, { type: "option", key, value: on }), optionWords[key][on ? 0 : 1]);
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start({});
    message = "Back to the starting triangle, with 1 layer and every guide off.";
    render();
    hA.node.focus();
  });

  board.onTheme(render);
  render();
})();
