// van Lamoen: drag C, split Bottema's fixed dot with the angle slider, and
// show the line through C and the two M points with the extra X/Y lines.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs van-lamoen
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };
  const setAngle = async (value) => {
    await page.locator("#angleRange").fill(String(value));
    log(`angle ${value}:`, await text("#angleOut"), "-", await text("#status"));
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // At 45 degrees the two M points coincide; move C and watch them stay put.
  await drag("C", -118, -40);
  log("after dragging C:", await text("#status"));
  await shot("moved");

  // Split the dot at 30 degrees and show everything that explains it.
  await setAngle(30);
  await page.click("#lineBtn");
  await page.click("#extraBtn");
  await page.click("#namesBtn");
  log("with line, extra lines and names:", await text("#status"));
  await shot("lined-up");

  if (!first) return; // the dark run only needs the screenshots above

  // Both ends of the slider, in both directions.
  await setAngle(85);
  await shot("max-angle");
  await setAngle(5);
  await shot("min-angle");
  await setAngle(30);

  // The claims check ends the play as "done".
  await page.click("#checkBtn");
  log("after Check the claims:", await text("#status"));

  // Every toggle back off, then Reset.
  await page.click("#namesBtn");
  await page.click("#lineBtn");
  await page.click("#extraBtn");
  log("after hiding everything:", await text("#status"));
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));

  // Keyboard movement keeps focus on the handle; the diagram follows.
  await handle("C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // And once more through Check, with the slider back at 45 degrees.
  await setAngle(45);
  await page.click("#checkBtn");
  log("checked at 45 degrees:", await text("#status"));
};
