// Two Parallelograms: a demo. Drag the top dots so the leans change,
// colour the staircase pieces, then use the keyboard and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-parallelograms
export default async ({ page, first, log, shot, idle, text }) => {
  const dot = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await dot(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // Slide both top dots sideways: the leans change, the areas do not.
  await drag("D", -70, 0);
  await drag("E", 45, 0);
  log("after sliding D and E:", await text("#status"));
  await shot("dragged");

  await page.click("#colorBox");
  log("colorful on:", await text("#status"));
  await shot("colorful");

  if (!first) return; // the dark run only needs the screenshots above

  // Two keyboard moves: focus must stay on the moved dot.
  await dot("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Every control, in a player's order, in both directions.
  await page.click("#colorBox");
  log("colorful off:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset diagram:", await text("#status"));

  // Drag B left past A: the base ends up long the other way, and the
  // staircase now takes a single big step.
  await drag("B", -110, 0);
  log("B dragged past A:", await text("#status"));
  await shot("past-a");
};
