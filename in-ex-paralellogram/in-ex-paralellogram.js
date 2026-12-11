"use strict";

/*
 * The page for In Ex Paralellogram: drawing and input only; the geometry is
 * in in-ex-paralellogram-core.js. An SVG holds a draggable triangle ABC and
 * the four centres the applet marks: the incenter I, the orthocenter H, the
 * Nagel point N and the Bevan point V, joined as H-I-V-N. Seven buttons
 * switch the applet's five checkbox layers (names, claim, premises, hint,
 * extra), reset the triangle, or check the parallelogram claim.
 */

(function () {
  const Core = InExParalellogramCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const claimBtn = document.getElementById("claimBtn");
  const premisesBtn = document.getElementById("premisesBtn");
  const hintBtn = document.getElementById("hintBtn");
  const extraBtn = document.getElementById("extraBtn");
  const checkBtn = document.getElementById("checkBtn");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 16, view.x + view.width - 16),
    y: Geom.clamp(p.y, view.y + 16, view.y + view.height - 16),
  });
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(1) : "—");

  /* Labels are placed clear of each other: a rough text width is enough. */
  const LABEL_HEIGHT = 16;
  const labelWidth = (text) => Math.max(10, text.length * 9 + 2);
  const boxAt = (p, text) => ({
    x: p.x - labelWidth(text) / 2, y: p.y - LABEL_HEIGHT / 2,
    w: labelWidth(text), h: LABEL_HEIGHT,
  });
  const collides = (box, boxes) =>
    boxes.some((b) => box.x < b.x + b.w && b.x < box.x + box.w && box.y < b.y + b.h && b.y < box.y + box.h);
  /** A spot for a label near `point`: first try away from the triangle's centre. */
  function freeSpot(point, text, centre, placed) {
    const base = Math.atan2(point.y - centre.y, point.x - centre.x);
    const turns = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, (3 * Math.PI) / 4, (-3 * Math.PI) / 4, Math.PI];
    const w = labelWidth(text);
    for (const radius of [18, 26, 34]) {
      for (const turn of turns) {
        const angle = base + turn;
        const p = {
          x: Geom.clamp(point.x + radius * Math.cos(angle), 6 + w / 2, view.x + view.width - 6 - w / 2),
          y: Geom.clamp(point.y + radius * Math.sin(angle), 14, view.y + view.height - 10),
        };
        const box = boxAt(p, text);
        if (!collides(box, placed)) {
          placed.push(box);
          return p;
        }
      }
    }
    placed.push(boxAt(point, text));
    return { x: point.x, y: point.y };
  }

  let state = Core.start();
  let checked = false;
  let showNames = true;
  let showClaim = false;
  let showPremises = false;
  let showHint = false;
  let showExtra = false;

  /* Painted back to front: fills and circles, dashed guides, dots, labels. */
  const shapes = board.layer("shapes");
  const guides = board.layer("guides");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const triangle = board.polygon([state.A, state.B, state.C], "tri", shapes);
  const incircle = board.circle(state.A, 1, "incircle", shapes);
  const excircles = [
    board.circle(state.A, 1, "excircle", shapes),
    board.circle(state.A, 1, "excircle", shapes),
    board.circle(state.A, 1, "excircle", shapes),
  ];
  const paraLines = [
    board.segment(state.A, state.B, "para", shapes),
    board.segment(state.A, state.B, "para", shapes),
    board.segment(state.A, state.B, "para", shapes),
    board.segment(state.A, state.B, "para", shapes),
  ];
  const nagelLines = [
    board.line(state.A, state.B, "nagel", guides),
    board.line(state.A, state.B, "nagel", guides),
    board.line(state.A, state.B, "nagel", guides),
  ];
  const bevanLines = [
    board.line(state.A, state.B, "bevan", guides),
    board.line(state.A, state.B, "bevan", guides),
    board.line(state.A, state.B, "bevan", guides),
  ];
  const altitudes = [
    board.line(state.A, state.B, "altitude", guides),
    board.line(state.A, state.B, "altitude", guides),
    board.line(state.A, state.B, "altitude", guides),
  ];
  const extraLines = [
    board.line(state.A, state.B, "extra-line", guides),
    board.line(state.A, state.B, "extra-line", guides),
    board.line(state.A, state.B, "extra-line", guides),
    board.line(state.A, state.B, "extra-line", guides),
  ];

  const I = board.point(state.A, "in-dot", 5, marks);
  const exDots = [0, 1, 2].map(() => board.point(state.A, "ex-dot", 4.5, marks));
  const keyDots = [0, 1, 2].map(() => board.point(state.A, "key-dot", 5.5, marks));
  const otherDots = [0, 1, 2, 3, 4].map(() => board.point(state.A, "extra-dot", 4, marks));

  const vertexLabels = [
    board.label(state.A, "A", "glabel", 0, 0, labelsLayer),
    board.label(state.B, "B", "glabel", 0, 0, labelsLayer),
    board.label(state.C, "C", "glabel", 0, 0, labelsLayer),
  ];
  const inLabel = board.label(state.A, "I", "glabel in-label", 0, 0, labelsLayer);
  const exLabels = [0, 1, 2].map(() => board.label(state.A, "Ia", "glabel ex-label", 0, 0, labelsLayer));
  const keyLabels = [0, 1, 2].map(() => board.label(state.A, "H", "glabel key-label", 0, 0, labelsLayer));
  const otherLabels = [0, 1, 2, 3, 4].map(() => board.label(state.A, "O", "glabel extra-label", 0, 0, labelsLayer));

  /**
   * Shows a line under the picture. "done" marks an explored illustration;
   * the shared record reads that class, so no win or loss is ever reported.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = Core.measurements(state);
    const live = !m.degenerate && Boolean(m.I && m.ex && m.H && m.N && m.V && m.O);

    triangle.set([state.A, state.B, state.C]);
    triangle.node.setAttribute("class", m.degenerate ? "tri dim" : "tri");
    for (const label of vertexLabels) label.show(showNames);

    incircle.show(live && showPremises);
    for (const circle of excircles) circle.show(live && showPremises);
    for (const line of nagelLines) line.show(live && showPremises);
    for (const line of bevanLines) line.show(live && showPremises);
    for (const line of altitudes) line.show(live && showPremises);
    for (const line of extraLines) line.show(live && showExtra);
    for (const line of paraLines) {
      line.show(live);
      line.node.setAttribute("class", showClaim ? "para claimed" : "para");
    }

    I.show(live);
    for (const dot of exDots) dot.show(live && showPremises);
    for (const dot of keyDots) dot.show(live);
    // O under hint or extra, then G, F, S, U under extra only.
    otherDots[0].show(live && (showHint || showExtra));
    for (let i = 1; i < otherDots.length; i++) otherDots[i].show(live && showExtra);

    inLabel.show(live && showNames);
    for (const label of exLabels) label.show(live && showNames && showPremises);
    for (const label of keyLabels) label.show(live && showNames);
    otherLabels[0].show(live && showNames && (showHint || showExtra));
    for (let i = 1; i < otherLabels.length; i++) otherLabels[i].show(live && showNames && showExtra);

    if (live) {
      const centre = Core.barycenter(state.A, state.B, state.C);
      incircle.set(m.circles.in.center, m.circles.in.radius);
      const exKeys = ["Ia", "Ib", "Ic"];
      const exCircles = [m.circles.a, m.circles.b, m.circles.c];
      for (let i = 0; i < 3; i++) {
        excircles[i].set(exCircles[i].center, exCircles[i].radius);
        exDots[i].set(m.ex[exKeys[i]]);
      }
      I.set(m.I);
      const keys = [[m.H, "H"], [m.N, "N"], [m.V, "V"]];
      for (let i = 0; i < 3; i++) keyDots[i].set(keys[i][0]);
      const extras = [
        [m.O, "O"],
        [m.G, "G"],
        [m.U, "U"],
        [m.S, "S"],
        [m.F, "F"],
      ];
      for (let i = 0; i < extras.length; i++) otherDots[i].set(extras[i][0]);

      if (showNames) {
        // Vertex names sit just outside their handles; then each centre's name
        // takes the first free spot around its dot, so none of them overlap.
        const placed = [state.A, state.B, state.C].map((p) => ({ x: p.x - 15, y: p.y - 15, w: 30, h: 30 }));
        const vertexSpots = [
          { x: state.A.x - 20, y: state.A.y + 26 },
          { x: state.B.x + 20, y: state.B.y + 26 },
          { x: state.C.x, y: state.C.y - 24 },
        ];
        for (let i = 0; i < 3; i++) {
          vertexLabels[i].set(vertexSpots[i]);
          placed.push(boxAt(vertexSpots[i], vertexLabels[i].node.textContent));
        }
        const put = (label, point, text) => {
          label.node.textContent = text;
          label.set(freeSpot(point, text, centre, placed));
        };
        put(inLabel, m.I, "I");
        for (let i = 0; i < 3; i++) put(keyLabels[i], keys[i][0], keys[i][1]);
        if (showHint || showExtra) put(otherLabels[0], m.O, "O");
        if (showExtra) {
          for (let i = 1; i < extras.length; i++) put(otherLabels[i], extras[i][0], extras[i][1]);
        }
        if (showPremises) {
          for (let i = 0; i < 3; i++) put(exLabels[i], m.ex[exKeys[i]], "I" + ["a", "b", "c"][i]);
        }
      }

      const pairs = [[m.H, m.I], [m.I, m.V], [m.V, m.N], [m.N, m.H]];
      for (let i = 0; i < 4; i++) paraLines[i].set(pairs[i][0], pairs[i][1]);

      const touch = [m.touch.Aq, m.touch.Bq, m.touch.Cq];
      const corners = [state.A, state.B, state.C];
      const exPoints = [m.ex.Ia, m.ex.Ib, m.ex.Ic];
      for (let i = 0; i < 3; i++) {
        nagelLines[i].set(corners[i], touch[i]);
        bevanLines[i].set(exPoints[i], touch[i]);
        altitudes[i].set(corners[i], [m.Ha, m.Hb, m.Hc][i]);
      }
      extraLines[0].set(m.O, m.H);
      extraLines[1].set(m.I, m.N);
      extraLines[2].set(m.O, m.U);
      extraLines[3].set(m.I, m.U);
    }

    if (!live) {
      say("Move the corners apart to make a triangle.", null);
    } else if (checked) {
      say(
        `Done: HI = NV = ${fmt(Core.distance(m.H, m.I))} and IV = HN = ${fmt(Core.distance(m.I, m.V))}, ` +
        "so H-I-V-N is a parallelogram.",
        "done",
      );
    } else {
      say(
        `HI = ${fmt(Core.distance(m.H, m.I))}, NV = ${fmt(Core.distance(m.N, m.V))}, ` +
        `IV = ${fmt(Core.distance(m.I, m.V))}, HN = ${fmt(Core.distance(m.H, m.N))}. Press Check claim.`,
        null,
      );
    }
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function moveVertex(name, p) {
    state = Core.withPoint(state, name, inside(p));
    checked = false;
    render();
  }

  const handleOpts = (name) => ({
    r: 14, step: 3, shift: 12, layer: handlesLayer, clamp: inside,
    label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move it`,
    describe: (p) => `It is at ${Math.round(p.x)}, ${Math.round(p.y)}.`,
  });
  const hA = board.handle("A", state.A, { ...handleOpts("A"), onMove: (p) => moveVertex("A", p) });
  const hB = board.handle("B", state.B, { ...handleOpts("B"), onMove: (p) => moveVertex("B", p) });
  const hC = board.handle("C", state.C, { ...handleOpts("C"), onMove: (p) => moveVertex("C", p) });

  function reset() {
    state = Core.start();
    checked = false;
    render();
    hA.node.focus();
  }

  function toggle(button, get, set, onText, offText) {
    set(!get());
    button.setAttribute("aria-pressed", String(get()));
    button.textContent = get() ? offText : onText;
    render();
  }

  function checkClaims() {
    const m = Core.measurements(state);
    if (m.degenerate || !m.I) {
      say("Move the corners apart to make a triangle.", null);
      return;
    }
    checked = true;
    render();
  }

  newBtn.addEventListener("click", reset);
  namesBtn.addEventListener("click", () =>
    toggle(namesBtn, () => showNames, (v) => { showNames = v; }, "Show names", "Hide names"));
  claimBtn.addEventListener("click", () =>
    toggle(claimBtn, () => showClaim, (v) => { showClaim = v; }, "Show claim", "Hide claim"));
  premisesBtn.addEventListener("click", () =>
    toggle(premisesBtn, () => showPremises, (v) => { showPremises = v; }, "Show premises", "Hide premises"));
  hintBtn.addEventListener("click", () =>
    toggle(hintBtn, () => showHint, (v) => { showHint = v; }, "Show hint", "Hide hint"));
  extraBtn.addEventListener("click", () =>
    toggle(extraBtn, () => showExtra, (v) => { showExtra = v; }, "Show extra", "Hide extra"));
  checkBtn.addEventListener("click", checkClaims);

  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "r") reset();
    else if (k === "n") namesBtn.click();
    else if (k === "c") claimBtn.click();
    else if (k === "p") premisesBtn.click();
    else if (k === "h") hintBtn.click();
    else if (k === "e") extraBtn.click();
    else if (k === "v") checkClaims();
  });

  board.onTheme(render);
  render();
})();
