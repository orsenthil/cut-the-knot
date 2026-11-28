"use strict";

/*
 * The page for Poncelet 3H: drawing and input only; all of the construction
 * lives in poncelet-3h-core.js. One focusable handle, A, slides on the outer
 * circle; B, C and the intouch triangle KLM follow from it. Pointer drags go
 * through Geom's viewBox transform and are projected back onto the circle;
 * arrow keys (Shift for bigger steps) move the same handle. The scrollbar and
 * the three checkboxes are the applet's own controls. There is no win or loss:
 * changing anything marks the picture as explored.
 */

(function () {
  const Core = Poncelet3HCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const slider = document.getElementById("distSlider");
  const sliderValue = document.getElementById("distValue");
  const namesBox = document.getElementById("namesBox");
  const altitudesBox = document.getElementById("altitudesBox");
  const mediansBox = document.getElementById("mediansBox");
  const resetBtn = document.getElementById("resetBtn");
  const newBtn = document.getElementById("newBtn");
  const checkBtn = document.getElementById("checkBtn");

  let state = Core.start({});

  /* Layers, back to front: the two circles, the triangles, guides, dots,
     text labels and lastly the draggable handle. */
  const circlesLayer = board.layer("circles");
  const trianglesLayer = board.layer("triangles");
  const guidesLayer = board.layer("guides");
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const outerCircle = board.circle({ x: Core.CX, y: Core.CY }, Core.R,
    "outer-circle", circlesLayer);
  const innerCircle = board.circle({ x: Core.CX, y: Core.CY }, 1,
    "inner-circle", circlesLayer);
  const centreDot = board.point({ x: Core.CX, y: Core.CY }, "centre-dot", 3.5, dotsLayer);
  const innerDot = board.point({ x: Core.CX, y: Core.CY }, "inner-dot", 3.5, dotsLayer);

  const abc = board.polygon([state.A, state.A, state.A], "abc-triangle", trianglesLayer);
  const klm = board.polygon([state.A, state.A, state.A], "klm-triangle", trianglesLayer);

  const altitudeLines = [0, 1, 2].map(() =>
    board.segment(state.A, state.A, "altitude-line", guidesLayer));
  const medianLines = [0, 1, 2].map(() =>
    board.segment(state.A, state.A, "median-line", guidesLayer));

  const contactDots = ["K", "L", "M"].map(() =>
    board.point(state.A, "contact-dot", 5, dotsLayer));
  const centrePoints = {
    G: board.point(state.A, "centroid-dot", 5, dotsLayer),
    H: board.point(state.A, "ortho-dot", 5, dotsLayer),
    N: board.point(state.A, "nine-dot", 4, dotsLayer),
  };

  const labelOffsets = {
    A: [-15, -10], B: [7, -8], C: [7, 13],
    K: [-18, -6], L: [8, -6], M: [8, -6],
    G: [-18, -8], H: [8, -8], N: [8, 14],
    O: [-18, 14], I: [8, -10],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, labelsLayer);
  }

  const handle = board.handle("A", state.A, {
    r: 10, step: 3, shift: 5, cls: "geom-handle point-handle",
    layer: handlesLayer,
    clamp: (p) => Core.onOuterCircle(p) || state.A,
    label: "Point A on the big circle. Drag it, or focus it and use the arrow keys; hold Shift for bigger steps.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y),
    onMove: (p) => apply({ type: "point", name: "A", point: p },
      "A moved; the contact triangle changed, but G, H and the nine-point centre stayed put."),
  });

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const visible = (p) => Core.finite(p) &&
    p.x >= -5 && p.x <= Core.WIDTH + 5 && p.y >= -5 && p.y <= Core.HEIGHT + 5;

  function draw(g) {
    outerCircle.set({ x: Core.CX, y: Core.CY }, Core.R);
    innerCircle.set({ x: g.I.x, y: g.I.y }, g.r);
    centreDot.set({ x: Core.CX, y: Core.CY });
    innerDot.set(g.I);

    const abcOk = [g.A, g.B, g.C].every(visible);
    abc.set([g.A, g.B, g.C]).show(abcOk);
    const klmOk = [g.K, g.L, g.M].every(visible);
    klm.set([g.K, g.L, g.M]).show(klmOk);

    [g.K, g.L, g.M].forEach((foot, i) => {
      altitudeLines[i].set([g.K, g.L, g.M][i], [g.Hk, g.Hl, g.Hm][i])
        .show(state.altitudes && visible(foot));
      medianLines[i].set([g.K, g.L, g.M][i], [g.Mk, g.Ml, g.Mm][i])
        .show(state.medians && visible(foot));
    });

    ["K", "L", "M"].forEach((name, i) => {
      contactDots[i].set(g[name]).show(visible(g[name]));
    });
    centrePoints.G.set(g.G).show(visible(g.G));
    centrePoints.H.set(Core.finite(g.H) ? g.H : state.A).show(visible(g.H));
    centrePoints.N.set(Core.finite(g.ninePoint) ? g.ninePoint : state.A)
      .show(visible(g.ninePoint));

    const namePoints = {
      A: g.A, B: g.B, C: g.C, K: g.K, L: g.L, M: g.M,
      G: g.G, H: g.H, N: g.ninePoint,
      O: { x: Core.CX, y: Core.CY }, I: g.I,
    };
    for (const name of Object.keys(labels)) {
      const p = namePoints[name];
      labels[name].set(visible(p) ? p : state.A).show(state.names && visible(p));
    }
    handle.set(state.A);
  }

  /** Redraw, speak the picture and save its plain board-unit position. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    slider.value = String(state.d);
    sliderValue.textContent = String(state.d);
    namesBox.checked = state.names;
    altitudesBox.checked = state.altitudes;
    mediansBox.checked = state.medians;
    say(note || Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move. A refused move leaves the picture alone. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  slider.max = String(Core.D_MAX);
  slider.min = String(Core.D_MIN);
  slider.addEventListener("input", () => {
    const value = Number(slider.value);
    apply({ type: "d", value },
      `d is now ${Core.clampD(value)}; the small circle has radius `
      + `${Core.innerRadius(value).toFixed(2)}. Its centre and the three centres of KLM have not moved.`);
  });

  const flagBoxes = [
    [namesBox, "names", "Point names"],
    [altitudesBox, "altitudes", "Altitudes"],
    [mediansBox, "medians", "Medians"],
  ];
  for (const [box, flag, title] of flagBoxes) {
    box.addEventListener("change", () => {
      apply({ type: "toggle", flag, value: box.checked },
        `${title} ${box.checked ? "shown" : "hidden"}. `
        + "The circles, the triangle and the fixed centres are unchanged.");
    });
  }

  resetBtn.addEventListener("click", () => {
    apply({ type: "reset" }, "Back to the opening triangle with d = 40 and A at its first place.");
    handle.node.focus();
  });

  newBtn.addEventListener("click", () => {
    apply({ type: "point", name: "A", point: Core.atAngle(Math.random() * Math.PI * 2) },
      "A jumped to a new place on the big circle; the centres stayed where they were.");
    handle.node.focus();
  });

  checkBtn.addEventListener("click", () => {
    const g = Core.compute(state);
    const res = Core.residuals(state);
    const note = Core.finite(g.H)
      ? `Checked: A, B and C sit on the big circle and its sides touch the small one `
        + `(error ${res.sideError.toExponential(1)}). G, H and the nine-point centre stay put `
        + "as A moves: the whole Euler line is fixed."
      : "Two altitudes are almost parallel here, so the applet leaves H undefined. "
        + "Drag A a little and check again.";
    apply({ type: "check" }, note);
  });

  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) return;
    if (e.key === "c" || e.key === "C") checkBtn.click();
    if (e.key === "r" || e.key === "R") resetBtn.click();
    if (e.key === "n" || e.key === "N") newBtn.click();
  });

  board.onTheme(() => draw());
  render();
})();
