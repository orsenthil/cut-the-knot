"use strict";

/*
 * The page for Orthocenters of Two Triangles Sharing Circumcenter and Base:
 * drawing and input only. All the geometry is in
 * orthocenters-in-two-triangles-core.js.
 *
 * The SVG holds the common circumcircle and four draggable points A, B, C and
 * D on it: ABC and ABD share the base AB. The panel reproduces the applet's
 * "1 point"/"2 points" radio choice and its names, statement, premise and hint
 * boxes, plus a Reset button. Every SVG object is created once and only moved
 * with .set(), so a focused handle keeps its keyboard focus as the picture
 * changes. Nothing can be won or lost; the status line measures the claim.
 */

(function () {
  const Core = OrthocentersInTwoTrianglesCore;
  const statusEl = document.getElementById("status");
  const boxes = {
    onePoint: document.getElementById("modeOne"),
    showNames: document.getElementById("namesBox"),
    showStatement: document.getElementById("statementBox"),
    showPremise: document.getElementById("premiseBox"),
    showHint: document.getElementById("hintBox"),
  };
  const twoRadio = document.getElementById("modeTwo");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /** The line under the picture. "done" is how a demo tells the record it was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const board = Geom.board(document.getElementById("board"));
  const base = board.layer("base");
  const triangles = board.layer("triangles");
  const premiseLayer = board.layer("premise");
  const hintLayer = board.layer("hint");
  const statementLayer = board.layer("statement");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const tops = board.layer("handles");

  const circle = board.circle(state.centre, state.radius, "circumcircle", base);
  const triABC = board.polygon([state.A, state.B, state.C], "triangle tri-abc", triangles);
  const triABD = board.polygon([state.A, state.B, state.D], "triangle tri-abd", triangles);

  /* Premise: the two altitudes of each triangle, the altitude HP and the four
     right-angle marks that say OM and CP are perpendicular to the base. */
  const altitudes = Array.from({ length: 6 }, () =>
    board.line(state.A, state.B, "altitude", premiseLayer));
  const altitudeHP = board.segment(state.C, state.C, "altitude-c", premiseLayer);
  const rightAngles = [
    board.rightAngle(state.A, state.B, state.C, 10, "right-angle", premiseLayer),
    board.rightAngle(state.A, state.B, state.C, 10, "right-angle", premiseLayer),
    board.rightAngle(state.A, state.B, state.C, 10, "right-angle", premiseLayer),
    board.rightAngle(state.A, state.B, state.C, 10, "right-angle", premiseLayer),
  ];

  /* Hint: O-H and C-M in blue, and either the medial triangle MNS or the
     segments HC, KD and MO in orange, as in the applet's two hint modes. */
  const hintBlue = [
    board.segment(state.centre, state.C, "hint-line hint-blue", hintLayer),
    board.segment(state.C, state.C, "hint-line hint-blue", hintLayer),
  ];
  const medial = board.polygon([state.A, state.B, state.C], "medial", hintLayer);
  const hintOrange = [
    board.segment(state.C, state.C, "hint-line hint-orange", hintLayer),
    board.segment(state.C, state.C, "hint-line hint-orange", hintLayer),
    board.segment(state.C, state.C, "hint-line hint-orange", hintLayer),
  ];

  /* Statement: the equal segments CH, DK, CD and HK in two-point mode; OM,
     OQ, MH, CQ and QH in one-point mode. The short crossbars are the applet's
     LineID ticks: one tick for the equal pair CD = HK, two for CH = DK. */
  const statementOne = [
    board.segment(state.centre, state.C, "statement-line", statementLayer),
    board.segment(state.C, state.C, "statement-line", statementLayer),
  ];
  const statementTwo = [
    board.segment(state.C, state.C, "statement-line", statementLayer),
    board.segment(state.C, state.C, "statement-line", statementLayer),
  ];
  const claimLines = [
    board.segment(state.C, state.D, "claim-line", statementLayer),
    board.segment(state.C, state.D, "claim-line", statementLayer),
  ];
  const ticks = Array.from({ length: 8 }, () =>
    board.segment(state.A, state.B, "tick", statementLayer));

  const dotSpecs = {
    H: ["ortho-dot", -9, -9], K: ["ortho-dot", 7, 6],
    M: ["mid-dot", -10, 15], O: ["centre-dot", 8, -8],
    G: ["hint-dot", 8, 15], Q: ["hint-dot", 7, -9],
  };
  const dotsById = {};
  const labelsById = {};
  for (const name of Object.keys(dotSpecs)) {
    const [cls] = dotSpecs[name];
    dotsById[name] = board.point(state.A, cls, 4.2, dots);
    labelsById[name] = board.label(state.A, name, "point-label", dotSpecs[name][1],
      dotSpecs[name][2], labels);
  }
  const pointLabels = {};
  for (const name of Core.NAMES) {
    pointLabels[name] = board.label(state[name], name, "point-label", name === "A" ? -13 : 7,
      name === "B" ? 13 : -11, labels);
  }

  const handles = {};
  for (const name of Core.NAMES) {
    const triangle = name === "D" ? "ABD" : "ABC";
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 4,
      shift: 5,
      layer: tops,
      cls: "geom-handle corner-handle",
      label: `Point ${name} of triangle ${triangle}. Drag it, or focus it and use the arrow keys to move it along the circle`,
      describe: (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down in the drawing`,
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => {
        state = Core.movePoint(state, which, p);
        render();
      },
    });
  }

  /** One tick crossbar of length 8, perpendicular to p->q at its midpoint. */
  function putTick(shape, p, q, offset) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const mx = (p.x + q.x) / 2 + nx * offset;
    const my = (p.y + q.y) / 2 + ny * offset;
    shape.set({ x: mx - nx * 5, y: my - ny * 5 }, { x: mx + nx * 5, y: my + ny * 5 });
  }

  function drawTicks(specs) {
    let i = 0;
    for (const [p, q, count] of specs) {
      for (let k = 0; k < count && i < ticks.length; k++, i++) {
        putTick(ticks[i], p, q, count === 1 ? 0 : (k === 0 ? -4 : 4));
        ticks[i].show(true);
      }
    }
    for (; i < ticks.length; i++) ticks[i].show(false);
  }

  function showAll(shapes, on) {
    for (const s of shapes) s.show(on);
  }

  function render() {
    const g = Core.compute(state);
    const one = state.onePoint;
    const ok = g.valid;
    const visible = ok && (one
      ? [[g.A, g.footA], [g.B, g.footB], [g.C, g.P]]
      : [
        [g.A, g.footA], [g.B, g.footB], [g.C, g.P],
        [g.A, g.footA2], [g.B, g.footB2], [g.D, g.footD],
      ]);
    altitudes.forEach((a, i) => {
      const spec = visible && visible[i];
      a.show(Boolean(spec) && state.showPremise);
      if (spec) a.set(spec[0], spec[1]);
    });
    if (ok && state.showPremise && one) altitudeHP.set(g.H, g.P).show(true);
    else altitudeHP.show(false);

    const marks = ok && state.showPremise && one ? [
      [g.M, g.O, g.A], [g.M, g.O, g.B], [g.P, g.C, g.A], [g.P, g.C, g.B],
    ] : null;
    rightAngles.forEach((m, i) => {
      m.show(Boolean(marks) && state.showPremise);
      if (marks) m.set(marks[i][0], marks[i][1], marks[i][2], 10);
    });

    if (ok && state.showHint && one) {
      medial.set(g.medial).show(true);
      hintBlue[0].set(g.O, g.H).show(true);
      hintBlue[1].set(g.C, g.M).show(true);
    } else {
      medial.show(false);
      showAll(hintBlue, false);
    }
    const orange = ok && state.showHint && !one ? [
      [g.H, g.C], [g.K, g.D], [g.M, g.O],
    ] : null;
    hintOrange.forEach((s, i) => {
      s.show(Boolean(orange) && state.showHint);
      if (orange) s.set(orange[i][0], orange[i][1]);
    });

    const oneLines = ok && state.showStatement && one ? [[g.O, g.Q], [g.M, g.H]] : null;
    statementOne.forEach((s, i) => {
      s.show(Boolean(oneLines) && state.showStatement);
      if (oneLines) s.set(oneLines[i][0], oneLines[i][1]);
    });
    const twoLines = ok && state.showStatement && !one ? [[g.C, g.H], [g.D, g.K]] : null;
    statementTwo.forEach((s, i) => {
      s.show(Boolean(twoLines) && state.showStatement);
      if (twoLines) s.set(twoLines[i][0], twoLines[i][1]);
    });
    const claimed = ok && state.showStatement && !one ? [[g.C, g.D], [g.H, g.K]] : null;
    claimLines.forEach((s, i) => {
      s.show(Boolean(claimed) && state.showStatement);
      if (claimed) s.set(claimed[i][0], claimed[i][1]);
    });
    const tickSpecs = ok && state.showStatement
      ? one ? [[g.O, g.Q, 2], [g.M, g.H, 2], [g.C, g.Q, 2], [g.Q, g.H, 2]]
        : [[g.C, g.H, 2], [g.D, g.K, 2], [g.C, g.D, 1], [g.H, g.K, 1]]
      : [];
    if (ok && tickSpecs.length) drawTicks(tickSpecs);
    else showAll(ticks, false);

    if (ok) {
      triABC.set(g.triABC).show(true);
      triABD.set(g.triABD).show(!one);
    } else {
      triABC.show(false);
      triABD.show(false);
    }
    circle.set(state.centre, state.radius).show(true);

    const at = {
      H: g.H, K: g.K, M: g.M, O: g.O, G: g.G, Q: g.Q,
    };
    const dotsOn = {
      H: ok, M: ok, O: ok,
      K: ok && !one,
      G: ok && one && state.showHint,
      Q: ok && one && state.showStatement,
    };
    for (const name of Object.keys(dotSpecs)) {
      dotsById[name].show(dotsOn[name]).set(at[name] || state.A);
      labelsById[name].show(dotsOn[name] && state.showNames).set(at[name] || state.A,
        name, dotSpecs[name][1], dotSpecs[name][2]);
    }
    for (const name of Core.NAMES) {
      const on = ok && name !== "D" ? true : ok && !one;
      pointLabels[name].show(on && state.showNames).set(state[name], name);
      handles[name].show(name !== "D" || !one);
      handles[name].set(state[name]);
    }

    boxes.onePoint.checked = one;
    twoRadio.checked = !one;
    for (const key of ["showNames", "showStatement", "showPremise", "showHint"]) {
      boxes[key].checked = state[key];
    }

    say(Core.describe(state, g), Core.result(state));
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, D: state.D,
        O: state.centre, radius: state.radius,
        H: ok ? g.H : null, K: ok ? g.K : null, M: ok ? g.M : null,
        options: {
          onePoint: state.onePoint, showNames: state.showNames,
          showStatement: state.showStatement, showPremise: state.showPremise,
          showHint: state.showHint,
        },
      });
    }
  }

  for (const key of ["showNames", "showStatement", "showPremise", "showHint"]) {
    const box = boxes[key];
    box.addEventListener("change", () => {
      state = Core.setOption(state, key, box.checked);
      render();
    });
  }
  boxes.onePoint.addEventListener("change", () => {
    if (boxes.onePoint.checked) state = Core.setOption(state, "onePoint", true);
    render();
  });
  twoRadio.addEventListener("change", () => {
    if (twoRadio.checked) state = Core.setOption(state, "onePoint", false);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start({});
    render();
  });

  board.onTheme(render);
  render();
})();
