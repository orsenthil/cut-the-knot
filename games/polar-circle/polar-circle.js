"use strict";

/*
 * The page for Polar Circle: drawing and input only; the construction is in
 * polar-circle-core.js. Three focusable corners A, B and C can be dragged or
 * nudged with the arrow keys (Shift for bigger steps). Under them the picture
 * shows the altitudes, the red circumcircle, the magenta nine-point circle,
 * the green circle at the orthocenter and both of their inverses. The slider
 * is the applet's radius scrollbar; the checkbox is its "Show names" box.
 * There is no win or loss: the picture is counted as explored once changed.
 */

(function () {
  const Core = PolarCircleCore;
  const statusEl = document.getElementById("status");
  const radiusEl = document.getElementById("radius");
  const radiusOut = document.getElementById("radiusOut");
  const namesEl = document.getElementById("names");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    circles: board.layer("circles"),
    inverses: board.layer("inverses"),
    dots: board.layer("dots"),
    eyes: board.layer("eyes"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const sides = [0, 1, 2].map(() => board.segment(state.A, state.B, "side", layers.guides));
  const altitudes = [0, 1, 2].map(() => board.segment(state.A, state.B, "altitude", layers.guides));
  const circum = board.circle(state.A, 1, "circle-circum", layers.circles);
  const nine = board.circle(state.A, 1, "circle-nine", layers.circles);
  const polar = board.circle(state.A, 1, "circle-polar", layers.circles);
  const inverseCircum = board.circle(state.A, 1, "inverse-circum", layers.inverses);
  const inverseNine = board.circle(state.A, 1, "inverse-nine", layers.inverses);
  const inverseCircumLine = board.line(state.A, state.B, "inverse-circum-line", layers.inverses);
  const inverseNineLine = board.line(state.A, state.B, "inverse-nine-line", layers.inverses);
  const feet = [0, 1, 2].map(() => board.point(state.A, "foot-dot", 4, layers.dots));
  const centreDot = board.point(state.A, "h-dot", 5, layers.dots);
  const eyes = [0, 1, 2].map((i) =>
    board.point({ x: 50 + i * 120, y: 30 }, "eye-dot", 4, layers.eyes));

  const labelNames = ["A", "B", "C", "Ha", "Hb", "Hc", "H"];
  const labelOffsets = {
    A: [-15, -11], B: [7, -11], C: [5, -11],
    Ha: [-22, -8], Hb: [6, -8], Hc: [-22, 16], H: [6, -8],
  };
  const labels = {};
  for (const name of labelNames) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      shift: 5,
      layer: layers.handles,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function drawCircle(shape, lineShape, image, cls) {
    if (image && image.kind === "circle") {
      const c = image.circle;
      const ok = Core.finite(c.center) && Number.isFinite(c.r) && c.r > 0 && c.r < 2000;
      shape.set(c.center, c.r).show(ok);
      lineShape.show(false);
      shape.node.setAttribute("class", cls + (state.matched ? " matched" : ""));
    } else if (image && image.kind === "line") {
      lineShape.set(image.p, image.q).show(Core.finite(image.p) && Core.finite(image.q));
      lineShape.node.setAttribute("class", cls + "-line" + (state.matched ? " matched" : ""));
      shape.show(false);
    } else {
      shape.show(false);
      lineShape.show(false);
    }
  }

  function draw(g) {
    const pts = [g.A, g.B, g.C];
    const sidesList = [[g.A, g.B], [g.B, g.C], [g.C, g.A]];
    sides.forEach((s, i) => s.set(sidesList[i][0], sidesList[i][1]));
    altitudes.forEach((a, i) => a.set(pts[i], [g.Ha, g.Hb, g.Hc][i]));

    circum.set(g.Ci.center, g.Ci.r).show(Core.finite(g.Ci.center) && g.Ci.r > 0);
    nine.set(g.C9.center, g.C9.r).show(Core.finite(g.C9.center) && g.C9.r > 0);
    polar.set(g.Cr.center, g.Cr.r).show(Core.finite(g.Cr.center));
    if (state.matched) {
      circum.node.setAttribute("class", "circle-circum matched");
      nine.node.setAttribute("class", "circle-nine matched");
      polar.node.setAttribute("class", "circle-polar matched");
    } else {
      circum.node.setAttribute("class", "circle-circum");
      nine.node.setAttribute("class", "circle-nine");
      polar.node.setAttribute("class", "circle-polar");
    }
    // The applet snaps the inverse circles onto the other pair when both
    // cross-matches land within three pixels; the core exposes that picture.
    drawCircle(inverseCircum, inverseCircumLine,
      state.matched ? { kind: "circle", circle: g.shownIli } : g.ILi, "inverse-circum");
    drawCircle(inverseNine, inverseNineLine,
      state.matched ? { kind: "circle", circle: g.shownIl9 } : g.IL9, "inverse-nine");

    [g.Ha, g.Hb, g.Hc].forEach((p, i) => {
      feet[i].set(p).show(Core.finite(p));
    });
    centreDot.set(g.H).show(Core.finite(g.H));
    eyes.forEach((e) => e.show(state.matched));

    const named = {
      A: g.A, B: g.B, C: g.C, Ha: g.Ha, Hb: g.Hb, Hc: g.Hc, H: g.H,
    };
    for (const name of labelNames) {
      const p = named[name];
      labels[name].set(p).show(state.showNames && Core.finite(p));
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);

    radiusEl.value = String(state.radius);
    radiusOut.textContent = String(state.radius);
    namesEl.checked = state.showNames;
  }

  function statusText(g) {
    if (!Core.finite(g.H) || !Core.finite(g.Ci.center)) {
      return "The triangle is flat. Drag a corner to open it out again.";
    }
    if (g.matched) {
      return "Matched: each circle's inverse has landed on the other pair. The green circle is this triangle's polar circle.";
    }
    if (g.inside) {
      return "H is inside this triangle, so its power is negative and there is no real polar circle. Make one angle obtuse.";
    }
    if (!Number.isFinite(g.polarR)) {
      return "The triangle is too flat for a polar circle. Drag a corner further away from the line.";
    }
    return "Obtuse triangle: the power of H is about " + Math.round(g.pA) +
      ". Slide the green circle's radius towards " + Math.round(g.polarR) +
      " to swap the two pairs of circles.";
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    say(note || statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  radiusEl.addEventListener("input", () => apply({ type: "radius", value: Number(radiusEl.value) }));
  namesEl.addEventListener("change", () => apply({ type: "names", value: namesEl.checked }));
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  // SVG classes read the site's tokens, so a theme flip needs no new colours;
  // redrawing anyway keeps the saved position and focus in sync.
  board.onTheme(() => draw(Core.compute(state)));
  render();
})();
