"use strict";

/*
 * Simple Pascal — the drawing and the input, with all the geometry in
 * simple-pascal-core.js. Six focusable handles sit on the base circle; a seventh
 * handle at the centre drags the whole circle, as in the applet. The three
 * pairs of extended opposite sides, the three Pascal points, the red Pascal
 * line, and (for the chosen case) the added circle, its two B points, the two
 * similar triangles and the marked angles are all redrawn from the core on
 * every move. The controls reproduce the applet's 0/1/2 case radios and its
 * "names" and "angles" checkboxes.
 */

(function () {
  const Core = SimplePascalCore;
  const mod = Core.mod;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const caseRadios = Array.from(document.querySelectorAll('input[name="case"]'));
  const namesBox = document.getElementById("names");
  const anglesBox = document.getElementById("angles");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Layers, painted back to front. */
  const lCircle = board.layer("circle");
  const lLines = board.layer("lines");
  const lSides = board.layer("sides");
  const lShapes = board.layer("shapes");
  const lDots = board.layer("dots");
  const lLabels = board.layer("labels");
  const lHandles = board.layer("handles");

  const zero = { x: 0, y: 0 }, one = { x: 1, y: 0 };

  /* The base circle and the added circle of the chosen case. */
  const baseCircle = board.circle(state.center, state.radius, "base-circle", lCircle);
  const addedCircle = board.circle(state.center, state.radius, "added-circle", lCircle);

  /* Six extended opposite sides (clipped to the board) and the Pascal line. */
  const oppLines = [];
  for (let k = 0; k < 6; k++) oppLines.push(board.line(zero, one, "opp-line", lLines));
  const pascalLine = board.line(zero, one, "pascal-line", lLines);

  /* The six sides of the hexagon. */
  const sides = [];
  for (let k = 0; k < 6; k++) {
    sides.push(board.segment(state.A[k], state.A[mod(k + 1, 6)], "side", lSides));
  }

  /* The two similar triangles and the five angle arcs of the first chain. */
  const triA = board.polygon([zero, one, { x: 0, y: 1 }], "tri-a", lShapes);
  const triB = board.polygon([zero, one, { x: 0, y: 1 }], "tri-b", lShapes);
  const arcs = [];
  for (let j = 0; j < 5; j++) {
    arcs.push(board.angleArc(state.center, state.A[0], state.A[1], 18, "angle-arc", lShapes));
  }

  /* The three Pascal points, the two B points, and their labels. */
  const pDots = [0, 1, 2].map(() => board.point(state.center, "p-dot", 5, lDots));
  const bDots = [0, 1].map(() => board.point(state.center, "b-dot", 5, lDots));
  const labels = {};
  for (let k = 0; k < 6; k++) {
    labels["A" + k] = board.label(state.center, "A" + k, "point-label", 9, -9, lLabels);
  }
  for (let k = 0; k < 3; k++) {
    labels["P" + k] = board.label(state.center, "P" + k, "p-label", 9, -9, lLabels);
  }
  for (let j = 0; j < 2; j++) {
    labels["B" + j] = board.label(state.center, "B" + j, "b-label", 9, -9, lLabels);
  }

  /** Keep a dragged vertex on the base circle (the applet's restriction). */
  function clampToCircle(p, old) {
    const c = state.center, r = state.radius;
    let dx = p.x - c.x, dy = p.y - c.y;
    let len = Math.hypot(dx, dy);
    if (len < Core.EPS) {
      dx = old.x - c.x; dy = old.y - c.y;
      len = Math.hypot(dx, dy) || 1;
    }
    return { x: c.x + (dx / len) * r, y: c.y + (dy / len) * r };
  }

  /* Seven focusable handles: six vertices, then the centre of the circle. */
  const handles = [];
  for (let k = 0; k < 6; k++) {
    handles.push(board.handle("A" + k, state.A[k], {
      step: 4, shift: 14, r: 9, layer: lHandles,
      label: `Vertex A${k} on the circle. Drag it, or use the arrow keys to move it.`,
      describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)}).`,
      clamp: (p) => clampToCircle(p, state.A[k]),
      onMove: (p, name) => {
        state = Core.movePoint(state, Number(name.slice(1)), p);
        render();
      },
    }));
  }
  const centerHandle = board.handle("O", state.center, {
    step: 4, shift: 14, r: 8, layer: lHandles,
    label: "Centre of the circle. Drag it, or use the arrow keys, to slide the whole picture.",
    describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)}).`,
    onMove: (p) => {
      state = Core.moveCenter(state, p);
      render();
    },
  });

  /** `#status` is how the player's record sees an explored picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** The handles always follow the core's position, so focus survives a redraw. */
  function placeHandles() {
    for (let k = 0; k < 6; k++) handles[k].set(state.A[k]);
    centerHandle.set(state.center);
  }

  function render() {
    const g = Core.compute(state);
    const k = state.index;
    const A = state.A, P = g.P, B = g.B[k];
    placeHandles();

    baseCircle.set(state.center, state.radius);
    for (let i = 0; i < 6; i++) sides[i].set(A[i], A[mod(i + 1, 6)]);
    for (let j = 0; j < 3; j++) {
      oppLines[2 * j].set(A[j], A[mod(j + 1, 6)]);
      oppLines[2 * j + 1].set(A[mod(j + 3, 6)], A[mod(j + 4, 6)]);
    }

    /* The three Pascal points and the line through them. */
    for (let j = 0; j < 3; j++) {
      const p = P[j];
      pDots[j].show(!!p);
      labels["P" + j].show(state.showNames && !!p);
      if (p) { pDots[j].set(p); labels["P" + j].set(p); }
    }
    const showPascal = g.finite && !!P[0] && !!P[1] && !!P[2];
    pascalLine.show(showPascal);
    if (showPascal) pascalLine.set(P[0], P[1]);

    /* The added circle, its two second crossings and the two triangles. */
    const circle = g.circles[k];
    addedCircle.show(!!circle);
    if (circle) addedCircle.set(circle.center, circle.radius);

    for (let j = 0; j < 2; j++) {
      bDots[j].show(!!B[j]);
      labels["B" + j].show(state.showNames && !!B[j]);
      if (B[j]) { bDots[j].set(B[j]); labels["B" + j].set(B[j]); }
    }

    /* A near-parallel pair sends a Pascal point far away; draw the two proof
       triangles only while all their corners are still on the board, so the
       picture stays minimal instead of being filled by a clipped giant. */
    const onBoard = (p) => !!p && p.x >= -20 && p.x <= 500 && p.y >= -20 && p.y <= 340;
    const triApts = [A[k], A[mod(k + 3, 6)], P[mod(k + 2, 3)]];
    const triBpts = [B[0], B[1], P[mod(k + 1, 3)]];
    const triAon = triApts.every(onBoard);
    const triBon = triBpts.every(onBoard);
    triA.show(triAon);
    triB.show(triBon);
    if (triAon) triA.set(triApts);
    if (triBon) triB.set(triBpts);

    /* The five angles of the first chain, as small arcs at their vertices. */
    const i = mod(k, 3);
    const arcSpecs = [
      [B[1], B[0], A[mod(i + 4, 6)]],
      [P[mod(i + 1, 3)], B[0], A[mod(i + 4, 6)]],
      [A[mod(i + 1, 6)], B[0], A[mod(i + 4, 6)]],
      [A[mod(i + 5, 6)], A[mod(i + 4, 6)], P[mod(i + 2, 3)]],
      [A[mod(i + 3, 6)], A[i], A[mod(i + 4, 6)]],
    ];
    for (let j = 0; j < 5; j++) {
      const spec = arcSpecs[j];
      const on = state.showAngles && spec.every(Boolean);
      arcs[j].show(on);
      if (on) arcs[j].set(spec[0], spec[1], spec[2], 18);
    }

    /* The names live on top of everything except the handles. */
    for (let j = 0; j < 6; j++) {
      labels["A" + j].set(A[j]);
      labels["A" + j].show(state.showNames);
    }

    say(Core.describe(state), Core.result(state) === "done" ? "done" : null);

    /* The position, in board units, for the player's record and the tutor. */
    if (window.Track) {
      window.Track.state({
        center: state.center, radius: state.radius, A: A,
        index: state.index, showNames: state.showNames, showAngles: state.showAngles,
        seen: state.seen, moved: state.moved, P: P,
      });
    }
  }

  for (const radio of caseRadios) {
    radio.addEventListener("change", () => {
      if (radio.checked) {
        state = Core.setIndex(state, Number(radio.value));
        render();
      }
    });
  }
  namesBox.addEventListener("change", () => {
    state = Core.toggle(state, "showNames");
    render();
  });
  anglesBox.addEventListener("change", () => {
    state = Core.toggle(state, "showAngles");
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    for (const radio of caseRadios) radio.checked = radio.value === String(state.index);
    namesBox.checked = state.showNames;
    anglesBox.checked = state.showAngles;
    render();
  });

  /* SVG colours are CSS classes, so a theme flip is just a CSS change; redraw
     anyway to keep the shared Geom hook. */
  board.onTheme(render);
  render();
})();
