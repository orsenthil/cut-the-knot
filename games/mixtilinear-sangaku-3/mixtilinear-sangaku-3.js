"use strict";

/*
 * The drawing and input for Mixtilinear Sangaku 3.  All geometry lives in
 * mixtilinear-sangaku-3-core.js; this file only paints the triangle, its
 * circumcircle and the three corner circles on an SVG board and lets the
 * player drag A, B and C.  The two checkboxes are the applet's "Show names"
 * and "Check computations"; Reset and Even triangle are drawing aids.
 */

(function () {
  const Core = MixtilinearSangaku3Core;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const compareBox = document.getElementById("compare");
  const evenBtn = document.getElementById("evenBtn");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Back to front: soft fills, the triangle and circumcircle, the three
   * mixtilinear circles, optional construction guides, names, handles. */
  const fills = board.layer("fills");
  const base = board.layer("base");
  const circles = board.layer("circles");
  const guides = board.layer("guides");
  const labels = board.layer("labels");
  const handles = board.layer("handles");

  const fillA = board.circle(Core.START.A, 1, "fill-circle-a", fills);
  const fillB = board.circle(Core.START.B, 1, "fill-circle-b", fills);
  const fillC = board.circle(Core.START.C, 1, "fill-circle-c", fills);
  const triangle = board.polygon([Core.START.A, Core.START.B, Core.START.C], "triangle", base);
  const circumcircle = board.circle(Core.START.A, 1, "circumcircle", base);
  const circleA = board.circle(Core.START.A, 1, "circle-a", circles);
  const circleB = board.circle(Core.START.B, 1, "circle-b", circles);
  const circleC = board.circle(Core.START.C, 1, "circle-c", circles);

  const guideA = [0, 1].map(() => board.segment(Core.START.A, Core.START.B, "guide", guides));
  const guideB = [0, 1].map(() => board.segment(Core.START.B, Core.START.C, "guide", guides));
  const guideC = [0, 1].map(() => board.segment(Core.START.C, Core.START.A, "guide", guides));
  const vertexLabels = ["A", "B", "C"].map((name, i) =>
    board.label(Core.START[name], name, "vertex-label", -6, -10, labels));

  /** `#status` is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    if (!g) {
      for (const shape of [fillA, fillB, fillC, circumcircle, circleA, circleB, circleC, triangle]) shape.show(false);
      for (const seg of guideA.concat(guideB, guideC)) seg.show(false);
      vertexLabels.forEach((lab) => lab.show(false));
      for (const name of ["A", "B", "C"]) handlesByName[name].set(state[name]);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    const cmp = Core.compare(g);
    triangle.set([g.A, g.B, g.C]).show(true);
    circumcircle.set(g.circumcenter, g.circumRadius).show(true);

    const shapes = [
      [circleA, fillA, g.circleA, g.touchA],
      [circleB, fillB, g.circleB, g.touchB],
      [circleC, fillC, g.circleC, g.touchC],
    ];
    shapes.forEach(([outline, fill, c, touches], i) => {
      outline.set(c, c.r).show(true);
      fill.set(c, c.r).show(true);
      const segs = [guideA, guideB, guideC][i];
      segs[0].set(c, touches.p).show(state.options.names);
      segs[1].set(c, touches.q).show(state.options.names);
    });
    ["A", "B", "C"].forEach((name, i) => {
      vertexLabels[i].set(g[name]).show(state.options.names);
      handlesByName[name].set(g[name]);
    });

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C,
        circumcenter: g.circumcenter, circumRadius: g.circumRadius,
        incenter: g.incenter, inradius: g.inradius,
        circleA: g.circleA, circleB: g.circleB, circleC: g.circleC,
        touchA: g.touchA, touchB: g.touchB, touchC: g.touchC,
        sides: g.sides, angles: g.angles,
        diameters: { x: cmp.x, y: cmp.y, z: cmp.z },
        actual: cmp.actual, computed: cmp.computed, difference: cmp.difference,
        options: state.options,
      });
    }
  }

  /* The handles keep the same SVG nodes, so keyboard focus survives a redraw
   * even when the core rejects a move that would flatten the triangle. */
  const handlesByName = {};
  for (const name of ["A", "B", "C"]) {
    handlesByName[name] = board.handle(name, state[name], {
      r: 9, step: 3, shift: 15, layer: handles,
      label: "Vertex " + name + ". Drag it, or focus it and use the arrow keys to move it",
      describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y) + " on the board",
      clamp: (p) => Core.clampPoint(p) || state[name],
      onMove: (p, which) => {
        state = Core.move(state, which, p);
        render();
      },
    });
  }

  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "names", namesBox.checked);
    render();
  });
  compareBox.addEventListener("change", () => {
    state = Core.setOption(state, "compare", compareBox.checked);
    render();
  });

  /* An equilateral triangle makes x, y and z equal, so both versions of the
   * old rule give the same answer: a handy check on the printed formula. */
  evenBtn.addEventListener("click", () => {
    const R = 140;
    const centre = { x: Core.VIEW.width / 2, y: Core.VIEW.height / 2 };
    state = Core.start(state.options);
    state = Core.move(state, "A", { x: centre.x, y: centre.y - R });
    state = Core.move(state, "B", { x: centre.x + R * Math.sqrt(3) / 2, y: centre.y + R / 2 });
    state = Core.move(state, "C", { x: centre.x - R * Math.sqrt(3) / 2, y: centre.y + R / 2 });
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  board.onTheme(render);
  render();
})();
