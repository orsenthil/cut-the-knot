"use strict";

/*
 * The page for Nagel Point: drawing and input only. All the geometry lives in
 * nagel-point-core.js. The SVG shows ABC, its three excircles, the nine points
 * where they touch the sides and side lines, and the cevians AD, BE, CF meeting
 * at M. "Show names" and "Hint" are the applet's two checkboxes; Hint marks the
 * equal tangents AF/AT and BF/BU and draws the line TU.
 */

(function () {
  const Core = NagelPointCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const hintBtn = document.getElementById("hintBtn");
  const checkBtn = document.getElementById("checkBtn");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 12, view.x + view.width - 12),
    y: Geom.clamp(p.y, view.y + 12, view.y + view.height - 12),
  });

  let state = Core.start({});
  let checked = false;

  /**
   * Shows a line under the drawing. `kind` is "done" once the claim has been
   * checked; the original has no win or loss. The shared record reads those
   * classes, so they are used only for a finished exploration.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* --------------------------------- build the drawing once -------------------- */

  const extras = board.layer("extras");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const handlesLayer = board.layer("handles");

  const sideLines = [0, 1, 2].map(() => board.line(state.A, state.B, "side-line", shapes));
  const excircles = [0, 1, 2].map(() => board.circle(state.A, 1, "excircle", shapes));
  const triangle = board.polygon([state.A, state.B, state.C], "tri", shapes);
  const cevians = [0, 1, 2].map(() => board.segment(state.A, state.B, "cevian", shapes));
  const tangentLines = [0, 1].map(() => board.segment(state.A, state.B, "hint-line", extras));

  const contactDots = [0, 1, 2].map(() => board.point(state.A, "contact-dot", 4.4, marks));
  const otherDots = [0, 1, 2, 3, 4, 5].map(() => board.point(state.A, "other-dot", 3.6, marks));
  const nagelDot = board.point(state.A, "nagel-dot", 6, marks);

  /* Two strokes on AF/AT, three on BF/BU, as in the applet's LineID.Mark. */
  const ticks = [];
  for (let count = 2; count <= 3; count++) {
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < count; i++) ticks.push(board.segment(state.A, state.B, "hint-tick", marks));
    }
  }

  const label = (text, dx, dy, cls) =>
    board.label(state.A, text, cls || "glabel", dx, dy, marks);
  const labels = {
    A: label("A", -18, 23), B: label("B", 9, 23), C: label("C", -6, -14),
    D: label("D", 8, 18, "glabel small contact-label"),
    E: label("E", -18, -8, "glabel small contact-label"),
    F: label("F", 8, 18, "glabel small contact-label"),
    P: label("P", 8, -8, "glabel small other-label"),
    Q: label("Q", -18, -8, "glabel small other-label"),
    R: label("R", 8, 18, "glabel small other-label"),
    S: label("S", -18, 18, "glabel small other-label"),
    T: label("T", 8, -8, "glabel small other-label"),
    U: label("U", -18, 18, "glabel small other-label"),
    M: label("M", 9, -9, "glabel nagel-label"),
  };

  const diagramObjects = [
    triangle, ...sideLines, ...excircles, ...cevians, ...contactDots,
    ...otherDots, nagelDot,
  ];

  /** Place `count` short strokes across the midpoint of segment p-q. */
  function setTicks(p, q, count, from) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length, uy = dy / length;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * 6;
      const cx = mx + ux * offset, cy = my + uy * offset;
      ticks[from + i].set(
        { x: cx - uy * 5, y: cy + ux * 5 },
        { x: cx + uy * 5, y: cy - ux * 5 },
      );
    }
  }

  /* ---------------------------------------- render -------------------------------- */

  function render() {
    const m = Core.compute(state);
    const q = Core.claims(state);

    // Dragging moves a handle itself; Reset changes the state, so also bring
    // the handle nodes back into step with the saved position.
    ["A", "B", "C"].forEach((name, i) => handles[i].set(state[name]));

    // A flat triangle has no usable excircles. Hide the diagram before setting
    // any SVG attribute from a NaN, then explain what to do.
    if (!m.valid) {
      for (const obj of [...diagramObjects, ...tangentLines, ...ticks]) obj.show(false);
      for (const key of Object.keys(labels)) {
        labels[key].show(["A", "B", "C"].includes(key));
      }
      say("Pull the corners into a proper triangle: the excircles need room.", null);
      checked = false;
      syncButtons();
      if (window.Track) window.Track.state(state);
      return;
    }

    triangle.set([m.A, m.B, m.C]);
    sideLines[0].set(m.A, m.B);
    sideLines[1].set(m.A, m.C);
    sideLines[2].set(m.B, m.C);
    m.excircles.forEach((cir, i) => excircles[i].set(cir.center, cir.radius));
    const cevianPairs = [[m.A, m.D], [m.B, m.E], [m.C, m.F]];
    for (let i = 0; i < 3; i++) cevians[i].set(cevianPairs[i][0], cevianPairs[i][1]);

    [m.D, m.E, m.F].forEach((p, i) => contactDots[i].set(p));
    [m.P, m.Q, m.R, m.S, m.T, m.U].forEach((p, i) => otherDots[i].set(p));
    nagelDot.set(m.M);

    // Hint: two strokes on AF and AT, three on BF and BU, then the line TU.
    let at = 0;
    for (const [count, pairs] of [
      [2, [[m.A, m.F], [m.A, m.T]]],
      [3, [[m.B, m.F], [m.B, m.U]]],
    ]) {
      for (const [p, r] of pairs) {
        setTicks(p, r, count, at);
        at += count;
      }
    }
    tangentLines[0].set(m.C, m.U);
    tangentLines[1].set(m.C, m.T);

    for (const key of Object.keys(labels)) labels[key].set(m[key]);
    for (const obj of diagramObjects) obj.show(true);
    for (const obj of tangentLines) obj.show(state.showHint);
    for (const obj of ticks) obj.show(state.showHint);
    for (const key of Object.keys(labels)) labels[key].show(state.showNames);

    syncButtons();
    if (checked && q && q.all) {
      say("AD, BE and CF meet at M — the Nagel point of ABC.", "done");
    } else {
      say("Drag A, B or C. The three lines keep meeting at the Nagel point.", null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function syncButtons() {
    for (const [btn, key, onText, offText, labelText] of [
      [namesBtn, "showNames", "Hide names", "Show names", "the point names"],
      [hintBtn, "showHint", "Hide hint", "Show hint", "the equal-tangent marks and the line TU"],
    ]) {
      const on = Boolean(state[key]);
      btn.textContent = on ? onText : offText;
      btn.setAttribute("aria-pressed", String(on));
      btn.setAttribute("aria-label", `${on ? "Hide" : "Show"} ${labelText}`);
    }
  }

  /* --------------------------------- input ------------------------------------- */

  const handles = ["A", "B", "C"].map((name) => board.handle(name, state[name], {
    r: 11, step: 4, shift: 16, layer: handlesLayer, clamp: inside,
    label: `Corner ${name}. Drag, or focus and use the arrow keys to move it.`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => {
      state = Core.withPoint(state, name, p);
      checked = false;
      render();
    },
  }));

  function reset() {
    state = Core.reset(state);
    checked = false;
    render();
    handles[0].node.focus();
  }

  function toggle(action) {
    state = Core.withOption(state, action, !state[
      { names: "showNames", hint: "showHint" }[action]]);
    checked = false;
    render();
  }

  newBtn.addEventListener("click", reset);
  namesBtn.addEventListener("click", () => toggle("names"));
  hintBtn.addEventListener("click", () => toggle("hint"));
  checkBtn.addEventListener("click", () => {
    checked = true;
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLButtonElement || e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    if (key === "r") reset();
    else if (key === "n") toggle("names");
    else if (key === "h") toggle("hint");
    else if (key === "c") { checked = true; render(); }
  });

  board.onTheme(render);
  render();
})();
