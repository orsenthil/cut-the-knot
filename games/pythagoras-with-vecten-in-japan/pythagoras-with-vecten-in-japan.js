"use strict";

/*
 * The page for Pythagoras With Vecten In Japan: drawing and input only. All of
 * the geometry lives in pythagoras-with-vecten-in-japan-core.js. Three blue
 * handles P, Q and R sit on a level line; the core sorts them into A, B and C
 * and builds five squares and the triangle KMN around them. The three switch
 * buttons are the applet's "names", "hint 1" and "hint 2" checkboxes; Reset is
 * added here because the Java applet had none.
 */

(function () {
  const Core = PythagorasWithVectenInJapanCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    fills: board.layer("fills"),
    squares: board.layer("squares"),
    guides: board.layer("guides"),
    hints: board.layer("hints"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const fillKMN = board.polygon([], "tri-fill", layers.fills);
  const fillBEKH = board.polygon([], "quad-fill", layers.fills);
  const baseLine = board.line(state.handles.P, state.handles.Q, "base-line", layers.guides);
  const midLine = board.segment(state.handles.P, state.handles.Q, "mid-line", layers.guides);
  const squareEdges = Array.from({ length: 5 }, () =>
    board.polygon([], "square-outline", layers.squares));
  const hintOne = Array.from({ length: 4 }, () => board.segment(state.handles.P, state.handles.Q, "hint-one", layers.hints));
  const hintOneDots = Array.from({ length: 4 }, () => board.point(state.handles.P, "hint-dot", 3.4, layers.hints));
  const hintTwo = Array.from({ length: 10 }, () => board.segment(state.handles.P, state.handles.Q, "hint-two", layers.hints));
  const hintTwoDots = Array.from({ length: 3 }, () => board.point(state.handles.P, "hint-two-dot", 3.4, layers.hints));
  const centreDot = board.point(state.handles.P, "centre-dot", 3.4, layers.hints);
  const dotKeys = ["X", "Y", "D", "E", "K", "H", "I", "M", "N", "R", "S"];
  const dots = dotKeys.map(() => board.point(state.handles.P, "corner-dot", 3.2, layers.dots));

  const offsets = {
    A: [-4, 15], B: [-3, 15], C: [-3, 15],
    D: [-14, -6], E: [5, -5], H: [5, -5], I: [5, -5], K: [-5, 15],
    M: [-14, -5], N: [5, -5], X: [-4, 15], Y: [-4, 15],
    R: [-14, -5], S: [5, -5], F: [5, -5], G: [5, -5],
    U: [4, -5], V: [4, -5], O: [5, -4],
  };
  const labelNames = ["A", "B", "C", "D", "E", "H", "I", "K", "M", "N", "X", "Y", "R", "S", "F", "G", "U", "V", "O"];
  const labels = {};
  for (const name of labelNames) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.handles.P, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state.handles[name], {
      r: 9,
      step: 2,
      shift: 5,
      cls: "geom-handle drag-handle",
      layer: layers.handles,
      label: "Draggable point " + name + ". Drag or use arrow keys; Shift makes bigger steps",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) +
        ". The other two points stay level with it",
      clamp: (q) => ({
        x: Geom.clamp(q.x, 8, Core.WIDTH - 8),
        y: Geom.clamp(q.y, 8, Core.HEIGHT - 8),
      }),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  // The viewBox gives 70 units of headroom above the applet's 400 x 250 board.
  const visible = (p) => Core.finite(p) && p.x >= -10 && p.x <= Core.WIDTH + 10 &&
    p.y >= -75 && p.y <= Core.HEIGHT + 10;

  /** The applet's ShowNames rules, including its F/G distance test. */
  function shownNames(g) {
    const shown = new Set(["A", "B", "C", "D", "E", "H", "I", "K", "M", "N", "X", "Y", "R", "S"]);
    if (!state.showNames) return shown;
    const far = Core.finite(g.F) && Core.finite(g.G) &&
      Math.hypot(g.F.x - g.G.x, g.F.y - g.G.y) > 10;
    if (state.showHint1 && far) for (const n of ["F", "U", "V", "G"]) shown.add(n);
    if (state.showHint2 && (far || !state.showHint1)) for (const n of ["U", "V"]) shown.add(n);
    if (state.showHint2) shown.add("O");
    return shown;
  }

  function draw() {
    const g = Core.compute(state);
    const a = Core.areas(g);
    const ok = g.wellFormed && Number.isFinite(a.KMN);
    const at = (name) => g[name];

    fillKMN.set([g.K, g.M, g.N]).show(ok);
    fillBEKH.set([g.K, g.E, g.B, g.H]).show(ok);
    baseLine.set({ x: 0, y: g.A.y }, { x: Core.WIDTH, y: g.A.y });
    midLine.set(g.M, g.N).show(ok && visible(g.M) && visible(g.N));
    g.squares.forEach((quad, i) => squareEdges[i].set(quad).show(ok));

    if (state.showHint1 && ok) {
      const one = [[g.B, g.Bs], [g.K, g.Ks], [g.E, g.Es], [g.H, g.Hs]];
      one.forEach(([p, q], i) => hintOne[i].set(p, q).show(visible(p) && visible(q)));
      [g.G, g.F, g.V, g.U].forEach((p, i) => hintOneDots[i].set(p).show(visible(p)));
    } else {
      hintOne.forEach((line) => line.show(false));
      hintOneDots.forEach((dot) => dot.show(false));
    }

    if (state.showHint2 && ok) {
      const two = [
        [g.X, g.Xd], [g.Y, g.Yd], [g.B, g.Bd], [g.Xd, g.Yd],
        [g.D, g.V], [g.I, g.U], [g.D, g.I],
      ];
      if (!state.showHint1) two.push([g.U, g.V], [g.H, g.V], [g.E, g.U]);
      hintTwo.forEach((line, i) => {
        const pair = two[i];
        if (pair) line.set(pair[0], pair[1]).show(visible(pair[0]) && visible(pair[1]));
        else line.show(false);
      });
      [g.Xd, g.Bd, g.Yd].forEach((p, i) => hintTwoDots[i].set(p).show(visible(p)));
      centreDot.set(g.O).show(visible(g.O));
    } else {
      hintTwo.forEach((line) => line.show(false));
      hintTwoDots.forEach((dot) => dot.show(false));
      centreDot.show(false);
    }

    dotKeys.forEach((name, i) => dots[i].set(at(name)).show(ok && visible(at(name))));

    const names = shownNames(g);
    for (const name of labelNames) {
      const p = at(name);
      labels[name].set(p).show(state.showNames && names.has(name) && ok && visible(p));
    }
    for (const name of Core.HANDLES) {
      const h = handles[name];
      h.set(state.handles[name]);
      // The three moving handles carry the page's A/B/C names, which are
      // assigned by x order, not by the handle's own letter.
      const role = ["A", "B", "C"][g.order.indexOf(name)] || name;
      labels[role].set(state.handles[name]).show(true);
    }
  }

  function statusText() {
    const g = Core.compute(state);
    const a = Core.areas(g);
    if (!g.wellFormed || !Number.isFinite(a.KMN)) {
      return "The squares have collapsed because two points share an x position. Drag a point sideways.";
    }
    const size = Math.round(a.KMN);
    const switches = [state.showNames && "names", state.showHint1 && "hint 1", state.showHint2 && "hint 2"]
      .filter(Boolean).join(", ") || "no hints";
    return (state.explored ? "Explored: " : "") +
      "A, B and C are level. Triangle KMN and square BEKH each cover " + size +
      " square units; " + switches + " shown.";
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render() {
    draw();
    for (const option of ["showNames", "showHint1", "showHint2"]) {
      document.getElementById(option + "Btn").setAttribute("aria-pressed", String(!!state[option]));
    }
    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    return true;
  }

  for (const option of ["showNames", "showHint1", "showHint2"]) {
    document.getElementById(option + "Btn").addEventListener("click",
      () => apply({ type: "toggle", option }));
  }
  document.getElementById("resetBtn").addEventListener("click",
    () => apply({ type: "reset" }));

  // The classes read the site's tokens, so a theme flip needs no new colours;
  // redrawing anyway keeps the saved position and focus in sync.
  board.onTheme(() => draw());
  render();
})();
