"use strict";

/*
 * The page for Rhombus in a Cyclic Quadrilateral: drawing and input only.
 * rhombus-in-cyclic-quadri-core.js holds the construction, transcribed from
 * RhombusInCyclicQuadriCanvas.Compute() and GeoSDoub. An SVG board has four
 * corner handles pinned to the circle (A-D) and a centre handle that turns
 * all four together; the computed points P, Q, E, F, G, H and S are drawn
 * from the core on every redraw. The two buttons are the applet's checkboxes.
 * There is no win or loss: the picture counts as explored after one move.
 */

(function () {
  const Core = RhombusInCyclicQuadriCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    shapes: board.layer("shapes"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let spinAngle = 0; // last pointer angle for the centre (turn-all) handle

  /** The status line; the three kinds are also the player's record markers. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const baseCircle = board.circle(state.center, Core.BASE_RADIUS, "base-circle", layers.guides);
  const sideLines = ["ABP", "CDP", "ADQ", "BCQ"].map((key) =>
    board.line(state.A, state.B, "side-line", layers.guides));
  const quad = board.polygon([state.A, state.B, state.C, state.D], "quad", layers.shapes);
  const qLine = board.line(state.center, state.center, "bisector-q", layers.guides);
  const pLine = board.line(state.center, state.center, "bisector-p", layers.guides);
  const rhombus = board.polygon([state.center, state.center, state.center, state.center],
    "rhombus-shape", layers.shapes);

  const dotClasses = { P: "cross-dot", Q: "cross-dot", E: "cut-dot", F: "cut-dot",
    G: "cut-dot", H: "cut-dot", S: "mid-dot" };
  const dots = {};
  for (const name of ["P", "Q", "E", "F", "G", "H", "S"]) {
    dots[name] = board.point(state.center, dotClasses[name], name === "S" ? 4 : 5, layers.dots);
  }

  const labelOffsets = {
    A: [-14, -11], B: [5, -11], C: [6, -9], D: [5, 17],
    P: [-17, -9], Q: [-15, -9], E: [6, -9], F: [6, 16],
    G: [6, -9], H: [6, 16], S: [7, 4],
  };
  const labels = {};
  for (const name of Core.NAMES) {
    labels[name] = board.label(state.center, name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const boardClamp = (q) => ({
    x: Math.max(8, Math.min(Core.WIDTH - 8, q.x)),
    y: Math.max(8, Math.min(Core.HEIGHT - 8, q.y)),
  });

  const handles = {};
  for (const name of [...Core.HANDLES, "O"]) {
    const turning = name === "O";
    handles[name] = board.handle(name, turning ? boardClamp(state.center) : state[name], {
      r: turning ? 8 : 10,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (turning ? "spin-handle" : "corner-handle"),
      layer: layers.handles,
      label: turning
        ? "Turn all four corners. Drag this dot, or focus it and use the arrow keys, to rotate the whole quadrilateral."
        : "Corner " + name + ". Drag it around the circle, or focus it and use the arrow keys.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => turning ? boardClamp(q) :
        (Core.projectOnCircle(q, state.center, Core.BASE_RADIUS) || state[name]),
      onMove: (p) => {
        if (turning) {
          const a = Math.atan2(p.y - state.center.y, p.x - state.center.x);
          let delta = a - spinAngle;
          while (delta > Math.PI) delta -= 2 * Math.PI;
          while (delta < -Math.PI) delta += 2 * Math.PI;
          spinAngle = a;
          apply({ type: "rotate", delta });
        } else {
          apply({ type: "point", name, point: p });
        }
      },
    });
  }

  const visible = (p) => Core.finite(p) && p.x > -30 && p.x < Core.WIDTH + 30 &&
    p.y > -30 && p.y < Core.HEIGHT + 30;

  /** Repaint everything from the position; handles keep their own nodes. */
  function draw() {
    const g = Core.geometry(state);
    baseCircle.set(state.center, Core.BASE_RADIUS);
    const corners = [state.A, state.B, state.C, state.D];
    const pairs = [[state.A, state.B], [state.C, state.D], [state.A, state.D], [state.B, state.C]];
    sideLines.forEach((line, i) => line.set(pairs[i][0], pairs[i][1]));
    quad.set(corners);

    const showCuts = !g.bad;
    qLine.set(g.Q || state.center, g.E || state.center).show(showCuts);
    pLine.set(g.P || state.center, g.F || state.center).show(showCuts);
    rhombus.set([g.E || state.center, g.F || state.center,
      g.G || state.center, g.H || state.center])
      .show(state.showRhombus && showCuts);

    const pointAt = (name) => name === "O" ? state.center :
      (g[name] || state[name] || state.center);
    for (const name of ["P", "Q", "E", "F", "G", "H", "S"]) {
      dots[name].set(pointAt(name)).show(showCuts && visible(g[name]));
    }
    for (const name of Core.NAMES) {
      labels[name].set(pointAt(name), name).show(state.showNames && visible(pointAt(name)));
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);
    handles.O.set(state.center);

    document.getElementById("namesBtn").setAttribute("aria-pressed", String(state.showNames));
    document.getElementById("rhombusBtn").setAttribute("aria-pressed", String(state.showRhombus));
    return g;
  }

  function statusText(g) {
    if (g.bad) {
      return "Two side lines are parallel, so P or Q has run off the picture. Drag a corner to bring them back.";
    }
    if (g.rhombus) {
      return "EFGH is a rhombus: all four sides are equal, and S is the middle of both diagonals.";
    }
    if (!g.insideQ && !g.insideP) {
      return "Both angle bisectors took the wrong turn, so EFGH is not a rhombus here.";
    }
    return !g.insideQ
      ? "The bisector at Q took the wrong turn, so EFGH is not a rhombus here."
      : "The bisector at P took the wrong turn, so EFGH is not a rhombus here.";
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render() {
    const g = draw();
    const hint = state.moves === 0
      ? " Drag a corner, or focus it and press the arrow keys."
      : "";
    say(statusText(g) + hint, Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) {
      say("That move cannot be made; try another point.");
      return false;
    }
    state = next;
    render();
    return true;
  }

  document.getElementById("namesBtn").addEventListener("click", () =>
    apply({ type: "toggle", key: "names" }));
  document.getElementById("rhombusBtn").addEventListener("click", () =>
    apply({ type: "toggle", key: "rhombus" }));
  document.getElementById("resetBtn").addEventListener("click", () => {
    spinAngle = 0;
    apply({ type: "reset" });
  });

  // Class-styled SVG needs no recolouring on a theme flip; redrawing keeps
  // the saved position and the current focus in sync.
  board.onTheme(() => draw());
  render();
})();
