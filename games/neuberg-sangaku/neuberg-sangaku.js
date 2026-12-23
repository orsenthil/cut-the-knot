"use strict";

/*
 * Browser UI for Neuberg Sangaku. All the geometry is in the DOM-free
 * neuberg-sangaku-core.js; this file only draws it and takes input.
 *
 * Drag A, B or C (or focus one and use the arrow keys) to reshape the
 * triangle. The applet's single option, "Show names", is a checkbox. Reset
 * puts back the equilateral triangle the applet starts from; that shape has
 * three equal excircles, so the fourth tangents cannot be computed and the
 * status line says so until a corner is moved.
 */

(() => {
  const C = NeubergSangakuCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesCheck");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board("board");
  const guides = board.layer("guides");
  const originals = board.layer("originals");
  const tangentLayer = board.layer("tangents");
  const neuberg = board.layer("neuberg");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = C.start();

  /** Status text; "win", "lose" and "done" are the record's end signals. */
  function say(text, kind) {
    statusEl.textContent = text;
    for (const k of ["win", "lose", "done"]) statusEl.classList.remove(k);
    if (kind) statusEl.classList.add(k);
  }

  /* Each object is created once and moved with .set(), so the keyboard focus
     on a handle survives every redraw. */
  const tri = board.polygon([state.A, state.B, state.C], "orig-tri", guides);
  const circum = board.circle(state.A, 1, "circum-circle", originals);
  const incirc = board.circle(state.A, 1, "in-circle", originals);
  const excircles = [0, 1, 2].map(() => board.circle(state.A, 1, "ex-circle", originals));
  const tangents = [0, 1, 2].map(() => board.line(state.A, state.B, "fourth-tangent", tangentLayer));
  const connectors = [[0, 4], [1, 3], [2, 5]].map(() =>
    board.segment(state.A, state.B, "connector", tangentLayer));
  const newTri = board.polygon([state.A, state.B, state.C], "new-tri", neuberg);
  const innerCircle = board.circle(state.A, 1, "inner-circle", neuberg);
  const outerCircle = board.circle(state.A, 1, "outer-circle", neuberg);
  const exDots = [0, 1, 2].map(() => board.point(state.A, "ex-dot", 4, dots));
  const newDots = [0, 1, 2].map(() => board.point(state.A, "new-dot", 4, dots));
  const centreDot = board.point(state.A, "centre-dot", 5, dots);
  const inDot = board.point(state.A, "in-dot", 3.5, dots);

  const shown = { A: "A", B: "B", C: "C", Ap: "A'", Bp: "B'", Cp: "C'" };
  const offsets = { A: [-15, -10], B: [-15, 19], C: [8, -9],
    Ap: [-22, -9], Bp: [-22, -9], Cp: [-22, -9] };
  const labelsOn = Object.fromEntries(Object.keys(shown).map((name) => [name,
    board.label(state.A, shown[name], "pt-label", offsets[name][0], offsets[name][1], labels)]));
  function place(name, p) {
    labelsOn[name].show(Boolean(p));
    if (p) labelsOn[name].set(p, shown[name], offsets[name][0], offsets[name][1]);
  }

  const clamp = (p) => ({
    x: Math.max(C.EDGE, Math.min(C.VIEW.width - C.EDGE, p.x)),
    y: Math.max(C.EDGE, Math.min(C.VIEW.height - C.EDGE, p.y)),
  });
  const describe = (p, name) => `at ${p.x.toFixed(0)}, ${p.y.toFixed(0)} in the drawing`;
  const onMove = (p, name) => {
    state = C.moveVertex(state, name, p);
    render();
  };
  const handles = {
    A: board.handle("A", state.A, { r: 8, step: 5, layer: handlesLayer, clamp, describe, onMove,
      label: "Corner A. Drag it, or focus it and use the arrow keys to move it." }),
    B: board.handle("B", state.B, { r: 8, step: 5, layer: handlesLayer, clamp, describe, onMove,
      label: "Corner B. Drag it, or focus it and use the arrow keys to move it." }),
    C: board.handle("C", state.C, { r: 8, step: 5, layer: handlesLayer, clamp, describe, onMove,
      label: "Corner C. Drag it, or focus it and use the arrow keys to move it." }),
  };

  function render() {
    const g = C.geometry(state);
    const cl = C.claims(state);
    for (const name of ["A", "B", "C"]) {
      handles[name].set(state[name]);
      place(name, state.options.names ? state[name] : null);
    }

    tri.set([g.A, g.B, g.C]).show(true);
    circum.set(g.circumcircle.center, g.circumcircle.radius);
    incirc.set(g.incircle.center, g.incircle.radius);
    g.excircles.forEach((c, i) => excircles[i].set(c.center, c.radius));
    g.excenters.forEach((p, i) => exDots[i].set(p).show(true));
    inDot.set(g.I).show(true);

    const drawable = g.valid;
    tangents.forEach((shape, i) => shape.show(drawable && Boolean(g.tangents[i])));
    if (drawable) {
      g.tangents.forEach((l, i) => tangents[i].set(l.p, l.q));
      [[0, 4], [1, 3], [2, 5]].forEach(([i, j], k) => {
        connectors[k].set(g.feet[i], g.feet[j]);
      });
    }
    connectors.forEach((shape) => shape.show(drawable));
    newTri.show(drawable);
    innerCircle.show(drawable);
    outerCircle.show(drawable);
    newDots.forEach((d) => d.show(drawable));
    centreDot.show(drawable);
    for (const name of ["Ap", "Bp", "Cp"]) place(name, false);
    if (drawable) {
      newTri.set([g.Ap, g.Bp, g.Cp]);
      innerCircle.set(g.inner.center, g.inner.radius);
      outerCircle.set(g.outer.center, g.outer.radius);
      [g.Ap, g.Bp, g.Cp].forEach((p, i) => newDots[i].set(p));
      centreDot.set(g.outer.center);
      if (state.options.names) {
        place("Ap", g.Ap); place("Bp", g.Bp); place("Cp", g.Cp);
      }
    }

    if (!drawable) {
      const equalEx = g.excircles.every((c) =>
        Math.abs(c.radius - g.excircles[0].radius) < 1e-6);
      say(equalEx
        ? "The three excircles are the same size here: the fourth tangents cannot be drawn. Drag a corner to make a different triangle."
        : "The fourth tangents are parallel or too close to meet. Move a corner to draw them again.");
    } else if (cl.acute) {
      say(`r' = ${g.inner.radius.toFixed(2)} = 2R + r = ${cl.twoRPlusR.toFixed(2)}. The two circle centres coincide (gap ${cl.gap.toExponential(1)}).`);
    } else {
      say(`The circle at the excentres' circumcentre has radius 2R + r = ${cl.twoRPlusR.toFixed(2)} and touches all three fourth tangents, but here it is an excircle of A'B'C': its inradius is ${g.inner.radius.toFixed(2)}.`);
    }

    // The position, for the player's record and the tutor (board units).
    if (window.Track) window.Track.state(state);
  }

  namesBox.checked = state.options.names;
  namesBox.addEventListener("change", () => {
    state = C.setOption(state, "names", namesBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = C.start();
    namesBox.checked = state.options.names;
    render();
  });

  board.onTheme(render);
  render();
})();
