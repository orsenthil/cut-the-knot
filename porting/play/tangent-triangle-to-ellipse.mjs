// Tangent Triangle to Ellipse: this is a demo, so there is no win or loss.
// Move both curve points, reshape the ellipse from a rectangle corner, use
// every control, and check that the keyboard focus survives a redraw.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs tangent-triangle-to-ellipse
export default async ({ page, first, log, shot, idle, text }) => {
  const point = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const corner = (n) => page.locator(`#board [aria-label^="Rectangle corner ${n}"]`);
  const drag = async (locator, dx, dy) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error("could not find a handle to drag");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  await page.check("#namesBox");
  await drag(point("A"), 20, -10);
  await drag(point("B"), -14, 14);
  log("after moving A and B:", await text("#status"));
  await shot("points");

  await drag(corner("1"), 26, 12);
  log("after reshaping the ellipse:", await text("#status"));
  await shot("reshape");

  await page.uncheck("#namesBox");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  if (first) {
    await point("A").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log("focus after two arrow keys:", focused);
    if (!focused.startsWith("Point A")) throw new Error("focus left the board after the keyboard moves");
  }
  log("after keyboard moves:", await text("#status"));
  await shot("keyboard");
};
