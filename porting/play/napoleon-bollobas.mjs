// Napoleon Bollobas: two configurations of the same illustration. It has no
// win or loss, so the scenario shows the vector proof and then the emphasized
// Napoleon triangle after moving the corners.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs napoleon-bollobas
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await corner(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First picture: the six arrows of the complex-number proof are bright.
  await drag("A", -18, 10);
  await drag("C", 16, -14);
  await page.click("#names");
  log("first (vectors):", await text("#status"));
  await shot("vectors");

  // Second picture: reset, move two corners into a wide triangle and switch
  // on emphasis so the triangle of centres is drawn in the accent colour.
  await page.click("#resetBtn");
  await drag("B", 26, -22);
  await drag("C", -30, 18);
  await page.click("#emphasis");
  log("second (emphasis):", await text("#status"));
  await shot("emphasis");

  if (!first) return; // dark run only needs the two screenshots

  // Two keyboard-only moves; focus must stay on the moved corner.
  await corner("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Every control in a player's order, in both directions.
  await page.click("#names");
  await page.click("#names");
  await page.click("#emphasis");
  await page.click("#emphasis");
  await drag("A", 0, 24);
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
