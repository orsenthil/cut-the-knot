// Octagon in Parallelogram: two dragged configurations of the illustration.
// An illustration has no win or loss; each configuration shows one of the
// applet's three views (lines, 1/8 + 1/12 triangles, 1/9 parallelogram).
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs octagon-in-parallelogram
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

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: skew the parallelogram and show Solution 1's pieces.
  await drag("A", 42, 26);
  await drag("B", -34, -18);
  await page.click('input[name="view"][value="1"]');
  await page.click("#names");
  log("first configuration (triangles and names):", await text("#status"));
  await shot("first");

  if (!first) return; // the dark run only needs the two screenshots

  // Second configuration: reset, drag the other corners, show Solution 2.
  await page.click("#resetBtn");
  await drag("C", -46, 30);
  await drag("D", 38, -34);
  await page.click('input[name="view"][value="2"]');
  log("second configuration (inner parallelogram):", await text("#status"));
  await shot("second");

  // Two keyboard-only moves: focus must stay on the moved corner.
  await corner("C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every control in a player's order, in both directions.
  await page.click("#names"); // off
  await page.click("#names"); // on
  await page.click('input[name="view"][value="0"]');
  await page.click('input[name="view"][value="1"]');
  await page.click('input[name="view"][value="2"]');
  await page.click('input[name="view"][value="0"]');
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
