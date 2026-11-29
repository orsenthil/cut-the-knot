// Pyth Lattice: drag a triangle corner, move corners and the overlay by
// keyboard alone, press both view buttons in both directions, pan the tilted
// grid, reset, and finish at the largest legs the canvas allows.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pyth-lattice
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}."]`);
  const drag = async (label, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(label).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${label}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 400) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };
  const status = async () => text("#status");

  await idle("#board .geom-handle");
  let s = await status();
  log("opening:", s);
  if (!s.includes("Triangle view")) throw new Error("the opening status did not describe Triangle view");
  if ((await page.getAttribute("#status", "class")) || "")
    throw new Error("the illustration was marked finished before anything was done");

  // The applet rounds the pixel legs on mouse release.
  await drag("Triangle corner A", { x: 120, y: 245 });
  s = await status();
  log("after dragging corner A:", s);
  if (!s.includes("Corner A moved") || !s.includes("a = 155, b = 90") ||
      !s.includes("c² = 24025 + 8100 = 32125"))
    throw new Error("the corner drag did not report the rounded legs and their squares");
  if (!(await page.getAttribute("#status", "class") || "").includes("done"))
    throw new Error("exploration was not recorded as done");
  await shot("triangle legs changed");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Keyboard-only movement: the same SVG nodes are re-set, so focus survives.
  await handle("Triangle corner C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  let focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Triangle corner C."))
    throw new Error("keyboard focus left triangle corner C");
  s = await status();
  log("after keyboard moves:", s);
  if (!s.includes("Corner C moved") || !s.includes("a = 157, b = 95"))
    throw new Error("the arrow keys did not change the second leg");

  // Every view button, each way: Triangle -> Demonstration -> Triangle ->
  // Demonstration. The button the status asks for must stay pressed.
  for (const [id, words] of [
    ["demoBtn", "both square grids are superposed"],
    ["triangleBtn", "only the right triangle"],
    ["demoBtn", "both square grids are superposed"],
  ]) {
    await page.click("#" + id);
    s = await status();
    log(`${id}:`, s);
    if (!s.includes(words)) throw new Error(`${id} did not describe its view in words`);
    if ((await page.getAttribute("#" + id, "aria-pressed")) !== "true")
      throw new Error(`${id} was not shown as pressed`);
  }

  // Panning the overlay says what moved and what stayed equal.
  await drag("Overlay handle", { x: 300, y: 150 });
  s = await status();
  log("after panning the overlay:", s);
  if (!s.includes("tilted grid slid by 50 right and 50 up") ||
      !s.includes("33,674 square units per cell"))
    throw new Error("panning did not say what moved or what stayed equal");
  await shot("superposed grids");

  await handle("Overlay handle").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two overlay arrow keys:", focused);
  if (!focused.startsWith("Overlay handle."))
    throw new Error("keyboard focus left the overlay handle");
  s = await status();
  log("after keyboard pan:", s);
  if (!s.includes("54 right and 45 up")) throw new Error("the overlay arrow keys did not pan");
  if ((await page.getAttribute("#demoBtn", "aria-pressed")) !== "true")
    throw new Error("the view asked for was switched off by a pan");

  await page.click("#resetBtn");
  s = await status();
  log("after Reset:", s);
  if (!s.includes("Reset:") || !s.includes("a = 50, b = 90"))
    throw new Error("Reset did not restore the opening legs");
  if ((await page.getAttribute("#demoBtn", "aria-pressed")) !== "true")
    throw new Error("Reset lost the current view");

  // Largest legs the canvas allows: drag both corners to the far edges.
  await page.click("#triangleBtn");
  await drag("Triangle corner A", { x: 20, y: 350 });
  await drag("Triangle corner C", { x: 470, y: 20 });
  s = await status();
  log("at the largest legs:", s);
  const legs = /a = (\d+), b = (\d+)/.exec(s);
  if (!legs || Number(legs[1]) < 250 || Number(legs[2]) < 200)
    throw new Error("the largest legs were not reached");
  await shot("largest legs");
};
