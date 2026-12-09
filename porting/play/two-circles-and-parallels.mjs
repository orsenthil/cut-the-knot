// Two Circles And Parallels: explore two configurations of the droodle.
// It is an illustration, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-circles-and-parallels
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: hint on (names are already on), so the fourth
  // circle through P, Q, A' and B' and the coloured angle arcs show.
  // Slide P along AB: A' and B' move, the conclusions do not.
  await page.click("#hint");
  await drag("P", 24, 10);
  await drag("Q", -18, -6);
  log("configuration 1 (P and Q slid along AB, hint on):", await text("#status"));
  await shot("configuration-1");

  // Second configuration: names and hint off, a reshaped triangle and P
  // slid towards A along the side.
  await page.click("#names");
  await page.click("#hint");
  await page.click("#resetBtn");
  await drag("C", -24, 22);
  await drag("P", -35, -8);
  log("configuration 2 (reshaped triangle, P slid towards A):", await text("#status"));
  await shot("configuration-2");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves: focus must stay on the moved point.
  await handle("Q").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every control in a player's order, in both directions.
  await page.click("#names");
  await page.click("#hint");
  log("all drawing options on:", await text("#status"));
  await page.click("#hint");
  await page.click("#names");
  await drag("A", 14, 0);
  await drag("B", -14, 0);
  log("after moving both ends of AB:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset diagram:", await text("#status"));
};
