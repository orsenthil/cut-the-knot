"use strict";

/*
 * The page for Ortho System In Rect: drawing and input only. The geometry and
 * the claims live in ortho-system-in-rect-core.js.
 *
 * The SVG holds the rectangle ABCD, its circumcircle, a movable point P on
 * that circle and the four feet X, Y, Z, W of perpendiculars from P to the
 * side lines. Five focusable handles let a mouse, finger or keyboard move A,
 * B, C, D and P; the core keeps the corners on the circle and the rectangle
 * axis-aligned, exactly as the applet did. The four buttons repeat its Show
 * names / statement / premise / hint checkboxes.
 */

(function () {
  const Core = OrthoSystemInRectCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const statementBtn = document.getElementById("statementBtn");
  const premiseBtn = document.getElementById("premiseBtn");
  const hintBtn = document.getElementById("hintBtn");
  const checkBtn = document.getElementById("checkBtn");

  const view = board.viewBox;
  const inset = 8;
  const deg = (rad) => Number.isFinite(rad) ? (rad * 180 / Math.PI).toFixed(1) : "—";

  let state = Core.start({ width: view.width, height: view.height });
  // The page's second applet uses ShowNames=1; the applet also turns its hint
  // on from that same parameter, which is why both start checked here.
  let showNames = true;
  let showStatement = false;
  let showPremise = false;
  let showHint = true;
  let checked = false;

  const back = board.layer("back");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  /* Every element is made once; a redraw only changes its geometry. */
  const circle = board.circle(state.circle, state.circle.r, "circumcircle", back);
  const rect = board.polygon([state.A, state.B, state.C, state.D], "rect-side", shapes);
  const drops = [
    board.segment(state.P, state.A, "drop-line", shapes),
    board.segment(state.P, state.B, "drop-line", shapes),
    board.segment(state.P, state.C, "drop-line", shapes),
    board.segment(state.P, state.D, "drop-line", shapes),
  ];
  const xz = board.segment(state.A, state.B, "cross-line cross-xz", shapes);
  const yw = board.segment(state.A, state.B, "cross-line cross-yw", shapes);
  const xy = board.segment(state.A, state.B, "ortho-line line-xy", shapes);
  const zw = board.segment(state.A, state.B, "ortho-line line-zw", shapes);
  const hintTriangle = [
    board.segment(state.P, state.D, "hint-line", back),
    board.segment(state.D, state.B, "hint-line", back),
    board.segment(state.B, state.P, "hint-line", back),
  ];
  const hintAngle1 = board.segment(state.A, state.B, "hint-line", back);
  const hintAngle2 = board.segment(state.C, state.D, "hint-line", back);

  const footDots = [state.A, state.B, state.C, state.D].map((p) => board.point(p, "foot-dot", 4, marks));
  const kDot = board.point(state.A, "k-dot", 4, marks);

  const footMarks = [
    board.rightAngle(state.A, state.P, state.A, 9, "right-mark", marks),
    board.rightAngle(state.A, state.P, state.B, 9, "right-mark", marks),
    board.rightAngle(state.B, state.P, state.B, 9, "right-mark", marks),
    board.rightAngle(state.B, state.P, state.C, 9, "right-mark", marks),
    board.rightAngle(state.C, state.P, state.C, 9, "right-mark", marks),
    board.rightAngle(state.C, state.P, state.D, 9, "right-mark", marks),
    board.rightAngle(state.D, state.P, state.D, 9, "right-mark", marks),
    board.rightAngle(state.D, state.P, state.A, 9, "right-mark", marks),
  ];
  const kMark1 = board.rightAngle(state.A, state.A, state.B, 11, "right-mark k-mark", marks);
  const kMark2 = board.rightAngle(state.A, state.A, state.B, 15, "right-mark k-mark", marks);

  const labelDefs = [
    ["A", -18, -8], ["B", -18, 19], ["C", 10, 19], ["D", 10, -8],
    ["P", 10, -8], ["X", -20, -8], ["Y", 10, -8], ["Z", 10, -8],
    ["W", -20, 14], ["K", 10, -10],
  ];
  const labels = labelDefs.map(([text, dx, dy]) => board.label(state.A, text, "glabel", dx, dy, labelsLayer));

  /**
   * The line under the picture. There is no win or loss in an illustration;
   * "done" marks the one moment a player has checked the claim they were
   * invited to test.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.construct(state);
    const cl = Core.claims(state);
    const { A, B, C, D, P } = state;
    const places = { A, B, C, D, P, X: g.X, Y: g.Y, Z: g.Z, W: g.W, K: g.K };

    circle.set(state.circle, state.circle.r);
    rect.set([A, B, C, D]);

    const showConstruction = g.valid;
    for (const [i, foot] of [g.X, g.Y, g.Z, g.W].entries()) {
      drops[i].show(showConstruction);
      if (showConstruction) drops[i].set(P, foot);
      footDots[i].show(showConstruction);
      if (showConstruction) footDots[i].set(foot);
    }
    xz.show(showConstruction);
    yw.show(showConstruction);
    xy.show(showConstruction);
    zw.show(showConstruction);
    if (showConstruction) {
      xz.set(g.X, g.Z);
      yw.set(g.Y, g.W);
      xy.set(g.X, g.Y);
      zw.set(g.Z, g.W);
    }

    const showK = showConstruction && g.concurrent;
    kDot.show(showK);
    if (showK) kDot.set(g.K);
    kMark1.show(showStatement && showK);
    kMark2.show(showStatement && showK);
    if (showStatement && showK) {
      kMark1.set(g.K, g.X, g.Z, 11);
      kMark2.set(g.K, g.Z, g.X, 15);
    }
    const f = [g.X, g.Y, g.Z, g.W];
    const pairs = [
      [P, A, P, B], [P, B, P, C], [P, C, P, D], [P, D, P, A],
      [P, A, P, B], [P, B, P, C], [P, C, P, D], [P, D, P, A],
    ];
    for (let i = 0; i < footMarks.length; i++) {
      footMarks[i].show(showPremise && showConstruction);
      if (showPremise && showConstruction) {
        footMarks[i].set(f[Math.floor(i / 2)], pairs[i][0], pairs[i][1], 9);
      }
    }

    for (const h of hintTriangle) h.show(showHint);
    if (showHint) {
      hintTriangle[0].set(P, D);
      hintTriangle[1].set(D, B);
      hintTriangle[2].set(B, P);
    }
    hintAngle1.show(showHint && showConstruction);
    if (showHint && showConstruction) hintAngle1.set(g.W, g.Z);
    hintAngle2.show(showHint && showConstruction);
    if (showHint && showConstruction) hintAngle2.set(g.Y, g.X);

    for (let i = 0; i < labels.length; i++) {
      const name = ["A", "B", "C", "D", "P", "X", "Y", "Z", "W", "K"][i];
      labels[i].show(showNames && (i < 9 || showK));
      if (places[name] && Number.isFinite(places[name].x)) labels[i].set(places[name]);
    }
    for (const name of ["A", "B", "C", "D", "P"]) handles[name].set(state[name]);

    if (!showConstruction) {
      say("The projections are too close together. Drag P away from a corner, or make the rectangle bigger.", null);
    } else if (checked && cl.orthocentric) {
      say(`Checked: XZ ⟂ YW, XY ⟂ ZW and XW ⟂ YZ. Angle BPD = ${deg(cl.angleBPD)}° and BPX + DWZ = ${deg(cl.angleBPXplusDWZ)}°.`, "done");
    } else {
      say(`P is on the circle. XZ is perpendicular to YW, and XY to ZW; angle BPD = ${deg(cl.angleBPD)}°, BPX + DWZ = ${deg(cl.angleBPXplusDWZ)}°. Drag a point or press Check the claim.`, null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const clampInside = (p) => ({
    x: Geom.clamp(p.x, view.x + inset, view.x + view.width - inset),
    y: Geom.clamp(p.y, view.y + inset, view.y + view.height - inset),
  });
  const describe = (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`;
  const handleLabel = (name, where) =>
    `${name} (${where}). Drag, or focus and use the arrow keys to move it.`;

  const options = (name, label) => ({
    r: 9, step: 4, shift: 16, layer: handlesLayer, label, describe,
    clamp: clampInside,
    onMove: (p) => {
      state = Core.withPoint(state, name, p);
      checked = false;
      render();
    },
  });

  const handles = {
    A: board.handle("A", state.A, options("A", handleLabel("A", "top-left corner on the circle"))),
    B: board.handle("B", state.B, options("B", handleLabel("B", "bottom-left corner on the circle"))),
    C: board.handle("C", state.C, options("C", handleLabel("C", "bottom-right corner on the circle"))),
    D: board.handle("D", state.D, options("D", handleLabel("D", "top-right corner on the circle"))),
    P: board.handle("P", state.P, options("P", handleLabel("P", "point moving on the circumcircle"))),
  };

  function reset() {
    state = Core.start({ width: view.width, height: view.height });
    checked = false;
    showNames = true;
    showStatement = false;
    showPremise = false;
    showHint = true;
    syncToggles();
    render();
    handles.A.node.focus();
  }

  function check() {
    const cl = Core.claims(state);
    checked = cl.valid && cl.orthocentric &&
      Math.abs(cl.angleBPD - Math.PI / 2) < 1e-6 &&
      Math.abs(cl.angleBPXplusDWZ - Math.PI / 2) < 1e-6;
    render();
  }

  function toggle(btn, get, set, onText, offText) {
    const on = !get();
    set(on);
    btn.setAttribute("aria-pressed", String(on));
    btn.textContent = on ? offText : onText;
    render();
  }

  function syncToggles() {
    const pairs = [
      [namesBtn, showNames, "Show names", "Hide names"],
      [statementBtn, showStatement, "Show statement", "Hide statement"],
      [premiseBtn, showPremise, "Show premise", "Hide premise"],
      [hintBtn, showHint, "Show hint", "Hide hint"],
    ];
    for (const [btn, on, onText, offText] of pairs) {
      btn.setAttribute("aria-pressed", String(on));
      btn.textContent = on ? offText : onText;
    }
  }

  newBtn.addEventListener("click", reset);
  checkBtn.addEventListener("click", check);
  namesBtn.addEventListener("click", () => toggle(namesBtn, () => showNames, (v) => { showNames = v; },
    "Show names", "Hide names"));
  statementBtn.addEventListener("click", () => toggle(statementBtn, () => showStatement, (v) => { showStatement = v; },
    "Show statement", "Hide statement"));
  premiseBtn.addEventListener("click", () => toggle(premiseBtn, () => showPremise, (v) => { showPremise = v; },
    "Show premise", "Hide premise"));
  hintBtn.addEventListener("click", () => toggle(hintBtn, () => showHint, (v) => { showHint = v; },
    "Show hint", "Hide hint"));
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    if (key === "r") reset();
    if (key === "c") check();
    if (key === "n") namesBtn.click();
    if (key === "s") statementBtn.click();
    if (key === "p") premiseBtn.click();
    if (key === "h") hintBtn.click();
  });

  board.onTheme(render);
  syncToggles();
  render();
})();
