"use strict";

/*
 * The page for the Necker cube: drawing and input only. The geometry, the
 * three paint orders and the radio-button rules are in necker-core.js.
 *
 * The stage holds one SVG with the applet's 400x300 viewBox. Every vertex,
 * face and edge is a Geom shape with a class; a small Geom handle hops from
 * corner to corner so the cube can also be explored with arrow keys. The
 * three buttons are the applet's radio buttons 0, 1 and 2.
 */

(function () {
  const Core = NeckerCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const plate = Core.layout(Core.WIDTH, Core.HEIGHT);
  let state = Core.start({});

  /** The line under the picture. A demonstration has no win or loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* One layer, painted in the exact order of Draw0, Draw1 or Draw2. */
  const picture = board.layer("picture");
  const labels = board.layer("labels");
  const dots = board.layer("dots");

  const faceNames = Object.keys(plate.faces);
  const faceShapes = {};
  for (const name of faceNames) {
    faceShapes[name] = board.polygon(plate.faces[name], "face face-light", picture);
  }
  const edgeList = Core.edges();
  const edgeKey = (e) => e.join("-");
  const edgeShapes = {};
  for (const e of edgeList) {
    edgeShapes[edgeKey(e)] = board.segment(plate.V[e[0]], plate.V[e[1]], "edge edge-ink", picture);
  }

  const labelOffsets = [
    [-16, -8], [-16, -8], [8, -8], [8, -8],
    [-16, 18], [-16, 18], [8, 18], [8, 18],
  ];
  plate.V.forEach((p, i) => {
    board.label(p, String(i), "pt-label", labelOffsets[i][0], labelOffsets[i][1], labels);
  });

  const spot = board.handle("inspect", plate.V[0], {
    r: 8, step: 100, cls: "peek-handle", layer: dots,
    label: "Inspection dot on a cube corner. Drag it, or focus it and press an arrow key to inspect the nearest corner.",
    describe: (p) => `near corner ${Core.nearestVertex(plate.V, p)}; ${Core.description(state)}`,
    clamp: (p) => plate.V[Core.nearestVertex(plate.V, p)],
    onMove: (p) => { state = Core.inspect(state, plate.V, p); render(); },
  });

  // Java's Color names -> this page's class names.
  const shade = { gray: "gray", lightGray: "light", black: "ink" };

  function render() {
    const plan = Core.drawing(state.mode);
    const usedFaces = new Set();
    for (const op of plan) {
      if (op.fill) {
        const shape = faceShapes[op.fill];
        shape.set(plate.faces[op.fill]);
        shape.node.setAttribute("class", `face face-${shade[op.color]}`);
        shape.show(true);
        usedFaces.add(op.fill);
        picture.appendChild(shape.node); // keep the applet's paint order
      } else if (op.edge) {
        const shape = edgeShapes[edgeKey(op.edge)];
        shape.set(plate.V[op.edge[0]], plate.V[op.edge[1]]);
        shape.node.setAttribute("class", `edge edge-${shade[op.color]}`);
        picture.appendChild(shape.node);
      }
    }
    for (const name of faceNames) if (!usedFaces.has(name)) faceShapes[name].show(false);

    spot.set(plate.V[state.vertex]);
    for (const btn of document.querySelectorAll("[data-mode]")) {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.mode) === state.mode));
    }
    say(Core.description(state));
    // The position, for the player's record and the tutor (board units).
    if (window.Track) window.Track.state(Core.snapshot(state));
  }

  function setMode(mode) {
    state = Core.setMode(state, mode);
    render();
  }

  for (const btn of document.querySelectorAll("[data-mode]")) {
    btn.addEventListener("click", () => setMode(Number(btn.dataset.mode)));
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start({ mode: state.mode });
    render();
  });

  // Keys 0, 1 and 2 do the same thing as the three buttons.
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !"012".includes(e.key) || e.key.length !== 1) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    e.preventDefault();
    setMode(Number(e.key));
  });

  board.onTheme(render);
  render();
})();
