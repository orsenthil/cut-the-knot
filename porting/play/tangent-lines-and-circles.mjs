// Tangent Lines and Circles: drag corners, toggle every option both ways, use
// the keyboard, and reset. It is a demo, so there is no win or loss to reach.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tangent-lines-and-circles
export default async ({ page, first, log, shot, idle, text }) => {
  const snap = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };
  const handle = (name) => page.locator(`#board [aria-label^="Corner A${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for corner A${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await snap("start");

  // All three applet checkboxes on, then drag two corners.
  await page.check("#namesBox");
  await page.check("#statementBox");
  await page.check("#extraBox");
  log("all options on:", await text("#status"));
  await snap("all-options");

  await drag(0, 28, -18);
  await drag(2, -24, 16);
  log("after dragging A0 and A2:", await text("#status"));
  await snap("dragged");

  // Keyboard alone: focus must stay on the same handle after both arrows.
  await handle(1).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  log("status after keyboard moves:", await text("#status"));
  await snap("keyboard");

  // Switch every option off, then back on in the other direction.
  await page.uncheck("#namesBox");
  await page.uncheck("#statementBox");
  await page.uncheck("#extraBox");
  log("all options off:", await text("#status"));
  await snap("options-off");

  await page.check("#extraBox");
  await page.uncheck("#extraBox");
  await page.check("#namesBox");
  await page.uncheck("#namesBox");
  await page.check("#statementBox");
  await page.uncheck("#statementBox");
  if (!first) return; // the dark run only needs the screenshots above

  // A representative state: the original figure with names and helper lines.
  await page.check("#namesBox");
  await page.check("#extraBox");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await snap("reset");
};
