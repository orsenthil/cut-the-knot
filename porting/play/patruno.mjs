// Patruno: explore a triangle, show both option views, move with the keyboard,
// hit the degenerate edge and reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs patruno
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("broken line is split in half")) throw new Error("opening status missing the theorem");

  // A fresh configuration with AC still longer: the foot follows the longer chord.
  await drag("A", { x: 45, y: 235 });
  await drag("B", { x: 340, y: 190 });
  await drag("C", { x: 245, y: 40 });
  const explored = await text("#status");
  log("after dragging all three corners:", explored);
  if (!explored.includes("longer chord") || !explored.includes("split in half"))
    throw new Error("the construction did not report the split");
  if (!(await page.locator("#status.done").count())) throw new Error("exploration was not marked done");
  await shot("explored");
  if (!first) return; // both themes have a screenshot of the explored picture

  // Every option in both directions.
  await page.click("#namesBox");
  log("names off:", await text("#status"));
  if (await page.locator("#namesBox").isChecked()) throw new Error("Show names did not switch off");
  await page.click("#namesBox");
  if (!(await page.locator("#namesBox").isChecked())) throw new Error("Show names did not switch back on");
  await page.click("#hintBox");
  const hinted = await text("#status");
  log("hint on:", hinted);
  if (!hinted.includes("FP = CP =") || !hinted.includes("FM = MC =")) throw new Error("hint did not speak the proof lengths");
  await shot("hint");
  await page.click("#hintBox");
  if (await page.locator("#hintBox").isChecked()) throw new Error("Show hint did not switch off");
  log("hint off:", await text("#status"));

  // Keyboard-only movement must leave focus on the dragged handle.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Reset restores the opening picture and keeps the checkbox choices.
  await page.click("#resetBtn");
  const afterReset = await text("#status");
  log("after Reset:", afterReset);
  if (!afterReset.includes("opening triangle is back")) throw new Error("reset did not restore the picture");
  if (await page.locator("#hintBox").isChecked() || !(await page.locator("#namesBox").isChecked()))
    throw new Error("reset changed the checkbox choices");

  // The applet's NoDraw edge: put B almost on top of the reset position of A.
  await drag("B", { x: 110.5, y: 150.5 });
  const close = await text("#status");
  log("A and B nearly together:", close);
  if (!close.includes("too close to fix the arc")) throw new Error("the near-coincident edge was not reported");
  await shot("reset");
};
