// Pole Polar Triangle: explore the construction, then press every control.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pole-polar-triangle
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 600) * svg.width,
      svg.y + (target.y / 500) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");
  if (!first) return; // the dark run has its own screenshot of the same view

  // Move the pole and read out what the construction did, not just a tint.
  await drag("P", { x: 320, y: 170 });
  const moved = await text("#status");
  log("pole moved:", moved);
  if (!moved.includes("P at 320, 170") || !moved.includes("one polar line"))
    throw new Error("the status did not describe the new polar");
  await shot("pole-moved");

  // Drag a corner: unlike sibling applets, P must stay where it was.
  await drag("C", { x: 500, y: 300 });
  log("corner moved:", await text("#status"));
  const pLabel = await handle("P").getAttribute("aria-label");
  if (!pLabel.includes("320") || !pLabel.includes("170"))
    throw new Error("dragging a corner carried P along");

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left the handle");
  await page.keyboard.press("Shift+ArrowUp");
  log("after a big step:", await text("#status"));

  // Press every control, in both directions.
  await page.click("#namesBtn");
  const hidden = await text("#status");
  log("names hidden:", hidden);
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "false" ||
      !hidden.includes("Names hidden")) throw new Error("Hide names did not switch");
  await page.click("#namesBtn");
  const shown = await text("#status");
  log("names shown:", shown);
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "true" ||
      !shown.includes("Names shown")) throw new Error("Show names did not switch back");

  // A pole outside the triangle keeps the same collinearity.
  await drag("P", { x: 80, y: 80 });
  log("outside pole:", await text("#status"));
  await shot("outside-pole");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after New configuration:", reset);
  if (!reset.includes("New configuration") ||
      !(await page.getAttribute("#namesBtn", "aria-pressed") === "true"))
    throw new Error("reset did not restore the opening picture and its view");
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  await page.click("#resetBtn");
  log("after a second sweep:", await text("#status"));
  await shot("final");
};
