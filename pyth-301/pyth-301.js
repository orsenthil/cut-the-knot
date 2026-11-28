"use strict";

/*
 * The page for Pyth 301: drawing and input only. pyth-301-core.js computes
 * the squares, the cuts through M and every translated piece; this file turns
 * that plain data into SVG. A, B and C are focusable Geom handles: A slides
 * sideways, C up and down, and B is free, as in the Java applet. There is no
 * win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = Pyth301Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    fills: board.layer("fills"),
    squares: board.layer("squares"),
    cuts: board.layer("cuts"),
    arrows: board.layer("arrows"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let note = "";

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const blank = [state.A, state.B, state.C];
  const pieces = {
    sourceRed: Core.geometry(state).pieces.sourceRed.map((tri) =>
      board.polygon(tri, "piece source red", layers.fills)),
    sourceYellow: Core.geometry(state).pieces.sourceYellow.map((tri) =>
      board.polygon(tri, "piece source yellow", layers.fills)),
    movedRed: Core.geometry(state).pieces.movedRed.map((tri) =>
      board.polygon(tri, "piece moved red", layers.fills)),
    movedYellow: Core.geometry(state).pieces.movedYellow.map((tri) =>
      board.polygon(tri, "piece moved yellow", layers.fills)),
  };
  const cyan = [0, 1].map(() => board.polygon(blank, "piece cyan", layers.fills));
  const triangle = board.polygon(blank, "triangle", layers.squares);
  const squareOutlines = [0, 1, 2].map(() => board.polygon(blank, "square", layers.squares));
  const rightMark = board.rightAngle(state.A, state.B, state.C, 15, "right-mark", layers.squares);
  const cutLines = Array.from({ length: 8 }, () =>
    board.segment(state.A, state.B, "cut-line", layers.cuts));
  const outlineLines = Array.from({ length: 14 }, () =>
    board.segment(state.A, state.B, "edge-line", layers.squares));
  const arrows = Array.from({ length: 4 }, () =>
    board.segment(state.A, state.B, "arrow", layers.arrows));
  const arrowTips = Array.from({ length: 4 }, () =>
    board.point(state.A, "arrow-tip", 4, layers.arrows));

  const labelSpecs = [
    ["A", state.A, [-16, -10]], ["B", state.B, [8, 20]], ["C", state.C, [8, -10]],
    ["M", state.A, [8, -10]], ["a²", state.A, [-6, 14]],
    ["b²", state.B, [14, -6]], ["c²", state.C, [-24, 14]],
  ];
  const labels = labelSpecs.map(([name, p]) =>
    board.label(p, name, "point-label", 0, 0, layers.labels));

  // The clamp below keeps A horizontal and C vertical, like the applet's Fix calls.
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 13,
      step: 4,
      shift: 5,
      cls: "geom-handle vertex-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; Shift takes bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => name === "A" ? { x: q.x, y: state.A.y }
        : name === "C" ? { x: state.C.x, y: q.y }
          : { x: q.x, y: q.y },
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  const centroid = (tri) => ({
    x: (tri[0].x + tri[1].x + tri[2].x) / 3,
    y: (tri[0].y + tri[1].y + tri[2].y) / 3,
  });

  function draw() {
    const g = Core.geometry(state);
    const visible = g.finite;
    const p = g.pieces;
    const setPoly = (shape, points) => {
      if (visible) shape.set(points);
      shape.show(visible);
    };

    [["sourceRed", "red"], ["sourceYellow", "yellow"],
     ["movedRed", "red"], ["movedYellow", "yellow"]].forEach(([key]) => {
      p[key].forEach((tri, i) => setPoly(pieces[key][i], tri));
    });
    setPoly(cyan[0], p.cyanSquare);
    setPoly(cyan[1], p.movedCyanSquare);
    setPoly(triangle, [state.A, state.B, state.C]);
    [g.squares.AB, g.squares.BC, g.squares.AC].forEach((sq, i) => setPoly(squareOutlines[i], sq));
    rightMark.set(state.A, state.B, state.C, 15).show(visible);

    const setLine = (shape, pair, on) => {
      const ok = visible && Core.finite(pair[0]) && Core.finite(pair[1]);
      if (ok) shape.set(pair[0], pair[1]);
      shape.show(ok && on);
    };
    g.cuts.forEach((pair, i) => setLine(cutLines[i], pair, true));
    g.outlines.forEach((pair, i) => setLine(outlineLines[i], pair, true));

    // Four distinct shifts: each one carries one red and one yellow triangle.
    g.translations.slice(0, 4).forEach((t, i) => {
      const from = centroid(t.from), to = centroid(t.to);
      const ok = visible && Core.finite(from) && Core.finite(to);
      if (ok) {
        arrows[i].set(from, to);
        arrowTips[i].set(to);
      }
      arrows[i].show(state.arrows && ok);
      arrowTips[i].show(state.arrows && ok);
    });

    const named = [
      ["A", state.A, [-16, -10]], ["B", state.B, [8, 20]], ["C", state.C, [8, -10]],
      ["M", g.points.M, [8, -10]],
      ["a²", Core.midpoint(state.A, state.B), [-6, 14]],
      ["b²", Core.midpoint(state.B, state.C), [14, -6]],
      ["c²", Core.midpoint(state.A, state.C), [-24, 14]],
    ];
    labels.forEach((shape, i) => {
      const [text, at, off] = named[i];
      const ok = state.names && visible && Core.finite(at);
      if (ok) shape.set(at, text, off[0], off[1]);
      shape.show(ok);
    });
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
  }

  function statusText() {
    const f = Core.facts(state);
    const sizes = "a = " + f.a.toFixed(1) + ", b = " + f.b.toFixed(1) +
      ", c = " + f.c.toFixed(1) + ". ";
    if (!f.finite) {
      return sizes + "That triangle is too thin: the applet's cut lines vanish. Drag a corner further away.";
    }
    if (!f.rightAngle) {
      return sizes + "The corners no longer make a right angle, so these squares do not fit together as a proof.";
    }
    if (f.a > f.b) {
      return sizes + "The horizontal side is longer: the cut pieces spill outside the b-square, just as in the applet.";
    }
    return sizes + "Four red and four yellow triangles, plus the small a-square, slid from the two shorter-side squares into the c-square.";
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(message) {
    draw();
    say(message || note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    note = message || "";
    render();
    return true;
  }

  for (const option of Core.OPTION_NAMES) {
    const box = document.getElementById(option + "Box");
    box.addEventListener("change", () => apply({ type: "toggle", option },
      option === "names"
        ? (box.checked ? "Point and square names are on." : "Point and square names are off.")
        : (box.checked ? "Arrows show where each pair of triangles slid." : "The sliding arrows are off.")));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening right triangle; the switches stay as they are."));

  // SVG classes read the site's tokens, so a theme flip needs no new colours.
  board.onTheme(() => draw());
  render();
})();
