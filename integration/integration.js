"use strict";

/*
 * The page for Riemann Sums: drawing and input only. The maths (the spline,
 * the six Riemann sums, the exact integral) is in integration-core.js.
 *
 * The board is the applet's canvas: x from -5 to 5 across the width, y from
 * -30 to 30 up the height, and the 11 control points are draggable up and
 * down (the applet only lets a point change its height). A press near the
 * curve adds a control point there, as the applet does.
 */

(function () {
  const Core = IntegrationCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const intervalInput = document.getElementById("intervals");
  const intervalOut = document.getElementById("intervalOut");
  const showBox = document.getElementById("showIntegral");
  const rerollBtn = document.getElementById("rerollBtn");
  const resetBtn = document.getElementById("newBtn");
  const methodInputs = [...document.querySelectorAll('input[name="method"]')];

  /* The applet's 600x380 canvas: XMargin 40, y centred on H/2, and
     6 pixels per unit in y ((H/2 - 40)/25), 52 in x ((W - 2*XMargin)/10). */
  const W = 600, H = 380, XM = 40, MID = H / 2, Y_SCALE = (H / 2 - 40) / 25, X_SCALE = (W - 2 * XM) / 10;
  const sx = (x) => XM + (x - Core.XMIN) * X_SCALE;
  const sy = (y) => MID - y * Y_SCALE;
  const wx = (px) => Core.XMIN + (px - XM) / X_SCALE;
  const wy = (py) => (MID - py) / Y_SCALE;

  let state = Core.start();

  /** The line under the page. An illustration has no win or loss to report. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers, in paint order. */
  const axes = board.layer("axes");
  const rects = board.layer("rects");
  const curves = board.layer("curves");
  const totals = board.layer("totals");
  const tops = board.layer("handles");

  board.segment({ x: 0, y: MID }, { x: W, y: MID }, "axis", axes);
  board.el("rect", { x: XM, y: 1, width: W - 2 * XM, height: H - 2 }, "frame", axes);
  const curvePath = board.el("path", { d: "" }, "curve", curves);
  const exactPath = board.el("path", { d: "" }, "exact", totals);
  const approxPath = board.el("path", { d: "" }, "approx", totals);

  /* A pool of handles: handle i always follows control point i. */
  const handleList = [];
  for (let i = 0; i < Core.MAX_POINTS; i++) {
    const handle = board.handle("point " + (i + 1), { x: 0, y: 0 }, {
      r: 8, step: 6, shift: 30, cls: "geom-handle", layer: tops,
      label: "Control point " + (i + 1),
      describe: (p) => `at height ${wy(p.y).toFixed(1)}. Drag it up or down, or use the arrow keys.`,
      clamp: (p) => ({
        x: state.points[i] ? sx(state.points[i].x) : p.x,
        y: Math.max(sy(Core.YLIMIT), Math.min(sy(-Core.YLIMIT), p.y)),
      }),
      onMove: (p) => {
        const next = Core.movePoint(state, i, wy(p.y));
        if (next) set(next);
      },
    });
    handle.node.dataset.i = String(i);
    handleList.push(handle);
  }

  /* -------------------------------------------------------------- drawing */

  const lineTo = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" ");

  function curvePathData() {
    const f = Core.curve(state);
    const pts = [];
    for (let i = 0; i <= 240; i++) {
      const x = Core.XMIN + ((Core.XMAX - Core.XMIN) * i) / 240;
      pts.push({ x: sx(x), y: sy(f(x)) });
    }
    return lineTo(pts);
  }

  function staircasePathData(pts) {
    let d = `M${sx(pts[0].x).toFixed(2)} ${sy(0).toFixed(2)}`;
    for (let i = 1; i < pts.length; i++) {
      d += ` L${sx(pts[i].x).toFixed(2)} ${sy(pts[i - 1].y).toFixed(2)}`;
      d += ` L${sx(pts[i].x).toFixed(2)} ${sy(pts[i].y).toFixed(2)}`;
    }
    return d;
  }

  function render() {
    const rectData = Core.rectangles(state);

    /* The rectangles, under everything. */
    board.clear(rects);
    for (const r of rectData) {
      const y = sy(r.y), base = sy(0);
      board.el("rect", {
        x: sx(r.x0).toFixed(2), y: Math.min(y, base).toFixed(2),
        width: (sx(r.x1) - sx(r.x0)).toFixed(2), height: Math.abs(base - y).toFixed(2),
      }, "rect", rects);
    }

    curvePath.setAttribute("d", curvePathData());

    /* The exact integral and the running sum, when asked for. */
    exactPath.style.display = approxPath.style.display = state.showIntegral ? "" : "none";
    if (state.showIntegral) {
      exactPath.setAttribute("d", lineTo(Core.integralCurve(state, 240).map((p) => ({ x: sx(p.x), y: sy(p.y) }))));
      approxPath.setAttribute("d", staircasePathData(Core.runningSum(rectData)));
    }

    /* The control points. */
    handleList.forEach((h, i) => {
      const p = state.points[i];
      h.show(!!p);
      if (p) h.set({ x: sx(p.x), y: sy(p.y) });
    });

    /* The controls follow the position. */
    methodInputs.forEach((el) => { el.checked = el.value === state.method; });
    intervalInput.value = String(state.intervals);
    intervalOut.textContent = String(state.intervals);
    showBox.checked = state.showIntegral;
    rerollBtn.disabled = state.method !== "random";

    const sum = Core.riemannSum(rectData), exact = Core.totalIntegral(state);
    say(`Riemann sum ${sum.toFixed(3)} \u00b7 exact integral ${exact.toFixed(3)} \u00b7 difference ${(sum - exact).toFixed(3)}`);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function set(next) { if (next) { state = next; render(); } }

  /* ---------------------------------------------------------------- input */

  board.root.addEventListener("pointerdown", (e) => {
    if (e.target.closest && e.target.closest(".geom-handle")) return;
    const p = board.toLocal(e.clientX, e.clientY);
    const hit = Core.nearestOnCurve(state, wx(p.x), wy(p.y), 8 / Y_SCALE);
    if (hit) set(Core.insertPoint(state, hit.x, hit.y));
  });

  methodInputs.forEach((el) => el.addEventListener("change", () => {
    if (el.checked) set(Core.setMethod(state, el.value));
  }));
  intervalInput.addEventListener("input", () => set(Core.setIntervals(state, Number(intervalInput.value))));
  showBox.addEventListener("change", () => set(Core.setShowIntegral(state, showBox.checked)));
  rerollBtn.addEventListener("click", () => set(Core.reroll(state)));
  resetBtn.addEventListener("click", () => set(Core.start()));

  render();
})();
