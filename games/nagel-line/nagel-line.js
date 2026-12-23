"use strict";

/*
 * The page for Nagel Line: drawing and input only. All the geometry lives in
 * nagel-line-core.js. The SVG shows ABC with three draggable corners, the line
 * through I, G, S and M, and the eight switches of the original panel: the ABC
 * incircle, medians, Nagel construction and Spieker circle, and the same three
 * constructions plus the centroid on the medial triangle DEF. The four dots
 * and the line I-M are always present, as they are in the applet's Draw().
 */

(function () {
  const Core = NagelLineCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const buttons = {
    reset: document.getElementById("newBtn"),
    incircle: document.getElementById("incircleBtn"),
    centroid: document.getElementById("centroidBtn"),
    nagel: document.getElementById("nagelBtn"),
    spieker: document.getElementById("spiekerBtn"),
    incircleM: document.getElementById("incircleMBtn"),
    centroidM: document.getElementById("centroidMBtn"),
    nagelM: document.getElementById("nagelMBtn"),
    names: document.getElementById("namesBtn"),
    check: document.getElementById("checkBtn"),
  };

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 12, view.x + view.width - 12),
    y: Geom.clamp(p.y, view.y + 12, view.y + view.height - 12),
  });

  let state = Core.start({});
  let checked = false;

  /**
   * Shows the line under the diagram. "done" is used only when the claim has
   * been checked: this is a demonstration, so there is no win or loss. The
   * shared record reads these classes from #status.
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
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  // The applet's optional extended sides and excircles, for ABC and for DEF.
  const sideLines = [0, 1, 2].map(() => board.line(state.A, state.B, "ex-line", extras));
  const excircles = [0, 1, 2].map(() => board.circle(state.A, 1, "excircle", extras));
  const medialLines = [0, 1, 2].map(() => board.line(state.A, state.B, "medial-side", shapes));
  const medialExLines = [0, 1, 2].map(() => board.line(state.A, state.B, "ex-line", extras));
  const medialExcircles = [0, 1, 2].map(() => board.circle(state.A, 1, "excircle", extras));

  const outer = board.polygon([state.A, state.B, state.C], "tri", shapes);
  const medialTri = board.polygon([state.A, state.B, state.C], "medial", shapes);
  const nagelLine = board.segment(state.I || state.A, state.B, "nagel-line", shapes);
  const incircle = board.circle(state.A, 1, "incircle", shapes);
  const spiekerCircle = board.circle(state.A, 1, "spieker-circle", shapes);

  const cevians = [0, 1, 2].map(() => board.segment(state.A, state.B, "cevian", shapes));
  const medians = [0, 1, 2].map(() => board.segment(state.A, state.B, "median", shapes));
  const medialCevians = [0, 1, 2].map(() => board.segment(state.A, state.B, "medial-cevian", shapes));
  const medialMedians = [0, 1, 2].map(() => board.segment(state.A, state.B, "medial-median", shapes));

  const contactDots = [0, 1, 2].map(() => board.point(state.A, "contact-dot", 4.2, marks));
  const medialContactDots = [0, 1, 2].map(() => board.point(state.A, "medial-contact-dot", 3.8, marks));
  const iDot = board.point(state.A, "incenter-dot", 6, marks);
  const gDot = board.point(state.A, "centroid-dot", 6, marks);
  const sDot = board.point(state.A, "spieker-dot", 6, marks);
  const mDot = board.point(state.A, "nagel-dot", 7, marks);

  const label = (text, dx, dy, cls) => board.label(state.A, text, cls || "glabel", dx, dy, labelsLayer);
  const labels = {
    A: label("A", -18, 22), B: label("B", 9, 22), C: label("C", -5, -13),
    D: label("D", 8, -7, "glabel small mid-label"),
    E: label("E", -18, -7, "glabel small mid-label"),
    F: label("F", 8, 18, "glabel small mid-label"),
    P: label("P", 8, 18, "glabel small contact-label"),
    Q: label("Q", 8, -8, "glabel small contact-label"),
    R: label("R", -18, -8, "glabel small contact-label"),
    M: label("M", 9, -8, "glabel nagel-label"),
    S: label("S", 9, -8, "glabel spieker-label"),
    I: label("I", 9, 18, "glabel incenter-label"),
    G: label("G", -18, 18, "glabel centroid-label"),
  };

  const diagramObjects = [
    outer, medialTri, nagelLine, incircle, spiekerCircle,
    ...medialLines, ...cevians, ...medians, ...medialCevians, ...medialMedians,
    ...contactDots, ...medialContactDots, iDot, gDot, sDot, mDot,
  ];
  const extraObjects = [...sideLines, ...excircles, ...medialExLines, ...medialExcircles];

  /* ---------------------------------------- render -------------------------------- */

  function render() {
    const m = Core.compute(state);
    const q = Core.claims(state);

    // Dragging moves a handle itself; Reset changes the state, so bring the
    // handle nodes back into step with the saved position.
    ["A", "B", "C"].forEach((name, i) => handles[i].set(state[name]));

    if (!m.valid) {
      for (const obj of [...diagramObjects, ...extraObjects]) obj.show(false);
      for (const key of Object.keys(labels)) labels[key].show(state.showNames && ["A", "B", "C"].includes(key));
      say("Pull the corners into a proper triangle: the circles need room.", null);
      checked = false;
      syncButtons();
      if (window.Track) window.Track.state(state);
      return;
    }

    outer.set([m.A, m.B, m.C]);
    medialTri.set([m.D, m.E, m.F]);
    nagelLine.set(m.I, m.M);
    incircle.set(m.CircleI.center, m.CircleI.radius);
    spiekerCircle.set(m.CircleS.center, m.CircleS.radius);

    const abcSides = [[m.A, m.B], [m.B, m.C], [m.C, m.A]];
    const defSides = [[m.D, m.E], [m.E, m.F], [m.F, m.D]];
    for (let i = 0; i < 3; i++) {
      sideLines[i].set(abcSides[i][0], abcSides[i][1]);
      medialLines[i].set(defSides[i][0], defSides[i][1]);
      medialExLines[i].set(defSides[i][0], defSides[i][1]);
      cevians[i].set(abcSides[i][0], [m.P, m.Q, m.R][i]);
      medians[i].set(abcSides[i][0], [m.D, m.E, m.F][i]);
      medialCevians[i].set(defSides[i][0], [m.Pm, m.Qm, m.Rm][i]);
      medialMedians[i].set(defSides[i][0], [
        Core.mid(m.E, m.F), Core.mid(m.D, m.F), Core.mid(m.D, m.E),
      ][i]);
      contactDots[i].set([m.P, m.Q, m.R][i]);
      medialContactDots[i].set([m.Pm, m.Qm, m.Rm][i]);
      excircles[i].set([m.ExCircleA, m.ExCircleB, m.ExCircleC][i].center,
        [m.ExCircleA, m.ExCircleB, m.ExCircleC][i].radius);
      medialExcircles[i].set([m.ExCircleD, m.ExCircleE, m.ExCircleF][i].center,
        [m.ExCircleD, m.ExCircleE, m.ExCircleF][i].radius);
    }
    iDot.set(m.I);
    gDot.set(m.G);
    sDot.set(m.S);
    mDot.set(m.M);

    const points = { ...m, Pm: m.Pm, Qm: m.Qm, Rm: m.Rm };
    for (const key of Object.keys(labels)) labels[key].set(points[key]);

    for (const obj of diagramObjects) obj.show(true);
    for (const obj of extraObjects) obj.show(false);
    for (const obj of sideLines) obj.show(state.showNagel);
    for (const obj of excircles) obj.show(state.showNagel);
    for (const obj of cevians) obj.show(state.showNagel);
    for (const obj of contactDots) obj.show(state.showNagel);
    incircle.show(state.showIncircle);
    for (const obj of medians) obj.show(state.showBary);
    spiekerCircle.show(state.showSpieker || state.showIncircleM);
    for (const obj of medialLines) obj.show(state.showIncircleM || state.showBaryM);
    for (const obj of medialMedians) obj.show(state.showBaryM);
    for (const obj of medialExLines) obj.show(state.showNagelM);
    for (const obj of medialExcircles) obj.show(state.showNagelM);
    for (const obj of medialCevians) obj.show(state.showNagelM);
    for (const obj of medialContactDots) obj.show(state.showNagelM);

    const medialNames = ["D", "E", "F"];
    for (const key of Object.keys(labels)) {
      let show = state.showNames && ["A", "B", "C"].includes(key);
      if (medialNames.includes(key)) {
        show = state.showNames && (state.showIncircleM || state.showBaryM || state.showNagelM);
      } else if (["P", "Q", "R", "M"].includes(key)) show = state.showNames && state.showNagel;
      else if (key === "S") show = state.showNames && (state.showSpieker || state.showIncircleM);
      else if (key === "I") show = state.showNames && state.showIncircle;
      else if (key === "G") show = state.showNames && (state.showBary || state.showBaryM);
      labels[key].show(show);
    }

    syncButtons();
    if (checked && q && q.all) {
      say("I, G, S and M line up here: IS = SM, IG = 2 GS and MG = 2 IG.", "done");
    } else {
      say("Drag A, B or C. The four coloured dots stay on one line.", null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const switchInfo = {
    incircle: ["showIncircle", "Hide incircle", "Show incircle", "the incircle of ABC"],
    centroid: ["showBary", "Hide centroid", "Show centroid", "the medians of ABC"],
    nagel: ["showNagel", "Hide Nagel point", "Show Nagel point", "the excircles and Nagel point of ABC"],
    spieker: ["showSpieker", "Hide Spieker center", "Show Spieker center", "the Spieker circle"],
    incircleM: ["showIncircleM", "Hide incircle in DEF", "Show incircle in DEF", "the incircle of DEF"],
    centroidM: ["showBaryM", "Hide centroid in DEF", "Show centroid in DEF", "the medians of DEF"],
    nagelM: ["showNagelM", "Hide Nagel point in DEF", "Show Nagel point in DEF", "the Nagel construction of DEF"],
    names: ["showNames", "Hide names", "Show names", "the point names"],
  };

  function syncButtons() {
    for (const [action, [key, onText, offText, what]] of Object.entries(switchInfo)) {
      const btn = buttons[action];
      const on = Boolean(state[key]);
      btn.setAttribute("aria-pressed", String(on));
      btn.textContent = on ? onText : offText;
      btn.setAttribute("aria-label", `${on ? "Hide" : "Show"} ${what}`);
    }
  }

  /* --------------------------------- input ------------------------------------- */

  const handles = ["A", "B", "C"].map((name) => board.handle(name, state[name], {
    r: 11, step: 4, shift: 16, layer: handlesLayer, clamp: inside,
    label: `Corner ${name}. Drag, or focus and use the arrow keys to move it`,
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
    const key = switchInfo[action][0];
    state = Core.withOption(state, action, !state[key]);
    checked = false;
    render();
  }

  function checkClaim() {
    checked = true;
    render();
  }

  buttons.reset.addEventListener("click", reset);
  buttons.check.addEventListener("click", checkClaim);
  for (const action of Object.keys(switchInfo)) {
    buttons[action].addEventListener("click", () => toggle(action));
  }
  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLButtonElement || e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    if (key === "r") reset();
    else if (key === "i") toggle("incircle");
    else if (key === "b") toggle("centroid");
    else if (key === "n") toggle("nagel");
    else if (key === "s") toggle("spieker");
    else if (key === "d") toggle("incircleM");
    else if (key === "m") toggle("centroidM");
    else if (key === "e") toggle("nagelM");
    else if (key === "k") checkClaim();
  });

  board.onTheme(render);
  render();
})();
