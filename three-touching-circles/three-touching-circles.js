"use strict";

/*
 * Three Touching Circles — interactive SVG view and input handler.
 * All geometry lives in three-touching-circles-core.js. The three circle
 * centers O (S1), P (S2), and Q (S3) are draggable, keyboard-accessible
 * SVG handles. Controls match Bogomolny's ThreeTouchingCirclesPanel:
 * externally/internally tangent radio buttons, names/statement/hint
 * checkboxes, and a Reset button.
 */

(() => {
  const Core = ThreeTouchingCirclesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const arcLayer = board.layer("arcs");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Circles S1 (O), S2 (P), S3 (Q)
  const circle1 = board.circle({ x: 0, y: 0 }, 1, "circle-s1", circleLayer);
  const circle2 = board.circle({ x: 0, y: 0 }, 1, "circle-s2", circleLayer);
  const circle3 = board.circle({ x: 0, y: 0 }, 1, "circle-s3", circleLayer);

  // Lines and segments
  const lineDE = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "statement-line", lineLayer);
  const segDE = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "diameter-seg", lineLayer);
  const segRayA = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "secant-seg", lineLayer);
  const segRayB = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "secant-seg", lineLayer);
  const segOP = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "hint-seg", lineLayer);

  // Angle arcs for ShowHint:
  //   2 arcs at C (∠OCB) and E (∠QEB)  -> CO || EQ
  //   3 arcs at C (∠PCA) and D (∠QDA)  -> CP || DQ
  const makeArcGroup = (count, cls) =>
    Array.from({ length: count }, () =>
      board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 12, cls, arcLayer)
    );
  const arcsOCB = makeArcGroup(2, "angle-arc arc-pair-1");
  const arcsQEB = makeArcGroup(2, "angle-arc arc-pair-1");
  const arcsPCA = makeArcGroup(3, "angle-arc arc-pair-2");
  const arcsQDA = makeArcGroup(3, "angle-arc arc-pair-2");

  // Highlight ring around Q when ShowStatement is checked
  const ringQ = board.point({ x: 0, y: 0 }, "statement-ring", 14, markLayer);

  // Tangency and intersection dots
  const dotA = board.point({ x: 0, y: 0 }, "dot dot-tangent", 4, markLayer);
  const dotB = board.point({ x: 0, y: 0 }, "dot dot-tangent", 4, markLayer);
  const dotC = board.point({ x: 0, y: 0 }, "dot dot-tangent", 4.2, markLayer);
  const dotD = board.point({ x: 0, y: 0 }, "dot dot-end", 4.5, markLayer);
  const dotE = board.point({ x: 0, y: 0 }, "dot dot-end", 4.5, markLayer);

  // Labels matching the applet's ShowNames: O, P, Q, A, B, C, D, E
  const centerLabels = ["O", "P", "Q"].map((ch) =>
    board.label({ x: 0, y: 0 }, ch, "pt-label center-label", 0, 0, labelLayer)
  );
  const labelA = board.label({ x: 0, y: 0 }, "A", "pt-label pt-tangent-label", 0, 0, labelLayer);
  const labelB = board.label({ x: 0, y: 0 }, "B", "pt-label pt-tangent-label", 0, 0, labelLayer);
  const labelC = board.label({ x: 0, y: 0 }, "C", "pt-label pt-tangent-label", 0, 0, labelLayer);
  const labelD = board.label({ x: 0, y: 0 }, "D", "pt-label pt-end-label", 0, 0, labelLayer);
  const labelE = board.label({ x: 0, y: 0 }, "E", "pt-label pt-end-label", 0, 0, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  /** Place a label slightly outward from a reference point. */
  function outwardOffset(pt, from, d) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / len) * d), Math.round((dy / len) * d) + 4];
  }

  /** Position a concentric group of angle arcs, scaling down if rays are short. */
  function setArcGroup(group, vertex, p1, p2, visible) {
    const minLeg = Math.min(dist(vertex, p1), dist(vertex, p2));
    if (!visible || minLeg < 10) {
      group.forEach((a) => a.show(false));
      return;
    }
    const base = Math.min(16, minLeg * 0.35);
    const step = Math.min(4.5, (minLeg * 0.45) / Math.max(1, group.length));
    group.forEach((arc, i) => {
      arc.set(vertex, p1, p2, base + i * step).show(true);
    });
  }

  /** A demo has no win/loss: the status line describes the current diagram. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const NAMES = ["O", "P", "Q"];
  const CIRCLE_NAMES = ["S1", "S2", "S3"];
  const handles = NAMES.map((name, k) =>
    board.handle(name, state.centers[k], {
      r: 10,
      step: 4,
      shift: 10,
      cls: k === 2 ? "geom-handle handle-q" : "geom-handle",
      layer: handleLayer,
      label: `Center ${name} of circle ${CIRCLE_NAMES[k]}. Drag it, or focus it and use the arrow keys.`,
      describe: (p) => `x ${Math.round(p.x)}, y ${Math.round(p.y)}`,
      onMove: (p, which) => {
        state = Core.withCenter(state, which, p);
        render();
      },
    })
  );

  function hideAllDerived() {
    lineDE.show(false);
    segDE.show(false);
    segRayA.show(false);
    segRayB.show(false);
    segOP.show(false);
    ringQ.show(false);
    [arcsOCB, arcsQEB, arcsPCA, arcsQDA].forEach((grp) => grp.forEach((a) => a.show(false)));
    [dotA, dotB, dotC, dotD, dotE].forEach((d) => d.show(false));
    [labelA, labelB, labelC, labelD, labelE].forEach((l) => l.show(false));
  }

  function render() {
    const g = Core.compute(state);
    handles.forEach((h, k) => h.set(state.centers[k]));

    const centroid = {
      x: (state.centers[0].x + state.centers[1].x + state.centers[2].x) / 3,
      y: (state.centers[0].y + state.centers[1].y + state.centers[2].y) / 3,
    };

    if (!g.valid) {
      if (g.circles) {
        circle1.set(g.circles.S1.center, g.circles.S1.radius).show(g.circles.S1.radius > 0.5);
        circle2.set(g.circles.S2.center, g.circles.S2.radius).show(g.circles.S2.radius > 0.5);
        circle3.set(g.circles.S3.center, g.circles.S3.radius).show(g.circles.S3.radius > 0.5);
      } else {
        circle1.show(false);
        circle2.show(false);
        circle3.show(false);
      }
      hideAllDerived();
      centerLabels.forEach((lbl, k) => {
        lbl.set(state.centers[k], NAMES[k], 12, -10).show(state.showNames);
      });
      if (g.reason === "too-close") {
        say("Two circle centers are too close together. Drag O, P, or Q apart to see the three touching circles.");
      } else {
        say("These three centers lie on one line, so one circle shrinks to a point. Move a center slightly off the line.");
      }
      if (window.Track) window.Track.state(state);
      return;
    }

    // Circles
    circle1.set(g.circles.S1.center, g.circles.S1.radius).show(true);
    circle2.set(g.circles.S2.center, g.circles.S2.radius).show(true);
    circle3.set(g.circles.S3.center, g.circles.S3.radius).show(true);

    // Chord DE (the diameter of S3) and the two secants AC->D, BC->E
    segDE.set(g.D, g.E).show(true);
    if (g.externally) {
      segRayA.set(g.C, g.D).show(true);
      segRayB.set(g.C, g.E).show(true);
    } else {
      segRayA.set(g.A, g.D).show(true);
      segRayB.set(g.B, g.E).show(true);
    }

    // Statement: full line DE and highlight ring around Q
    lineDE.set(g.D, g.E).show(state.showStatement);
    ringQ.set(g.Q).show(state.showStatement);

    // Hint: line OP and equal angle pairs (∠OCB = ∠QEB, ∠PCA = ∠QDA)
    segOP.set(g.O, g.P).show(state.showHint);
    setArcGroup(arcsOCB, g.C, g.O, g.B, state.showHint);
    setArcGroup(arcsQEB, g.E, g.Q, g.B, state.showHint);
    setArcGroup(arcsPCA, g.C, g.P, g.A, state.showHint);
    setArcGroup(arcsQDA, g.D, g.Q, g.A, state.showHint);

    // Dots
    dotA.set(g.A).show(true);
    dotB.set(g.B).show(true);
    dotC.set(g.C).show(true);
    dotD.set(g.D).show(true);
    dotE.set(g.E).show(true);

    // Labels (offset outward from the center of (A, B, Q), matching the applet's Nice.SetCenter)
    const niceCenter = {
      x: (g.A.x + g.B.x + g.Q.x) / 3,
      y: (g.A.y + g.B.y + g.Q.y) / 3,
    };
    centerLabels.forEach((lbl, k) => {
      const [dx, dy] = outwardOffset(state.centers[k], centroid, 17);
      lbl.set(state.centers[k], NAMES[k], dx, dy).show(state.showNames);
    });
    const placeLabel = (lbl, pt, text, ref, d) => {
      const [dx, dy] = outwardOffset(pt, ref, d);
      lbl.set(pt, text, dx, dy).show(state.showNames);
    };
    placeLabel(labelA, g.A, "A", niceCenter, 14);
    placeLabel(labelB, g.B, "B", niceCenter, 14);
    placeLabel(labelC, g.C, "C", niceCenter, 15);
    placeLabel(labelD, g.D, "D", g.Q, 15);
    placeLabel(labelE, g.E, "E", g.Q, 15);

    // Status message
    const modeLabel = g.externally ? "Externally tangent" : "Internally tangent";
    let message = `${modeLabel}: `;
    if (state.showHint) {
      message +=
        `∠OCB = ∠QEB = ${fmt(g.angles.ocb)}° (so CO ∥ EQ) and ` +
        `∠PCA = ∠QDA = ${fmt(g.angles.pca)}° (so CP ∥ DQ). ` +
        `Since O, C, P lie on one line, D, Q, E are collinear too.`;
    } else if (state.showStatement) {
      message +=
        `DE = ${fmt(g.metrics.lengthDE)} = 2 × r₃ (${fmt(g.circles.S3.radius)}), ` +
        `passing straight through center Q and parallel to OP.`;
    } else {
      message +=
        `DE is a diameter of circle S3 (center Q, radius ${fmt(g.circles.S3.radius)}). ` +
        `Tick statement or hint to see why.`;
    }
    say(message);

    if (window.Track) window.Track.state(state);
  }

  // Radio buttons: externally / internally
  const extRadio = document.getElementById("extRadio");
  const intRadio = document.getElementById("intRadio");
  const syncControls = () => {
    extRadio.checked = state.externally;
    intRadio.checked = !state.externally;
    document.getElementById("nameBox").checked = state.showNames;
    document.getElementById("statementBox").checked = state.showStatement;
    document.getElementById("hintBox").checked = state.showHint;
  };

  extRadio.addEventListener("change", () => {
    if (extRadio.checked) {
      state = Core.withMode(state, true);
      render();
    }
  });
  intRadio.addEventListener("change", () => {
    if (intRadio.checked) {
      state = Core.withMode(state, false);
      render();
    }
  });

  // Checkboxes: names, statement, hint
  [
    ["nameBox", "showNames"],
    ["statementBox", "showStatement"],
    ["hintBox", "showHint"],
  ].forEach(([id, flag]) => {
    const box = document.getElementById(id);
    box.addEventListener("change", () => {
      state = Core.withFlag(state, flag, box.checked);
      render();
    });
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    syncControls();
    render();
  });

  syncControls();
  board.onTheme(render);
  render();
})();
