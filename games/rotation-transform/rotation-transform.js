"use strict";

/*
 * The page for Product of Rotations: drawing and input only. The geometry is
 * in rotation-transform-core.js.
 *
 * One SVG board holds the seven-cornered shape, its image after the two turns
 * and, when ticked, the half-way shape, the path of the average of the corners
 * ("Show Rotations") and the single turn that does it all ("Show hint").
 * As in the applet, "Drag cursor" moves the corners or the whole shape and
 * "Change angles" changes the two angles. Elements are made once and moved,
 * so keyboard focus stays where it is across a redraw.
 */

(function () {
  const Core = RotationTransformCore;
  const svg = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("newBtn");
  const angleBox = document.getElementById("angles");
  const modeInputs = Array.from(document.querySelectorAll('input[name="mode"]'));
  const boxes = {
    showHint: document.getElementById("hintBox"),
    showRotations: document.getElementById("rotationsBox"),
    showIntermediate: document.getElementById("middleBox"),
  };
  const NAMES = { alpha: "the angle at P", beta: "the angle at Q" };

  let state = Core.start();
  const board = Geom.board(svg);
  const layers = {};
  for (const name of ["hint", "path", "shapes", "centres", "labels", "handles"]) layers[name] = board.layer(name);

  const O = { x: 0, y: 0 };
  const make = (tag, cls, layer) => board.el(tag, null, cls, layers[layer]);
  const line = (cls, layer) => board.segment(O, O, cls, layers[layer]);

  const original = make("polygon", "shape original", "shapes");
  const middle = make("polygon", "shape middle", "shapes");
  const image = make("polygon", "shape image", "shapes");

  const hint = {
    lines: [0, 1, 2, 3, 4].map(() => line("hint-line", "hint")),
    arc: make("path", "hint-arc", "hint"),
    dot: make("circle", "hint-dot", "hint"),
    label: make("text", "label hint-label", "labels"),
    slide: line("hint-line slide", "hint"),
    head: make("polygon", "hint-head", "hint"),
  };
  hint.label.textContent = "O";
  const path = {
    lines: [0, 1, 2, 3].map(() => line("path-line", "path")),
    arcs: [make("path", "path-arc", "path"), make("path", "path-arc", "path")],
    dots: [0, 1, 2].map(() => make("circle", "path-dot", "path")),
  };
  const centres = ["p", "q"].map(() => ({
    dot: make("circle", "centre", "centres"),
    label: make("text", "label", "labels"),
  }));

  const cornerDots = state.vertices.map(() => make("circle", "corner", "centres"));
  let dragging = null; // {kind: "corner"} or {kind: "shape", from, base}
  const handles = state.vertices.map((v, i) => board.handle(String(i), v, {
    r: 14,
    step: 4,
    shift: 20,
    cls: "geom-handle corner-handle",
    layer: layers.handles,
    label: "Corner " + (i + 1) + " of the shape. Drag it, or focus it and use the arrow keys",
    describe: (p) => "At " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    onMove: (p) => apply({ type: "vertex", index: i, point: p }, "Moved corner " + (i + 1) + "."),
  }));

  original.setAttribute("aria-label",
    "The whole shape. Drag it, or focus it and use the arrow keys to slide it.");
  original.setAttribute("role", "button");

  /* ------------------------------------------------------------- drawing */

  const points = (list) => list.map((p) => p.x + "," + p.y).join(" ");
  const setAttrs = (node, attrs) => { for (const k in attrs) node.setAttribute(k, attrs[k]); };
  const show = (thing, on) => { (thing.node || thing).style.display = on ? "" : "none"; };

  /** The applet's little arc: from the direction of `from`, through `sweep` degrees. */
  function arcPath(c, from, sweep, r) {
    const d = Math.hypot(from.x - c.x, from.y - c.y);
    if (!sweep || d < 1e-6) return "";
    const a = { x: c.x + ((from.x - c.x) / d) * r, y: c.y + ((from.y - c.y) / d) * r };
    const flag = sweep > 0 ? 1 : 0;
    const to = (deg) => {
      const b = Core.rotate(c, a, deg);
      return `A ${r} ${r} 0 ${Math.abs(deg) > 180 ? 1 : 0} ${flag} ${b.x} ${b.y}`;
    };
    if (Math.abs(sweep) >= 360) {
      const half = Core.rotate(c, a, 180);
      return `M ${a.x} ${a.y} A ${r} ${r} 0 0 ${flag} ${half.x} ${half.y} A ${r} ${r} 0 0 ${flag} ${a.x} ${a.y}`;
    }
    return `M ${a.x} ${a.y} ${to(sweep)}`;
  }

  const degrees = (a) => (a < 0 ? "−" + -a : String(a)) + "°";

  let box = Core.view(state);
  /** Board units in one screen pixel. */
  let unit = 1;

  function draw() {
    const g = Core.compute(state);
    // The picture stands still while something is being dragged.
    if (!dragging) box = Core.view(state);
    svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.width} ${box.height}`);
    const width = svg.getBoundingClientRect().width || 440;
    unit = box.width / width;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    svg.style.setProperty("--label-size", 0.95 * rem * unit + "px");
    svg.style.setProperty("--halo", 4 * unit + "px");

    const drag = state.mode === "drag";
    svg.classList.toggle("dragging-mode", drag);
    original.setAttribute("points", points(state.vertices));
    middle.setAttribute("points", points(g.middle));
    image.setAttribute("points", points(g.image));
    show(middle, state.showIntermediate);
    original.setAttribute("tabindex", drag ? "0" : "-1");
    if (drag) original.removeAttribute("aria-disabled");
    else original.setAttribute("aria-disabled", "true");

    state.vertices.forEach((v, i) => {
      handles[i].set(v);
      handles[i].node.setAttribute("r", 14 * unit);
      handles[i].node.setAttribute("tabindex", drag ? "0" : "-1");
      handles[i].show(drag);
      setAttrs(cornerDots[i], { cx: v.x, cy: v.y, r: 4.5 * unit });
    });

    [state.p, state.q].forEach((c, i) => {
      setAttrs(centres[i].dot, { cx: c.x, cy: c.y, r: 4.5 * unit });
      const name = i ? "Q" : "P";
      const angle = i ? state.beta : state.alpha;
      const text = centres[i].label;
      text.textContent = state.mode === "angles" ? name + " " + degrees(angle) : name;
      // P is the right-hand centre, so the two names grow away from each other.
      setAttrs(text, { x: c.x + (i ? 6 : -6) * unit, y: c.y - 10 * unit, "text-anchor": i ? "end" : "start" });
    });

    const radius = 20;
    const rot = state.showRotations;
    const legs = [[state.p, g.centroid], [state.p, g.centroid1], [state.q, g.centroid1], [state.q, g.centroid2]];
    legs.forEach((leg, i) => { path.lines[i].set(leg[0], leg[1]); show(path.lines[i], rot); });
    path.arcs[0].setAttribute("d", arcPath(state.p, g.centroid, state.alpha, radius));
    path.arcs[1].setAttribute("d", arcPath(state.q, g.centroid1, state.beta, radius));
    path.arcs.forEach((a) => show(a, rot));
    [g.centroid, g.centroid1, g.centroid2].forEach((c, i) => {
      setAttrs(path.dots[i], { cx: c.x, cy: c.y, r: 3 * unit });
      show(path.dots[i], rot);
    });

    const turn = g.product.type === "rotation";
    const slide = g.product.type === "translation";
    const o = turn ? g.product.center : O;
    const pairs = [[state.p, state.q], [o, state.p], [o, state.q], [o, g.centroid], [o, g.centroid2]];
    pairs.forEach((pair, i) => {
      if (turn || i === 0) hint.lines[i].set(pair[0], pair[1]);
      show(hint.lines[i], state.showHint && (turn || i === 0));
    });
    hint.arc.setAttribute("d", turn ? arcPath(o, g.centroid, state.alpha + state.beta, radius) : "");
    show(hint.arc, state.showHint && turn);
    setAttrs(hint.dot, { cx: o.x, cy: o.y, r: 5 * unit });
    setAttrs(hint.label, { x: o.x + 9 * unit, y: o.y + 16 * unit });
    show(hint.dot, state.showHint && turn);
    show(hint.label, state.showHint && turn);
    // For a slide there is no O: an arrow from one average to the other.
    show(hint.slide, state.showHint && slide);
    show(hint.head, state.showHint && slide);
    if (slide) {
      const a = g.centroid, b = g.centroid2;
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, s = 11 * unit;
      hint.slide.set(a, b);
      hint.head.setAttribute("points", points([b,
        { x: b.x - ux * s - uy * s * 0.5, y: b.y - uy * s + ux * s * 0.5 },
        { x: b.x - ux * s + uy * s * 0.5, y: b.y - uy * s - ux * s * 0.5 }]));
    }

    modeInputs.forEach((input) => { input.checked = input.value === state.mode; });
    for (const key in boxes) boxes[key].checked = state[key];
    angleBox.disabled = state.mode !== "angles";
    for (const which of ["alpha", "beta"]) document.getElementById(which + "Out").textContent = degrees(state[which]);
  }

  /* -------------------------------------------------------------- words */

  function describe() {
    const pr = Core.product(state);
    const turns = `${degrees(state.alpha)} about P, then ${degrees(state.beta)} about Q`;
    if (pr.type === "identity") return `Turning ${turns}, puts everything back where it started.`;
    if (pr.type === "translation") {
      const length = Math.round(Math.hypot(pr.shift.x, pr.shift.y));
      return `Turning ${turns}, is a plain slide of ${length} units. The angles add to ` +
        `${degrees(state.alpha + state.beta)}, so there is no centre.`;
    }
    let text = `Turning ${turns}, is the same as one turn of ${degrees(pr.angle)} about a single point O.`;
    if (state.showHint) {
      const c = pr.center;
      const outside = c.x < box.x || c.y < box.y || c.x > box.x + box.width || c.y > box.y + box.height;
      if (outside) text += " O is far outside the picture, along the long green lines.";
    }
    return text;
  }

  /** The line under the controls. A demo has no win or loss, so no class. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  let note = "";
  function render() {
    draw();
    say((note ? note + " " : "") + describe(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused one leaves the position as it was. */
  function apply(m, words) {
    const next = Core.move(state, m);
    if (!next) {
      draw();
      say("That cannot be changed here.");
      return false;
    }
    state = next;
    note = words || "";
    render();
    return true;
  }

  /* ------------------------------------------------------------ dragging */

  original.addEventListener("pointerdown", (e) => {
    if (state.mode !== "drag" || e.button > 0) return;
    e.preventDefault();
    dragging = { kind: "shape", id: e.pointerId, from: board.toLocal(e.clientX, e.clientY), base: state };
    svg.setPointerCapture(e.pointerId);
    original.focus({ preventScroll: true });
  });
  svg.addEventListener("pointerdown", (e) => {
    if (handles.some((h) => h.node === e.target)) dragging = { kind: "corner", id: e.pointerId };
  });
  svg.addEventListener("pointermove", (e) => {
    if (!dragging || dragging.kind !== "shape" || e.pointerId !== dragging.id) return;
    const at = board.toLocal(e.clientX, e.clientY);
    const next = Core.move(dragging.base, { type: "shape", dx: at.x - dragging.from.x, dy: at.y - dragging.from.y });
    if (!next) return;
    state = next;
    note = "Slid the shape.";
    render();
  });
  const release = (e) => {
    if (!dragging || e.pointerId !== dragging.id) return;
    dragging = null;
    render();
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) svg.addEventListener(type, release);

  original.addEventListener("keydown", (e) => {
    const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const d = keys[e.key];
    if (!d || state.mode !== "drag") return;
    e.preventDefault();
    const step = e.shiftKey ? 20 : 4;
    apply({ type: "shape", dx: d[0] * step, dy: d[1] * step }, "Slid the shape.");
  });

  /* ------------------------------------------------------------ controls */

  /* A press changes the angle once; holding the button repeats it. */
  angleBox.querySelectorAll("button[data-which]").forEach((button) => {
    const which = button.dataset.which, delta = Number(button.dataset.delta);
    let wait = 0, repeat = 0;
    const once = () => apply({ type: "angle", which, delta },
      `${delta > 0 ? "Raised" : "Lowered"} ${NAMES[which]} by ${Math.abs(delta)}°.`);
    const stop = () => { clearTimeout(wait); clearInterval(repeat); };
    button.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      stop();
      once();
      wait = setTimeout(() => { repeat = setInterval(once, 60); }, 400);
    });
    for (const type of ["pointerup", "pointerleave", "pointercancel", "blur"]) button.addEventListener(type, stop);
    // Enter and Space arrive as clicks with no pointer behind them.
    button.addEventListener("click", (e) => { if (e.detail === 0) once(); });
    button.addEventListener("contextmenu", (e) => e.preventDefault());
  });

  modeInputs.forEach((input) => input.addEventListener("change", () => apply(
    { type: "mode", value: input.value },
    input.value === "angles" ? "Use the buttons to change the two angles." : "Drag a corner or the whole shape.")));

  const WORDS = {
    showHint: ["Hint shown in green.", "Hint hidden."],
    showRotations: ["The pink path follows the middle of the corners through both turns.", "Path hidden."],
    showIntermediate: ["The dashed shape is the half-way one, after the turn about P.", "Half-way shape hidden."],
  };
  for (const key in boxes) {
    boxes[key].addEventListener("change", () =>
      apply({ type: "option", key, value: boxes[key].checked }, WORDS[key][boxes[key].checked ? 0 : 1]));
  }

  resetBtn.addEventListener("click", () => {
    dragging = null;
    apply({ type: "reset" }, "Started again with a new shape.");
  });

  // Colours are CSS classes; sizes follow the width of the board.
  board.onTheme(draw);
  window.addEventListener("resize", draw);

  render();
})();
