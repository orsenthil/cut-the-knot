// Para In Para Carpet: slide M, try both checkboxes, drag the corners, then
// push M off the diagonal and reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs para-in-para-carpet
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (prefix) => page.locator(`#board [aria-label^="${prefix}"]`);
  const svg = async () => page.locator("#board").boundingBox();
  const drag = async (prefix, target) => {
    const box = await svg();
    const dot = await handle(prefix).boundingBox();
    if (!dot || !box) throw new Error(`no handle for ${prefix}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + (target.x / 450) * box.width,
      box.y + (target.y / 400) * box.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Configuration 1: slide M toward the middle of BD. The two blue pieces
  // trade sizes while their sum stays equal to the red triangle.
  await drag("Point M.", { x: 230, y: 213 });
  const moved = await text("#status");
  log("M moved along BD:", moved);
  if (!/Blue triangles \d+ \+ \d+ = \d+/.test(moved) || !/same area/.test(moved))
    throw new Error("the equal-area report is missing");
  await shot("equal-areas");
  if (!first) return; // the dark run only needs this screenshot

  // The two checkboxes of the applet's panel, in both directions.
  await page.click("#names");
  log("names on:", await text("#status"));
  await page.click("#hint");
  log("hint on:", await text("#status"));
  if ((await page.isChecked("#names")) !== true || (await page.isChecked("#hint")) !== true)
    throw new Error("the checkboxes did not stay on");
  await shot("names-and-hint");

  // Keyboard-only movement: two arrow keys must leave focus on the same dot.
  await handle("Point M.").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point M.")) throw new Error("keyboard focus left M");
  log("after keyboard moves:", await text("#status"));

  // Drag each corner: the applet fixes their y and keeps the top side equal.
  await drag("Corner A.", { x: 120, y: 320 });
  await drag("Corner B.", { x: 300, y: 320 });
  await drag("Corner C.", { x: 410, y: 80 });
  await drag("Corner D.", { x: 200, y: 80 });
  log("after four corner drags:", await text("#status"));
  await shot("corners-moved");

  // Push M past D: InsideTest fails and the coloured pieces disappear.
  await drag("Point M.", { x: 110, y: 20 });
  const hidden = await text("#status");
  log("M outside BD:", hidden);
  if (!/hidden/.test(hidden)) throw new Error("the hidden-picture message is missing");
  await shot("hidden");

  // Press both controls again in the other direction, then reset the picture.
  await page.click("#names");
  await page.click("#hint");
  if ((await page.isChecked("#names")) !== false || (await page.isChecked("#hint")) !== false)
    throw new Error("the checkboxes did not clear");
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after reset:", reset);
  if (!/4860 \+ 2469 = 7329/.test(reset) || !/same area/.test(reset))
    throw new Error("reset did not restore the opening picture");
  await shot("reset");
};
