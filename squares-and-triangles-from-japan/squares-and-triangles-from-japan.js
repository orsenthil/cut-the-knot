"use strict";

/*
 * The page for Squares And Triangles From Japan: drawing and input only. The
 * geometry is in squares-and-triangles-from-japan-core.js. One SVG board holds
 * the five squares on a level line, with triangle KMN and square BEKH shaded;
 * three Geom handles move the points, and the applet's two checkboxes show the
 * names and the first proof's hint lines. Nothing is won or lost: exploring
 * the picture finishes a play (the shared #status gets the "done" class).
 */

(function () {
  const Core = SquaresAndTrianglesFromJapanCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesCheck = document.getElementById("namesCheck");
  const hintCheck = document.getElementById("hintCheck");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  const layers = {};
  for (const name of ["fills", "lines", "hint", "dots", "handles", "labels"]) layers[name] = board.layer(name);

  const O = { x: 0, y: 0 };
  const fillKMN = board.polygon([O, O, O], "shade", layers.fills);
  const fillBEKH = board.polygon([O, O, O, O], "shade", layers.fills);
  const base = board.segment(O, O, "base", layers.lines);
  const squares = [0, 1, 2, 3, 4].map(() => board.polygon([O, O, O, O], "square", layers.lines));
  const top = board.segment(O, O, "square", layers.lines);

  // The applet's ShowHint: two triangles under K, then the trapezoid JMNL.
  const LOWER = [["K", "F"], ["E", "F"], ["H", "G"], ["K", "G"], ["K", "H"]];
  const UPPER = [["J", "L"], ["M", "J"], ["L", "N"]];
  const lower = LOWER.map(() => board.segment(O, O, "hint-lower", layers.hint));
  const upper = UPPER.map(() => board.segment(O, O, "hint-upper", layers.hint));

  const CORNERS = ["X", "Y", "D", "E", "K", "H", "I", "M", "N", "R", "S"];
  const HINTS = ["G", "F", "L", "J"];
  const dots = {};
  for (const name of CORNERS.concat(HINTS)) dots[name] = board.point(O, "dot", 3.2, layers.dots);

  // Where each name sits beside its point (the text is centred on the offset).
  const OFFSETS = {
    A: [0, 26], B: [0, 26], C: [0, 26], X: [0, 26], Y: [0, 26],
    D: [-13, 16], E: [-9, -8], H: [9, -8], I: [13, 16], K: [14, 20],
    M: [-11, -8], N: [8, -9], R: [-13, 6], S: [13, 6],
    J: [-12, 6], L: [12, 6], G: [12, -5], F: [12, 15],
  };
  const labels = {};
  for (const name in OFFSETS) labels[name] = board.label(O, name, "name", OFFSETS[name][0], OFFSETS[name][1], layers.labels);

  const handles = {};

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function drawNames(g) {
    const shown = state.names && g.wellFormed ? Core.namesShown(g, state.hint) : [];
    // Points that have run together share one label, as "A B".
    const groups = [];
    for (const name of shown) {
      const home = groups.find((group) => Core.distance(g[group[0]], g[name]) < 9);
      if (home) home.push(name); else groups.push([name]);
    }
    for (const name in labels) labels[name].show(false);
    for (const group of groups) {
      labels[group[0]].set(g[group[0]], group.join(" ")).show(true);
    }
  }

  function render() {
    const g = Core.compute(state);
    const ok = g.wellFormed;
    const lineY = g.A.y;

    base.set({ x: 0, y: lineY }, { x: Core.WIDTH, y: lineY });
    fillKMN.show(ok);
    fillBEKH.show(ok);
    top.show(ok);
    squares.forEach((shape) => shape.show(ok));
    if (ok) {
      fillKMN.set([g.K, g.M, g.N]);
      fillBEKH.set([g.K, g.E, g.B, g.H]);
      g.squares.forEach((quad, i) => squares[i].set(quad));
      top.set(g.M, g.N);
    }

    const hinted = ok && state.hint;
    LOWER.forEach(([p, q], i) => { lower[i].show(hinted); if (hinted) lower[i].set(g[p], g[q]); });
    UPPER.forEach(([p, q], i) => { upper[i].show(hinted); if (hinted) upper[i].set(g[p], g[q]); });
    for (const name in dots) {
      const on = ok && (CORNERS.includes(name) || state.hint);
      dots[name].show(on);
      if (on) dots[name].set(g[name]);
    }

    g.order.forEach((key, i) => {
      const role = "ABC"[i];
      const h = handles[key];
      h.set(state.handles[key]);
      h.node.setAttribute("aria-label", "Point " + role + " at " + Math.round(h.point.x) + ", " +
        Math.round(h.point.y) + ". Drag it, or focus it and use the arrow keys; Shift takes bigger steps.");
    });
    drawNames(g);

    namesCheck.checked = state.names;
    hintCheck.checked = state.hint;
    say(Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render();
  }

  for (const key of Core.HANDLES) {
    handles[key] = board.handle(key, state.handles[key], {
      r: 10, step: 2, shift: 10, layer: layers.handles,
      clamp: (q) => Core.fit(state, key, q),
      onMove: (p) => {
        const old = state.handles[key];
        // A press against the edge of the board that moves nothing is not a move.
        if (p.x === old.x && p.y === old.y) return;
        apply({ type: "point", name: key, point: p });
      },
    });
  }

  namesCheck.addEventListener("change", () => apply({ type: "option", option: "names", value: namesCheck.checked }));
  hintCheck.addEventListener("change", () => apply({ type: "option", option: "hint", value: hintCheck.checked }));
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  board.onTheme(render);
  render();
})();
