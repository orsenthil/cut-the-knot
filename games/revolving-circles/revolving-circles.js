"use strict";

/*
 * The page for Revolving Circles: drawing and input only; the geometry is in
 * revolving-circles-core.js. An SVG board holds the two rings of two-tone
 * tiles, a centre dot and three focusable handles: the centre dot and one
 * radial dot for each ring. Sliders and buttons mirror the applet's five
 * AWT scrollbars and four checkboxes. There is no win or loss: the picture
 * counts as explored after the first change.
 */

(function () {
  const Core = RevolvingCirclesCore;
  const board = Geom.board("board");
  const layers = {
    guides: board.layer("guides"),
    tiles: board.layer("tiles"),
    marks: board.layer("marks"),
    handles: board.layer("handles"),
  };
  const statusEl = document.getElementById("status");

  let state = Core.start();
  let showGuides = false;
  let note = "";

  /** The status line and the record's "done" marker live in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Reuse polygon nodes, so a drag never drops keyboard focus from a handle.
  const polygons = [];
  function polygonAt(i) {
    if (!polygons[i]) polygons[i] = board.polygon([], "tile", layers.tiles);
    return polygons[i];
  }

  const innerGuide = board.circle(state.center, 1, "guide-circle", layers.guides);
  const outerGuide = board.circle(state.center, 1, "guide-circle", layers.guides);
  const dot = board.point(state.center, "centre-dot", 5, layers.marks);

  function paintTiles() {
    const list = Core.drawList(state);
    let i = 0;
    for (const shape of list) {
      for (let half = 0; half < 2; half++) {
        const poly = polygonAt(i++);
        poly.set(shape.halves[half]);
        poly.node.setAttribute("class", shape.light === (half === 0)
          ? "tile tile-light" : "tile tile-dark");
        poly.show(true);
      }
      const middle = polygonAt(i++);
      middle.set(shape.core);
      middle.node.setAttribute("class", "tile tile-core");
      middle.show(true);
    }
    for (; i < polygons.length; i++) polygons[i].show(false);
  }

  const handleClamp = {
    C: (q) => Core.clampCenter(q),
    I: (q) => ({ x: q.x, y: state.center.y }),
    E: (q) => ({ x: q.x, y: state.center.y }),
  };

  const handles = {};
  for (const name of ["C", "I", "E"]) {
    handles[name] = board.handle(name, state.center, {
      r: name === "C" ? 7 : 9,
      step: 4,
      shift: 5,
      cls: "geom-handle " + (name === "C" ? "centre-handle" : "ring-handle"),
      layer: layers.handles,
      label: name === "C"
        ? "Centre dot. Drag it, or focus it and use the arrow keys, to move the whole pattern."
        : name === "I"
          ? "Inner ring handle. Drag it, or focus it and use the arrow keys, to change the inner circle's radius."
          : "Outer ring handle. Drag it, or focus it and use the arrow keys, to change the outer circle's radius.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y),
      clamp: handleClamp[name],
      onMove: (p, which) => {
        if (which === "C") {
          apply({ type: "center", point: p }, (s) => "Centre dot moved to " +
            s.center.x + ", " + s.center.y + ".");
          return;
        }
        const ring = which === "I" ? "inner" : "outer";
        apply({ type: "radius", ring, radius: p.x - state.center.x },
          (s) => (ring === "inner" ? "Inner" : "Outer") + " circle set to radius " +
            Core.geometry(s)[ring + "Radius"] + ".");
      },
    });
  }

  /** Paint everything from the position, keeping the handle nodes in place. */
  function draw() {
    const g = Core.geometry(state);
    paintTiles();
    innerGuide.set(state.center, g.innerRadius).show(showGuides);
    outerGuide.set(state.center, g.outerRadius).show(showGuides);
    dot.set(state.center);
    handles.C.set(state.center);
    handles.I.set({ x: state.center.x + g.innerRadius, y: state.center.y });
    handles.E.set({ x: state.center.x + g.outerRadius, y: state.center.y });

    for (const [id, key] of [["ni", "niShapes"], ["ne", "neShapes"],
      ["shade", "shadeW"], ["dr", "dr"], ["df", "df"]]) {
      const input = document.getElementById(id);
      input.value = String(state[key]);
      document.getElementById(id + "Out").textContent = String(state[key]);
    }
    for (const [id, key, label] of [
      ["innerBtn", "showI", "Inner ring"],
      ["outerBtn", "showE", "Outer ring"],
      ["innerLightBtn", "internal", "Inner shade"],
      ["outerLightBtn", "external", "Outer shade"],
    ]) {
      const btn = document.getElementById(id);
      btn.setAttribute("aria-pressed", String(state[key]));
      const value = key === "showI" || key === "showE"
        ? (state[key] ? "on" : "off")
        : (state[key] ? "light" : "dark");
      btn.textContent = label + ": " + value;
      // The applet greys out a "light" box while its ring is hidden.
      btn.disabled = (key === "internal" && !state.showI) ||
        (key === "external" && !state.showE);
    }
    document.getElementById("guidesBtn").setAttribute("aria-pressed", String(showGuides));
  }

  /** Redraw, speak what changed and save the position for the record. */
  function render() {
    draw();
    say((note ? note + " " : "") + Core.status(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) {
      render();
      return null;
    }
    state = next;
    note = typeof message === "function" ? message(state) : (message || "");
    render();
    return next;
  }

  const NAMES = {
    niShapes: "Inner rhombi", neShapes: "Outer rhombi",
    shadeW: "Shade width", dr: "Outer circle offset", df: "Ring gap",
  };
  for (const [id, key] of [["ni", "niShapes"], ["ne", "neShapes"],
    ["shade", "shadeW"], ["dr", "dr"], ["df", "df"]]) {
    document.getElementById(id).addEventListener("input", (e) =>
      apply({ type: "option", key, value: e.target.value },
        NAMES[key] + " set to " + e.target.value + "."));
  }

  for (const [id, key, label] of [
    ["innerBtn", "showI", "Inner ring"],
    ["outerBtn", "showE", "Outer ring"],
    ["innerLightBtn", "internal", "Inner shade"],
    ["outerLightBtn", "external", "Outer shade"],
  ]) {
    document.getElementById(id).addEventListener("click", () =>
      apply({ type: "toggle", key }, label + " changed."));
  }

  document.getElementById("guidesBtn").addEventListener("click", () => {
    showGuides = !showGuides;
    note = showGuides ? "Guide circles shown." : "Guide circles hidden.";
    render();
  });

  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening picture."));

  // Class-styled SVG needs no colour recomputation; redrawing keeps the
  // saved position and focus in sync after a theme flip.
  board.onTheme(() => draw());
  render();
})();
