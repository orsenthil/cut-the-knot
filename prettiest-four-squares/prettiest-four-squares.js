"use strict";

/*
 * The page for Prettiest Four Squares: drawing and input only. The hinged
 * construction lives in prettiest-four-squares-core.js. Three focusable handles
 * A, B and C stand on the level line; the four squares and the applet's dashed
 * hint squares are redrawn from the core on every change. There is no win or
 * loss: the picture counts as explored after one change, as the applet's own
 * switches and drag handlers do.
 */

(function () {
  const Core = PrettiestFourSquaresCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    fills: board.layer("fills"),
    guide: board.layer("guide"),
    squares: board.layer("squares"),
    midlines: board.layer("midlines"),
    hint: board.layer("hint"),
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

  const polygon = (cls, layer) => board.polygon([state.A, state.B, state.C], cls, layer);
  const fills = [polygon("hinge-fill", layers.fills), polygon("small-fill", layers.fills)];
  const levelLine = board.line({ x: 0, y: state.A.y }, { x: Core.WIDTH, y: state.A.y }, "level-line", layers.guide);
  const outlines = [0, 1, 2, 3].map(() => polygon("square-outline", layers.squares));
  const midlines = [0, 1].map(() => board.segment(state.A, state.B, "midline", layers.midlines));

  // The applet's dashed squares W0..W3 and W4..W7, plus UVTR (W1,W4,W9,W8).
  const hintSquares = [0, 1, 2].map(() => polygon("hint-square", layers.hint));
  const hintArms = [0, 1, 2, 3].map(() => board.segment(state.A, state.B, "hint-arm", layers.hint));
  const hintDots = ["U", "V", "P", "Q", "R", "T", "L", "M"].map(() =>
    board.point(state.A, "hint-dot", 4, layers.hint));

  const dotNames = ["X", "S", "E", "K", "H", "I", "Y", "N"];
  const dots = dotNames.map(() => board.point(state.A, "corner-dot", 3.5, layers.dots));

  const labelOffsets = {
    A: [-16, 16], B: [-5, 16], C: [6, 16],
    X: [-16, -7], S: [-16, -8], E: [-15, -9], K: [7, -9],
    H: [7, -9], I: [7, -8], Y: [7, -8], N: [7, -8],
    P: [-16, -8], Q: [7, -8], R: [-16, -8], T: [7, -8],
    U: [-16, 16], V: [7, 16], L: [-18, -8], M: [7, -8],
  };
  const labels = Core.POINT_NAMES.concat(Core.HINT_NAMES).map((name) =>
    board.label(state.A, name, "point-label", 0, 0, layers.labels));

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 2,
      shift: 5,
      cls: "geom-handle vertex-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; Shift takes bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function visible(p) {
    return Core.finite(p) && p.x >= -5 && p.x <= Core.WIDTH + 5 && p.y >= -5 && p.y <= Core.HEIGHT + 5;
  }

  function labelAt(name, p) {
    const [dx, dy] = labelOffsets[name] || [6, -8];
    return { p, dx, dy };
  }

  function draw() {
    const g = Core.compute(state);
    if (!g) return;
    // An intersection at infinity is NaN in the applet too; put hidden shapes
    // at a real point rather than writing NaN into an SVG attribute.
    const safe = (p) => Core.finite(p) ? p : state.A;
    const safeSet = (shape, pts, show) =>
      shape.set(pts.map(safe)).show(show && pts.every(Core.finite));

    safeSet(fills[0], [g.K, g.I, g.N, g.S], g.isOn);
    safeSet(fills[1], [state.B, g.E, g.K, g.H], g.isOn);
    levelLine.set({ x: 0, y: g.left.y }, { x: Core.WIDTH, y: g.left.y });

    const squares = [
      [g.X, g.left, g.E, g.S],
      [g.right, g.Y, g.I, g.H],
      [g.K, g.I, g.N, g.S],
      [g.K, g.E, state.B, g.H],
    ];
    squares.forEach((corners, i) => safeSet(outlines[i], corners, corners.every(visible)));

    midlines[0].set(Core.midpoint(g.K, g.I), Core.midpoint(g.S, g.N)).show(g.isOn);
    midlines[1].set(Core.midpoint(g.K, g.S), Core.midpoint(g.I, g.N)).show(g.isOn);

    const showHint = state.hint && g.isOn;
    [g.W.slice(0, 4), g.W.slice(4, 8), [g.W[1], g.W[4], g.W[9], g.W[8]]].forEach((pts, i) =>
      safeSet(hintSquares[i], pts, showHint));
    const arms = [
      [g.E, g.W[1]], [g.H, g.W[4]], [g.I, g.W[7]], [g.K, g.W[9]],
    ];
    arms.forEach(([p, q], i) =>
      hintArms[i].set(safe(p), safe(q)).show(showHint && Core.finite(q)));
    Core.HINT_NAMES.forEach((name, i) => {
      const p = g.hint[name];
      hintDots[i].set(safe(p)).show(showHint && Core.finite(p));
    });

    dotNames.forEach((name, i) => {
      const p = name === "B" ? state.B : g[name];
      dots[i].set(safe(p)).show(Core.finite(p));
    });

    const normal = [
      ["A", g.left], ["B", state.B], ["C", g.right],
      ...dotNames.map((name) => [name, g[name]]),
    ];
    const extra = showHint ? Core.HINT_NAMES.map((name) => [name, g.hint[name]]) : [];
    normal.concat(extra).forEach(([name, p], i) => {
      const spot = labelAt(name, safe(p));
      labels[i].set(spot.p, name, spot.dx, spot.dy).show(state.names && Core.finite(p));
    });
    for (const name of Core.HANDLES) handles[name].set(state[name]);
  }

  function statusText() {
    const g = Core.compute(state);
    if (!g || !Core.finite(g.K) || !Core.finite(g.I)) {
      return "That position is degenerate. Move a point apart to bring the squares back.";
    }
    if (g.isOn && g.hinged && Math.abs(state.A.y - state.B.y) < 0.5) {
      return "A, B and C are level with B between them: the KINS square's side is " +
        g.sideKINS.toFixed(1) + " and the BEKH square's side is " + g.sideBEKH.toFixed(1) +
        " — twice as long to the nearest tenth." + (state.hint ? " The dashed squares show why." : "");
    }
    if (g.isOn && g.hinged) {
      return "B is close to the level line: the sides read " + g.sideKINS.toFixed(1) + " and " +
        g.sideBEKH.toFixed(1) + ". Nudge B onto the line for the exact 2-to-1 result.";
    }
    if (g.isOn && !g.hinged) {
      return "The hint switch is on, but B is outside A and C. Put B between the other two points to get the 2-to-1 rule.";
    }
    return "Drag B onto the level line through A and C, or drag A or C up to B. Watch what happens to the two marked squares.";
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    document.getElementById("namesBtn").setAttribute("aria-pressed", String(state.names));
    const hintBtn = document.getElementById("hintBtn");
    const g = Core.compute(state);
    hintBtn.disabled = !(g && g.isOn);
    hintBtn.setAttribute("aria-pressed", String(state.hint));
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That switch is off until A, B and C are level.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("namesBtn").addEventListener("click", () =>
    apply({ type: "toggle", option: "names" },
      state.names ? "Point names are hidden." : "Point names are showing."));
  document.getElementById("hintBtn").addEventListener("click", () =>
    apply({ type: "toggle", option: "hint" },
      state.hint ? "The dashed hint squares are hidden." : "The dashed hint squares are showing."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening figure; the two switches stay as they were."));

  // SVG classes read the site's tokens, so a theme flip needs no new colours;
  // a redraw keeps the saved position and focus in sync.
  board.onTheme(() => draw());
  render();
})();
