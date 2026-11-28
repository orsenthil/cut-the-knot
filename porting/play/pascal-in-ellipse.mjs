// PascalInEllipse: reshape the ellipse, move the hexagon dots and check the claim.
// This is an illustration, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pascal-in-ellipse
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}"]`);
  const drag = async (label, dx, dy) => {
    const box = await handle(label).boundingBox();
    if (!box) throw new Error(`no handle for ${label}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 14 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // First shape: a lopsided hexagon, names shown, theorem checked.
  await drag("Hexagon dot B", 26, 16);
  await drag("Hexagon dot E", -20, 12);
  await page.click("#namesBtn");
  await page.click("#checkBtn");
  const firstStatus = await text("#status");
  if (!/one blue line/.test(firstStatus)) throw new Error(`unexpected status: ${firstStatus}`);
  log("first shape:", firstStatus);
  await shot("explored");

  if (!first) return; // the dark run only needs the screenshots above

  // Second shape: both corners of the box move in opposite directions, then a
  // dot slides the other way. The names toggle and Check are pressed again.
  await page.click("#resetBtn");
  await drag("Ellipse box corner 1", 30, -22);
  await drag("Ellipse box corner 3", -24, 18);
  await drag("Hexagon dot C", 18, -20);
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  await page.click("#checkBtn");
  log("second shape:", await text("#status"));

  // Two keyboard-only moves: focus must stay on the moved dot.
  await handle("Hexagon dot D").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  if (!focused.startsWith("Hexagon dot D")) throw new Error(`focus lost: ${focused}`);

  // Press every control in a player's order, in both directions.
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  await page.click("#checkBtn");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
