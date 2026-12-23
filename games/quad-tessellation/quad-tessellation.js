"use strict";

/*
 * The page for Quad Tessellation: drawing and input only; the construction is
 * in quad-tessellation-core.js. The stage shows the original quadrilateral,
 * every copy the player has made, and optional guides: corner angles, the two
 * bimedians and Douglas Rogers' four-copy tile. Four focusable handles move
 * the original corners; a pointer can drag any whole copy. There is no win or
 * loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = QuadTessellationCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    four: board.layer("four"),
    hex: board.layer("hex"),
    tiles: board.layer("tiles"),
    guides: board.layer("guides"),
    angles: board.layer("angles"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    hit: board.layer("hit"),
    handles: board.layer("handles"),
  };

  // A fixed pool, grown only when a new copy is made. Updating nodes with
  // .set() keeps the keyboard focus on a handle across every redraw.
  const quads = [];   // { body, hit, medians:[2], arcs:[4] }
  function quadNodes(i) {
    while (quads.length <= i) {
      const n = quads.length;
      quads.push({
        body: board.polygon([{ x: 0, y: 0 }], "quad", layers.tiles),
        hit: board.polygon([{ x: 0, y: 0 }], "shape-hit", layers.hit),
        medians: [
          board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "bimedian", layers.guides),
          board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "bimedian", layers.guides),
        ],
        arcs: Core.HANDLES.map(() =>
          board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 24, "corner-arc", layers.angles)),
      });
    }
    return quads[i];
  }

  const hexOutline = board.polygon([{ x: 0, y: 0 }], "hex-outline", layers.hex);
  const fourTiles = Array.from({ length: 4 }, () =>
    board.polygon([{ x: 0, y: 0 }], "four-tile", layers.four));
  const fourCell = board.polygon([{ x: 0, y: 0 }], "four-cell", layers.four);
  const centreDot = board.point({ x: 0, y: 0 }, "centre-dot", 4, layers.dots);
  const labels = {};
  for (const name of Core.HANDLES) {
    labels[name] = board.label({ x: 0, y: 0 }, name, "point-label", 9, -10, layers.labels);
  }

  let state = Core.start();

  /** Status line and the finished marker for the player's record. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state.quads[0].v[Core.HANDLES.indexOf(name)], {
      r: 15,
      step: 3,
      shift: 5,
      cls: "geom-handle handle-" + name.toLowerCase(),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; hold Shift for bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q, state.width, state.height),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw() {
    const g = Core.compute(state);
    g.quads.forEach((q, i) => {
      const nodes = quadNodes(i);
      const tone = i === 0 ? "quad-original" :
        q.upright ? "quad-rotated" : "quad-copy";
      nodes.body.node.setAttribute("class", "quad " + tone);
      nodes.body.set(q.v);
      nodes.hit.set(q.v);
      q.medians.forEach((s, k) => {
        nodes.medians[k].set(s.a, s.b).show(state.showMedians);
      });
      q.angles.forEach((_, k) => {
        const v = q.v[k];
        nodes.arcs[k].set(v, q.v[(k + 3) % 4], q.v[(k + 1) % 4], 22)
          .show(state.showAngles);
      });
    });
    quads.forEach((nodes, i) => {
      const on = i < g.quads.length;
      nodes.body.show(on);
      nodes.hit.show(on);
      nodes.medians.forEach((n) => n.show(on && state.showMedians));
      nodes.arcs.forEach((n) => n.show(on && state.showAngles));
    });

    hexOutline.set(g.original.hexagon);
    centreDot.set(g.original.centre).show(state.showMedians);
    g.original.fourCluster.forEach((q, i) => fourTiles[i].set(q).show(state.showFour));
    const [u, v] = g.original.fourSteps;
    const base = g.original.v[0];
    const cell = [
      base,
      Core.add(base, u),
      Core.add(Core.add(base, u), v),
      Core.add(base, v),
    ];
    fourCell.set(cell).show(state.showFour);

    for (const name of Core.HANDLES) {
      const p = state.quads[0].v[Core.HANDLES.indexOf(name)];
      handles[name].set(p);
      // The applet hides its little dots after a copy; here they dim instead,
      // so keyboard users never lose the handles they were moving.
      handles[name].node.setAttribute("class",
        "geom-handle handle-" + name.toLowerCase() + (state.showDrags ? "" : " dimmed"));
      labels[name].set(p);
    }
  }

  function statusText() {
    const g = Core.compute(state);
    const count = state.quads.length;
    return count === 1
      ? "One quadrilateral on the board; its four corners add to " +
        Math.round(g.original.angles.reduce((a, b) => a + b, 0) * 180 / Math.PI) +
        " degrees. Drag a corner or make a copy to start exploring."
      : count + " quadrilaterals on the board. The dashed hexagon shows how a " +
        "quadrilateral and its half-turn partner fit along a shared side." +
        (state.showFour
          ? " The four pale copies meet at one corner and their grid cells hold four quadrilaterals."
          : "");
  }

  /** Redraw, speak the change in words, and save the plain-data position. */
  function render(note) {
    syncButtons();
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function describeMove(m) {
    if (!m) return "";
    switch (m.type) {
      case "point":
        return "Moved point " + m.name + " to (" + Math.round(m.point.x) + ", " +
          Math.round(m.point.y) + "). The earlier copies were cleared, and the " +
          "dashed hexagon and guides were rebuilt.";
      case "quad":
        return "Dragged quadrilateral " + (m.id + 1) + " by " + Math.round(m.dx) +
          " right and " + Math.round(m.dy) + " down; the other shapes stayed where they were.";
      case "copy":
        return "Added a copy 10 units right and 10 units down. It has the same shape " +
          "and the same orientation as the first quadrilateral.";
      case "rotate":
        return "Added a half-turn copy about the midpoint of the first side, shifted " +
          "10 units right and 10 down. It keeps the side lengths but reverses the turn " +
          "around the shape, which is why its colour is different.";
      case "clear":
        return "Cleared the copies. The first quadrilateral and its four corner handles are back.";
      case "reset":
        return "Reset to the opening quadrilateral: A and B on a horizontal line, C above " +
          "them at a sixty-degree step, and D reflected through their centre.";
      case "toggle":
        if (m.name === "angles") return state.showAngles
          ? "The corner-angle arcs are shown on every quadrilateral."
          : "The corner-angle arcs are hidden.";
        if (m.name === "medians") return state.showMedians
          ? "The two bimedians of every quadrilateral are shown; the dot marks where they meet."
          : "The bimedians are hidden.";
        return state.showFour
          ? "Four pale copies now meet at one corner of the original. Their grid cells " +
            "have four times the area of one quadrilateral."
          : "The four-copy tile is hidden.";
      default:
        return "";
    }
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That change is not possible here.");
      return false;
    }
    state = next;
    render(note || describeMove(m));
    return true;
  }

  // Panel buttons, in the same order as the applet: Show angles, Show medians,
  // Copy, Copy and rotate, Clear. Reset and the four-copy view are additions.
  const buttons = {
    angles: { el: document.getElementById("anglesBtn"), name: "angles", on: "Hide angles", off: "Show angles" },
    medians: { el: document.getElementById("mediansBtn"), name: "medians", on: "Hide medians", off: "Show medians" },
    four: { el: document.getElementById("fourBtn"), name: "four", on: "Hide four-copy tile", off: "Show four-copy tile" },
  };
  function syncButtons() {
    for (const b of Object.values(buttons)) {
      const pressed = b.name === "angles" ? state.showAngles :
        b.name === "medians" ? state.showMedians : state.showFour;
      b.el.setAttribute("aria-pressed", String(pressed));
      b.el.textContent = pressed ? b.on : b.off;
    }
  }
  for (const b of Object.values(buttons)) {
    b.el.addEventListener("click", () => apply({ type: "toggle", name: b.name }));
  }
  document.getElementById("copyBtn").addEventListener("click", () => apply({ type: "copy" }));
  document.getElementById("rotateBtn").addEventListener("click", () => apply({ type: "rotate" }));
  document.getElementById("clearBtn").addEventListener("click", () => apply({ type: "clear" }));
  document.getElementById("resetBtn").addEventListener("click", () => apply({ type: "reset" }));

  // Drag a whole quadrilateral: pointer coordinates go through Geom.toLocal so
  // a touch on the shrunken phone board lands on the right board point.
  let quadDrag = null;
  board.root.addEventListener("pointerdown", (e) => {
    if (e.target.classList && e.target.classList.contains("geom-handle")) return;
    const p = board.toLocal(e.clientX, e.clientY);
    const id = Core.hitQuad(state, p);
    if (id === null) return;
    quadDrag = { id: id, from: p };
    if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!quadDrag) return;
    const p = board.toLocal(e.clientX, e.clientY);
    apply({ type: "quad", id: quadDrag.id, dx: p.x - quadDrag.from.x, dy: p.y - quadDrag.from.y });
    quadDrag.from = p;
    e.preventDefault();
  });
  const endDrag = () => { quadDrag = null; };
  board.root.addEventListener("pointerup", endDrag);
  board.root.addEventListener("pointercancel", endDrag);
  board.root.addEventListener("lostpointercapture", endDrag);

  // SVG colours are CSS classes, so a theme flip only needs the status text
  // refreshed; the drawing itself is driven by the saved state.
  board.onTheme(() => draw());
  render();
})();
