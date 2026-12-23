"use strict";

/*
 * Napoleon from a Reflected Triangle: drawing and input only.  The geometry
 * is in nap-from-prop-1-core.js.
 *
 * The stage is one SVG, 400 x 250 like the applet's canvas.  Three handles
 * are the corners of the red triangle; a small dot marks the fixed point O.
 * The shapes are created once and only updated, so a dragged corner keeps
 * keyboard focus.  The blue triangle (the midpoints of the "joints") is
 * always drawn, as in the applet; the five check boxes switch the rest.
 */

(function () {
  const Core = NapFromProp1Core;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const boxes = {};
  for (const key of Core.OPTION_KEYS) boxes[key] = document.getElementById(key);
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Back to front: Napoleon construction, copies, joints, the two triangles, dots. */
  const napLayer = board.layer("napoleon");
  const copyLayer = board.layer("copies");
  const jointLayer = board.layer("joints");
  const mainLayer = board.layer("triangles");
  const dotLayer = board.layer("dots");
  const top = board.layer("handles");

  const origin = board.point(Core.CENTER, "origin", 3, dotLayer);
  const originLabel = board.label(Core.CENTER, "O", "point-label", 6, -6, dotLayer);

  const napSides = [0, 1, 2].map(() => [
    board.segment(Core.CENTER, Core.CENTER, "nap-side", napLayer),
    board.segment(Core.CENTER, Core.CENTER, "nap-side", napLayer),
  ]);
  const napTriangle = board.polygon([Core.CENTER, Core.CENTER, Core.CENTER], "nap-triangle", napLayer);
  const reflected = board.polygon([Core.CENTER, Core.CENTER, Core.CENTER], "reflected", copyLayer);
  const turned = board.polygon([Core.CENTER, Core.CENTER, Core.CENTER], "turned", copyLayer);
  const joints = [0, 1, 2].map(() => board.segment(Core.CENTER, Core.CENTER, "joint", jointLayer));
  const red = board.polygon([Core.CENTER, Core.CENTER, Core.CENTER], "red", mainLayer);
  const blue = board.polygon([Core.CENTER, Core.CENTER, Core.CENTER], "blue", mainLayer);
  const jointDots = [0, 1, 2].map(() => board.point(Core.CENTER, "joint-dot", 3, dotLayer));

    const handles = [0, 1, 2].map((i) => board.handle(String(i), state.points[i], {
    step: 5, shift: 15, r: 9, layer: top,
    clamp: (p) => Core.clamp(p),
    label: `Corner ${i + 1} of the red triangle. Drag it, or focus it and use the arrow keys.`,
    onMove: (p, which) => {
      state = Core.move(state, Number(which), p);
      render();
    },
  }));

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    const o = state.options;
    handles.forEach((h, i) => h.set(state.points[i]));
    red.set(g.P);
    blue.set(g.joints);
    reflected.show(o.rotated).set(g.M);
    turned.show(o.reflected).set(g.B);
    for (let i = 0; i < 3; i++) {
      joints[i].show(o.joints).set(g.M[i], g.B[(i + 1) % 3]);
      jointDots[i].show(o.joints).set(g.joints[i]);
      napSides[i][0].show(o.napoleon).set(g.P[i], g.apexes[i]);
      napSides[i][1].show(o.napoleon).set(g.P[(i + 1) % 3], g.apexes[i]);
    }
    napTriangle.show(o.napoleon).set(g.centres);

    /* The applet's "Show rotated" box draws the reflected copy and its "Show X" box the
       copy turned 60 degrees (ids rotated and reflected). Say in words what is on show; "done" once the player has tried something. */
    say(Core.describe(state), state.explored ? "done" : null);
    if (window.Track) {
      window.Track.state({
        O: g.O, points: g.P, reflected: g.M, turned: g.B, joints: g.joints,
        napoleon: g.centres, options: o,
      });
    }
  }

  function syncBoxes() {
    for (const key of Core.OPTION_KEYS) boxes[key].checked = state.options[key];
  }

  for (const key of Core.OPTION_KEYS) {
    boxes[key].addEventListener("change", () => {
      state = Core.setOption(state, key, boxes[key].checked);
      /* As in the applet, ticking "Fix center" changes nothing until the next drag. */
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state, {});
    syncBoxes();
    render();
  });

  board.onTheme(render);
  syncBoxes();
  render();
})();
