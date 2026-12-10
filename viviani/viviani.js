"use strict";

/*
 * The page for Viviani: drawing and input only. The geometry lives in
 * viviani-core.js. An SVG board holds the fixed equilateral triangle ABC, a
 * shifted copy A'B'C' and the draggable point P with its three perpendicular
 * distances to the side lines. Three boxes reproduce the drawing's own
 * switches: names, the shifted statement copy, and the hint that makes the
 * equal pair PbL = PPa thick. Reset brings P back to its opening place.
 */

(function () {
  const Core = VivianiCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    shifted: board.layer("shifted"),
    main: board.layer("main"),
    feet: board.layer("feet"),
    equals: board.layer("equals"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let geometry = Core.compute(state);

  /** Status line; "done" is how a demo tells the player's record it was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Every object is made once and re-set on every redraw, so the handle
     keeps its keyboard focus while the rest of the picture changes. */
  const shiftedTri = board.polygon([state.P, state.P, state.P], "triangle-shifted", layers.shifted);
  const mainTri = board.polygon([Core.C, Core.A, Core.B], "triangle-main", layers.main);

  const feetSegs = {
    a: board.segment(state.P, state.P, "feetseg", layers.feet),
    b: board.segment(state.P, state.P, "feetseg", layers.feet),
    c: board.segment(state.P, state.P, "feetseg", layers.feet),
  };
  const psSeg = board.segment(state.P, state.P, "psseg", layers.shifted);
  const cqThin = board.segment(state.P, state.P, "cq-thin", layers.equals);
  const cqThick = board.segment(state.P, state.P, "partition-thick", layers.equals);
  const plThick = board.segment(state.P, state.P, "partition-thick", layers.equals);
  const pcThick = board.segment(state.P, state.P, "partition-thick", layers.equals);
  const equalThin = {
    pbl: board.segment(state.P, state.P, "equal-thin", layers.equals),
    pa: board.segment(state.P, state.P, "equal-thin", layers.equals),
  };
  const equalThick = {
    pbl: board.segment(state.P, state.P, "equal-thick", layers.equals),
    pa: board.segment(state.P, state.P, "equal-thick", layers.equals),
  };

  const footDots = {
    a: board.point(state.P, "footdot", 3.5, layers.dots),
    b: board.point(state.P, "footdot", 3.5, layers.dots),
    c: board.point(state.P, "footdot", 3.5, layers.dots),
  };
  const shiftedDots = {
    S: board.point(state.P, "shifteddot", 3.5, layers.dots),
    Q: board.point(state.P, "shifteddot", 3.5, layers.dots),
    L: board.point(state.P, "shifteddot", 3.5, layers.dots),
  };

  const labelDefs = {
    A: ["A", -20, 6], B: ["B", 10, 6], C: ["C", 10, -8], P: ["P", 10, 18],
    Pa: ["Pa", 10, -4], Pb: ["Pb", -30, 14], Pc: ["Pc", -8, 20],
    Ap: ["A′", -16, 22], Bp: ["B′", 10, 24], Cp: ["C′", -30, -8],
    Q: ["Q", -18, 18], S: ["S", -24, 6], L: ["L", -26, -8],
  };
  const labels = {};
  for (const key of Object.keys(labelDefs)) {
    const def = labelDefs[key];
    labels[key] = board.label(state.P, def[0], "geom-label point-label", def[1], def[2], layers.labels);
  }

  const handle = board.handle("P", state.P, {
    r: 11,
    step: 3,
    shift: 15,
    cls: "geom-handle",
    layer: layers.handles,
    label: "Point P. Drag it, or focus it and use the arrow keys to move it.",
    describe: (p) => {
      const g = Core.compute({ P: p });
      if (g.degenerate) return "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".";
      return "at board position " + Math.round(p.x) + ", " + Math.round(p.y) +
        ". Its distances to the three sides add to " + g.sum.toFixed(1) + ".";
    },
    clamp: (q) => ({
      x: Math.max(10, Math.min(Core.WIDTH - 10, q.x)),
      y: Math.max(10, Math.min(Core.HEIGHT - 10, q.y)),
    }),
    onMove: (p) => apply({ type: "point", name: "P", point: p }),
  });

  function statusText() {
    if (geometry.degenerate) return "Move P back onto the board.";
    const fmt = (v) => v.toFixed(1);
    let text = "Distances from P to BC, CA and AB are " +
      fmt(geometry.distances.a) + ", " + fmt(geometry.distances.b) + " and " +
      fmt(geometry.distances.c) + ". Together they make " + fmt(geometry.sum) + ". ";
    if (geometry.inside) {
      text += "That is exactly the altitude (" + fmt(geometry.altitude) + ").";
    } else {
      text += "P is outside the triangle, so the total is more than the altitude (" +
        fmt(geometry.altitude) + ").";
    }
    if (state.showStatement && state.showHint) {
      text += " The thick green segments PbL and PPa are equal.";
    }
    return text;
  }

  function showLabel(key, on) {
    labels[key].show(on);
  }

  function draw() {
    geometry = Core.compute(state);
    handle.set(state.P);

    if (geometry.degenerate) {
      for (const shape of [shiftedTri, psSeg, cqThin, cqThick, plThick, pcThick,
        equalThin.pbl, equalThin.pa, equalThick.pbl, equalThick.pa,
        footDots.a, footDots.b, footDots.c, shiftedDots.S, shiftedDots.Q, shiftedDots.L]) {
        shape.show(false);
      }
      for (const key of Object.keys(labels)) showLabel(key, false);
      return;
    }

    const g = geometry;
    const Cp = g.shifted.C;
    const Ap = g.shifted.A;
    const Bp = g.shifted.B;
    const statement = state.showStatement;
    const hint = statement && state.showHint;

    mainTri.set([Core.C, Core.A, Core.B]);
    shiftedTri.set([Cp, Ap, Bp]).show(statement);
    psSeg.set(state.P, g.S).show(statement);
    cqThin.set(Cp, g.Q).show(statement && !state.showHint);
    cqThick.set(Cp, g.Q).show(hint);
    plThick.set(state.P, g.L).show(hint);
    pcThick.set(state.P, g.feet.c).show(hint);
    equalThin.pbl.set(g.feet.b, g.L).show(statement && !state.showHint);
    equalThin.pa.set(state.P, g.feet.a).show(statement && !state.showHint);
    equalThick.pbl.set(g.feet.b, g.L).show(hint);
    equalThick.pa.set(state.P, g.feet.a).show(hint);

    for (const key of ["a", "b", "c"]) {
      feetSegs[key].set(state.P, g.feet[key]).show(true);
      footDots[key].set(g.feet[key]).show(true);
    }
    shiftedDots.S.set(g.S).show(statement);
    shiftedDots.Q.set(g.Q).show(statement);
    shiftedDots.L.set(g.L).show(statement);

    const points = {
      A: Core.A, B: Core.B, C: Core.C, P: state.P,
      Pa: g.feet.a, Pb: g.feet.b, Pc: g.feet.c,
      Ap: Ap, Bp: Bp, Cp: Cp, Q: g.Q, S: g.S, L: g.L,
    };
    for (const key of Object.keys(labels)) {
      labels[key].set(points[key]);
      const shiftedLabel = ["Ap", "Bp", "Cp", "Q", "S", "L"].includes(key);
      showLabel(key, state.showNames && (!shiftedLabel || statement));
    }
  }

  /* Redraw, speak the result and save the position for the player's record. */
  function render() {
    draw();
    for (const key of Object.keys(checkboxes)) {
      checkboxes[key].checked = state[key];
    }
    checkboxes.showHint.disabled = !state.showStatement;
    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      if (m.type === "point") handle.set(state.P);
      if (m.type === "option") render();
      return false;
    }
    state = next;
    render();
    if (note) say(note, Core.result(state));
    return true;
  }

  const checkboxes = {
    showNames: document.getElementById("namesBox"),
    showStatement: document.getElementById("statementBox"),
    showHint: document.getElementById("hintBox"),
  };
  for (const key of Object.keys(checkboxes)) {
    checkboxes[key].addEventListener("change", () => {
      apply({ type: "option", key, value: checkboxes[key].checked },
        checkboxes[key].checked
          ? "Showing " + checkboxes[key].dataset.label + "."
          : "Hid " + checkboxes[key].dataset.label + ".");
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    apply({ type: "reset" }, "Back to the opening point P.");
  });

  board.onTheme(() => draw());

  render();
})();
