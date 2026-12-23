"use strict";

/*
 * The page for Unknown Sangaku: drawing and input only; the geometry is in
 * unknown-sangaku-core.js. A centred rectangle has four corner handles. Two
 * big semicircles stand on its top and bottom edges and three small circles
 * sit on the middle line. When the three small circles come out equal, the
 * dashed construction that shows why appears: the big circle through the
 * centres, the chords, and the lines joining the centres to the midpoints of
 * the edges. Every shape is created once and redrawn in place, so dragging or
 * using the arrow keys never loses keyboard focus.
 */

(function () {
  const Core = UnknownSangakuCore;
  const Geom = window.Geom;
  const boardEl = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const snapBtn = document.getElementById("snapBtn");
  const fillChk = document.getElementById("fillChk");
  const board = Geom.board(boardEl);

  const view = board.viewBox;
  const CX = view.x + view.width / 2;
  const CY = view.y + view.height / 2;
  const MAX_A = view.width / 2 - 30;
  const MAX_B = view.height / 2 - 30;
  const MIN_A = 24;
  const MIN_B = 24;

  // The core works with y pointing up, around the rectangle's centre.
  const toScreen = (p) => ({ x: CX + p.x, y: CY - p.y });

  const shapes = board.layer("shapes");
  const arcs = board.layer("arcs");
  const circles = board.layer("circles");
  const build = board.layer("build");
  const labels = board.layer("labels");
  const handleLayer = board.layer("handles");

  let state = Core.start({ width: view.width, height: view.height });
  let fig = Core.figure(state);

  const rect = board.polygon(
    [toScreen(fig.corners.A), toScreen(fig.corners.B), toScreen(fig.corners.C), toScreen(fig.corners.D)],
    "rect", shapes);
  const topArc = board.arc(toScreen(fig.semicircles.top.center), fig.semicircles.top.radius,
    0, Math.PI, "semi", arcs);
  const bottomArc = board.arc(toScreen(fig.semicircles.bottom.center), fig.semicircles.bottom.radius,
    Math.PI, 2 * Math.PI, "semi", arcs);
  const leftCircle = board.circle(toScreen(fig.circles.left.center), fig.circles.left.radius,
    "circle-side", circles);
  const middleCircle = board.circle(toScreen(fig.circles.middle.center), fig.circles.middle.radius,
    "circle-mid", circles);
  const rightCircle = board.circle(toScreen(fig.circles.right.center), fig.circles.right.radius,
    "circle-side", circles);

  const bigCircle = board.circle(toScreen(fig.big.center), fig.big.radius, "build", build);
  const chordXY = board.segment(toScreen(fig.points.X), toScreen(fig.points.Y), "build", build);
  const chordZW = board.segment(toScreen(fig.points.Z), toScreen(fig.points.W), "build", build);
  const midLine = board.segment(toScreen(fig.points.M), toScreen(fig.points.N), "build", build);
  const centersLine = board.segment(toScreen(fig.circles.left.center),
    toScreen(fig.circles.right.center), "build", build);
  const leftToM = board.segment(toScreen(fig.circles.left.center), toScreen(fig.points.M), "build", build);
  const mToRight = board.segment(toScreen(fig.points.M), toScreen(fig.circles.right.center), "build", build);
  const leftToN = board.segment(toScreen(fig.circles.left.center), toScreen(fig.points.N), "build", build);
  const nToRight = board.segment(toScreen(fig.points.N), toScreen(fig.circles.right.center), "build", build);
  const dotL = board.point(toScreen(fig.circles.left.center), "build-dot", 3.5, build);
  const dotR = board.point(toScreen(fig.circles.right.center), "build-dot", 3.5, build);
  const dotM = board.point(toScreen(fig.points.M), "mid-dot", 3, build);
  const dotN = board.point(toScreen(fig.points.N), "mid-dot", 3, build);
  const buildOnly = [bigCircle, chordXY, chordZW, midLine, centersLine,
    leftToM, mToRight, leftToN, nToRight, dotL, dotR];

  const labelA = board.label(toScreen(fig.corners.A), "A", "corner-label", -16, -10, labels);
  const labelB = board.label(toScreen(fig.corners.B), "B", "corner-label", 16, -10, labels);

  const NAMES = ["A", "B", "C", "D"];
  const WORDS = { A: "top left", B: "top right", C: "bottom right", D: "bottom left" };

  /** Keeps a corner on its own side of the centre and on the board. */
  function clampCorner(name, q) {
    const left = name === "A" || name === "D";
    const top = name === "A" || name === "B";
    return {
      x: left ? Geom.clamp(q.x, CX - MAX_A, CX - MIN_A) : Geom.clamp(q.x, CX + MIN_A, CX + MAX_A),
      y: top ? Geom.clamp(q.y, CY - MAX_B, CY - MIN_B) : Geom.clamp(q.y, CY + MIN_B, CY + MAX_B),
    };
  }

  const cornerHandles = {};
  for (const name of NAMES) {
    cornerHandles[name] = board.handle(name, toScreen(fig.corners[name]), {
      r: 9, step: 1, shift: 5, layer: handleLayer,
      label: `Corner ${name}, ${WORDS[name]}. Drag it, or focus it and press the arrow keys to resize the rectangle.`,
      describe: () => `The rectangle is ${Math.round(2 * state.a)} wide and ${Math.round(2 * state.b)} tall.`,
      clamp: (q) => clampCorner(name, q),
      onMove: (q) => {
        state = Core.fromCorner({ x: q.x - CX, y: CY - q.y });
        render();
      },
    });
  }

  /**
   * Shows a line under the picture. `kind` is "win", "lose" or "done"; that
   * class is how the player's record learns a play ended, so it is used only
   * when the three circles actually match.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const one = (v) => (Math.round(v * 10) / 10).toFixed(1);

  function render() {
    fig = Core.figure(state);
    const corner = fig.corners;
    rect.set([toScreen(corner.A), toScreen(corner.B), toScreen(corner.C), toScreen(corner.D)]);
    topArc.set(toScreen(fig.semicircles.top.center), fig.semicircles.top.radius, 0, Math.PI);
    bottomArc.set(toScreen(fig.semicircles.bottom.center), fig.semicircles.bottom.radius,
      Math.PI, 2 * Math.PI);
    leftCircle.set(toScreen(fig.circles.left.center), fig.circles.left.radius);
    middleCircle.set(toScreen(fig.circles.middle.center), fig.circles.middle.radius);
    rightCircle.set(toScreen(fig.circles.right.center), fig.circles.right.radius);

    bigCircle.set(toScreen(fig.big.center), fig.big.radius);
    chordXY.set(toScreen(fig.points.X), toScreen(fig.points.Y));
    chordZW.set(toScreen(fig.points.Z), toScreen(fig.points.W));
    midLine.set(toScreen(fig.points.M), toScreen(fig.points.N));
    centersLine.set(toScreen(fig.circles.left.center), toScreen(fig.circles.right.center));
    leftToM.set(toScreen(fig.circles.left.center), toScreen(fig.points.M));
    mToRight.set(toScreen(fig.points.M), toScreen(fig.circles.right.center));
    leftToN.set(toScreen(fig.circles.left.center), toScreen(fig.points.N));
    nToRight.set(toScreen(fig.points.N), toScreen(fig.circles.right.center));
    dotL.set(toScreen(fig.circles.left.center), 3.5);
    dotR.set(toScreen(fig.circles.right.center), 3.5);
    dotM.set(toScreen(fig.points.M), 3);
    dotN.set(toScreen(fig.points.N), 3);
    for (const shape of buildOnly) shape.show(fig.congruent);

    for (const name of NAMES) cornerHandles[name].set(toScreen(corner[name]));
    labelA.set(toScreen(corner.A), "A", -16, -10);
    labelB.set(toScreen(corner.B), "B", 16, -10);

    const sides = fig.ratio.toFixed(3);
    if (fig.congruent) {
      say(`All three small circles match. The rectangle's sides are in ratio ${sides} : 1.`, "done");
    } else {
      say(`Side circles ${one(fig.rLeft)}, middle circle ${one(fig.rMid)}. ` +
        `Sides ${sides} : 1. Drag a corner until the three circles match.`);
    }

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({ a: Math.round(state.a * 10) / 10, b: Math.round(state.b * 10) / 10 });
    }
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start({ width: view.width, height: view.height });
    render();
  });

  snapBtn.addEventListener("click", () => {
    const k = 2 * (Math.SQRT2 - 1);
    const a = Geom.clamp(state.a, MIN_B / k, MAX_B / k);
    state = { a: a, b: k * a };
    render();
  });

  fillChk.addEventListener("change", () => {
    boardEl.classList.toggle("filled", fillChk.checked);
  });
  boardEl.classList.toggle("filled", fillChk.checked);

  render();
})();
