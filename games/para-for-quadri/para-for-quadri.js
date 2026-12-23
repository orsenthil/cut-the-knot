"use strict";

/*
 * Siamese Triangles - drawing and input only. The geometry is in
 * para-for-quadri-core.js: six draggable points make four lines, three
 * through A and one crossing them at B, C and D, and for each of the
 * triangles ABC, ACD and ABD the picture can show its orthocenter H,
 * circumcenter O and centroid G with the corresponding altitude,
 * perpendicular-bisector or median lines, and the parallels through those
 * centers to the line the triangle leaves out.
 *
 * Every SVG shape is created once and only updated on a redraw, so a
 * handle keeps keyboard focus while the picture changes around it.
 */

(function () {
  const Core = ParaForQuadriCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");

  const OPTIONS = {
    orthocenters: document.getElementById("opt-orthocenters"),
    circumcenters: document.getElementById("opt-circumcenters"),
    centroids: document.getElementById("opt-centroids"),
    altitudes: document.getElementById("opt-altitudes"),
    perpBisectors: document.getElementById("opt-perp-bisectors"),
    medians: document.getElementById("opt-medians"),
    parallelsH: document.getElementById("opt-parallels-h"),
    parallelsO: document.getElementById("opt-parallels-o"),
    parallelsG: document.getElementById("opt-parallels-g"),
    names: document.getElementById("opt-names"),
  };
  const TRIO = [document.getElementById("opt-two"), document.getElementById("opt-three")];

  let state = Core.start();

  /* Layers, back to front. */
  const linesLayer = board.layer("lines");
  const sidesLayer = board.layer("sides");
  const auxLayer = board.layer("auxiliary");
  const centresLayer = board.layer("centres");
  const parallelsLayer = board.layer("parallels");
  const pointsLayer = board.layer("points");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const KEYS = ["ABC", "ACD", "ABD"];
  const CENTRES = ["H", "O", "G"];

  const lines = [0, 1, 2, 3].map(() => board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "line", linesLayer));

  const sides = {}, altitude = {}, perp = {}, median = {};
  const centreDot = { H: {}, O: {}, G: {} };
  const parallel = { H: {}, O: {}, G: {} };
  const meetDot = { H: board.point({ x: 0, y: 0 }, "meet", 5, pointsLayer),
    O: board.point({ x: 0, y: 0 }, "meet", 5, pointsLayer),
    G: board.point({ x: 0, y: 0 }, "meet", 5, pointsLayer) };
  const centreClass = { H: "centre-h", O: "centre-o", G: "centre-g" };
  const parallelClass = { H: "parallel-h", O: "parallel-o", G: "parallel-g" };
  const centreOption = { H: "orthocenters", O: "circumcenters", G: "centroids" };

  for (const key of KEYS) {
    sides[key] = board.polygon([{ x: 0, y: 0 }], "side", sidesLayer);
    altitude[key] = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "altitude", auxLayer));
    perp[key] = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "perp", auxLayer));
    median[key] = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "median", auxLayer));
    for (const c of CENTRES) {
      centreDot[c][key] = board.point({ x: 0, y: 0 }, centreClass[c], c === "G" ? 4 : 4.5, centresLayer);
      parallel[c][key] = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, parallelClass[c], parallelsLayer);
    }
  }

  /* The named points: A is a handle, B, C and D are crossings. */
  const named = { B: board.point({ x: 0, y: 0 }, "named", 3.5, pointsLayer),
    C: board.point({ x: 0, y: 0 }, "named", 3.5, pointsLayer),
    D: board.point({ x: 0, y: 0 }, "named", 3.5, pointsLayer) };
  const labels = {};
  for (const n of ["A", "B", "C", "D"]) labels[n] = board.label({ x: 0, y: 0 }, n, "label", 9, -9, labelsLayer);

  const handles = {};
  const handleLabels = {
    A: "Point A, where three of the lines meet.",
    E: "Point E, on the line through B, C and D.",
    Q0: "Point Q0, turning the line through A and D.",
    Q1: "Point Q1, turning the line through A and C.",
    Q2: "Point Q2, turning the line through A and B.",
    Q3: "Point Q3, the other point on the line through B, C and D.",
  };
  for (const n of Core.POINT_NAMES) {
    handles[n] = board.handle(n, state.points[n], {
      r: n === "A" ? 10 : 9, step: 4, shift: 12, layer: handlesLayer,
      label: `${handleLabels[n]} Drag it, or focus it and use the arrow keys.`,
      clamp: (p) => Core.clamp(p),
      describe: (p) => `At (${Math.round(p.x)}, ${Math.round(p.y)}).`,
      onMove: (p, name) => {
        state = Core.move(state, name, p);
        render();
      },
    });
  }

  /**
   * Shows a line under the picture. `kind` is "done" once the picture has
   * been explored; that class is how the player's record learns the
   * illustration has been finished (assets/progress.js).
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function hideAll() {
    for (const l of lines) l.show(false);
    for (const c of CENTRES) {
      meetDot[c].show(false);
      for (const key of KEYS) {
        centreDot[c][key].show(false);
        parallel[c][key].show(false);
      }
    }
    for (const key of KEYS) {
      sides[key].show(false);
      for (const set of [altitude[key], perp[key], median[key]]) for (const s of set) s.show(false);
    }
    for (const n of ["B", "C", "D"]) named[n].show(false);
    for (const n of ["A", "B", "C", "D"]) labels[n].show(false);
  }

  function render() {
    const o = state.options;
    for (const n of Core.POINT_NAMES) handles[n].set(state.points[n]);

    const g = Core.compute(state);
    if (!g) {
      hideAll();
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state({ points: state.points, options: o });
      return;
    }

    g.lines.forEach((l, i) => lines[i].show(true).set(l.p, l.q));

    /* Labels flip inwards near an edge so the board never clips them. */
    const place = (label, p) => {
      const dx = p.x > Core.VIEW.width - 60 ? -24 : 9;
      const dy = p.y < 26 ? 20 : -9;
      label.set(p, undefined, dx, dy);
    };
    named.B.show(o.names).set(g.B);
    named.C.show(o.names).set(g.C);
    named.D.show(o.names).set(g.D);
    for (const n of ["A", "B", "C", "D"]) {
      labels[n].show(o.names);
      place(labels[n], g[n]);
    }

    for (const key of KEYS) {
      const t = g.triangles[key];
      /* The applet only decorates ABD when "ABC, ACD, ABD" is chosen. */
      const active = key !== "ABD" || o.abd;
      sides[key].show(active).set(t.vertices);

      const feet = t.feet, mids = t.mids;
      for (let i = 0; i < 3; i++) {
        altitude[key][i].show(active && o.altitudes && !!t.H).set(t.vertices[i], feet[i]);
        perp[key][i].show(active && o.perpBisectors && !!t.O).set(t.O || feet[i], mids[i]);
        median[key][i].show(active && o.medians && !!t.G).set(t.vertices[i], mids[i]);
      }
      for (const c of CENTRES) {
        const p = t[c];
        centreDot[c][key].show(active && !!p && o[centreOption[c]]).set(p || { x: 0, y: 0 });
      }
    }

    /* The parallels through the centers, and where each family meets. */
    for (const c of CENTRES) {
      for (const key of KEYS) {
        const active = key !== "ABD" || o.abd;
        const p = g.parallels[c][key];
        const on = active && !!p && o[`parallels${c}`];
        parallel[c][key].show(on);
        if (on) parallel[c][key].set(p.p, p.q);
      }
      const m = g.meets[c];
      meetDot[c].show(!!m && o[`parallels${c}`]).set(m || { x: 0, y: 0 });
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state({ points: state.points, options: o });
  }

  for (const name of Object.keys(OPTIONS)) {
    OPTIONS[name].checked = state.options[name];
    OPTIONS[name].addEventListener("change", () => {
      state = Core.setOption(state, name, OPTIONS[name].checked);
      render();
    });
  }
  for (const radio of TRIO) {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      state = Core.setOption(state, "abd", radio.value === "three");
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    for (const name of Object.keys(OPTIONS)) OPTIONS[name].checked = state.options[name];
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
