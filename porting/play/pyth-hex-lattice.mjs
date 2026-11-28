// Pyth Hex Lattice: drag a triangle corner, move corners and the overlay by
// keyboard alone, press all four view buttons in both directions, pan the
// overlay, reset, and finish at the largest legs the canvas allows.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pyth-hex-lattice
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}."]`);
  const drag = async (label, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(label).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${label}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 340) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };
  const status = async () => text("#status");

  await idle("#board .geom-handle");
  log("opening:", await status());
  if (!(await status()).includes("Triangle view"))
    throw new Error("the opening status did not describe the Triangle view");
  if ((await page.getAttribute("#status", "class")) || "")
    throw new Error("the illustration was marked finished before anything was done");

  // Drag the left corner: the applet rounds the pixel legs on mouse release.
  await drag("Triangle corner A", { x: 110, y: 205 });
  let s = await status();
  log("after dragging corner A:", s);
  if (!s.includes("Corner A moved") || !s.includes("c² ="))
    throw new Error("the triangle drag did not report the rounded legs and their squares");
  if (!(await page.getAttribute("#status", "class")).includes("done"))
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
    throw new Error("keyboard focus left the triangle corner");
  s = await status();
  log("after keyboard moves:", s);
  if (!s.includes("Corner C moved")) throw new Error("the arrow keys did not move the corner");

  // Every view button, each way: Triangle -> Demonstration -> Stationary ->
  // Moving -> Demonstration -> Triangle -> Reset.
  for (const [id, words] of [
    ["demoBtn", "both tessellations are superposed"],
    ["stationaryBtn", "only the straight parahexagons"],
    ["movingBtn", "only the skewed L-shaped hexagons"],
    ["demoBtn", "both tessellations are superposed"],
    ["triangleBtn", "only the right triangle"],
  ]) {
    await page.click("#" + id);
    s = await status();
    log(`${id}:`, s);
    if (!s.includes(words)) throw new Error(`${id} did not describe its view in words`);
    const pressed = await page.getAttribute("#" + id, "aria-pressed");
    if (pressed !== "true") throw new Error(`${id} was not shown as pressed`);
  }

  // The overlay handle pans in Demonstration (and Moving) mode.
  await page.click("#demoBtn");
  await drag("Overlay handle", { x: 245, y: 140 });
  s = await status();
  log("after panning the overlay:", s);
  if (!s.includes("slid by 45 right and 30 up") || !s.includes("square units each"))
    throw new Error("panning did not say what moved or what stayed equal");
  await shot("superposed lattices");

  await handle("Overlay handle").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two overlay arrow keys:", focused);
  if (!focused.startsWith("Overlay handle."))
    throw new Error("keyboard focus left the overlay handle");
  s = await status();
  log("after keyboard pan:", s);
  if (!s.includes("slid by")) throw new Error("the overlay arrow keys did not pan");
  if ((await page.getAttribute("#demoBtn", "aria-pressed")) !== "true")
    throw new Error("the view asked the player to press was switched off");

  await page.click("#resetBtn");
  s = await status();
  log("after Reset:", s);
  if (!s.includes("Reset:") || !s.includes("a = 50, b = 90"))
    throw new Error("Reset did not restore the opening legs");
  if ((await page.getAttribute("#demoBtn", "aria-pressed")) !== "true")
    throw new Error("Reset lost the current view");

  // Largest legs the canvas allows: drag the two corners to the far edges.
  await page.click("#triangleBtn");
  await drag("Triangle corner A", { x: 20, y: 320 });
  await drag("Triangle corner C", { x: 380, y: 20 });
  s = await status();
  log("at the largest legs:", s);
  const legs = /a = (\d+), b = (\d+)/.exec(s);
  if (!legs || Number(legs[1]) < 250 || Number(legs[2]) < 250)
    throw new Error("the largest legs were not reached");
  await shot("largest legs");
};
