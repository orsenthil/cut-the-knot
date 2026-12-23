"use strict";

/*
 * The page for Pizza: drawing and input only. pizza-core.js holds the rules.
 *
 * Three focusable handles A, B and C are the corners of a triangle. The three
 * half-discs on its sides are redrawn from the core's arc angles; that angle
 * puts each half-disc in the half-plane away from the third corner, exactly
 * as the applet's fillArc call did. The highlighted slices are the sides that
 * give more pizza by area, as in the applet's red/blue/green colour scheme.
 */

(function () {
  const Core = PizzaCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const layers = {
    slices: board.layer("slices"),
    triangle: board.layer("triangle"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let showLabels = true;

  /** The status line is also how the player's record learns a play ended. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const slices = Core.SIDES.map(() => board.el("path", null, "slice", layers.slices));
  const polygon = board.polygon([state.A, state.B, state.C], "triangle", layers.triangle);
  const sliceLabels = Core.SIDES.map(() => board.label(state.A, "", "slice-label", 0, 0, layers.labels));

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 12,
      step: 3,
      shift: 5,
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and press the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** SVG arc: the centre is the diameter's midpoint, sweeping 180 degrees. */
  function sectorPath(slice) {
    const rad = (d) => d * Math.PI / 180;
    const start = {
      x: slice.center.x + slice.radius * Math.cos(rad(slice.startDeg)),
      y: slice.center.y + slice.radius * Math.sin(rad(slice.startDeg)),
    };
    const end = {
      x: slice.center.x + slice.radius * Math.cos(rad(slice.startDeg + 180)),
      y: slice.center.y + slice.radius * Math.sin(rad(slice.startDeg + 180)),
    };
    return `M ${slice.center.x} ${slice.center.y} L ${start.x} ${start.y} ` +
      `A ${slice.radius} ${slice.radius} 0 0 1 ${end.x} ${end.y} Z`;
  }

  function draw() {
    const all = Core.semicircles(state);
    polygon.set([state.A, state.B, state.C]);

    all.forEach((slice, i) => {
      slices[i].setAttribute("d", sectorPath(slice));
      slices[i].setAttribute("class", "slice slice--" + slice.color);
      slices[i].style.display = slice.radius < 1 ? "none" : "";

      const rad = (slice.startDeg + 90) * Math.PI / 180;
      const at = {
        x: Math.min(Core.WIDTH - 26, Math.max(26,
          slice.center.x + (slice.radius + 13) * Math.cos(rad))),
        y: Math.min(Core.HEIGHT - 14, Math.max(14,
          slice.center.y + (slice.radius + 13) * Math.sin(rad))),
      };
      const words = slice.color === "same" ? "same" : slice.color === "winner" ? "more" : "less";
      sliceLabels[i].set(at, words).show(showLabels && slice.radius >= 24);
      sliceLabels[i].node.setAttribute("class", "slice-label slice-label--" + slice.color);
    });

    for (const name of Core.HANDLES) handles[name].set(state[name]);

    for (const preset of Object.keys(Core.PRESETS)) {
      const btn = document.getElementById(preset + "Btn");
      btn.setAttribute("aria-pressed", String(state.preset === preset));
    }
    const labelBtn = document.getElementById("labelsBtn");
    labelBtn.setAttribute("aria-pressed", String(showLabels));
    labelBtn.textContent = showLabels ? "Hide slice labels" : "Show slice labels";
  }

  function statusText() {
    const side = Core.semicircles(state);
    if (side.some((s) => s.radius < 1)) {
      return "Put the three corners apart to compare the pizzas.";
    }
    const kind = Core.evaluate(state.A, state.B, state.C).kind;
    if (kind === "large") {
      return "Obtuse triangle: one large pizza gives more pizza. The highlighted slice is the largest side.";
    }
    if (kind === "pair") {
      return "Acute triangle: the two smaller pizzas together give more pizza. The two highlighted slices are the smaller sides.";
    }
    return "Right triangle: both choices give the same area, but one large pizza has less crust around it.";
  }

  /** Redraw, speak the result, and save the position for the record. */
  function render() {
    draw();
    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    return true;
  }

  for (const preset of Object.keys(Core.PRESETS)) {
    document.getElementById(preset + "Btn").addEventListener("click", () => {
      apply({ type: "preset", name: preset });
    });
  }
  document.getElementById("labelsBtn").addEventListener("click", () => {
    showLabels = !showLabels;
    render();
  });
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    showLabels = true;
    render();
    say("New picture: drag A, B or C, or choose a triangle to compare.");
  });

  // The SVG is styled with the site's colour tokens, so a theme flip needs no
  // new colours; redrawing keeps the geometry and the focused handle in sync.
  board.onTheme(() => draw());
  render();
})();
