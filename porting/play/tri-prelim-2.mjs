// TriPrelim2: drag P, show the cevians, drag M, then move a corner with the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tri-prelim-2
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (prefix) => page.locator(`#board [aria-label^="${prefix}"]`);
  const drag = async (prefix, dx, dy) => {
    const box = await handle(prefix).boundingBox();
    if (!box) throw new Error(`no handle for ${prefix}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Drag P along AC: the closing side follows without leaving its parallel.
  await drag("Point P", 28, -38);
  log("after dragging P:", await text("#status"));
  await shot("p-moved");

  // Show the cevians and drag M off the centroid.
  await page.click("#ceviansBtn");
  log("after Show cevians:", await text("#status"));
  await drag("Cevian point M", 34, 22);
  log("after dragging M:", await text("#status"));
  await shot("cevians");

  if (!first) return; // the dark run only needs the screenshots

  // Keyboard: a corner keeps focus and the picture follows.
  await handle("Corner C").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Both directions of every control.
  await page.click("#ceviansBtn");
  log("after Hide cevians:", await text("#status"));
  await page.click("#ceviansBtn");
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
