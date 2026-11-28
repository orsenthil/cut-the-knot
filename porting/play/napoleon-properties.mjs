// Napoleon Properties: two configurations of the same illustration.
// It has no win or loss, so the scenario shows the outward configuration with
// all four Show boxes on, then resets and flips the triangle to get the inner
// Napoleon triangle with a different set of boxes.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs napoleon-properties
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await corner(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };
  const box = async (id) => {
    await page.click(`#${id}`);
    return page.locator(`#${id}`).isChecked();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: the outward construction, every overlay switched on.
  await drag("A", -18, 12);
  for (const id of ["construction", "medians", "fermat", "names"]) {
    log(`show ${id}:`, await box(id));
  }
  log("first (outward, all overlays):", await text("#status"));
  await shot("first");

  // Second configuration: reset, then move A below the other two corners so
  // the fixed 60-degree turn builds the inner Napoleon triangle instead.
  // Reset has switched every Show box off; put just the medians and names back.
  await page.click("#resetBtn");
  await drag("A", 0, 130);
  await drag("B", 40, -20);
  await drag("C", -40, -20);
  await box("medians");
  await box("names");
  log("second (inner, medians and names):", await text("#status"));
  await shot("second");

  if (!first) return; // dark run only needs the two screenshots

  // Two keyboard-only moves; focus must stay on the moved corner.
  await corner("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Every control in a player's order, in both directions, then Reset.
  for (const id of ["construction", "medians", "fermat", "names"]) {
    await box(id);
    await box(id);
  }
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
