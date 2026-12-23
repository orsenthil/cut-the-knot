"use strict";

/*
 * The page for Euler and Napoleon: drawing and input only; the geometry is
 * in euler-and-napoleon-core.js. An SVG holds a triangle ABC whose corners,
 * or whole body, can be dragged. Behind it are the applet's own lines: the
 * equilateral triangle BCA'' and its circle, the lines to the Fermat point
 * F, and the Euler line of BCF through G, A' and G'.
 */

(function () {
  const Core = EulerAndNapoleonCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  const fills = board.layer("fills");
  const lines = board.layer("lines");
  const grabLayer = board.layer("grab");
  const marks = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const O = Core.START.A;
  const triF = board.polygon([O, O, O], "tri-fill", fills);
  const triABC = board.polygon([O, O, O], "tri-fill", fills);
  const circle = board.circle(O, 1, "dashed", lines);
  const seg = (cls) => board.segment(O, O, cls, lines);
  const thin = {
    median: seg("thin"), apexMid: seg("thin"), fMid: seg("thin"), fermat: seg("thin"),
    fB: seg("thin"), fC: seg("thin"), centreB: seg("thin"), centreC: seg("thin"),
  };
  const apexB = seg("dashed");
  const apexC = seg("dashed");
  const euler = seg("euler");
  const sides = [seg("side"), seg("side"), seg("side")];

  const grab = board.polygon([O, O, O], "tri-grab", grabLayer);
  grab.node.setAttribute("tabindex", "0");
  grab.node.setAttribute("role", "button");
  grab.node.setAttribute("aria-label",
    "The whole triangle ABC. Drag it, or focus it and use the arrow keys to move it.");

  const DOTS = ["A2", "A1", "M", "G", "G1", "F"];
  const dots = {};
  for (const k of DOTS) dots[k] = board.point(O, "dot", 5, marks);
  const corners = {};
  for (const n of Core.NAMES) corners[n] = board.point(O, "corner", 7, marks);

  // The applet's names: A'' is the tip, A' the centre of that triangle.
  const WORDS = { A: "A", B: "B", C: "C", F: "F", G: "G", G1: "G′", A1: "A′", M: "M", A2: "A″" };
  const labels = {};
  for (const k in WORDS) labels[k] = board.label(O, WORDS[k], "glabel", 0, 0, labelLayer);

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Each name goes to the first free spot round its point, trying the side
     away from the middle of the picture first. */
  function placeLabels(at) {
    const keys = Object.keys(WORDS).filter((k) => at[k]);
    const middle = at.G;
    const taken = [];
    const v = Core.VIEW;
    for (const k of keys) {
      const p = at[k];
      const away = Math.atan2(p.y - middle.y, p.x - middle.x || 1);
      const w = WORDS[k].length * 11 + 4;
      let best = null;
      for (const radius of [17, 27, 38]) {
        for (let i = 0; i < 12; i++) {
          const a = away + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6);
          const q = { x: p.x + radius * Math.cos(a), y: p.y + radius * Math.sin(a) };
          let cost = radius / 100 + i / 100;
          for (const other of keys) {
            const d = at[other];
            if (Math.abs(d.x - q.x) < w / 2 + 5 && Math.abs(d.y - q.y) < 14) cost += 10;
          }
          for (const t of taken) {
            if (Math.abs(t.x - q.x) < (w + t.w) / 2 && Math.abs(t.y - q.y) < 18) cost += 10;
          }
          if (q.x - w / 2 < v.x || q.x + w / 2 > v.x + v.width || q.y - 10 < v.y || q.y + 10 > v.y + v.height) cost += 50;
          if (!best || cost < best.cost) best = { x: q.x, y: q.y, w, cost };
        }
        if (best.cost < 10) break;
      }
      taken.push(best);
      labels[k].set({ x: best.x, y: best.y + 6 });
    }
  }

  function message() {
    const d = Core.describe(state);
    if (d.frozen) {
      return "A sits on the tip of the equal-sided triangle on BC, so there is no point F. Move a corner.";
    }
    if (d.flat) return "The three corners are in a line. Pull one away to open the triangle again.";
    if (d.fermatAt === "A") {
      return "F has landed on corner A, so triangle BCF is ABC itself.";
    }
    if (d.fermatAt) {
      return `F has landed on corner ${d.fermatAt}, so triangle BCF is squashed flat.`;
    }
    const way = d.outward
      ? "The equal-sided triangle on BC points out, away from A."
      : "The equal-sided triangle on BC now points in, towards A: F is the other Fermat point.";
    return `The thick coloured line (the Euler line of BCF) still passes through G, the middle of ABC. ${way}`;
  }

  function render() {
    const f = Core.figure(state);
    const { A, B, C } = state;
    const has = Boolean(f.F);

    triABC.set([A, B, C]);
    grab.set([A, B, C]);
    sides[0].set(A, B);
    sides[1].set(B, C);
    sides[2].set(C, A);
    circle.set(f.A1, f.radius);
    apexB.set(f.A2, B);
    apexC.set(f.A2, C);
    thin.median.set(A, f.M);
    thin.apexMid.set(f.A2, f.M);
    thin.centreB.set(f.A1, B);
    thin.centreC.set(f.A1, C);

    for (const shape of [triF, thin.fMid, thin.fermat, thin.fB, thin.fC, dots.F, dots.G1]) shape.show(has);
    if (has) {
      triF.set([f.F, B, C]);
      thin.fMid.set(f.F, f.M);
      thin.fermat.set(...Core.span(f.F, A, f.A2));
      thin.fB.set(f.F, B);
      thin.fC.set(f.F, C);
    }
    euler.set(...Core.span(f.G, f.A1, has ? f.G1 : f.G));

    for (const k of DOTS) if (f[k]) dots[k].set(f[k]);
    for (const n of Core.NAMES) corners[n].set(state[n]);

    const at = {
      A, B, C, F: f.F, G: f.G, G1: f.G1, A1: f.A1, M: f.M, A2: f.A2,
    };
    for (const k in labels) labels[k].show(state.names && Boolean(at[k]));
    if (state.names) placeLabels(at);

    say(message());
    if (window.Track) window.Track.state(state);
  }

  const handles = {};
  for (const n of Core.NAMES) {
    handles[n] = board.handle(n, state[n], {
      r: 20, step: 3, shift: 12, layer: handleLayer,
      clamp: (p) => Core.clampPoint(p),
      label: `Corner ${n}. Drag it, or focus it and use the arrow keys to move it`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p) => {
        state = Core.withPoint(state, n, p);
        render();
      },
    });
  }
  const syncHandles = () => { for (const n of Core.NAMES) handles[n].set(state[n]); };

  /* Dragging inside the triangle carries all three corners, as in the applet. */
  let from = null;
  grab.node.addEventListener("pointerdown", (e) => {
    from = { at: board.toLocal(e.clientX, e.clientY), state };
    grab.node.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  grab.node.addEventListener("pointermove", (e) => {
    if (!from) return;
    const to = board.toLocal(e.clientX, e.clientY);
    state = Core.withNames(Core.shifted(from.state, to.x - from.at.x, to.y - from.at.y), state.names);
    syncHandles();
    render();
  });
  const drop = () => { from = null; };
  grab.node.addEventListener("pointerup", drop);
  grab.node.addEventListener("pointercancel", drop);
  grab.node.addEventListener("lostpointercapture", drop);
  grab.node.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const step = e.shiftKey ? 12 : 3;
    state = Core.shifted(state, d[0] * step, d[1] * step);
    syncHandles();
    render();
  });

  namesBox.addEventListener("change", () => {
    state = Core.withNames(state, namesBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start({ names: namesBox.checked });
    syncHandles();
    render();
  });

  state = Core.withNames(state, namesBox.checked);
  render();
})();
