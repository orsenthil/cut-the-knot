"use strict";

/*
 * The page for Other Twins: drawing and input only; the geometry is in
 * other-twins-core.js. Three focusable handles A, C and B sit on the
 * baseline of an arbelos. The two equal twins, the circle on diameter CD
 * (Proposition 4's "big brother") and the smallest circle around the twins
 * are drawn once and updated in place, so dragging never loses focus.
 * The status line reports the radii and areas so the equality can be read.
 */

(function () {
  const Core = OtherTwinsCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const midBtn = document.getElementById("midBtn");
  const namesChk = document.getElementById("namesChk");
  const board = Geom.board(document.getElementById("board"));

  const fills = board.layer("fills");
  const arcs = board.layer("arcs");
  const guides = board.layer("guides");
  const circles = board.layer("circles");
  const markers = board.layer("markers");
  const labels = board.layer("labels");
  const handles = board.layer("handles");

  /** A filled upper semicircle closed along its diameter. */
  function semiShape(cls, layer) {
    const node = board.el("path", null, cls, layer);
    return {
      node: node,
      set: (c, r) => {
        node.setAttribute("d",
          `M ${c.x - r} ${c.y} A ${r} ${r} 0 0 1 ${c.x + r} ${c.y} Z`);
        return node;
      },
    };
  }

  let state = Core.start({});
  const first = Core.geometry(state);

  const bigFill = semiShape("arbelos-big", fills);
  const leftFill = semiShape("arbelos-cut", fills);
  const rightFill = semiShape("arbelos-cut", fills);
  const bigArc = board.arc(first.O, first.r, Math.PI, 2 * Math.PI, "outline", arcs);
  const leftArc = board.arc(first.O1, first.r1, Math.PI, 2 * Math.PI, "outline", arcs);
  const rightArc = board.arc(first.O2, first.r2, Math.PI, 2 * Math.PI, "outline", arcs);

  const diameter = board.segment(first.A, first.B, "diameter", guides);
  const upright = board.segment(first.C, first.D, "upright", guides);
  const twinLeft = board.circle(first.leftTwin.center, first.t, "twin-circle", circles);
  const twinRight = board.circle(first.rightTwin.center, first.t, "twin-circle", circles);
  const brother = board.circle(first.brother.center, first.brother.radius, "brother-circle", circles);
  const enclosing = board.circle(first.enclosing.center, first.enclosing.radius, "enclosing-circle", circles);

  const twinDots = [0, 1].map(() => board.point(first.leftTwin.center, "center-dot", 3, markers));
  const apexDot = board.point(first.D, "apex-dot", 3, markers);

  const labelA = board.label(first.A, "A", "point-label", -7, 17, labels);
  const labelB = board.label(first.B, "B", "point-label", -2, 17, labels);
  const labelC = board.label(first.C, "C", "point-label", -7, 17, labels);
  const labelD = board.label(first.D, "D", "point-label", -14, -6, labels);

  /** Keep a dragged or arrow-keyed point on the baseline in its own order. */
  function clampPoint(q, name) {
    const next = Core.setPoint(state, name, q.x);
    const s = Core.start(next);
    return {
      x: name === "A" ? s.ax : name === "B" ? s.bx : s.cx,
      y: Core.BASE_Y,
    };
  }

  function onMove(p, name) {
    state = Core.setPoint(state, name, p.x);
    render();
  }

  const aHandle = board.handle("A", first.A, {
    r: 9, step: 4, shift: 20, layer: handles, clamp: clampPoint, onMove: onMove,
    label: "Point A, the left end of the diameter. Drag it, or focus it and press the arrow keys.",
  });
  const cHandle = board.handle("C", first.C, {
    r: 9, step: 4, shift: 20, layer: handles, clamp: clampPoint, onMove: onMove,
    label: "Point C, where the two small semicircles meet. Drag it, or focus it and press the arrow keys.",
  });
  const bHandle = board.handle("B", first.B, {
    r: 9, step: 4, shift: 20, layer: handles, clamp: clampPoint, onMove: onMove,
    label: "Point B, the right end of the diameter. Drag it, or focus it and press the arrow keys.",
  });

  /**
   * The shared status line. "win", "lose" and "done" are how the player's
   * record learns a play ended; this is a picture with no win or loss, so the
   * measurements are reported with no kind.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const fmt = (v) => v.toFixed(1);

  function render() {
    const g = Core.geometry(state);

    bigFill.set(g.O, g.r);
    leftFill.set(g.O1, g.r1);
    rightFill.set(g.O2, g.r2);
    bigArc.set(g.O, g.r, Math.PI, 2 * Math.PI);
    leftArc.set(g.O1, g.r1, Math.PI, 2 * Math.PI);
    rightArc.set(g.O2, g.r2, Math.PI, 2 * Math.PI);

    diameter.set(g.A, g.B);
    upright.set(g.C, g.D);
    twinLeft.set(g.leftTwin.center, g.t);
    twinRight.set(g.rightTwin.center, g.t);
    brother.set(g.brother.center, g.brother.radius);
    enclosing.set(g.enclosing.center, g.enclosing.radius);
    twinDots[0].set(g.leftTwin.center);
    twinDots[1].set(g.rightTwin.center);
    apexDot.set(g.D);

    labelA.set(g.A, "A", -7, 17);
    labelB.set(g.B, "B", -2, 17);
    labelC.set(g.C, "C", -7, 17);
    labelD.set(g.D, "D", -14, -6);
    labels.style.display = namesChk.checked ? "" : "none";

    aHandle.set(g.A);
    cHandle.set(g.C);
    bHandle.set(g.B);

    say("Twin circles: radius " + fmt(g.t) +
      ". Circle on CD: radius " + fmt(g.brother.radius) + ", area " + fmt(g.brotherArea) +
      ". Smallest circle around the twins: radius " + fmt(g.enclosing.radius) +
      ", area " + fmt(g.enclosingArea) + " — the same size.");

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start({});
    render();
  });
  midBtn.addEventListener("click", () => {
    state = Core.setPoint(state, "C", (state.ax + state.bx) / 2);
    render();
  });
  namesChk.addEventListener("change", render);
  board.onTheme(() => render());

  render();
})();
