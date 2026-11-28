// Monge's three-circles theorem: two configurations of the three circles,
// with the tangent triangle and the Monge line shown. It is an illustration,
// so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs monge-theorem
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}"]`);
  const drag = async (label, dx, dy) => {
    const box = await handle(label).boundingBox();
    if (!box) throw new Error(`no handle for ${label}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");

  // Configuration 1: the applet's starting circles, with every Show option
  // on — tangent triangle, bisectors, I' and the line through X, Y, Z.
  await page.click("#namesBtn");
  await page.click("#lineBtn");
  await page.click("#hintBtn");
  log("configuration 1:", await text("#status"));
  await shot("configuration-1");

  // Configuration 2: make the third circle smaller and raise the second
  // centre, so the tangent triangle changes shape and the Monge line swings;
  // leave only the line showing.
  await drag("Radius dot C", -4, 0);
  await drag("Centre B", 0, -6);
  await page.click("#namesBtn");
  await page.click("#hintBtn");
  log("configuration 2:", await text("#status"));
  await shot("configuration-2");

  if (!first) return; // the dark run only needs the two screenshots above

  // Keyboard alone, from the starting picture: focus must survive a redraw.
  await page.click("#resetBtn");
  await handle("Centre A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Every button in both directions, then a final Reset.
  for (const id of ["namesBtn", "lineBtn", "hintBtn"]) {
    await page.click(`#${id}`);
    await page.click(`#${id}`);
  }
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
