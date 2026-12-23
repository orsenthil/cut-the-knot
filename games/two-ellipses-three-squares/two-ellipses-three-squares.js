"use strict";

/*
 * Two Ellipses Three Squares: drawing and input only. The geometry lives
 * in two-ellipses-three-squares-core.js.
 *
 * A 520 by 400 SVG holds the two ellipses on their common bottom tangent
 * line, the three blocks standing on and above that line, and point B at
 * the top right corner of their bounding box. B slides up and down one
 * vertical line (the applet's Fix(1)); its height sets m, which stretches
 * both the ellipses and the blocks. At m = 1 the blocks fill as squares;
 * at m = 1/2 the ellipses fill as circles and the proof segments appear.
 * Two buttons jump straight to those positions. There is nothing to win.
 */

(() => {
  const Core = TwoEllipsesThreeSquaresCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const squaresBtn = document.getElementById("squaresBtn");
  const circlesBtn = document.getElementById("circlesBtn");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /** The status line; "done" is this demo's only possible end. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers in paint order: fills, outlines, dashed guides, proof, labels. */
  const fills = board.layer("fills");
  const shapes = board.layer("shapes");
  const guides = board.layer("guides");
  const proof = board.layer("proof");
  const labels = board.layer("labels");
  const tops = board.layer("handles");

  const ellipseFillL = board.el("ellipse", {}, "fill-special", fills);
  const ellipseFillR = board.el("ellipse", {}, "fill-special", fills);
  const squareFillLower = board.el("rect", {}, "fill-special", fills);
  const squareFillUpper = board.el("rect", {}, "fill-special", fills);

  const ellipseL = board.el("ellipse", {}, "ellipse-outline", shapes);
  const ellipseR = board.el("ellipse", {}, "ellipse-outline", shapes);
  const lowerRect = board.el("rect", {}, "block-outline", shapes);
  const divider = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "block-divider", shapes);
  const upperLeft = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "block-outline", shapes);
  const upperTop = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "block-outline", shapes);
  const upperRight = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "block-outline", shapes);

  const dashedRect = board.el("rect", {}, "guide-dashed", guides);
  const contactLine = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "guide-dashed-line", guides);

  const proofSegments = [];
  for (let i = 0; i < 5; i++) {
    proofSegments.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "proof-seg", proof));
  }

  const cornerDots = Core.compute(state).corners.map((p) => board.point(p, "corner-dot", 3.5, labels));
  const contactDot = board.point(Core.compute(state).contact, "contact-dot", 3.5, labels);
  const centreDot = board.point(Core.compute(state).rightCentre, "centre-dot", 4, labels);
  const bLabel = board.label(state.B, "B", "pt-label", 14, 16, labels);
  const lLabel = board.label({ x: Core.OX - Core.LAYOUT.b, y: Core.OY }, "l", "pt-label", -16, 20, labels);

  const handle = board.handle("B", state.B, {
    r: 9, step: 4, layer: tops,
    label: "Point B, the top right corner of the ellipses' bounding box. Drag it, or focus it and use the up and down arrow keys to slide it along its vertical line",
    describe: (p) => `at m = ${((Core.OY - p.y) / Core.LAYOUT.a).toFixed(2)}, on its vertical line`,
    clamp: (q) => Core.clampHandle(q),
    onMove: (p) => { state = Core.setHandle(state, "B", p); render(); },
  });

  function setEllipse(node, rect) {
    node.setAttribute("cx", rect.x + rect.w / 2);
    node.setAttribute("cy", rect.y + rect.h / 2);
    node.setAttribute("rx", Math.max(0, rect.w / 2));
    node.setAttribute("ry", Math.max(0, rect.h / 2));
    node.style.display = rect.w > 0 && rect.h > 0 ? "" : "none";
  }

  function setRect(node, rect) {
    node.setAttribute("x", rect.x);
    node.setAttribute("y", rect.y);
    node.setAttribute("width", Math.max(0, rect.w));
    node.setAttribute("height", Math.max(0, rect.h));
    node.style.display = rect.h > 0 ? "" : "none";
  }

  function render() {
    const g = Core.compute(state);

    setEllipse(ellipseFillL, g.leftEllipse);
    setEllipse(ellipseFillR, g.rightEllipse);
    ellipseFillL.style.display = g.circlesHighlight && g.leftEllipse.h > 0 ? "" : "none";
    ellipseFillR.style.display = g.circlesHighlight && g.rightEllipse.h > 0 ? "" : "none";
    setRect(squareFillLower, g.lower);
    setRect(squareFillUpper, g.upper);
    squareFillLower.style.display = g.squaresHighlight ? "" : "none";
    squareFillUpper.style.display = g.squaresHighlight ? "" : "none";

    setEllipse(ellipseL, g.leftEllipse);
    setEllipse(ellipseR, g.rightEllipse);
    setRect(lowerRect, g.lower);
    divider.set(g.divider[0], g.divider[1]);
    upperLeft.set(g.upperSides[0][0], g.upperSides[0][1]);
    upperRight.set(g.upperSides[1][0], g.upperSides[1][1]);
    upperTop.set(g.corners[2], g.corners[3]);

    setRect(dashedRect, g.dashedRect);
    contactLine.set(g.contactLine[0], g.contactLine[1]);
    proofSegments.forEach((seg, i) => {
      if (g.proofSegments[i]) seg.set(g.proofSegments[i][0], g.proofSegments[i][1]);
      seg.show(g.circlesHighlight);
    });

    g.corners.forEach((p, i) => cornerDots[i].set(p));
    contactDot.set(g.contact);
    centreDot.set(g.rightCentre).show(g.circlesHighlight);
    bLabel.set(state.B);
    lLabel.set({ x: Core.OX - Core.LAYOUT.b, y: Core.OY });
    handle.set(state.B);

    say(Core.status(state, g), Core.result(state));
    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        B: state.B, m: g.m, tm: g.tm,
        leftEllipse: g.leftEllipse, rightEllipse: g.rightEllipse,
        lower: g.lower, upper: g.upper,
        squares: g.squaresHighlight, circles: g.circlesHighlight,
      });
    }
  }

  squaresBtn.addEventListener("click", () => {
    state = Core.withM(state, 1);
    render();
  });
  circlesBtn.addEventListener("click", () => {
    state = Core.withM(state, 0.5);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
