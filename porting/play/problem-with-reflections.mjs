// Problem With Reflections: a shortest-path illustration, so there is no win
// or loss. This scenario visits the optimum, disturbs it, drags the sides,
// presses every control in both directions and checks keyboard focus.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs problem-with-reflections
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const box = async (locator) => {
    const b = await locator.boundingBox();
    if (!b) throw new Error("no bounding box for " + locator.toString());
    return b;
  };
  const drag = async (name, target) => {
    const svg = await box(page.locator("#board"));
    const dot = await box(handle(name));
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 600) * svg.width,
      svg.y + (target.y / 450) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("shortest trip")) throw new Error("no opening hint");

  // The shortest walk: B and C land on the crossings of the two mirror images.
  await page.click("#shortestBtn");
  const best = await text("#status");
  log("shortest path:", best);
  if (!best.includes("shortest possible")) throw new Error("the shortcut button did not place B and C");
  if (!(await page.locator("#status.done").count())) throw new Error("the illustration was not marked explored");
  await shot("shortest");

  // Disturb B: the status must report a longer walk and name the straight path.
  await drag("B", { x: 520, y: 225 });
  const longer = await text("#status");
  log("after dragging B:", longer);
  if (!longer.includes("straight mirror path")) throw new Error("status did not compare with the straight path");
  await shot("dragged");

  // Drag a whole side, then a side end: the riders must stay on their sides.
  const side = await box(page.locator("#board .side-line").first());
  const sideX = side.x + side.width * 0.15;
  const sideY = side.y + side.height / 2;
  await page.mouse.move(sideX, sideY);
  await page.mouse.down();
  await page.mouse.move(sideX, sideY + 16, { steps: 8 });
  await page.mouse.up();
  const afterSide = await text("#status");
  log("after dragging the first side:", afterSide);
  if (afterSide === longer) throw new Error("dragging the side itself did nothing");
  await drag("P2b", { x: 360, y: 420 });
  log("after tilting the second side:", await text("#status"));
  await shot("side-moved");
  if (!first) return; // the dark run has its screenshots

  // Keyboard-only movement leaves focus on the moved point after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Press every control, then sweep the only option in both directions.
  await page.click("#mirrorToggle");
  log("mirror lines off:", await text("#status"));
  if (await page.locator("#mirrorToggle").isChecked()) throw new Error("the toggle did not switch off");
  await shot("no-mirrors");
  await page.click("#mirrorToggle");
  log("mirror lines on:", await text("#status"));
  if (!(await page.locator("#mirrorToggle").isChecked())) throw new Error("the toggle did not switch back on");

  await page.click("#shortestBtn");
  log("shortest again:", await text("#status"));
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after New starting picture:", reset);
  if (!reset.includes("fresh picture")) throw new Error("reset did not restore the picture");
};
