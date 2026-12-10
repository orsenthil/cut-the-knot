"use strict";

/*
 * Useful Extra — the drawing and input, with all the geometry in
 * useful-extra-core.js.  The square ABCD is fixed.  M, N, P and Q are the
 * draggable right-angle corners on its four sides; each slides round the
 * circle whose diameter is its side, and the other three follow through
 * quarter turns.  The dashed line through them never breaks.  Ticking
 * "extra" adds the mirror points R and S and the feet U and V, and stops
 * the four triangles being filled, just as the old applet did.
 */

(function () {
  const Core = UsefulExtraCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const extraBox = document.getElementById("extra");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Layers, back to front: guide circles and filled triangles, the square
   * and its triangle edges, the dashed extra segments, the right-angle
   * marks, the fixed dots and labels, then the four handles on top. */
  const back = board.layer("back");
  const shapes = board.layer("shapes");
  const extraLayer = board.layer("extra");
  const marks = board.layer("marks");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const circles = {};
  for (const w of Core.WHICH) {
    const c = Core.circleFor(w);
    circles[w] = board.circle(c.c, c.r, "guide-circle", back);
  }

  const triFills = {
    M: board.polygon([state.M, state.M, state.M], "tri-fill", back),
    N: board.polygon([state.N, state.N, state.N], "tri-fill", back),
    P: board.polygon([state.P, state.P, state.P], "tri-fill", back),
    Q: board.polygon([state.Q, state.Q, state.Q], "tri-fill", back),
  };

  const square = board.polygon([Core.A, Core.B, Core.C, Core.D], "square", shapes);
  const edgePairs = [
    ["M", "A"], ["M", "B"], ["N", "B"], ["N", "C"],
    ["P", "C"], ["P", "D"], ["Q", "D"], ["Q", "A"],
  ];
  const edges = edgePairs.map(() => board.segment(state.M, Core.A, "edge", shapes));
  const mainLine = board.line(state.M, state.N, "main-line", shapes);

  // The dashed segments of the extra construction: never more than six.
  const extraSegs = [];
  for (let i = 0; i < 6; i++) extraSegs.push(board.segment(state.M, Core.A, "extra-seg", extraLayer));

  const corners = {
    M: board.rightAngle(state.M, Core.A, Core.B, 15, "corner", marks),
    N: board.rightAngle(state.N, Core.B, Core.C, 15, "corner", marks),
    P: board.rightAngle(state.P, Core.C, Core.D, 15, "corner", marks),
    Q: board.rightAngle(state.Q, Core.D, Core.A, 15, "corner", marks),
  };

  const fixedDots = {};
  for (const key of ["A", "B", "C", "D"]) fixedDots[key] = board.point(Core[key], "fixed-dot", 4, dots);
  const extraDots = {};
  for (const key of ["R", "S", "U", "V"]) extraDots[key] = board.point(state.M, "extra-dot", 4, dots);

  const labelOffsets = {
    A: [-17, -10], B: [-17, 16], C: [9, 16], D: [9, -10],
    M: [-19, -10], N: [11, -11], P: [11, -11], Q: [-19, 15],
    R: [9, -11], S: [-18, 15], U: [9, -11], V: [-18, 15],
  };
  const labels = {};
  for (const key of Object.keys(labelOffsets)) {
    const off = labelOffsets[key];
    labels[key] = board.label(state.M, key, "point-label", off[0], off[1], names);
  }

  const sideName = { M: "AB", N: "BC", P: "CD", Q: "DA" };
  const handles = {};
  for (const w of Core.WHICH) {
    handles[w] = board.handle(w, state[w], {
      step: 5, shift: 25, r: 9, layer: top,
      label: "Point " + w + ", the right-angle corner on side " + sideName[w] +
        ". Drag it, or focus it and use the arrow keys to move it round its circle.",
      describe: (p) => "at (" + Math.round(p.x) + ", " + Math.round(p.y) +
        "). It slides round its circle and the other three points follow.",
      clamp: (p, name) => Core.project(name, p, state[name]),
      onMove: (p, name) => {
        state = Core.move(state, name, p);
        render();
      },
    });
  }

  /** `#status` is how the player's record sees an explored picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    const extra = state.options.extra;
    const showNames = state.options.names;

    for (const w of Core.WHICH) {
      handles[w].set(g[w]);
      const c = g.circles[w];
      circles[w].set(c.c, c.r);
    }
    triFills.M.set([g.A, g.B, g.M]);
    triFills.N.set([g.B, g.C, g.N]);
    triFills.P.set([g.C, g.D, g.P]);
    triFills.Q.set([g.D, g.A, g.Q]);
    for (const w of Core.WHICH) triFills[w].show(!extra);

    square.set([g.A, g.B, g.C, g.D]);
    edgePairs.forEach((pair, i) => edges[i].set(g[pair[0]], g[pair[1]]));

    const ends = g.lineEnds;
    mainLine.set(ends[0], ends[1]);
    mainLine.show(Core.dist(ends[0], ends[1]) > 0.01);

    corners.M.set(g.M, g.A, g.B, 15);
    corners.N.set(g.N, g.B, g.C, 15);
    corners.P.set(g.P, g.C, g.D, 15);
    corners.Q.set(g.Q, g.D, g.A, 15);

    extraSegs.forEach((seg, i) => {
      if (i < g.extraSegments.length) {
        seg.set(g.extraSegments[i].p, g.extraSegments[i].q);
        seg.show(extra);
      } else {
        seg.show(false);
      }
    });
    for (const key of ["R", "S", "U", "V"]) {
      extraDots[key].set(g[key]);
      extraDots[key].show(extra);
    }

    for (const key of ["A", "B", "C", "D"]) fixedDots[key].set(g[key]);
    for (const key of Object.keys(labels)) {
      labels[key].set(g[key]);
      const isExtra = key === "R" || key === "S" || key === "U" || key === "V";
      labels[key].show(showNames && (!isExtra || extra));
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, D: g.D,
        M: g.M, N: g.N, P: g.P, Q: g.Q,
        R: g.R, S: g.S, U: g.U, V: g.V,
        options: state.options,
      });
    }
  }

  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "names", namesBox.checked);
    render();
  });
  extraBox.addEventListener("change", () => {
    state = Core.setOption(state, "extra", extraBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    namesBox.checked = state.options.names;
    extraBox.checked = state.options.extra;
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
