"use strict";

/*
 * The page for Shear Transform: drawing and input only. All the geometry and
 * the shear live in shear-transform-core.js. The SVG shows the quadrilateral
 * ABCD, its diagonals, the two lines EF and GH through I, the wings EG and FH
 * that meet AC at M and N, the six shear-direction guides, and the eight
 * draggable points. Every element is made once and re-set on each redraw, so
 * dragging a point and moving the slider never takes keyboard focus off a
 * handle. Colours come only from the classes styled in index.html.
 */

(function () {
  const Core = ShearTransformCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const shearRange = document.getElementById("shearRange");
  const shearValue = document.getElementById("shearValue");
  const namesBox = document.getElementById("namesBox");
  const guidesBox = document.getElementById("guidesBox");
  const resetBtn = document.getElementById("resetBtn");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 4, view.x + view.width - 4),
    y: Geom.clamp(p.y, view.y + 4, view.y + view.height - 4),
  });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(4) : "—");

  /* A line may collapse to nothing when the applet's intersection guard
   * returns NaN for near-parallel lines; hide it rather than feed NaN to the
   * SVG, which would log a console error. */
  function setLine(obj, a, b) {
    if (finite(a) && finite(b)) {
      obj.set(a, b);
      obj.show(true);
    } else {
      obj.show(false);
    }
  }

  let state = Core.start({});
  let geometry = Core.geometry(state);

  // Paint order, back to front.
  const guidesLayer = board.layer("guides");
  const quadLayer = board.layer("quad");
  const linesLayer = board.layer("lines");
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const sides = [
    board.segment(state.A, state.B, "side", quadLayer),
    board.segment(state.B, state.C, "side", quadLayer),
    board.segment(state.C, state.D, "side", quadLayer),
    board.segment(state.D, state.A, "side", quadLayer),
  ];
  const diagonals = {
    AC: board.line(state.A, state.C, "axis", linesLayer),
    BD: board.line(state.B, state.D, "diag", linesLayer),
  };
  const crossEF = board.line(state.E, state.F, "cross", linesLayer);
  const crossGH = board.line(state.G, state.H, "cross", linesLayer);
  const wingEG = board.line(state.E, state.G, "wing", linesLayer);
  const wingFH = board.line(state.H, state.F, "wing", linesLayer);

  // ShowTrace draws, for each moved point, the line through it parallel to AC.
  const GUIDE_FOR = ["B", "D", "E", "F", "G", "H"];
  const guideLines = GUIDE_FOR.map((name) =>
    board.line(state[name], state[name], "guide", guidesLayer));

  const KEY_POINTS = ["M", "I", "N"];
  const keyDots = {
    M: board.point(state.A, "key-dot", 5, dotsLayer),
    I: board.point(state.A, "center-dot", 6, dotsLayer),
    N: board.point(state.A, "key-dot", 5, dotsLayer),
  };

  const NAMES = ["A", "B", "C", "D", "E", "F", "G", "H", "M", "I", "N"];
  const LABEL_OFFSET = {
    A: [-18, 20], B: [-4, -12], C: [8, 18], D: [8, 18],
    E: [-16, -8], F: [8, 18], G: [-16, 18], H: [8, -8],
    M: [-6, -12], I: [-14, -10], N: [-6, 22],
  };
  const nameLabels = {};
  for (const name of NAMES) {
    const [dx, dy] = LABEL_OFFSET[name];
    nameLabels[name] = board.label(state.A, name, "glabel", dx, dy, labelsLayer);
  }

  /** Shows a line under the game. "done" is how the shared record sees that
   * the demo has been explored; there is no win or loss here. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function statusText(g) {
    if (!Number.isFinite(g.lhs) || !Number.isFinite(g.rhs)) {
      return "Move a point so the crossing lines meet the diagonal again.";
    }
    const equal = Math.abs(g.difference) < 1e-6;
    return `Shear ${state.shear.toFixed(2)}: 1/IM − 1/IA = ${fmt(g.lhs)}, ` +
      `1/IN − 1/IC = ${fmt(g.rhs)} — ` +
      (equal
        ? "still equal, however you move the shape."
        : `a difference of ${fmt(g.difference)} once the shape folds over.`);
  }

  function draw() {
    const g = geometry;
    sides[0].set(state.A, state.B);
    sides[1].set(state.B, state.C);
    sides[2].set(state.C, state.D);
    sides[3].set(state.D, state.A);
    diagonals.AC.set(state.A, state.C);
    diagonals.BD.set(state.B, state.D);
    setLine(crossEF, state.E, state.F);
    setLine(crossGH, state.G, state.H);
    setLine(wingEG, state.E, state.G);
    setLine(wingFH, state.H, state.F);

    // Guides: a line parallel to AC through each of the six moved points.
    const along = { x: state.C.x - state.A.x, y: state.C.y - state.A.y };
    for (let i = 0; i < GUIDE_FOR.length; i++) {
      const p = state[GUIDE_FOR[i]];
      if (finite(p)) {
        guideLines[i].set(p, { x: p.x + along.x, y: p.y + along.y });
        guideLines[i].show(state.guides);
      } else {
        guideLines[i].show(false);
      }
    }

    // M, I, N sit on AC; a degenerate picture may put one at infinity.
    for (const name of KEY_POINTS) {
      const p = g[name];
      if (finite(p)) {
        keyDots[name].set(p);
        keyDots[name].show(true);
      } else {
        keyDots[name].show(false);
      }
    }

    // All eleven names, shown only when the "names" box is ticked.
    for (const name of NAMES) {
      const p = name === "M" || name === "I" || name === "N" ? g[name] : state[name];
      const show = state.names && finite(p);
      nameLabels[name].show(show);
      if (show) nameLabels[name].set(p);
    }

    // A drag can redefine other points, so re-set every handle from the state.
    for (const name of Core.HANDLES) {
      const p = state[name];
      if (finite(p)) {
        handles[name].set(p);
        handles[name].show(true);
      } else {
        handles[name].show(false);
      }
    }
  }

  /** Redraw, speak the picture, and save the position for the record/tutor. */
  function render() {
    geometry = Core.geometry(state);
    draw();
    say(statusText(geometry), Core.result(state));
    shearValue.textContent = state.shear.toFixed(2);
    const raw = Math.round(state.shear * 100);
    if (Number(shearRange.value) !== raw) shearRange.value = String(raw);
    namesBox.checked = state.names;
    guidesBox.checked = state.guides;
    if (window.Track) window.Track.state(state);
  }

  function apply(next) {
    state = next;
    render();
  }

  // Eight focusable, draggable handles: the four corners and the four side
  // points (which the core keeps on their side).
  const handles = {};
  for (const name of Core.HANDLES) {
    const vertex = !Core.SIDES[name];
    handles[name] = board.handle(name, state[name], {
      r: vertex ? 9 : 7,
      step: 4,
      shift: 16,
      cls: vertex ? "geom-handle" : "geom-handle side-handle",
      layer: handlesLayer,
      clamp: inside,
      label: (vertex ? "Vertex " : "Point ") + name +
        ". Drag it, or focus it and use the arrow keys",
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p, which) => apply(Core.drag(state, which, p)),
    });
  }

  shearRange.addEventListener("input", () =>
    apply(Core.shear(state, Number(shearRange.value))));
  namesBox.addEventListener("change", () =>
    apply(Core.setOption(state, "names", namesBox.checked)));
  guidesBox.addEventListener("change", () =>
    apply(Core.setOption(state, "guides", guidesBox.checked)));
  resetBtn.addEventListener("click", () => apply(Core.start({})));

  // Colours are CSS custom properties; a theme flip just needs a redraw.
  board.onTheme(render);
  render();
})();
