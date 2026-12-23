"use strict";

/*
 * The page for Heron's Problem: drawing and input only; the geometry is in
 * heron-core.js. One SVG holds the mirror line, the two points A and B above
 * it, the point C that slides along it, and the mirror images A' and B'.
 * The two straight lines A-B' and B-A' cross at K, the shortest point, and
 * when C is within a unit of K the applet's "finished" picture appears: the
 * perpendiculars A-A', B-B' and the two equal angles at C. This is a
 * demonstration with nothing to win or lose.
 */

(function () {
  const Core = HeronCore;
  const W = Core.WIDTH, H = Core.HEIGHT, MID = Core.MID, INSET = Core.INSET;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const helpBox = document.getElementById("helperBox");
  const shortestBtn = document.getElementById("shortestBtn");
  const resetBtn = document.getElementById("resetBtn");

  const guides = board.layer("guides");
  const angles = board.layer("angles");
  const shapes = board.layer("shapes");
  const labels = board.layer("labels");
  const handleLayer = board.layer("handles");

  let state = Core.start();
  let found = false;

  /* The mirror line, and the two helper lines that cross at K. */
  const mirror = board.segment({ x: INSET, y: MID }, { x: W - INSET, y: MID }, "mirror", shapes);
  const helperA = board.line(state.A, state.BB, "helper", guides);
  const helperB = board.line(state.B, state.AA, "helper", guides);
  const perpA = board.segment(state.A, state.AA, "perp", guides);
  const perpB = board.segment(state.B, state.BB, "perp", guides);
  const normal = board.segment(state.C, { x: state.C.x, y: MID - 40 }, "normal", guides);

  const pathAC = board.segment(state.A, state.C, "path", shapes);
  const pathCB = board.segment(state.C, state.B, "path", shapes);
  const mirrorADot = board.point(state.AA, "mirror-dot", 4.5, guides);
  const mirrorBDot = board.point(state.BB, "mirror-dot", 4.5, guides);
  const kDot = board.point(state.K || state.C, "k-dot", 5, guides);

  const angleA = board.angleArc(state.C, state.A, state.C, 30, "angle-arc", angles);
  const angleB = board.angleArc(state.C, state.B, state.C, 30, "angle-arc", angles);

  const labelA = board.label(state.A, "A", "glabel", 10, -10, labels);
  const labelB = board.label(state.B, "B", "glabel", 10, -10, labels);
  const labelC = board.label(state.C, "C", "glabel", 0, 24, labels);
  const labelAA = board.label(state.AA, "A\u2032", "glabel", 10, 14, labels);
  const labelBB = board.label(state.BB, "B\u2032", "glabel", 10, 14, labels);

  /* Handles stay on the board; A and B stay above the line, C on it. */
  const above = (q) => ({ x: Geom.clamp(q.x, INSET, W - INSET), y: Geom.clamp(q.y, INSET, MID) });
  const onLine = (q) => ({ x: Geom.clamp(q.x, INSET, W - INSET), y: MID });

  function apply(name, p) {
    const next = Core.move(state, name, p);
    if (next) state = next;
    render();
  }

  const handleOpts = (name, label, clamp, describe) => ({
    r: 10,
    step: 4,
    shift: 20,
    cls: "geom-handle handle-" + name,
    label,
    describe,
    clamp,
    layer: handleLayer,
    onMove: (p, which) => apply(which, p),
  });

  const hA = board.handle("A", state.A, handleOpts("A",
    "Point A, above the line. Drag it, or focus it and use the arrow keys",
    above, (p) => `It is ${Math.round(MID - p.y)} units above the line.`));
  const hB = board.handle("B", state.B, handleOpts("B",
    "Point B, above the line. Drag it, or focus it and use the arrow keys",
    above, (p) => `It is ${Math.round(MID - p.y)} units above the line.`));
  const hC = board.handle("C", state.C, handleOpts("C",
    "Point C, on the line. Drag it along the line, or focus it and use the left and right arrow keys",
    onLine, (p) => `It is at x = ${Math.round(p.x)} on the line.`));

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = Core.measure(state);
    const close = m.close;
    if (close) found = true;

    mirror.set({ x: INSET, y: MID }, { x: W - INSET, y: MID });
    pathAC.set(state.A, state.C);
    pathCB.set(state.C, state.B);
    mirrorADot.set(state.AA);
    mirrorBDot.set(state.BB);
    labelA.set(state.A);
    labelB.set(state.B);
    labelC.set(state.C);
    labelAA.set(state.AA);
    labelBB.set(state.BB);

    const hasK = Boolean(state.K);
    helperA.set(state.A, state.BB).show(state.showHelpers && hasK);
    helperB.set(state.B, state.AA).show(state.showHelpers && hasK);
    kDot.set(state.K || state.C).show(state.showHelpers && hasK);
    mirrorADot.show(state.showHelpers);
    mirrorBDot.show(state.showHelpers);
    labelAA.show(state.showHelpers);
    labelBB.show(state.showHelpers);

    /* The applet's finished picture: perpendiculars and the two angles. */
    perpA.set(state.A, state.AA).show(close);
    perpB.set(state.B, state.BB).show(close);
    normal.set(state.C, { x: state.C.x, y: MID - 40 }).show(close);
    const up = { x: state.C.x, y: state.C.y - 40 };
    angleA.set(state.C, state.A, up, 34).show(close);
    angleB.set(state.C, state.B, up, 34).show(close);

    hA.set(state.A);
    hB.set(state.B);
    hC.set(state.C);
    helpBox.checked = state.showHelpers;

    const path = Math.round(m.sum);
    const best = m.best === null ? null : Math.round(m.best);
    let text;
    if (!hasK) {
      text = "A and B stand above the same spot, so the two mirror lines are parallel: there is no single shortest point.";
    } else if (close) {
      text = `C is on the crossing point: the path is ${path} units long, the shortest possible, and the two angles at C match.`;
    } else if (found) {
      text = `You found the shortest point once. The path is ${path} units; the shortest is ${best}. Move C back onto it to watch the angles match again.`;
    } else {
      text = `The path A-C-B is ${path} units long. Slide C along the line to make it shorter: the shortest is ${best}.`;
    }
    say(text, found ? "done" : null);

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({ A: state.A, B: state.B, C: state.C, t: state.t });
    }
  }

  helpBox.addEventListener("change", () => {
    const next = Core.setFlag(state, "showHelpers", helpBox.checked);
    if (next) state = next;
    render();
  });

  shortestBtn.addEventListener("click", () => {
    const next = Core.snap(state);
    if (next) state = next;
    render();
    if (!next) say("There is no crossing point to move C to: put A and B above different spots first.");
  });

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    found = false;
    render();
  });

  board.onTheme(render);
  render();
})();
