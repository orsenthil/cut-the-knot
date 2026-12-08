// Three Tangents Theorem II: illustration configurations. There is no win or
// loss; the screenshots show the opening excircle state, dragging X to turn
// the circle into an incircle (Gergonne point), toggling Show names, keyboard
// movement on a handle, Reset, and collinear points.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-tangents-2
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 300) * box.height });
  const drag = async (from, to) => {
    const a = at(...from), b = at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
  };

  log("initial:", await text("#status"));
  await shot("start");

  // Drag X down below AB so the circle becomes the incircle of EFW (Gergonne point).
  await drag([217, 127], [205, 245]);
  log("incircle:", await text("#status"));
  await shot("incircle");

  if (!first) return; // dark run only needs the screenshots above

  // Toggle Show names off and back on.
  await page.click("#nameBox");
  log("names off:", await page.locator("#nameBox").isChecked());
  await page.click("#nameBox");
  log("names on:", await page.locator("#nameBox").isChecked());

  // Keyboard alone: two moves on a point handle, keeping focus.
  await page.locator("#board circle.point-handle").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Reset restores initial excircle configuration and Show names.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  await shot("reset");

  // Collinear points: status explains cleanly.
  await drag([144, 158], [100, 150]);
  await drag([261, 168], [300, 150]);
  await drag([217, 127], [200, 150]);
  log("collinear:", await text("#status"));
  await shot("collinear");
};
