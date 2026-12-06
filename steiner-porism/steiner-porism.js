"use strict";

/*
 * The page for Steiner's Porism: drawing and input only; the geometry is in
 * steiner-porism-core.js. The stage is a 600x450 SVG, the applet's size. The
 * four points O, R, C and A slide along one horizontal line; the dashed
 * circle about O through R is the mirror; the ring about C with its chain is
 * reflected in it. Shapes are made once and moved with .set(...), so a handle
 * keeps keyboard focus across a redraw.
 */

(function () {
  const Core = SteinerPorismCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const countRange = document.getElementById("count");
  const countOut = document.getElementById("countOut");
  const fewerBtn = document.getElementById("fewerBtn");
  const moreBtn = document.getElementById("moreBtn");
  const animateBox = document.getElementById("animateBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();
  let timer = null;

  const back = board.layer("back");
  const fills = board.layer("chain");
  const rims = board.layer("rims");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const origin = { x: 0, y: 0 };
  board.segment({ x: 0, y: Core.AXIS }, { x: Core.VIEW.width, y: Core.AXIS }, "axis", back);
  const mirror = board.circle(origin, 1, "mirror", back);

  /** A reflection is a circle or, through the mirror's centre, a line. */
  function image(cls, layer) {
    const circle = board.circle(origin, 1, cls, layer);
    const line = board.line(origin, { x: 1, y: 1 }, cls + " straight", layer);
    return {
      nodes: [circle.node, line.node],
      set(v) {
        circle.show(!!v && v.kind === "circle");
        line.show(!!v && v.kind === "line");
        if (!v) return;
        if (v.kind === "circle") circle.set(v, v.r);
        else line.set(v, { x: v.x - v.ny * 100, y: v.y + v.nx * 100 });
      },
    };
  }

  const outer = board.circle(origin, 1, "outer", rims);
  const inner = board.circle(origin, 1, "inner", rims);
  const outerImage = image("outer", rims);
  const innerImage = image("inner", rims);

  // The chain is rebuilt only when N changes.
  let chain = [];
  function buildChain(n) {
    board.clear(fills);
    chain = [];
    for (let i = 0; i < n; i++) {
      // The applet shades the circles from one end of a colour run to the other.
      const colour = `color-mix(in srgb, var(--good) ${Math.round((100 * i) / (n - 1))}%, var(--accent))`;
      const own = board.circle(origin, 1, "link", fills);
      const other = image("link", fills);
      for (const node of [own.node].concat(other.nodes)) node.style.setProperty("--link", colour);
      chain.push({ own, other });
    }
  }

  const dot = {}, label = {}, handles = {};
  const OFFSET = { O: [-18, 24], R: [8, 24], C: [-18, -12], A: [8, -12] };
  const ROLE = {
    O: "Point O, the centre of the dashed circle",
    R: "Point R, on the dashed circle",
    C: "Point C, the centre of the ring",
    A: "Point A, on the outer rim of the ring",
  };
  for (const key of Core.NAMES) {
    dot[key] = board.point(state[key], "dot", 6, dots);
    label[key] = board.label(state[key], key, "pt-label", OFFSET[key][0], OFFSET[key][1], names);
  }
  // Added in the applet's order, so where two points meet the same one wins.
  for (const key of Core.NAMES) {
    handles[key] = board.handle(key, state[key], {
      r: 21, step: 2.5, shift: 12.5, layer: top,
      label: ROLE[key] + ". Drag it left or right, or focus it and use the left and right arrow keys",
      describe: (p) => `At ${Math.round(p.x * 10) / 10} across`,
      clamp: (p) => ({ x: Core.clamp(p.x, Core.EDGE, Core.VIEW.width - Core.EDGE), y: Core.AXIS }),
      onMove: (p, name) => {
        state = Core.withPoint(state, name, p);
        render();
      },
    });
  }

  function say(text, kind) {
    if (statusEl.textContent !== text) statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    if (chain.length !== state.n) buildChain(state.n);
    const d = Core.compute(state);

    mirror.set(state.O, d.mirror.r);
    outer.set(d.outer, d.outer.r);
    inner.set(d.inner, Math.max(0, d.inner.r));
    outerImage.set(d.images.outer);
    innerImage.set(d.images.inner);
    d.chain.forEach((c, i) => {
      chain[i].own.set(c, c.r);
      chain[i].other.set(d.images.chain[i]);
      // A reflection turned inside out is not shaded: its "inside" is outside.
      chain[i].other.nodes[0].classList.toggle("turned", d.holds.indexOf(i) >= 0);
    });

    for (const key of Core.NAMES) {
      dot[key].set(state[key]);
      label[key].set(state[key]);
      handles[key].set(state[key]);
    }

    countRange.value = String(state.n);
    countOut.textContent = `${state.n} ${Core.countWord(state.n)}`;
    fewerBtn.disabled = state.n <= Core.MIN_N;
    moreBtn.disabled = state.n >= Core.MAX_N;
    animateBox.checked = state.animate;

    say(Core.describe(state, d), state.explored ? "done" : null);

    if (window.Track) window.Track.state(state);
  }

  /** The applet's thread: a frame every tenth of a second while Animate is on. */
  function run() {
    if (state.animate && timer === null) {
      timer = window.setInterval(() => {
        state = Core.tick(state);
        render();
      }, Core.FRAME_MS);
    } else if (!state.animate && timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  function setCount(n) {
    state = Core.withCount(state, n);
    render();
  }
  countRange.addEventListener("input", () => setCount(Number(countRange.value)));
  // A button that switches itself off hands the focus to the slider.
  const step = (button, by) => button.addEventListener("click", () => {
    setCount(state.n + by);
    if (button.disabled) countRange.focus();
  });
  step(fewerBtn, -1);
  step(moreBtn, 1);
  animateBox.addEventListener("change", () => {
    state = Core.withAnimate(state, animateBox.checked);
    run();
    render();
  });
  resetBtn.addEventListener("click", () => {
    const { explored, moves } = state;
    state = Object.assign(Core.start(), { explored, moves });
    run();
    render();
  });

  board.onTheme(render);
  render();
})();
