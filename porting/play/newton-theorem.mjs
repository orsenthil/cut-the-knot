// NewtonTheorem: move the four touch points to two different configurations.
// This is an illustration, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs newton-theorem
export default async ({ page, first, log, shot, idle, text }) => {
  const touch = (name) => page.locator(`#board [aria-label^="Touch point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await touch(name).boundingBox();
    if (!box) throw new Error(`no handle for touch point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: slide two touch points around the circle.
  await drag("A", 48, 34);
  await drag("C", -46, -28);
  log("first shape:", await text("#status"));
  await shot("first");

  // Second configuration: reset, then slide the other two the other way.
  await page.click("#resetBtn");
  await drag("B", -52, 38);
  await drag("D", 42, -34);
  log("second shape:", await text("#status"));
  await shot("second");

  if (!first) return; // the dark run only needs the two screenshots above

  // Two keyboard-only moves: focus must stay on the moved touch point.
  await touch("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // The only button in both directions (Reset, then Reset again).
  await page.click("#resetBtn");
  await page.click("#resetBtn");
  log("after two resets:", await text("#status"));
};
