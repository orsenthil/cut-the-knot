"use strict";

/*
 * The page for Venn: drawing and input only. The painting rules live in
 * venn-core.js. The stage holds up to three coloured circles; every circle
 * has a centre handle (drag it, or use the arrow keys, to move the whole
 * circle keeping its size) and a rim handle (to resize it). Radio groups
 * set each circle On, Off or neutral, combine circles with AND or OR,
 * and choose how many circles are shown.
 */

(function () {
  const Core = VennCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const greenSet = document.getElementById("greenSet");
  const blueSet = document.getElementById("blueSet");
  const opSet = document.getElementById("opSet");

  let state = Core.start({});

  /** The line under the game. A demonstration has no win or loss to report. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers in paint order: colour washes, outlines, labels, handles. */
  const paints = board.layer("paints");
  const outlines = board.layer("outlines");
  const labels = board.layer("labels");
  const tops = board.layer("handles");

  const layout3 = Core.layout(3);
  const outlineShapes = Core.COLOURS.map((colour, i) =>
    board.circle(layout3[i].centre, Core.radiusOf(layout3[i]), "outline outline-" + colour, outlines));
  const nameShapes = Core.COLOURS.map((colour, i) =>
    board.label(layout3[i].centre, colour[0].toUpperCase(), "circle-letter", 0, -10, labels));

  const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function clampBoard(p) {
    return { x: clampNum(p.x, 0, Core.WIDTH), y: clampNum(p.y, 0, Core.HEIGHT) };
  }
  function clampCentre(index, p) {
    const circle = state.circles[index];
    if (!circle) return clampBoard(p);
    const vx = circle.rim.x - circle.centre.x;
    const vy = circle.rim.y - circle.centre.y;
    const xLo = Math.max(0, -vx), xHi = Math.min(Core.WIDTH, Core.WIDTH - vx);
    const yLo = Math.max(0, -vy), yHi = Math.min(Core.HEIGHT, Core.HEIGHT - vy);
    return {
      x: xLo <= xHi ? clampNum(p.x, xLo, xHi) : clampNum(p.x, 0, Core.WIDTH),
      y: yLo <= yHi ? clampNum(p.y, yLo, yHi) : clampNum(p.y, 0, Core.HEIGHT),
    };
  }

  const centreHandles = Core.COLOURS.map((colour, i) => board.handle(colour + " centre", layout3[i].centre, {
    r: 11, step: 4, cls: "geom-handle centre-handle centre-" + colour, layer: tops,
    label: `${Core.LABELS[colour]} circle centre. Drag it, or focus it and use the arrow keys to move the whole ${colour} circle, keeping its size`,
    describe: (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
    clamp: (p) => clampCentre(i, p),
    onMove: (p) => { const next = Core.moveCentre(state, i, p); if (next) state = next; render(); },
  }));
  const rimHandles = Core.COLOURS.map((colour, i) => board.handle(colour + " rim", layout3[i].rim, {
    r: 11, step: 4, cls: "geom-handle rim-handle rim-" + colour, layer: tops,
    label: `${Core.LABELS[colour]} circle rim point. Drag it, or focus it and use the arrow keys to resize the ${colour} circle`,
    describe: (p) => {
      const c = state.circles[i];
      const r = c ? Math.hypot(p.x - c.centre.x, p.y - c.centre.y) : 0;
      return `at ${Math.round(p.x)} across, ${Math.round(p.y)} down, radius ${Math.round(r)}`;
    },
    clamp: (p) => clampBoard(p),
    onMove: (p) => { const next = Core.moveRim(state, i, p); if (next) state = next; render(); },
  }));

  /* ---------------------------------------------------------- painting */

  function circlePath(centre, r) {
    return `M ${centre.x - r} ${centre.y} A ${r} ${r} 0 1 0 ${centre.x + r} ${centre.y} ` +
      `A ${r} ${r} 0 1 0 ${centre.x - r} ${centre.y} Z`;
  }
  const RECT_PATH = `M 0 0 H ${Core.WIDTH} V ${Core.HEIGHT} H 0 Z`;

  function makeMask(defs, id, circle, inside) {
    const mask = board.el("mask", {
      id, maskUnits: "userSpaceOnUse", x: 0, y: 0,
      width: Core.WIDTH, height: Core.HEIGHT,
    }, null, defs);
    board.el("rect", { x: 0, y: 0, width: Core.WIDTH, height: Core.HEIGHT }, "mask-dark", mask);
    if (inside) {
      board.el("circle", { cx: circle.centre.x, cy: circle.centre.y, r: Core.radiusOf(circle) }, "mask-light", mask);
    } else {
      board.el("rect", { x: 0, y: 0, width: Core.WIDTH, height: Core.HEIGHT }, "mask-light", mask);
      board.el("circle", { cx: circle.centre.x, cy: circle.centre.y, r: Core.radiusOf(circle) }, "mask-dark", mask);
    }
  }

  function paint() {
    board.clear(paints);
    const present = Core.presentColours(state);

    if (state.count >= 2 && state.operation === "or") {
      // Each circle paints its own side, independently.
      present.forEach((colour, i) => {
        const mode = state.modes[colour];
        const circle = state.circles[i];
        if (mode === "on") {
          board.el("circle", {
            cx: circle.centre.x, cy: circle.centre.y, r: Core.radiusOf(circle),
          }, "paint paint-" + colour, paints);
        } else if (mode === "off") {
          board.el("path", {
            d: RECT_PATH + " " + circlePath(circle.centre, Core.radiusOf(circle)),
            "fill-rule": "evenodd",
          }, "paint paint-" + colour, paints);
        }
      });
      return;
    }

    if (state.count >= 2 && state.operation !== "and") return; // paints nothing

    // One circle, or AND: nest a mask per On/Off condition (inside the
    // disc for On, outside it for Off; neutral sets no mask), then wash
    // the surviving region in every non-neutral colour.
    const defs = board.el("defs", null, null, paints);
    let parent = paints;
    let anyPaint = false;
    present.forEach((colour, i) => {
      const mode = state.modes[colour];
      if (mode === "irr") return;
      anyPaint = true;
      const id = "venn-" + (mode === "on" ? "in" : "out") + "-" + i;
      makeMask(defs, id, state.circles[i], mode === "on");
      parent = board.el("g", { mask: `url(#${id})` }, null, parent);
    });
    if (!anyPaint) return;
    present.forEach((colour) => {
      if (state.modes[colour] === "irr") return;
      board.el("rect", { x: 0, y: 0, width: Core.WIDTH, height: Core.HEIGHT },
        "paint paint-" + colour, parent);
    });
  }

  /* ------------------------------------------------------------ render */

  function setRadio(name, value) {
    document.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
      input.checked = input.value === String(value);
    });
  }

  function render() {
    paint();

    const enabled = Core.enabledFor(state.count);
    greenSet.disabled = !enabled.green;
    blueSet.disabled = !enabled.blue;
    opSet.disabled = !enabled.operation;

    state.circles.forEach((circle, i) => {
      outlineShapes[i].set(circle.centre, Core.radiusOf(circle));
      outlineShapes[i].show(true);
      centreHandles[i].set(circle.centre);
      centreHandles[i].show(true);
      rimHandles[i].set(circle.rim);
      rimHandles[i].show(true);
      nameShapes[i].set({ x: circle.centre.x, y: circle.centre.y - Core.radiusOf(circle) },
        Core.COLOURS[i][0].toUpperCase(), 0, -8);
      nameShapes[i].show(true);
    });
    for (let i = state.circles.length; i < 3; i++) {
      outlineShapes[i].show(false);
      centreHandles[i].show(false);
      rimHandles[i].show(false);
      nameShapes[i].show(false);
    }

    setRadio("count", state.count);
    Core.COLOURS.forEach((colour) => setRadio("mode-" + colour, state.modes[colour]));
    setRadio("operation", state.operation);

    say(Core.summary(state));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  /* ----------------------------------------------------------- controls */

  document.querySelectorAll('input[name="count"]').forEach((input) => {
    input.addEventListener("change", () => {
      const next = Core.setCount(state, Number(input.value));
      if (next) state = next;
      render();
    });
  });
  document.querySelectorAll("input[data-mode-colour]").forEach((input) => {
    input.addEventListener("change", () => {
      const next = Core.setMode(state, input.dataset.modeColour, input.value);
      if (next) state = next;
      render();
    });
  });
  document.querySelectorAll('input[name="operation"]').forEach((input) => {
    input.addEventListener("change", () => {
      const next = Core.setOperation(state, input.value);
      if (next) state = next;
      render();
    });
  });
  resetBtn.addEventListener("click", () => {
    state = Core.resetCircles(state);
    render();
  });

  board.onTheme(render);
  render();
})();
