"use strict";

/*
 * Browser UI for Illusion 2: drawing and input only. The stripe geometry, the
 * inner copy's placement and the applet's scrollbar ranges live in
 * illusion-2-core.js.
 *
 * The SVG shows the applet's two sheets: the big striped sheet, then the
 * smaller copy clipped to the middle square. Three sliders stand in for the
 * applet's three scrollbars and two checkboxes for its two boxes. There is
 * nothing to win.
 */

(() => {
  const Core = Illusion2Core;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const inputs = {
    dist: document.getElementById("distRange"),
    angle: document.getElementById("angleRange"),
    width: document.getElementById("widthRange"),
  };
  const readouts = {
    dist: document.getElementById("distOut"),
    angle: document.getElementById("angleOut"),
    width: document.getElementById("widthOut"),
  };
  const fgrBox = document.getElementById("fgrBox");
  const dirBox = document.getElementById("dirBox");

  /** A named SVG element with .set(...), for markup Geom does not cover. */
  function shapeEl(tag, cls, layer, attrs) {
    const node = board.el(tag, attrs || null, cls, layer);
    return {
      node,
      set(values) {
        for (const k in values) node.setAttribute(k, values[k]);
        return this;
      },
    };
  }

  const picture = board.layer("picture");
  const defs = board.el("defs", null, null, board.root);
  const clip = board.el("clipPath", { id: "illusion-2-inner-clip" }, null, defs);
  const clipRect = board.el("rect", null, null, clip);

  const background = shapeEl("rect", "board-bg", picture,
    { x: 0, y: 0, width: Core.VIEW.width, height: Core.VIEW.height });
  const outerPath = shapeEl("path", "wedge paper", picture);
  const innerBackground = shapeEl("rect", "inner-bg", picture);
  const innerPath = shapeEl("path", "wedge ink", picture,
    { "clip-path": "url(#illusion-2-inner-clip)" });
  const border = shapeEl("rect", "border", picture);

  let state = Core.start();

  /**
   * Shows a line under the picture. `kind` is "win", "lose", "done" or nothing;
   * those classes are how the player's record sees a finished play. This
   * illustration has no winner, so no kind is ever passed here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** One path holding every stripe of a sheet as its own closed subpath. */
  function pathData(polygons) {
    return polygons.map((poly) => "M " + poly.map((p) => p.x + " " + p.y).join(" L ") + " Z").join(" ");
  }

  function describe() {
    const crossing = state.dir
      ? "The middle copy leans the same way."
      : "The middle copy leans the other way.";
    const swap = state.fgr ? " White and black are swapped." : "";
    return `Stripes ${state.dist} apart and ${state.width} wide, slanted ${state.angle} degrees. ${crossing}${swap}`;
  }

  function render() {
    const g = Core.geometry(state);

    outerPath.node.setAttribute("d", pathData(g.outer.polygons));
    outerPath.node.setAttribute("class", "wedge " + g.colors.outer);
    innerPath.node.setAttribute("d", pathData(g.inner.polygons));
    innerPath.node.setAttribute("class", "wedge " + g.colors.inner);

    clipRect.setAttribute("x", g.rect.x);
    clipRect.setAttribute("y", g.rect.y);
    clipRect.setAttribute("width", g.rect.width);
    clipRect.setAttribute("height", g.rect.height);
    innerBackground.set(g.rect);
    border.set(g.border);

    for (const name of ["dist", "angle", "width"]) {
      inputs[name].value = String(state[name]);
      readouts[name].textContent = String(state[name]);
    }
    fgrBox.checked = state.fgr;
    dirBox.checked = state.dir;

    const words = describe();
    say(words, null);
    board.root.setAttribute("aria-label",
      "Two overlapping sheets of slanted stripes. " + words);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const name of ["dist", "angle", "width"]) {
    inputs[name].addEventListener("input", () => {
      state = Core.setParam(state, name, inputs[name].value);
      render();
    });
  }

  fgrBox.addEventListener("change", () => {
    state = Core.setFlag(state, "fgr", fgrBox.checked);
    render();
  });

  dirBox.addEventListener("change", () => {
    state = Core.setFlag(state, "dir", dirBox.checked);
    render();
  });

  newBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  render();
})();
