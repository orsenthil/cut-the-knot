"use strict";

/*
 * The page for van Lamoen: drawing and input only. The geometry is in
 * van-lamoen-core.js. An SVG shows the two squares with common corner C, the
 * red isosceles triangles that define M_l and M_u, and — when the options are
 * on — the pink X/Y lines, the square sides prolonged, and the green line
 * through C, M_l and M_u. Dragging A, B or C recomputes the diagram; the
 * slider sets the angle (5 to 85 degrees, starting at 45), and the three
 * buttons mirror the applet's "Show line", "Extra lines" and "Show names".
 */

(function () {
  const Core = VanLamoenCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const lineBtn = document.getElementById("lineBtn");
  const extraBtn = document.getElementById("extraBtn");
  const checkBtn = document.getElementById("checkBtn");
  const angleRange = document.getElementById("angleRange");
  const angleOut = document.getElementById("angleOut");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 10, view.x + view.width - 10),
    y: Geom.clamp(p.y, view.y + 10, view.y + view.height - 10),
  });
  const round = (v) => Math.round(v * 10) / 10;

  let state = Core.start();
  let confirmed = false;

  const squareLayer = board.layer("squares");
  const extraLayer = board.layer("extra");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  /* Every object is made once and only its geometry changes on a redraw. */
  const squares = [
    board.polygon([state.A, state.B, state.C], "flank-square", squareLayer),
    board.polygon([state.A, state.B, state.C], "flank-square alt", squareLayer),
  ];
  const base = board.segment(state.A, state.B, "base-line", squareLayer);

  /* Extra lines (pink in the applet): X_lY_l, X_uY_u, the four joins to C,
   * and the four square sides prolonged across the whole board. */
  const extraSegs = Array.from({ length: 6 }, () =>
    board.segment(state.A, state.B, "extra-line", extraLayer));
  const extraLines = Array.from({ length: 4 }, () =>
    board.line(state.A, state.B, "extra-line extended", extraLayer));
  const xyDots = Array.from({ length: 4 }, () =>
    board.point(state.A, "xy-dot", 4, markLayer));

  /* DrawLines (red): B_cA_c, then the sides of the two isosceles triangles. */
  const redLines = Array.from({ length: 5 }, () =>
    board.segment(state.A, state.B, "proof-line", lineLayer));

  /* Show line (dark green): C to M_u, and C to M_l. */
  const greenLines = [
    board.segment(state.A, state.B, "friend-line", lineLayer),
    board.segment(state.A, state.B, "friend-line alt", lineLayer),
  ];

  const mlDot = board.point(state.A, "ml-dot", 6, markLayer);
  const muDot = board.point(state.A, "mu-dot", 6, markLayer);

  const labelDefs = [
    ["A", -18, 22], ["B", 8, 22], ["C", 8, -10],
    ["A_b", 8, -8], ["A_c", 8, -8], ["B_c", -30, -8], ["B_a", -30, -8],
    ["M_l", 8, -10], ["M_u", 8, 20],
    ["X_l", 8, -8], ["Y_l", -30, -8], ["X_u", 8, -8], ["Y_u", -30, -8],
  ];
  const labels = labelDefs.map(([text, dx, dy]) =>
    board.label(state.A, text, "glabel", dx, dy, labelLayer));

  /**
   * Shows the line under the diagram. "done" is how the player's record sees
   * that the illustration has been checked; it is not a win or a loss.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const f = Core.figure(state);

    squares[0].set([f.B, f.Ab, f.Ac, f.C]);
    squares[1].set([f.C, f.Bc, f.Ba, f.A]);
    base.set(f.A, f.B);

    /* DrawExtra, in the applet's order. */
    extraSegs[0].set(f.Xl, f.Yl);
    extraSegs[1].set(f.Xu, f.Yu);
    extraSegs[2].set(f.C, f.Xu);
    extraSegs[3].set(f.C, f.Yu);
    extraSegs[4].set(f.C, f.Xl);
    extraSegs[5].set(f.C, f.Yl);
    extraLines[0].set(f.Ab, f.Ac);
    extraLines[1].set(f.Ab, f.B);
    extraLines[2].set(f.Ba, f.Bc);
    extraLines[3].set(f.Ba, f.A);
    for (const line of extraSegs) line.show(state.extraLines);
    for (const line of extraLines) line.show(state.extraLines);
    const xySpots = [f.Xl, f.Yl, f.Xu, f.Yu];
    for (let i = 0; i < xyDots.length; i++) {
      xyDots[i].set(xySpots[i]);
      xyDots[i].show(state.extraLines);
    }

    /* DrawLines. */
    redLines[0].set(f.Bc, f.Ac);
    redLines[1].set(f.A, f.Ml);
    redLines[2].set(f.B, f.Ml);
    redLines[3].set(f.Ac, f.Mu);
    redLines[4].set(f.Bc, f.Mu);

    /* ShowLine. */
    greenLines[0].set(f.C, f.Mu);
    greenLines[1].set(f.C, f.Ml);
    greenLines[0].show(state.showLine);
    greenLines[1].show(state.showLine && state.angle !== 0);

    mlDot.set(f.Ml);
    muDot.set(f.Mu);
    muDot.show(state.angle !== 0);
    mlDot.show(true);

    const words = labelDefs.map(([text]) => text);
    const spots = [f.A, f.B, f.C, f.Ab, f.Ac, f.Bc, f.Ba, f.Ml, f.Mu, f.Xl, f.Yl, f.Xu, f.Yu];
    const showXyLabels = state.showNames && state.extraLines;
    for (let i = 0; i < labels.length; i++) {
      labels[i].set(spots[i], words[i]);
      labels[i].show(i < 9 ? state.showNames : showXyLabels);
    }

    angleRange.value = String(state.angle);
    angleOut.textContent = `${state.angle}°`;
    lineBtn.setAttribute("aria-pressed", String(state.showLine));
    extraBtn.setAttribute("aria-pressed", String(state.extraLines));
    namesBtn.setAttribute("aria-pressed", String(state.showNames));

    if (confirmed) {
      say("Checked: C, M_l and M_u lie on one line, and M_l - C = tan(angle) × (M_u - C).", "done");
    } else if (state.angle === 45) {
      say(`At 45° the two M points meet at (${round(f.Ml.x)}, ${round(f.Ml.y)}), Bottema's fixed midpoint. Drag C: it stays there.`);
    } else {
      say(`At ${state.angle}°, M_l is at (${round(f.Ml.x)}, ${round(f.Ml.y)}) and M_u at (${round(f.Mu.x)}, ${round(f.Mu.y)}). C, M_l and M_u are on one line.`);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function movePoint(name, p) {
    state = Core.withPoint(state, name, inside(p));
    confirmed = false;
    render();
  }

  const clampPoint = (p) => inside(p);
  const handles = {
    A: board.handle("A", state.A, {
      r: 9, step: 4, shift: 16, layer: handleLayer, clamp: clampPoint,
      label: "Point A. Drag, or focus it and use the arrow keys to move it.",
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p) => movePoint("A", p),
    }),
    B: board.handle("B", state.B, {
      r: 9, step: 4, shift: 16, layer: handleLayer, clamp: clampPoint,
      label: "Point B. Drag, or focus it and use the arrow keys to move it.",
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p) => movePoint("B", p),
    }),
    C: board.handle("C", state.C, {
      r: 9, step: 4, shift: 16, layer: handleLayer, clamp: clampPoint,
      label: "Point C. Drag, or focus it and use the arrow keys to move it.",
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p) => movePoint("C", p),
    }),
  };

  function toggle(name, btn, onText, offText) {
    state = Core.withOption(state, name, !state[name]);
    confirmed = false;
    btn.textContent = state[name] ? onText : offText;
    render();
  }

  function reset() {
    const keep = {
      angle: state.angle,
      showNames: state.showNames,
      showLine: state.showLine,
      extraLines: state.extraLines,
    };
    state = Core.start(keep);
    confirmed = false;
    render();
    handles.C.node.focus();
  }

  function checkClaims() {
    const all = Core.claims(state);
    confirmed = Object.values(all).every(Boolean);
    render();
    if (!confirmed) say("Move the points apart (A and B must not coincide), then check again.");
  }

  newBtn.addEventListener("click", reset);
  namesBtn.addEventListener("click", () => toggle("showNames", namesBtn, "Hide names", "Show names"));
  lineBtn.addEventListener("click", () => toggle("showLine", lineBtn, "Hide line", "Show line"));
  extraBtn.addEventListener("click", () => toggle("extraLines", extraBtn, "Hide extra lines", "Extra lines"));
  checkBtn.addEventListener("click", checkClaims);
  angleRange.addEventListener("input", () => {
    state = Core.withAngle(state, Number(angleRange.value));
    confirmed = false;
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    if (key === "r") reset();
    if (key === "n") toggle("showNames", namesBtn, "Hide names", "Show names");
    if (key === "l") toggle("showLine", lineBtn, "Hide line", "Show line");
    if (key === "e") toggle("extraLines", extraBtn, "Hide extra lines", "Extra lines");
    if (key === "c") checkClaims();
  });

  board.onTheme(render);
  render();
})();
