"use strict";

/*
 * The page for Pompeiu's Theorem, second applet: drawing and input only; the
 * construction lives in pompeiu-2-core.js. A, B and C are the applet's fixed
 * equilateral triangle, so P is the only handle. The five buttons mirror the
 * applet's five checkboxes; the two extra buttons make the flat circumcircle
 * case easy to reach and restore the opening picture. There is no win or loss:
 * any change marks the picture as explored.
 */

(function () {
  const Core = Pompeiu2Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    circle: board.layer("circle"),
    guides: board.layer("guides"),
    base: board.layer("base"),
    first: board.layer("first"),
    second: board.layer("second"),
    propeller: board.layer("propeller"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the record's "done" marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const circle = board.circle(state.A, Core.RADIUS, "circumcircle", layers.circle);
  const rays = ["PA", "PB", "PC"].map(() => board.segment(state.P, state.A, "p-ray", layers.guides));
  const baseSides = ["AB", "BC", "CA"].map(() => board.segment(state.A, state.B, "base-side", layers.guides));
  const parallels = [0, 1, 2, 3, 4, 5].map(() =>
    board.segment(state.P, state.A, "parallel-guide", layers.guides));
  const firstSides = ["ApBp", "BpCp", "CpAp"].map(() =>
    board.segment(state.A, state.B, "first-side", layers.first));
  const secondSides = ["AqBq", "BqCq", "CqAq"].map(() =>
    board.segment(state.A, state.B, "second-side", layers.second));
  const propArms = [0, 1, 2].map(() => board.segment(state.A, state.B, "prop-arm", layers.propeller));
  const propCore = [0, 1, 2].map(() => board.segment(state.A, state.B, "prop-core", layers.propeller));

  function dotsFor(names, cls, radius) {
    return names.map(() => board.point(state.P, cls, radius, layers.dots));
  }
  const baseDots = dotsFor(["A", "B", "C"], "base-dot", 5);
  const firstDots = dotsFor(Core.FIRST_NAMES, "first-dot", 5);
  const secondDots = dotsFor(Core.SECOND_NAMES, "second-dot", 5);
  const propDots = dotsFor(Core.MID_NAMES, "prop-dot", 4);

  const offsets = {
    A: [-16, -9], B: [-16, 22], C: [-16, -9], P: [9, -10],
    Ap: [7, -7], Bp: [7, -7], Cp: [7, -7],
    Aq: [7, 18], Bq: [7, 18], Cq: [7, 18],
    At: [7, -8], Bt: [7, -8], Ct: [7, -8],
  };
  const labelText = { At: "Aₜ", Bt: "Bₜ", Ct: "Cₜ" };
  const labels = {};
  for (const name of ["A", "B", "C", "P", ...Core.FIRST_NAMES, ...Core.SECOND_NAMES, ...Core.MID_NAMES]) {
    labels[name] = board.label(state.P, name, "point-label", offsets[name][0], offsets[name][1], layers.labels);
  }

  const handle = board.handle("P", state.P, {
    r: 9, step: 3, shift: 5,
    cls: "geom-handle p-handle",
    layer: layers.handles,
    label: "Point P. Drag it, or focus it and use the arrow keys to move it. Hold Shift for bigger steps.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => Core.clampPoint(q),
    onMove: (p) => apply({ type: "point", name: "P", point: p }),
  });

  const buttons = {
    names: document.getElementById("namesBtn"),
    first: document.getElementById("firstBtn"),
    second: document.getElementById("secondBtn"),
    propeller: document.getElementById("propellerBtn"),
    hint: document.getElementById("hintBtn"),
  };
  for (const key of Core.OPTIONS) {
    buttons[key].addEventListener("click", () =>
      apply({ type: "toggle", name: key, value: !state.show[key] }));
  }
  document.getElementById("circleBtn").addEventListener("click", () => {
    // A convenient point of the circumcircle, well inside the board: the
    // three lengths then lie on one straight line.
    const angle = -Math.PI / 6;
    apply({
      type: "point", name: "P",
      point: {
        x: Core.CENTRE.x + Core.RADIUS * Math.cos(angle),
        y: Core.CENTRE.y + Core.RADIUS * Math.sin(angle),
      },
    }, "P is on the circumcircle: PA, PB and PC fit on one straight line.");
  });
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening triangle; your button choices stay."));

  function statusText(g) {
    const at = "P is at (" + Math.round(g.P.x) + ", " + Math.round(g.P.y) + "). ";
    if (g.degenerate) {
      return at + "P is on the circumcircle, so the Pompeiu triangle has collapsed to a straight line.";
    }
    if (state.show.first && state.show.second) {
      return at + "Both triangles have sides PA, PB and PC; a 60-degree turn about P carries one onto the other.";
    }
    if (state.show.first) {
      return at + "A'B'C' has sides PC, PA and PB — Pompeiu's triangle.";
    }
    if (state.show.second) {
      return at + "A''B''C'' has the same three sides: PA, PB and PC.";
    }
    return at + "Drag P around, then show a triangle to see the three lengths become its sides.";
  }

  function place(shape, points, show) {
    shape.forEach((s, i) => {
      if (points[i]) s.set(points[i].a, points[i].b);
      s.show(show && !!points[i] && Core.finite(points[i].a) && Core.finite(points[i].b));
    });
  }
  const pair = (a, b) => ({ a, b });

  /** Redraw, speak and save the position for the record and the tutor. */
  function render(note) {
    const g = Core.compute(state);
    circle.set(g.circle.centre, g.circle.r);
    [g.A, g.B, g.C].forEach((vertex, i) => rays[i].set(g.P, vertex));
    place(baseSides, [pair(g.A, g.B), pair(g.B, g.C), pair(g.C, g.A)], true);

    const guides = [
      pair(g.P, g.first.Ap), pair(g.P, g.first.Bp), pair(g.P, g.first.Cp),
      pair(g.P, g.second.Aq), pair(g.P, g.second.Bq), pair(g.P, g.second.Cq),
    ];
    place(parallels, guides, state.show.hint === false && (state.show.first || state.show.second));
    place(firstSides, [pair(g.first.Ap, g.first.Bp), pair(g.first.Bp, g.first.Cp),
      pair(g.first.Cp, g.first.Ap)], state.show.first);
    place(secondSides, [pair(g.second.Aq, g.second.Bq), pair(g.second.Bq, g.second.Cq),
      pair(g.second.Cq, g.second.Aq)], state.show.second);
    place(propArms, [pair(g.second.Aq, g.first.Bp), pair(g.second.Bq, g.first.Cp),
      pair(g.second.Cq, g.first.Ap)], state.show.propeller);
    place(propCore, [pair(g.mids.At, g.mids.Bt), pair(g.mids.Bt, g.mids.Ct),
      pair(g.mids.Ct, g.mids.At)], state.show.propeller);

    const dotGroups = [
      [baseDots, [g.A, g.B, g.C], true],
      [firstDots, [g.first.Ap, g.first.Bp, g.first.Cp], state.show.first],
      [secondDots, [g.second.Aq, g.second.Bq, g.second.Cq], state.show.second],
      [propDots, [g.mids.At, g.mids.Bt, g.mids.Ct], state.show.propeller],
    ];
    for (const [shapes, points, show] of dotGroups) {
      shapes.forEach((s, i) => {
        s.set(points[i]);
        s.show(show && Core.finite(points[i]));
      });
    }

    for (const key of Core.OPTIONS) {
      buttons[key].setAttribute("aria-pressed", String(state.show[key]));
    }
    const shown = {
      A: true, B: true, C: true, P: true,
      Ap: state.show.first, Bp: state.show.first, Cp: state.show.first,
      Aq: state.show.second, Bq: state.show.second, Cq: state.show.second,
      At: state.show.propeller, Bt: state.show.propeller, Ct: state.show.propeller,
    };
    const points = { A: g.A, B: g.B, C: g.C, P: g.P, ...g.first, ...g.second, ...g.mids };
    for (const name of Object.keys(labels)) {
      labels[name].set(points[name]);
      labels[name].textContent = labelText[name] || name;
      labels[name].show(state.show.names && shown[name] && Core.finite(points[name]));
    }
    handle.set(state.P);

    say(note || statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render(note);
  }

  // The classes read the site's tokens, but a redraw keeps saved position and
  // focus in step when the theme flips.
  board.onTheme(() => render());
  render();
})();
