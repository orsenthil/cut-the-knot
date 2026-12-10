// Viviani in an Isosceles Triangle: slide P along the base, reshape the
// triangle, toggle the hint and the names both ways, then check the claims.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs viviani-isosceles
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Slide P toward C: PS grows, PT shrinks, the total stays the altitude.
  await drag("Point P", -84, 0);
  log("after sliding P toward C:", await text("#status"));
  await shot("moved");

  // Widen the triangle from B; C mirrors it.
  await drag("Corner B", 30, 0);
  log("after widening from B:", await text("#status"));
  await shot("wide");

  // Both toggles, off and back on.
  await page.click("#hintToggle");
  log("hint off:", await text("#status"));
  await shot("nohint");
  await page.click("#hintToggle");
  await page.click("#namesToggle");
  log("names off:", await text("#status"));
  await page.click("#namesToggle");
  log("names and hint back on:", await text("#status"));

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard movement keeps focus on the P handle.
  await handle("Point P").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  await page.click("#checkBtn");
  log("after Check the claims:", await text("#status"));
  await shot("checked");

  // Reset, slide the apex sideways (the base carries along), check again.
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await drag("Top corner A", -30, 0);
  log("after sliding A:", await text("#status"));
  await page.click("#checkBtn");
  log("after checking again:", await text("#status"));
  await shot("reset");

  // The left-hand corner widens the base the other way; B mirrors it.
  await drag("Corner C", -60, 0);
  log("after dragging C to the edge:", await text("#status"));
  await shot("cornerC");
  await page.click("#checkBtn");
  log("after the final check:", await text("#status"));
};
