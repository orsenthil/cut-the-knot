"use strict";

/*
 * The page for Pascal Conics: drawing and input only. All the geometry is in
 * pascal-conics-core.js. Five focusable handles ride on the ellipse, a free
 * handle X drives the line through the fixed point P, and four frame corners
 * resize the ellipse. P, Q, R and F are redrawn from the core on every change.
 * There is no win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = PascalConicsCore;
  const statusEl = document.getElementById("status");
  const namesBtn = document.getElementById("namesBtn");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    frame: board.layer("frame"),
    fixed: board.layer("fixed"),
    ellipse: board.layer("ellipse"),
    constructed: board.layer("constructed"),
    px: board.layer("px"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let note = "";

  /** The shared status line: "done" is how the record sees an explored demo. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const frameLines = [0, 1, 2, 3].map(() => board.line(state.A, state.B, "frame-line", layers.frame));
  const fixedLines = ["AB", "BC", "CD", "DE"].map((n) =>
    board.line(state.A, state.B, "fixed-line", layers.fixed));
  const newLines = ["EF", "FA"].map(() => board.line(state.A, state.B, "new-line", layers.constructed));
  const pxLine = board.line(state.A, state.X, "px-line", layers.px);
  const ellipseShape = board.el("ellipse", {
    cx: state.center.x, cy: state.center.y, rx: state.a, ry: state.b,
  }, "ellipse-shape", layers.ellipse);
  const dots = {};
  for (const name of Core.DERIVED) {
    dots[name] = board.point(state.A, "derived-dot derived-" + name.toLowerCase(), 4.5, layers.dots);
  }

  const offsets = {
    A: [-16, -10], B: [-5, -12], C: [7, -9], D: [-16, 20], E: [-5, 20],
    X: [8, -8], P: [-19, -7], Q: [7, -8], R: [7, -8], F: [7, 18],
  };
  const labels = {};
  for (const name of [...Core.MOVABLE, ...Core.DERIVED]) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const clampPoint = (p) => ({
    x: Core.clamp(p.x, 2, Core.WIDTH - 2),
    y: Core.clamp(p.y, 2, Core.HEIGHT - 2),
  });

  const handles = {};
  for (const name of Core.MOVABLE) {
    handles[name] = board.handle(name, state[name], {
      r: name === "X" ? 12 : 11,
      step: 3,
      shift: 5,
      cls: "geom-handle rider-handle " + (name === "X" ? "x-handle" : "on-ellipse-handle"),
      layer: layers.handles,
      label: name === "X"
        ? "Free point X. Drag it, or focus it and use the arrow keys to move it"
        : "Point " + name + " on the ellipse. Drag it, or focus it and use the arrow keys to move it",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: clampPoint,
      onMove: (p, which) => apply({ type: "point", name: which, point: p },
        which === "X" ? "X moved." : "Point " + which + " snapped back onto the ellipse."),
    });
  }
  for (const name of Core.CORNERS) {
    handles[name] = board.handle(name, Core.handlePoint(state, name), {
      r: 9,
      step: 3,
      shift: 5,
      cls: "geom-handle corner-handle",
      layer: layers.handles,
      label: "Ellipse frame, " + name + ". Drag to resize the ellipse, or focus it and use the arrow keys",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: clampPoint,
      onMove: (p, which) => apply({ type: "corner", name: which, point: p },
        "Frame corner " + which + " moved; the other corners and all five points followed."),
    });
  }

  function visible(p) {
    return Core.finite(p) && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;
  }

  function draw() {
    const g = Core.compute(state);
    for (let i = 0; i < 4; i++) {
      frameLines[i].set(state.V[i], state.V[(i + 1) % 4]);
    }
    for (const [i, name] of ["AB", "BC", "CD", "DE"].entries()) {
      fixedLines[i].set(g.lines[name].a, g.lines[name].b).show(!g.nan[name]);
    }
    for (const [i, name] of ["EF", "FA"].entries()) {
      newLines[i].set(g.lines[name].a, g.lines[name].b).show(!g.nan[name]);
    }
    pxLine.set(g.lines.XLine.a, g.lines.XLine.b).show(!g.nan.XLine);
    ellipseShape.setAttribute("cx", state.center.x);
    ellipseShape.setAttribute("cy", state.center.y);
    ellipseShape.setAttribute("rx", state.a);
    ellipseShape.setAttribute("ry", state.b);
    ellipseShape.style.display = state.a > 0 && state.b > 0 ? "" : "none";

    for (const name of Core.DERIVED) {
      dots[name].set(g[name]).show(!g.nan[name] && visible(g[name]));
      labels[name].set(g[name], name).show(state.showNames && !g.nan[name] && visible(g[name]));
    }
    for (const name of Core.MOVABLE) {
      handles[name].set(state[name]);
      labels[name].set(state[name]).show(state.showNames);
    }
    for (const name of Core.CORNERS) handles[name].set(Core.handlePoint(state, name));
    namesBtn.setAttribute("aria-pressed", String(state.showNames));
  }

  const coords = (p) => "(" + Math.round(p.x) + ", " + Math.round(p.y) + ")";

  function statusText() {
    const g = Core.compute(state);
    if (Core.DERIVED.some((n) => g.nan[n])) {
      return "Two lines here are parallel, so P, Q, R or F has run off the picture. Move X or a point to bring them back.";
    }
    const tail = "P stays at " + coords(g.P) + "; Q is on CD, R is on BC, and F is " + coords(g.F) + " on the ellipse.";
    if (note) {
      const out = note + " " + tail;
      note = "";
      return out;
    }
    return "Move X: " + tail;
  }

  /** Redraw, speak the picture and save the position for the record. */
  function render() {
    draw();
    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move restores the handles and says why. */
  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) {
      note = "That corner is too near the middle of the frame; choose a spot farther out.";
      render();
      return false;
    }
    state = next;
    note = message || "";
    render();
    return true;
  }

  namesBtn.addEventListener("click", () => {
    const on = !state.showNames;
    apply({ type: "showNames" }, on ? "Names shown." : "Names hidden.");
  });
  resetBtn.addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening ellipse and point X."));

  // SVG classes use the site's colour tokens, so a theme flip needs no new
  // colours; redrawing keeps the saved position and the focused handle in sync.
  board.onTheme(() => draw());
  render();
})();
