"use strict";

/*
 * Browser UI for Tri, the triangle-centres explorer. All the geometry lives
 * in tri-explorer-core.js; this file draws what the core describes and takes
 * input: drag A, B, C (the triangle) or P (the pedal point), pick which
 * triangle family the elements are measured in, and tick the elements.
 *
 * The AWT menus become a <select> for the family and one checkbox per menu
 * entry, so everything is reachable by Tab and the arrow keys.
 */
(() => {
  const C = TriExplorerCore;
  const statusEl = document.getElementById("status");
  const familySelect = document.getElementById("familySelect");
  const resetBtn = document.getElementById("resetBtn");
  const verticesBox = document.getElementById("verticesCheck");
  const otherBox = document.getElementById("otherPointsCheck");

  const board = Geom.board(document.getElementById("board"));
  const polyLayer = board.layer("polygons");
  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const segLayer = board.layer("segments");
  const pointLayer = board.layer("points");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  let state = C.start();

  /* Write the status line. "win", "lose" and "done" are the record's signals;
     an explorer has nothing to win, so it leaves the status plain. */
  function say(text, kind) {
    statusEl.textContent = text;
    for (const k of ["win", "lose", "done"]) statusEl.classList.remove(k);
    if (kind) statusEl.classList.add(kind);
  }

  /* The triangle family picker, built from the core's own list. */
  for (const f of C.FAMILIES) {
    const opt = document.createElement("option");
    opt.value = f.id;
    opt.textContent = f.menu;
    familySelect.appendChild(opt);
  }

  /* One checkbox per menu entry, grouped in the applet's four menus. */
  const boxes = {};
  const menuNames = ["Points", "Lines", "Circles", "Triangles"];
  for (const menu of menuNames) {
    const box = document.querySelector(`[data-menu="${menu}"]`);
    for (const item of C.ITEMS.filter((i) => i.menu === menu)) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.id = `item-${item.id}`;
      input.addEventListener("change", () => {
        state = C.toggle(state, item.id);
        render();
        say(`${item.label} ${input.checked ? "shown" : "hidden"}.`);
      });
      boxes[item.id] = input;
      label.appendChild(input);
      label.appendChild(document.createTextNode(" " + item.label));
      box.appendChild(label);
    }
  }

  /* Handles: the three corners and the pedal point. They are never rebuilt,
     so keyboard focus survives every redraw. */
  const margin = 12;
  const clampBoard = (q) => ({
    x: Geom.clamp(q.x, margin, 480 - margin),
    y: Geom.clamp(q.y, margin, 400 - margin),
  });
  const move = (name) => (p) => {
    state = C.setPoint(state, name, p);
    render();
  };
  const hA = board.handle("A", state.A, { step: 4, clamp: clampBoard, onMove: move("A"), layer: handleLayer });
  const hB = board.handle("B", state.B, { step: 4, clamp: clampBoard, onMove: move("B"), layer: handleLayer });
  const hC = board.handle("C", state.C, { step: 4, clamp: clampBoard, onMove: move("C"), layer: handleLayer });
  const hP = board.handle("P", state.P, { step: 4, clamp: clampBoard, onMove: move("P"), layer: handleLayer, cls: "geom-handle pedal-handle" });

  function clearFeatures() {
    board.clear(polyLayer);
    board.clear(circleLayer);
    board.clear(lineLayer);
    board.clear(segLayer);
    board.clear(pointLayer);
    board.clear(labelLayer);
  }

  function render() {
    const g = C.features(state);
    clearFeatures();

    for (const name of ["A", "B", "C"]) {
      const h = { A: hA, B: hB, C: hC }[name];
      h.set(state[name]);
      h.show(true);
    }
    hP.set(state.P);

    familySelect.value = state.wrt;
    for (const id of C.ITEM_IDS) boxes[id].checked = C.isChecked(state, id);
    verticesBox.checked = state.names.vertices;
    otherBox.checked = state.names.otherPoints;

    if (!g.valid) {
      say("Move A, B, C or P so the triangle is not flat: the drawing cannot be made from a straight line.");
    } else {
      // The reference triangle of the family currently in force.
      const ref = board.polygon([g.triangle.A, g.triangle.B, g.triangle.C], "ref-tri", polyLayer);
      ref.show(true);

      for (const poly of g.polygons) board.polygon(poly.pts, `aux-poly ${poly.cls}`, polyLayer).show(true);
      for (const cc of g.circles) board.circle(cc.c, cc.r, `feature-circle ${cc.cls}`, circleLayer).show(true);
      for (const l of g.lines) board.line(l.a, l.b, `feature-line ${l.cls}`, lineLayer).show(true);
      for (const s of g.segments) board.segment(s.a, s.b, `feature-seg ${s.cls}`, segLayer).show(true);
      for (const p of g.points) {
        board.point(p.p, `feature-dot ${p.cls}`, 4.5, pointLayer).show(true);
        if (p.name) board.label(p.p, p.name, "pt-label", 9, -7, labelLayer).show(true);
      }

      if (state.names.vertices) {
        for (const name of ["A", "B", "C"]) {
          board.label(state[name], name, "pt-label vertex-label", -14, -8, labelLayer).show(true);
        }
      }
      if (state.names.otherPoints) {
        board.label(state.P, "P", "pt-label vertex-label", 10, -8, labelLayer).show(true);
      }

      const fam = C.FAMILIES.find((f) => f.id === g.family);
      const n = state.sets[state.wrt].length;
      say(`Exploring ${fam.menu}: ${n} element${n === 1 ? "" : "s"} shown. Drag A, B, C or P, or tick more in the menus.`);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(C.position(state));
  }

  familySelect.addEventListener("change", () => {
    state = C.setFamily(state, familySelect.value);
    render();
    const fam = C.FAMILIES.find((f) => f.id === state.wrt);
    say(`Measuring in: ${fam.menu}.`);
  });

  verticesBox.addEventListener("change", () => {
    state = C.setNames(state, "vertices", verticesBox.checked);
    render();
  });
  otherBox.addEventListener("change", () => {
    state = C.setNames(state, "otherPoints", otherBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = C.start();
    render();
    say("Reset. Drag A, B, C or P and tick an element to explore.");
  });

  board.onTheme(render);
  render();
})();
