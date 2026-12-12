// Napoleon's Propeller: drag the points with each option, then every option on at once.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs nap-from-prop
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (n) => page.locator(`#board [aria-label^="Point P${n}"]`);
  const drag = async (n, dx, dy) => {
    const box = await handle(n).boundingBox();
    if (!box) throw new Error(`no handle for P${n}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start (blades):", await text("#status"));
  await drag(1, 40, 30);
  log("after dragging P1:", await text("#status"));
  await shot("blades");

  // Largest option set: both boxes ticked.
  await page.check("#twoBox");
  await drag(3, -30, 40);
  log("both boxes, after dragging P3:", await text("#status"));
  await shot("both");

  if (!first) return; // the dark run only needs the screenshots

  await page.uncheck("#threeBox");
  log("only Two equal triangles:", await text("#status"));
  await page.uncheck("#twoBox");
  log("no box ticked:", await text("#status"));
  await page.check("#threeBox");

  // Keyboard alone: focus stays on the dot after it moves.
  await handle(2).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // A fresh set of random points.
  await page.click("#newBtn");
  log("after New points:", await text("#status"));
};
