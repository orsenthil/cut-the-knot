// Orthic Hex: a demonstration, so a "done" fold and then a position where the
// line leaves the strip and there is no hexagon.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs orthic-hex
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (prefix) => page.locator(`#board [aria-label^="${prefix}"]`);
  const drag = async (prefix, dx, dy) => {
    const box = await handle(prefix).boundingBox();
    if (!box) throw new Error(`no handle ${prefix}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Show the altitudes, switch the reflections off and on, then check the fold.
  await page.click("#altBox");
  await page.click("#reflBox");
  log("reflections off:", await text("#status"));
  await page.click("#reflBox");
  await page.click("#checkBtn");
  log("after check:", await text("#status"));
  await shot("done");
  if (!first) return; // the dark run only needs the screenshot above

  // Pull a corner: the blue line leaves the six triangles and the hexagon goes.
  await drag("Corner C", -40, 25);
  log("after the corner drag:", await text("#status"));
  await shot("outside");

  // Both option boxes back off with the keyboard shortcuts.
  await page.keyboard.press("a");
  await page.keyboard.press("f");
  log("options off:", await page.evaluate(() => [document.getElementById("altBox").checked, document.getElementById("reflBox").checked].join(", ")));

  // P towards B with the keyboard, then back: the hexagon returns and the
  // focus stays on the P handle.
  await page.click("#newBtn");
  await handle("Point P").focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowDown");
  log("P near B:", await text("#status"));
  log("focus after the arrow keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowUp");
  log("P back:", await text("#status"));
  await shot("inside");
};
