// Unexpected Angle Bisector: drag the circle points, show the split and the
// proof labels, check the bisector, then drag across T where it fails.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs unexpected-angle-bisector
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}"]`);
  const drag = async (label, dx, dy) => {
    const box = await handle(label).boundingBox();
    if (!box) throw new Error(`no handle ${label}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  await page.click("#statementBtn");
  await page.click("#hintBtn");
  log("split and labels on:", await text("#status"));
  await shot("split");

  await page.click("#checkBtn");
  log("after Check the bisector:", await text("#status"));
  await shot("checked");

  // Drag the small circle's point across T: the circles end up on opposite
  // sides of the tangent and the claim stops holding.
  await drag("Point on the other circle", -40, -170);
  await page.click("#checkBtn");
  log("after dragging across T and checking:", await text("#status"));
  await shot("opposite");

  if (!first) return; // the dark run only needs the screenshots above

  await page.click("#namesBtn");
  await page.click("#namesBtn");
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));

  // Keyboard alone: focus T and move it with the arrow keys.
  await handle("Touching point T").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");
};
