// Tangent to an Ellipse: drag the five points and four rectangle corners in
// both directions, use the keyboard, flip the one option, reset, and finish
// with a named picture of the ruler construction.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tangent-to-ellipse
export default async ({ page, first, log, shot, idle, text }) => {
  const point = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const corner = (n) => page.locator(`#board [aria-label^="Rectangle corner ${n}"]`);
  const drag = async (loc, dx, dy) => {
    const box = await loc.boundingBox();
    if (!box) throw new Error("handle is not on the board");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // The keyboard alone: focus survives the redraw and moves two points.
  await point("E").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowLeft");
  log("focus after keyboard moves:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  log("after keyboard:", await text("#status"));
  await shot("keyboard");

  // Move each point in both directions.
  for (const [name, dx, dy] of [["A", 26, -18], ["B", -22, 20], ["C", -24, -22], ["D", 18, 16], ["E", -20, -14]]) {
    await drag(point(name), dx, dy);
  }
  log("all five points moved:", await text("#status"));
  await shot("points");

  // Move the rectangle corners out and back; the ellipse resizes with them.
  await drag(corner(0), 28, -34);
  await drag(corner(2), -26, 30);
  log("ellipse resized:", await text("#status"));
  await shot("resized");
  await drag(corner(1), -18, 24);
  await drag(corner(3), 20, -20);
  log("corners back:", await text("#status"));

  // The only option, in both directions.
  await page.check("#namesBox");
  log("names on:", await text("#status"));
  await shot("names-on");
  await page.uncheck("#namesBox");
  log("names off:", await text("#status"));

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");

  if (!first) return; // the dark run only needs the pictures above

  // A representative final state: named points, a dragged E and a wider ellipse.
  await page.check("#namesBox");
  await drag(point("E"), 34, -12);
  await drag(corner(0), 18, -20);
  log("final:", await text("#status"));
  await shot("final");
};
