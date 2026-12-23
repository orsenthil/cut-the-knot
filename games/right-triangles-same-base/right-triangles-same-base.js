"use strict";

/*
 * The page for Right Triangles on the Same Base: drawing and input only. The
 * geometry is in right-triangles-same-base-core.js. An SVG shows the circle on
 * AB, the lines AD, BC (meeting at E) and AV, BU (meeting at E'), the upright
 * lines through their feet F and F', and, once the feet meet, the lines CV and
 * DU through X. The four round handles glide on the circle.
 */

(() => {
  const Core = RightTrianglesSameBaseCore;
  const statusEl = document.getElementById("status");
  const namesEl = document.getElementById("namesCheck");
  const board = Geom.board("board");
  const view = board.viewBox;

  const circleLayer = board.layer("circle");
  const lineLayer = board.layer("lines");
  const handleLayer = board.layer("handles");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");

  const O = { x: 0, y: 0 };
  board.circle(Core.CIRCLE, Core.RADIUS, "circle", circleLayer);
  board.segment(Core.A, Core.B, "base", lineLayer);
  const upright1 = board.segment(O, O, "upright", lineLayer);
  const upright2 = board.segment(O, O, "upright", lineLayer);
  const chords = {};
  for (const key of ["AD", "BC", "AV", "BU"]) chords[key] = board.segment(O, O, "chord", lineLayer);
  const crossCV = board.segment(O, O, "cross", lineLayer);
  const crossDU = board.segment(O, O, "cross", lineLayer);

  const NAMES = {
    A: "A", B: "B", C: "C", D: "D", U: "U", V: "V",
    E: "E", F: "F", G: "G", E2: "E′", F2: "F′", G2: "G′", X: "X",
  };
  // Where each name sits: "out" is away from the centre, as the applet writes them.
  const OFFSETS = { E: [-11, 0], E2: [13, 0], F: [-8, 15], F2: [10, 15], G: [-9, -10], G2: [11, -10], X: [0, -14] };
  const dots = {}, labels = {};
  for (const key of Object.keys(NAMES)) {
    dots[key] = board.point(O, "dot" + (key === "X" ? " dot-x" : ""), 3, dotLayer);
    labels[key] = board.label(O, NAMES[key], "name", 0, 0, labelLayer);
  }

  let state = Core.start();

  const handles = {};
  for (const name of Core.NAMES) {
    handles[name] = board.handle(name, state[name + "m"], {
      r: 7, step: 1, shift: 10, layer: handleLayer,
      label: `Point ${name}`,
      describe: (p) => `at ${Math.round(Core.upperAngle(p) * 180 / Math.PI)} degrees from B` +
        (p.y > Core.CY ? ", handle below AB" : "") + ". Drag it round the circle, or use the arrow keys",
      clamp: (q) => Core.glide(q) || handles[name].point,
      onMove: (p) => play({ type: "point", name, point: p }),
    });
  }

  /* Pointer dragging is done here and not by Geom: two handles can be very
     close, so a press takes the nearest one within a fingertip, not whichever
     happens to be drawn on top. Keys are Geom's. */
  const REACH = 22;
  const svg = board.root;
  let dragged = null;
  function nearest(e) {
    const p = board.toLocal(e.clientX, e.clientY);
    let best = null, bestD = REACH;
    for (const name of Core.NAMES) {
      const d = Core.dist(p, state[name + "m"]);
      if (d <= bestD) { best = name; bestD = d; }
    }
    return best;
  }
  svg.addEventListener("pointerdown", (e) => {
    dragged = nearest(e);
    if (!dragged) return;
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    handles[dragged].node.focus({ preventScroll: true });
  });
  svg.addEventListener("pointermove", (e) => {
    if (!dragged) { svg.style.cursor = nearest(e) ? "grab" : ""; return; }
    play({ type: "point", name: dragged, point: board.toLocal(e.clientX, e.clientY) });
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    svg.addEventListener(type, () => { dragged = null; });
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const outside = (p) => p.x < view.x || p.x > view.x + view.width ||
    p.y < view.y || p.y > view.y + view.height;

  function describe(g) {
    if (!g.Ecd) return "Lines AD and BC have no clear crossing here, so there is no E or F. Move D away from A, or C away from B.";
    if (!g.Euv) return "Lines AV and BU have no clear crossing here, so there is no E′ or F′. Move V away from A, or U away from B.";
    if (!g.fit) {
      const gap = g.Fuv.x - g.Fcd.x;
      return `F′ is ${Math.abs(gap).toFixed(1)} units to the ${gap > 0 ? "right" : "left"} of F. ` +
        "Move a point until the two feet meet.";
    }
    if (!g.X) return "F and F′ meet, but there is no single point X: lines DU and CV do not cross at one clear place. Move a point.";
    const miss = Math.abs(g.X.x - g.Fcd.x);
    const away = outside(g.X) ? " X is outside the picture." : "";
    if (miss > 1) {
      return `F and F′ are less than half a unit apart, so X is marked. But E and E′ are so close together that X is ${miss.toFixed(0)} units off the upright line.${away}`;
    }
    return `F and F′ meet. Lines DU and CV cross at X, on the upright line through F.${away}`;
  }

  function draw(g) {
    const stretch = (seg, a, b, c) => {
      const ok = !!(a && b && c);
      seg.show(ok);
      if (ok) seg.set(...Core.span(a, b, c));
    };
    stretch(upright1, g.Gcd, g.Fcd, g.Ecd);
    stretch(upright2, g.Guv, g.Fuv, g.Euv);
    for (const u of [upright1, upright2]) u.node.classList.toggle("met", g.fit);
    stretch(chords.AD, g.A, g.D, g.Ecd);
    stretch(chords.BC, g.B, g.C, g.Ecd);
    stretch(chords.AV, g.A, g.V, g.Euv);
    stretch(chords.BU, g.B, g.U, g.Euv);
    stretch(crossCV, g.C, g.V, g.X);
    stretch(crossDU, g.D, g.U, g.X);

    const where = {
      A: g.A, B: g.B, C: g.C, D: g.D, U: g.U, V: g.V,
      E: g.Ecd, F: g.Fcd, G: g.Gcd, E2: g.Euv, F2: g.Fuv, G2: g.Guv, X: g.X,
    };
    const placed = [];
    for (const key of Object.keys(NAMES)) {
      const p = where[key];
      // The handle itself marks C, D, U, V while it is above the base.
      const isHandle = Core.NAMES.indexOf(key) >= 0;
      dots[key].show(!!p && !(isHandle && !g["swap" + key]));
      if (p) dots[key].set(p, g.fit && (key === "E" || key === "E2" || key === "X") ? 5 : 3);
      // When the feet meet, the applet names X and drops the second F and G.
      const hidden = !state.showNames || !p || (g.fit && (key === "F2" || key === "G2"));
      labels[key].show(!hidden);
      if (!p) continue;
      let off = OFFSETS[key];
      if (!off) {
        const dx = p.x - Core.CX - 1, dy = p.y - Core.CY + 1, n = Math.hypot(dx, dy) || 1;
        // Step further out while another point's name is already there.
        for (let r = 17; r <= 47; r += 15) {
          off = [dx / n * r, dy / n * r];
          if (placed.every((q) => Math.hypot(q.x - p.x - off[0], q.y - p.y - off[1]) > 13)) break;
        }
      }
      if (!hidden) placed.push({ x: p.x + off[0], y: p.y + off[1] });
      labels[key].set(p, undefined, off[0], off[1]);
    }
    for (const name of Core.NAMES) handles[name].set(state[name + "m"]);
  }

  function render(note) {
    const g = Core.compute(state);
    draw(g);
    namesEl.checked = state.showNames;
    say((note ? note + " " : "") + describe(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function play(m) {
    const next = Core.move(state, m);
    if (!next) {
      if (m.type === "match") {
        render("No place for V gives a clear second crossing here. Move C, D or U away from A and B first.");
      }
      return;
    }
    state = next;
    render(m.type === "match" ? "Moved V." : m.type === "reset" ? "Back to this picture's first points." : "");
  }

  function newPoints() {
    state = Core.start({ showNames: namesEl.checked });
    render();
  }

  document.getElementById("newBtn").addEventListener("click", newPoints);
  document.getElementById("matchBtn").addEventListener("click", () => play({ type: "match" }));
  document.getElementById("resetBtn").addEventListener("click", () => play({ type: "reset" }));
  namesEl.addEventListener("change", () => play({ type: "names", value: namesEl.checked }));

  render();
})();
