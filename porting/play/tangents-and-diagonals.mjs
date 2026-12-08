// Tangents and Diagonals: drag the corners, the circle and the keyboard focus,
// then move D to the one spot where both pairs of symmedians coincide.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tangents-and-diagonals
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const client = (p) => page.evaluate((q) => {
    const svg = document.getElementById("board");
    const m = new DOMPoint(q.x, q.y).matrixTransform(svg.getScreenCTM());
    return { x: m.x, y: m.y };
  }, p);
  const dragFromTo = async (name, to) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
  };
  const dragBy = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    await dragFromTo(name, { x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 + dy });
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  await page.uncheck("#namesBox");
  log("names off:", await text("#status"));
  await shot("names-off");
  await page.check("#namesBox");
  log("names on again:", await text("#status"));

  // Drag each corner; the core projects it back onto the circle.
  await dragBy("A", 14, -10);
  log("A dragged:", await text("#status"));
  await shot("a-moved");
  await dragBy("B", -12, 8);
  log("B dragged:", await text("#status"));
  await dragBy("C", 9, 12);
  log("C dragged:", await text("#status"));
  await dragBy("D", -10, -8);
  log("D dragged:", await text("#status"));
  await shot("corners");

  // Click inside the circle, away from the handles, and move the whole figure.
  const center = await client({ x: 400 / 3, y: 145 });
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + 9, center.y - 7, { steps: 8 });
  await page.mouse.up();
  log("circle dragged:", await text("#status"));
  await shot("circle-moved");

  if (first) {
    await handle("D").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log("focus after two arrow keys:", focused);
    log("status after keyboard:", await text("#status"));
    await shot("keyboard");
  }

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
  if (!first) {
    // The dark run only needs the same representative final screenshot.
    const target = await page.evaluate(() => {
      const s = TangentsAndDiagonalsCore.start({ angleD: 0 });
      const d = TangentsAndDiagonalsCore.specialD(s);
      const m = new DOMPoint(d.x, d.y).matrixTransform(document.getElementById("board").getScreenCTM());
      return { x: m.x, y: m.y };
    });
    await dragFromTo("D", target);
    log("special position:", await text("#status"));
    await shot("special");
    return;
  }

  // Make the opening reproducible, so the special target can be computed
  // from the same position the page just reset to.
  await page.click("#resetBtn");
  await page.evaluate(() => { window.__tadRandom = Math.random; Math.random = () => 0.42; });
  await page.click("#resetBtn");
  await page.evaluate(() => { Math.random = window.__tadRandom; delete window.__tadRandom; });
  const target = await page.evaluate(() => {
    const s = TangentsAndDiagonalsCore.start({ angleD: Math.PI * 0.42 });
    const d = TangentsAndDiagonalsCore.specialD(s);
    const m = new DOMPoint(d.x, d.y).matrixTransform(document.getElementById("board").getScreenCTM());
    return { x: m.x, y: m.y };
  });
  const opened = await page.evaluate(() => document.querySelectorAll("#board .eye-open").length);
  log("eyes before:", opened);
  await dragFromTo("D", target);
  const after = await page.evaluate(() => ({
    eyes: document.querySelectorAll("#board .eye-open").length,
    done: document.getElementById("status").classList.contains("done"),
  }));
  log("eyes after:", after.eyes, "done:", after.done);
  log("special position:", await text("#status"));
  await shot("special");
};
