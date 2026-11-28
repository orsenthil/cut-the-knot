// MMParallel: two configurations of the versatile Pappus theorem.
// This is an illustration, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs mm-parallel
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name === "A" || name === "B" || name === "C" || name === "D" ? "Corner" : "Point"} ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: Keep is on, so a corner drags its opposite corner
  // and HK remains parallel to AB. E is also slid along AD.
  await drag("E", 28, 0);
  await drag("A", 62, 26);
  log("parallelogram:", await text("#status"));
  await shot("parallelogram");

  // Second configuration: switch Keep off, skew AB against CD and move F.
  await page.click("#keepParallel");
  await drag("D", -54, 44);
  await drag("F", -18, 26);
  log("general quadrilateral:", await text("#status"));
  await shot("general");

  if (!first) return; // the dark run only needs the two screenshots above

  // Two keyboard-only moves: focus must stay on the moved handle.
  await handle("C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every control in a player's order, in both directions.
  await page.click("#showNames");
  log("names on:", await text("#status"));
  await page.click("#showNames");
  await page.click("#keepParallel"); // on again, over a skewed shape: init()
  log("Keep on again:", await text("#status"));
  await page.click("#keepParallel");
  await page.click("#keepParallel");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
