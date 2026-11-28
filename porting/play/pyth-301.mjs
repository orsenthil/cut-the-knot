// Pyth 301: explore the dissection, press every control in both directions,
// and make keyboard-only moves. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs pyth-301
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const checked = (id) => page.evaluate((x) => document.getElementById(x).checked, id);
  const statusClass = () => page.evaluate(() => document.getElementById("status").className);

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 380) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("a = 70.0") || !opening.includes("b = 150.0") ||
      (await statusClass()) !== "") throw new Error("the opening triangle or status is wrong");

  // A taller upright side: the full dissection, with both switches turned on.
  for (const id of ["namesBox", "arrowsBox"]) await page.click(`#${id}`);
  for (const id of ["namesBox", "arrowsBox"]) {
    if (!(await checked(id))) throw new Error(`${id} did not switch on`);
  }
  await drag("C", { x: 285, y: 50 });
  const explored = await text("#status");
  log("after dragging C with both switches on:", explored);
  if (!explored.includes("c =") || !explored.includes("small a-square")) {
    throw new Error("the status did not describe the dissection");
  }
  if (!(await statusClass()).includes("done")) throw new Error("exploration did not mark the play done");
  await shot("pyth-301");
  if (!first) return; // both themes have their screenshot now

  // Keyboard-only moves must leave focus on the moved point after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Sweep every option off and back on.
  for (const id of ["arrowsBox", "namesBox"]) {
    await page.click(`#${id}`);
    if (await checked(id)) throw new Error(`${id} did not switch off`);
    log(`${id} off:`, await text("#status"));
  }
  for (const id of ["namesBox", "arrowsBox"]) {
    await page.click(`#${id}`);
    if (!(await checked(id))) throw new Error(`${id} did not switch back on`);
  }
  log("options swept both ways:", await text("#status"));

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the opening right triangle")) throw new Error("Reset did not act");
  // The status keeps the button's message until the next move, so nudge A
  // sideways with the keyboard (which keeps the right angle) and read the
  // restored side lengths from the geometry.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  const restored = await text("#status");
  log("after Reset, one nudge:", restored);
  if (!restored.includes("a = 66.0") || !restored.includes("b = 150.0") ||
      !restored.includes("small a-square")) {
    throw new Error("Reset did not restore the triangle");
  }

  // The horizontal leg longer than the upright one: the applet's quirk.
  await drag("A", { x: 440, y: 265 });
  const swapped = await text("#status");
  log("horizontal leg longer:", swapped);
  if (!swapped.includes("horizontal side is longer")) throw new Error("the b<a quirk was not reported");

  // A point that is no longer a right angle.
  await page.click("#resetBtn");
  await drag("B", { x: 250, y: 205 });
  const skew = await text("#status");
  log("after moving B off the right angle:", skew);
  if (!skew.includes("no longer make a right angle")) throw new Error("a non-right triangle was not reported");

  // Very thin triangle: the applet's |determinant| < 1 test erases the cuts.
  await page.click("#resetBtn");
  await drag("C", { x: 285, y: 260 });
  const thin = await text("#status");
  log("thin triangle:", thin);
  if (!thin.includes("too thin")) throw new Error("the NaN quirk was not reported");

  await page.click("#resetBtn");
  log("final Reset:", await text("#status"));
};
