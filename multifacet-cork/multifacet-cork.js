"use strict";

/*
 * Browser view of the Multifacet Cork. The geometry, the spinner range, the
 * rendering flags and the slice arithmetic all live in multifacet-cork-core.js;
 * this file only draws and takes input.
 *
 * The left half of the board is a 3D projection of the applet's triangular
 * mesh: drag the "turn" and "tilt" handles (or focus them and use the arrow
 * keys) to move the camera. The right half is an upright slice through the
 * plug beside the rectangle it cuts from the cylinder. There is no win and no
 * loss: every change reports what happened in words on #status.
 */

(() => {
  const Core = MultifacetCorkCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const nOut = document.getElementById("nOut");
  const wireBtn = document.getElementById("wireBtn");
  const solidBtn = document.getElementById("solidBtn");
  const genBtn = document.getElementById("genBtn");
  const alphaBtn = document.getElementById("alphaBtn");
  const resetBtn = document.getElementById("newBtn");

  const FIG = { x: 215, y: 205, scale: 175 };
  const INSET = { x: 500, y: 195, scale: 180 };
  const TURN = { x0: 45, x1: 165, y: 352 };
  const TILT = { y0: 150, y1: 70, x: 30 };
  const SLICE = { x0: 410, x1: 590, y: 322 };

  let state = Core.start({});

  /**
   * Shows a line under the picture. `kind` is "win", "lose", "done" or
   * nothing; those three classes tell the player's record that a play ended.
   * This is an illustration, so its messages are marked "done" only.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const toFig = (p) => ({ x: FIG.x + FIG.scale * p.x, y: FIG.y + FIG.scale * p.y });
  const toInset = (y, z) => ({ x: INSET.x + INSET.scale * y, y: INSET.y - INSET.scale * z });

  /* Paint order: the mesh, its base rim and slice, then the inset and rails,
     with the handles on top so they stay easy to grab. */
  const meshLayer = board.layer("mesh");
  const rimLayer = board.layer("rim");
  const sliceLayer = board.layer("slice");
  const insetLayer = board.layer("inset");
  const railLayer = board.layer("rails");
  const handleLayer = board.layer("handles");

  /* One path per possible face row: elements are made once and only their
     `d` and class change, so a focused handle never gets rebuilt. */
  const faceNodes = Array.from({ length: 4 * Core.MAX_N }, () =>
    board.el("path", null, "face", meshLayer));
  const baseRim = board.polygon([], "base-rim", rimLayer);
  const topEdge = board.segment(FIG, FIG, "top-edge", rimLayer);
  const topDotA = board.point(FIG, "vertex", 3.5, rimLayer);
  const topDotB = board.point(FIG, "vertex", 3.5, rimLayer);

  const cylSlice = board.polygon([], "cyl-slice", sliceLayer);
  const corkSlice = board.polygon([], "cork-slice", sliceLayer);
  const apexDot = board.point(FIG, "slice-dot", 4, sliceLayer);
  const leftDot = board.point(FIG, "slice-dot", 4, sliceLayer);
  const rightDot = board.point(FIG, "slice-dot", 4, sliceLayer);

  const insetRect = board.polygon([], "inset-rect", insetLayer);
  const insetTri = board.polygon([], "inset-tri", insetLayer);
  const insetApex = board.point(INSET, "inset-dot", 4.5, insetLayer);
  const insetBase = board.segment(INSET, INSET, "inset-base", insetLayer);
  const labelRect = board.label({ x: INSET.x, y: INSET.y }, "rectangle", "small-label", 0, 72, insetLayer);
  const labelTri = board.label({ x: INSET.x, y: INSET.y }, "triangle", "small-label", 0, -14, insetLayer);
  const labelInset = board.label({ x: INSET.x, y: 74 }, "slice seen flat", "small-label", 0, 0, insetLayer);
  const labelFig = board.label({ x: FIG.x, y: 46 }, "the cork", "small-label", 0, 0, rimLayer);

  const turnRail = board.segment({ x: TURN.x0, y: TURN.y }, { x: TURN.x1, y: TURN.y }, "rail", railLayer);
  const tiltRail = board.segment({ x: TILT.x, y: TILT.y0 }, { x: TILT.x, y: TILT.y1 }, "rail", railLayer);
  const sliceRail = board.segment({ x: SLICE.x0, y: SLICE.y }, { x: SLICE.x1, y: SLICE.y }, "rail", railLayer);
  const turnLabel = board.label({ x: 105, y: 338 }, "turn", "small-label", 0, 0, railLayer);
  const tiltLabel = board.label({ x: 30, y: 58 }, "tilt", "small-label", 0, 0, railLayer);
  const sliceLabel = board.label({ x: 500, y: 345 }, "move the slice", "small-label", 0, 0, railLayer);

  const turnPoint = (yaw) => ({ x: TURN.x0 + ((yaw / 360) * (TURN.x1 - TURN.x0)), y: TURN.y });
  const tiltPoint = (pitch) => ({ x: TILT.x, y: TILT.y0 - (((pitch - Core.MIN_PITCH) /
    (Core.MAX_PITCH - Core.MIN_PITCH)) * (TILT.y0 - TILT.y1)) });
  const slicePoint = (x) => ({ x: INSET.x + INSET.scale * x, y: SLICE.y });

  const turnHandle = board.handle("turn", turnPoint(state.yaw), {
    r: 12, step: 4, shift: 12, layer: handleLayer,
    label: "Turn the cork. Drag along the bottom rail, or focus and use the left and right arrow keys",
    describe: () => `now ${Math.round(state.yaw)} degrees round`,
    clamp: (q) => ({ x: Geom.clamp(q.x, TURN.x0, TURN.x1), y: TURN.y }),
    onMove: (p) => {
      state = Core.setView(state, { yaw: ((p.x - TURN.x0) / (TURN.x1 - TURN.x0)) * 360 });
      render();
    },
  });

  const tiltHandle = board.handle("tilt", tiltPoint(state.pitch), {
    r: 12, step: 3, shift: 9, layer: handleLayer,
    label: "Tilt the view. Drag up or down the left rail, or focus and use the arrow keys",
    describe: () => `now ${Math.round(state.pitch)} degrees of tilt`,
    clamp: (q) => ({ x: TILT.x, y: Geom.clamp(q.y, TILT.y1, TILT.y0) }),
    onMove: (p) => {
      const fraction = (TILT.y0 - p.y) / (TILT.y0 - TILT.y1);
      state = Core.setView(state, { pitch: Core.MIN_PITCH + fraction * (Core.MAX_PITCH - Core.MIN_PITCH) });
      render();
    },
  });

  const sliceHandle = board.handle("slice", slicePoint(state.sliceX), {
    r: 12, step: 3, shift: 12, layer: handleLayer,
    label: "Move the slice. Drag along the right rail, or focus and use the arrow keys",
    describe: () => `now ${state.sliceX.toFixed(2)} units from the middle`,
    clamp: (q) => ({ x: Geom.clamp(q.x, SLICE.x0, SLICE.x1), y: SLICE.y }),
    onMove: (p) => {
      state = Core.setSlice(state, (p.x - INSET.x) / INSET.scale);
      render();
    },
  });

  /** The mesh is drawn once per change: flat panels, or just the panel edges. */
  function drawMesh(g, flags) {
    const view = { yaw: state.yaw, pitch: state.pitch };
    const pts = g.points.map((p) => toFig(Core.project(p, view)));
    for (let row = 0; row < faceNodes.length; row++) {
      const tri = g.faces[row];
      const node = faceNodes[row];
      if (!tri) { node.style.display = "none"; continue; }
      const a = pts[tri[0]], b = pts[tri[1]], c = pts[tri[2]];
      node.setAttribute("d", `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} L ${b.x.toFixed(2)} ${b.y.toFixed(2)} ` +
        `L ${c.x.toFixed(2)} ${c.y.toFixed(2)} Z`);
      node.style.display = "";
      if (flags.frameOnly) {
        node.setAttribute("class", "wire");
      } else {
        const depth = (a.y + b.y + c.y) / 3;
        const shade = Math.floor(Geom.clamp((depth - 120) / 170, 0, 0.999) * 5);
        node.setAttribute("class", "face shade" + shade +
          (flags.frame ? " edged" : "") + (flags.transparent ? " see-through" : ""));
      }
    }
    const rim = [];
    for (let i = 0; i < g.n; i++) rim.push(pts[g.n + i]);
    for (let i = g.n - 1; i >= 0; i--) rim.push(pts[2 * g.n + i]);
    baseRim.set(rim);
    topEdge.set(pts[0], pts[g.n - 1]);
    topDotA.set(pts[0]);
    topDotB.set(pts[g.n - 1]);
    labelFig.set({ x: FIG.x, y: 46 }, "the cork", 0, 0);
  }

  /** The upright slice: a cork triangle inside the cylinder's rectangle. */
  function drawSlice() {
    const cut = Core.section(state.sliceX);
    if (!cut) return;
    const x = state.sliceX, half = cut.halfWidth, zTop = Core.H / 2, zLow = -Core.H / 2;
    cylSlice.set([
      toFig(Core.project([x, -half, zTop], state)),
      toFig(Core.project([x, half, zTop], state)),
      toFig(Core.project([x, half, zLow], state)),
      toFig(Core.project([x, -half, zLow], state)),
    ]);
    corkSlice.set([
      toFig(Core.project([x, 0, zTop], state)),
      toFig(Core.project([x, half, zLow], state)),
      toFig(Core.project([x, -half, zLow], state)),
    ]);
    apexDot.set(toFig(Core.project([x, 0, zTop], state)));
    leftDot.set(toFig(Core.project([x, -half, zLow], state)));
    rightDot.set(toFig(Core.project([x, half, zLow], state)));

    insetRect.set([toInset(-half, zTop), toInset(half, zTop), toInset(half, zLow), toInset(-half, zLow)]);
    insetTri.set([toInset(0, zTop), toInset(half, zLow), toInset(-half, zLow)]);
    insetApex.set(toInset(0, zTop));
    insetBase.set(toInset(-half, zLow), toInset(half, zLow));
    labelRect.set({ x: INSET.x, y: INSET.y }, "rectangle " + cut.rectangleArea.toFixed(2), 0, 74);
    labelTri.set({ x: INSET.x, y: INSET.y }, "triangle " + cut.triangleArea.toFixed(2), 0, -14);
  }

  function sentence() {
    const flags = Core.rendering(state);
    const cut = Core.section(state.sliceX);
    const view = flags.frameOnly
      ? "Frame only shows the edges of the panels."
      : (flags.frame ? "Solid view shows the panels and their edges." : "Solid view shows the panels.") +
        (flags.transparent ? " The panels are see-through." : "");
    const slice = !cut
      ? "The slice is outside the circular base."
      : cut.triangleArea < 1e-6
        ? "At the rim the slice has shrunk to a line of zero area."
        : `At this slice the triangle has area ${cut.triangleArea.toFixed(3)} and the rectangle has area ` +
          `${cut.rectangleArea.toFixed(3)}: the rectangle is twice the triangle.`;
    return `${state.n} panels. ${view} ${slice}`;
  }

  function render() {
    const flags = Core.rendering(state);
    nInput.value = String(state.n);
    nOut.textContent = String(state.n);
    wireBtn.setAttribute("aria-pressed", String(flags.frameOnly));
    solidBtn.setAttribute("aria-pressed", String(flags.solid));
    genBtn.setAttribute("aria-pressed", String(state.generators));
    alphaBtn.setAttribute("aria-pressed", String(state.transparent));
    genBtn.disabled = !flags.generatorsEnabled;
    alphaBtn.disabled = !flags.transparentEnabled;

    drawMesh(Core.geometry(state.n), flags);
    drawSlice();
    turnHandle.set(turnPoint(state.yaw));
    tiltHandle.set(tiltPoint(state.pitch));
    sliceHandle.set(slicePoint(state.sliceX));

    say(sentence(), "done");
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  nInput.addEventListener("input", () => {
    state = Core.setN(state, Number(nInput.value));
    render();
  });
  wireBtn.addEventListener("click", () => {
    state = Core.setMode(state, "frame");
    render();
  });
  solidBtn.addEventListener("click", () => {
    state = Core.setMode(state, "solid");
    render();
  });
  genBtn.addEventListener("click", () => {
    state = Core.setGenerators(state, !state.generators);
    render();
  });
  alphaBtn.addEventListener("click", () => {
    state = Core.setTransparent(state, !state.transparent);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset();
    render();
  });

  board.onTheme(render);
  render();
})();
