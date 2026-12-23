"use strict";

/*
 * The page for Nobbs' points and the Gergonne line: drawing and input only.
 * nobbs-core.js computes the tangents, the outer triangle, the three Nobbs
 * crossings and the Gergonne point. Five focusable handles move the three
 * contact points A', B', C', the centre O and the radius point R; the three
 * checkboxes match the applet's "names", "Gergonne line" and "Gergonne point".
 * There is no win or loss: exploring the picture finishes the play.
 */

(function () {
  const Core = NobbsCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  // Paint order: circle and contact triangle, the tangents and spokes,
  // cevians, the axis, dots, labels, then the handles on top.
  const layers = {
    base: board.layer("base"),
    contact: board.layer("contact"),
    tangents: board.layer("tangents"),
    cevians: board.layer("cevians"),
    axis: board.layer("axis"),
    marks: board.layer("marks"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status text and the record's "done" marker live in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Every element is made once and only re-set on a redraw, so a handle keeps
     its keyboard focus while the geometry changes. */
  const incircle = board.circle(state.O, Core.radius(state), "incircle", layers.base);
  const contactSides = [0, 1, 2].map(() => board.segment(state.A, state.B, "contact-side", layers.contact));
  const spokes = [0, 1, 2, 3, 4, 5].map(() => board.segment(state.A, state.B, "spoke", layers.tangents));
  const tangentSides = [0, 1, 2].map(() => board.line(state.A, state.B, "tangent-side", layers.tangents));
  const cevians = [0, 1, 2].map(() => board.line(state.A, state.B, "cevian", layers.cevians));
  const axis = board.line(state.A, state.B, "gergonne-line", layers.axis);
  const vertexDots = [0, 1, 2].map(() => board.point(state.A, "vertex-dot", 4, layers.marks));
  const nobbsDots = [0, 1, 2].map(() => board.point(state.A, "nobbs-dot", 5, layers.marks));
  const gDot = board.point(state.A, "g-dot", 5, layers.marks);

  const LABELS = [
    { id: "O", text: "O", point: "O", dx: -16, dy: -9 },
    { id: "A1", text: "A\u2032", point: "A", dx: -18, dy: -10 },
    { id: "B1", text: "B\u2032", point: "B", dx: 7, dy: -10 },
    { id: "C1", text: "C\u2032", point: "C", dx: -20, dy: 6 },
    { id: "AP", text: "A", key: "AP", dx: 8, dy: -8 },
    { id: "BP", text: "B", key: "BP", dx: 8, dy: -8 },
    { id: "CP", text: "C", key: "CP", dx: 8, dy: -8 },
    { id: "A2", text: "A\u2033", key: "A2", dx: 8, dy: 17 },
    { id: "B2", text: "B\u2033", key: "B2", dx: 8, dy: 17 },
    { id: "C2", text: "C\u2033", key: "C2", dx: 8, dy: 17 },
    { id: "G", text: "G", key: "G", dx: 8, dy: -8 },
  ];
  const labels = {};
  for (const item of LABELS) {
    labels[item.id] = board.label(state.O, item.text, "point-label", item.dx, item.dy, layers.labels);
  }

  const handleLayer = layers.handles;
  const contactHandles = ["A", "B", "C"].map((name) => board.handle(name, state[name], {
    r: 11,
    step: 3,
    cls: "geom-handle contact-handle",
    layer: handleLayer,
    label: "Contact point " + name + " prime. Drag it around the circle, or focus it and use the arrow keys.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (p) => Core.clampPoint(p),
    onMove: (p, which) => apply({ type: "point", name: which, point: p }),
  }));
  const centreHandle = board.handle("O", state.O, {
    r: 10,
    step: 3,
    cls: "geom-handle centre-handle",
    layer: handleLayer,
    label: "Circle centre O. Drag to move the whole picture, or focus it and use the arrow keys.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (p) => Core.clampPoint(p),
    onMove: (p) => apply({ type: "point", name: "O", point: p }),
  });
  const radiusHandle = board.handle("R", state.R, {
    r: 10,
    step: 3,
    cls: "geom-handle radius-handle",
    layer: handleLayer,
    label: "Radius point R. Drag to resize the circle, or focus it and use the arrow keys.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (p) => Core.clampPoint(p),
    onMove: (p) => apply({ type: "point", name: "R", point: p }),
  });

  function safe(p) {
    return Core.finite(p) ? p : state.A;
  }

  function draw() {
    const g = Core.compute(state);
    // The old applet's early guard checks only the three outer corners: it
    // still draws the outer triangle when the Nobbs crossings are NaNs.
    const outerValid = [g.vertices.AP, g.vertices.BP, g.vertices.CP].every(Core.finite);
    incircle.set(state.O, Core.radius(state));
    for (let i = 0; i < 3; i++) {
      contactSides[i].set(g.contactSides[i].a, g.contactSides[i].b);
      tangentSides[i].set(safe(g.outerSides[i].a), safe(g.outerSides[i].b)).show(outerValid);
      cevians[i].set(safe(g.cevians[i].a), safe(g.cevians[i].b))
        .show(state.gergonnePoint && outerValid);
    }
    // The applet's six pale lines: each contact point to two outer corners.
    const pairs = [
      [state.A, g.vertices.CP], [state.A, g.vertices.BP],
      [state.B, g.vertices.AP], [state.B, g.vertices.CP],
      [state.C, g.vertices.BP], [state.C, g.vertices.AP],
    ];
    for (let i = 0; i < 6; i++) spokes[i].set(pairs[i][0], safe(pairs[i][1])).show(outerValid);

    const axisOk = state.magicAxis && g.magicAxis.every(Core.finite);
    axis.set(safe(g.magicAxis[0]), safe(g.magicAxis[1])).show(axisOk);
    const vertexNames = ["AP", "BP", "CP"];
    const nobbsNames = ["A2", "B2", "C2"];
    for (let i = 0; i < 3; i++) {
      vertexDots[i].set(safe(g.vertices[vertexNames[i]])).show(outerValid);
      nobbsDots[i].set(safe(g.nobbs[nobbsNames[i]])).show(Core.finite(g.nobbs[nobbsNames[i]]));
    }
    gDot.set(safe(g.G)).show(state.gergonnePoint && Core.finite(g.G) && outerValid);

    for (const item of LABELS) {
      let point;
      if (item.point) point = state[item.point];
      else if (item.key === "G") point = g.G;
      else if (item.key === "AP" || item.key === "BP" || item.key === "CP") point = g.vertices[item.key];
      else point = g.nobbs[item.key];
      const needed = item.key === "G" ? state.gergonnePoint && outerValid
        : item.key === "AP" || item.key === "BP" || item.key === "CP" ? outerValid
          : true;
      const visible = state.showNames && Core.finite(point) && needed;
      labels[item.id].set(safe(point)).show(visible);
    }

    contactHandles[0].set(state.A);
    contactHandles[1].set(state.B);
    contactHandles[2].set(state.C);
    centreHandle.set(state.O);
    radiusHandle.set(state.R);
  }

  function statusText() {
    if (Core.equilateral(state)) {
      return "Equilateral: the three crossings have gone to infinity, so the Gergonne line is a line at infinity.";
    }
    const g = Core.compute(state);
    if (state.magicAxis) {
      return g.magicAxis.every(Core.finite)
        ? "The magenta line passes through all three dots A\u2033, B\u2033 and C\u2033."
        : "No finite Gergonne line at this position.";
    }
    if (state.gergonnePoint && Core.finite(g.G)) {
      return "The blue lines AA\u2032, BB\u2032 and CC\u2032 all pass through G.";
    }
    return "Move A\u2032, B\u2032 or C\u2032 around the circle: the three coloured dots stay on one straight line.";
  }

  /** Redraw, speak the state and save the position for the tutor. */
  function render(note) {
    draw();
    for (const name of Core.OPTIONS) {
      document.getElementById("opt-" + name).checked = state[name];
    }
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move. A refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render(note || "That spot would collapse the circle; the picture stayed as it was.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  for (const name of Core.OPTIONS) {
    const box = document.getElementById("opt-" + name);
    box.addEventListener("change", () => {
      apply({ type: "toggle", name, value: box.checked });
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    apply({ type: "reset" }, "Picture reset. The three crossings are still on one line.");
  });

  // Colours come from CSS classes, but redraw on a theme flip like the other
  // Geom illustrations, so any future computed styling stays in step.
  board.onTheme(() => draw());

  render();
})();
