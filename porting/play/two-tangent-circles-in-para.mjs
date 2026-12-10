// Two Tangent Circles In Para: slide O both ways so the circles trade
// sizes while the centre line keeps its length, reshape, toggle the
// names, use the keyboard, and reset.
// It is an illustration, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-tangent-circles-in-para
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name},"]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // Shrink the first circle towards A: T slides towards A, the second
  // circle grows, and the centre line keeps its length (94 units).
  await drag("O", { x: 140, y: 205 });
  log("O dragged towards A:", await text("#status"));
  await shot("shrunk");

  // Grow the first circle past the middle of the slide.
  await drag("O", { x: 195, y: 140 });
  log("O dragged past the middle:", await text("#status"));
  await shot("grown");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves on O: focus must stay on O.
  await handle("O").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point O,")) throw new Error("keyboard focus left point O");
  log("status after keyboard:", await text("#status"));

  // Names off and on again.
  await page.click("#namesBtn");
  log("names hidden:", await text("#status"));
  await page.click("#namesBtn");
  log("names shown:", await text("#status"));

  // Reshape the parallelogram by dragging A; the centre line takes a
  // new length and slant for the new shape.
  await drag("A", { x: 105, y: 240 });
  log("after dragging A:", await text("#status"));
  await shot("reshaped");

  // Keyboard move on a corner, both directions of the names toggle again.
  await handle("B").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.up("Shift");
  const focusedB = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after corner arrow keys:", focusedB);
  if (!focusedB.startsWith("Point B,")) throw new Error("keyboard focus left point B");
  log("status after corner keys:", await text("#status"));

  // Reset restores the opening picture.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
