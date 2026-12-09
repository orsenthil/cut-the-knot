"use strict";

/*
 * The page for Two Butterflies 3: drawing and input only. The geometry
 * lives in two-butterflies-3-core.js. Twelve focusable handles ride on
 * the board: four blue points on the blue circle, four red points on
 * the red circle, and the centre C and rim point B of each circle
 * sliding along the middle row. The black line is the radical axis;
 * the blue and red dots where the sides meet it are there to be
 * overlaid, as the applet's own message puts it.
 */

(function () {
  const Core = TwoButterflies3Core;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  const layers = {
    circles: board.layer("circles"),
    radii: board.layer("radii"),
    sides: board.layer("sides"),
    radical: board.layer("radical"),
    dots: board.layer("dots"),
    handles: board.layer("handles"),
  };

  /**
   * The status line also tells the player's record how the exploration
   * ended. "done" is the only result a demo can have.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Create each SVG object once; redraw with .set(...) so focus survives. */
  const circleP = board.circle(state.CP, 100, "tb-circle-blue", layers.circles);
  const circleQ = board.circle(state.CQ, 90, "tb-circle-red", layers.circles);
  const radiusP = board.segment(state.CP, state.BP, "tb-radius", layers.radii);
  const radiusQ = board.segment(state.CQ, state.BQ, "tb-radius", layers.radii);
  const sidesP = Core.PAIRS.map(() => board.segment(state.P[0], state.P[1], "tb-side-blue", layers.sides));
  const sidesQ = Core.PAIRS.map(() => board.segment(state.Q[0], state.Q[1], "tb-side-red", layers.sides));
  const radicalLine = board.line(state.CP, state.CP, "tb-radical", layers.radical);
  const dotsP = [0, 1, 2, 3].map(() => board.point(state.P[0], "tb-dot-blue", 5, layers.dots));
  const dotsQ = [0, 1, 2, 3].map(() => board.point(state.Q[0], "tb-dot-red", 5, layers.dots));

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render();
  }

  const describe = (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y);
  const handles = {};

  for (let i = 0; i < 4; i++) {
    const name = "P" + (i + 1);
    handles[name] = board.handle(name, state.P[i], {
      r: 11, step: 2, shift: 10, layer: layers.handles, cls: "tb-handle tb-handle-blue",
      label: "Blue point " + (i + 1) + " on the blue circle. Drag it, or focus it and use the arrow keys to move it.",
      describe: describe,
      clamp: (p) => Core.projectOnCircle(p, Core.circleOf(state, "P")),
      onMove: (p) => apply({ type: "point", name: name, point: p }),
    });
    const qname = "Q" + (i + 1);
    handles[qname] = board.handle(qname, state.Q[i], {
      r: 11, step: 2, shift: 10, layer: layers.handles, cls: "tb-handle tb-handle-red",
      label: "Red point " + (i + 1) + " on the red circle. Drag it, or focus it and use the arrow keys to move it.",
      describe: describe,
      clamp: (p) => Core.projectOnCircle(p, Core.circleOf(state, "Q")),
      onMove: (p) => apply({ type: "point", name: qname, point: p }),
    });
  }

  const rowHandles = [
    ["BP", "blue", "Blue rim point B on the middle row. Drag it left or right, or focus it and use the arrow keys, to change the blue circle's radius."],
    ["CP", "blue", "Blue centre C on the middle row. Drag it left or right, or focus it and use the arrow keys, to move the blue circle."],
    ["BQ", "red", "Red rim point B on the middle row. Drag it left or right, or focus it and use the arrow keys, to change the red circle's radius."],
    ["CQ", "red", "Red centre C on the middle row. Drag it left or right, or focus it and use the arrow keys, to move the red circle."],
  ];
  for (const [name, colour, label] of rowHandles) {
    handles[name] = board.handle(name, state[name], {
      r: 10, step: 2, shift: 10, layer: layers.handles,
      cls: "tb-handle tb-handle-" + colour,
      label: label,
      describe: describe,
      clamp: (p) => ({
        x: Math.max(0, Math.min(Core.WIDTH, p.x)),
        y: state[name].y,
      }),
      onMove: (p) => apply({ type: "handle", name: name, point: p }),
    });
  }

  function showDot(shape, p) {
    shape.show(Core.finite(p));
    if (Core.finite(p)) shape.set(p);
  }

  /** Redraw everything from `state`, speak it, and save it for the tutor. */
  function render() {
    const g = Core.compute(state);

    circleP.set(g.circleP.center, g.circleP.radius);
    circleQ.set(g.circleQ.center, g.circleQ.radius);
    radiusP.set(state.CP, state.BP);
    radiusQ.set(state.CQ, state.BQ);
    Core.PAIRS.forEach(([i, j], k) => {
      sidesP[k].set(state.P[i], state.P[j]);
      sidesQ[k].set(state.Q[i], state.Q[j]);
    });
    radicalLine.show(Boolean(g.radical));
    if (g.radical) radicalLine.set(g.radical.p, g.radical.q);
    g.PP.forEach((p, k) => showDot(dotsP[k], p));
    g.QQ.forEach((p, k) => showDot(dotsQ[k], p));

    for (let i = 0; i < 4; i++) {
      handles["P" + (i + 1)].set(state.P[i]);
      handles["Q" + (i + 1)].set(state.Q[i]);
    }
    for (const name of ["BP", "CP", "BQ", "CQ"]) handles[name].set(state[name]);

    const doneKind = Core.result(state) ? "done" : null;
    if (!g.radical) {
      say("The two centres sit on top of each other, so there is no black line. Drag a centre point C left or right along the middle row.", doneKind);
    } else if (!g.defined) {
      say("Try to overlay blue and red dots on black line. One side runs parallel to the black line, so it has no dot — drag a point a little.", doneKind);
    } else if (g.finished && g.allCorresponding) {
      say("Blue and red dots overlay on the black line — all four pairs meet. The theorem says matching the first three pairs is enough.", "done");
    } else if (g.finished) {
      say("The first three blue dots overlay red dots on the black line.", "done");
    } else if (doneKind) {
      say("You overlaid the dots once. Try to overlay blue and red dots on black line again, or press Reset for a fresh picture.", "done");
    } else {
      say("Try to overlay blue and red dots on black line. " + g.firstThreeMatched +
        " of the first three pairs meet so far. Drag points around their circles, or slide C or B along the middle row.", null);
    }

    if (window.Track) window.Track.state(state);
  }

  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  board.onTheme(() => render());
  render();
})();
