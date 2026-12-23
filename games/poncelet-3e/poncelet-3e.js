"use strict";

/*
 * Poncelet 3E: drawing and input only. The circle, tangent, extouch and Euler
 * geometry all live in poncelet-3e-core.js. A is the one draggable handle; it
 * stays on the big circle, and the two tangents from A to the excircle produce
 * B and C. The slider moves the excircle's centre, the three checkboxes repeat
 * the applet's "Show names / altitudes / medians" choices. There is no win or
 * loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = Poncelet3ECore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const O = Core.O, R = Core.R;

  const layers = {
    circles: board.layer("circles"),
    sides: board.layer("sides"),
    extras: board.layer("extras"),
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

  const bigCircle = board.circle(O, R, "big-circle", layers.circles);
  const smallCircle = board.circle(state.small, state.small.r, "small-circle", layers.circles);
  const abc = board.polygon([state.A, state.B, state.C], "abc-triangle", layers.sides);
  const klm = board.polygon([state.K, state.L, state.M], "klm-triangle", layers.sides);

  const altitudeLines = ["K", "L", "M"].map(() => board.line(state.A, state.B, "altitude", layers.extras));
  const medianLines = ["K", "L", "M"].map(() => board.line(state.A, state.B, "median", layers.extras));
  const midDots = ["K", "L", "M"].map(() => board.point(state.A, "mid-dot", 2.6, layers.extras));

  const pointNames = ["A", "B", "C", "K", "L", "M", "G", "H"];
  const offsets = {
    A: [-13, -9], B: [6, -9], C: [6, -9],
    K: [6, 15], L: [6, -9], M: [6, 15], G: [6, -9], H: [6, -9],
  };
  const dots = {};
  const labels = {};
  for (const name of pointNames) {
    dots[name] = board.point(state.A, name === "G" || name === "H" ? "special-dot" : "point-dot",
      name === "A" ? 4 : 3.4, layers.dots);
    labels[name] = board.label(state.A, name, "point-label", offsets[name][0], offsets[name][1], layers.labels);
  }

  const aHandle = board.handle("A", state.A, {
    r: 13,
    step: 2,
    shift: 5,
    cls: "geom-handle drag-handle",
    layer: layers.handles,
    label: "Point A on the big circle. Drag it, or focus it and use the arrow keys to move it round the circle.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => {
      const dx = q.x - O.x, dy = q.y - O.y;
      if (Math.hypot(dx, dy) < 1e-9) return { ...state.A };
      return Core.pointOnCircle(O, R, Math.atan2(dy, dx));
    },
    onMove: (p) => apply({ type: "point", point: p }),
  });

  // Geom's own arrow handler moves handles in x and y. A must stay on a circle,
  // so rotate by a small angle instead; Shift makes a bigger step. Capturing
  // on the handle keeps focus there and stops the x/y handler as well.
  aHandle.node.addEventListener("keydown", (e) => {
    const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!direction) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    apply({ type: "angle", delta: direction * (Math.PI / 90) * (e.shiftKey ? 5 : 1) });
    aHandle.node.focus();
  }, true);

  function visible(p) {
    return Core.finite(p) && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;
  }

  function draw() {
    const g = state;
    const good = !g.noDraw && !g.tiny;
    bigCircle.set(O, R);
    smallCircle.set(g.small, g.small.r).show(!g.tiny);
    abc.set([g.A, g.B, g.C]).show(good);
    klm.set([g.K, g.L, g.M]).show(good && [g.K, g.L, g.M].every(visible));

    const altitudes = [
      [g.K, g.Hk], [g.L, g.Hl], [g.M, g.Hm],
    ];
    altitudeLines.forEach((line, i) => {
      line.set(altitudes[i][0], altitudes[i][1]).show(good && g.flags.altitudes);
    });
    const medians = [
      [g.K, g.Mk], [g.L, g.Ml], [g.M, g.Mm],
    ];
    medianLines.forEach((line, i) => {
      line.set(medians[i][0], medians[i][1]).show(good && g.flags.medians);
      midDots[i].set(medians[i][1]).show(good && g.flags.medians);
    });

    const positions = { A: g.A, B: g.B, C: g.C, K: g.K, L: g.L, M: g.M, G: g.G, H: g.H };
    for (const name of pointNames) {
      const p = positions[name];
      const exists = visible(p) && good && name !== "A" &&
        (name !== "G" || g.flags.medians) && (name !== "H" || g.flags.altitudes);
      dots[name].set(exists ? p : g.A).show(exists);
      const named = exists && g.flags.names &&
        (name !== "G" || g.flags.medians) && (name !== "H" || g.flags.altitudes);
      labels[name].set(named ? p : g.A).show(named);
    }
    aHandle.set(g.A);

    document.getElementById("ioRange").value = String(g.d);
    document.getElementById("ioValue").textContent = String(g.d);
    document.getElementById("namesBtn").checked = g.flags.names;
    document.getElementById("altitudesBtn").checked = g.flags.altitudes;
    document.getElementById("mediansBtn").checked = g.flags.medians;
  }

  function statusText() {
    if (state.tiny) {
      return "The two circles are nearly the same size here, so the applet draws nothing. Move the slider away from this gap.";
    }
    if (state.noDraw) {
      return "A is too close to the excircle: no two tangents can reach it. Drag A leftwards or move the slider.";
    }
    const bits = ["Triangle ABC has the second circle for an excircle."];
    bits.push("The touch points K, L, M keep the same centre G and corner H as A moves.");
    if (state.flags.altitudes) bits.push("Dashed altitudes meet at H.");
    if (state.flags.medians) bits.push("Dashed medians meet at G.");
    if (!state.flags.names) bits.push("Switch on names to label the points.");
    return bits.join(" ");
  }

  /** Redraw, speak the picture and save the plain-data position for the tutor. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; every move produces a new picture. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move cannot be made here.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("ioRange").addEventListener("input", (e) => {
    const value = Number(e.target.value);
    apply({ type: "distance", value }, "Circle centres " + value + " units apart; the triangle is rebuilt.");
  });
  for (const [id, name] of [
    ["namesBtn", "names"], ["altitudesBtn", "altitudes"], ["mediansBtn", "medians"],
  ]) {
    document.getElementById(id).addEventListener("change", (e) => {
      apply({ type: "flag", name, value: e.target.checked });
    });
  }
  document.getElementById("shuffleBtn").addEventListener("click", () =>
    apply({ type: "newTriangle" }, "A fresh triangle on the same two circles; G and H have not moved."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening circles and triangle."));

  // Classes read the site's colour tokens, so a theme flip needs no new
  // colours; redrawing keeps every shape in sync with the saved position.
  board.onTheme(() => draw());
  render();
})();
