// Orthopole: two configurations of the triangle and the line m.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs orthopole
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const dragPoint = async (x, y, dx, dy, steps = 12) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps });
    await page.mouse.up();
  };
  const dragHandle = async (name, dx, dy, steps = 12) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    await dragPoint(box.x + box.width / 2, box.y + box.height / 2, dx, dy, steps);
  };
  const shapePoint = (selector) => page.evaluate((sel) => {
    const node = document.querySelector(sel);
    if (!node) return null;
    const p = node.getPointAtLength ? node.getPointAtLength(node.getTotalLength() / 2)
      : node.getBBox ? { x: node.getBBox().x + node.getBBox().width / 2, y: node.getBBox().y + node.getBBox().height / 2 }
        : { x: Number(node.getAttribute("cx")), y: Number(node.getAttribute("cy")) };
    const m = node.getScreenCTM();
    const q = new DOMPoint(p.x, p.y).matrixTransform(m);
    return { x: q.x, y: q.y };
  }, selector);

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: move the line and one vertex; the three crossings
  // still agree, and the status says where their orthopole is.
  await dragHandle("Q", 26, -30);
  await dragHandle("C", -24, 18);
  log("line and vertex moved:", await text("#status"));
  await shot("concurrency");

  // Second configuration: drag the whole triangle and the whole line, then
  // show the helper lines without the letters.
  const tri = await shapePoint("#board .tri-shape");
  if (!tri) throw new Error("no draggable triangle");
  await dragPoint(tri.x, tri.y, 30, -22);
  const line = await shapePoint("#board .line-m");
  if (!line) throw new Error("no draggable line m");
  await dragPoint(line.x, line.y, -22, 26);
  await page.uncheck("#namesBox");
  await page.uncheck("#perpsBox");
  await page.uncheck("#feetBox");
  await page.check("#feetBox");
  log("whole shapes moved:", await text("#status"));
  await shot("moved-shapes");

  if (!first) return; // the dark run only needs the two screenshots

  // Keyboard alone: arrows slide a handle and focus stays with it.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrows:", focused.slice(0, 50));
  log("after keyboard:", await text("#status"));

  // Keyboard arrows on the whole triangle and the whole line.
  await page.locator("#board .tri-shape").focus();
  await page.keyboard.press("ArrowDown");
  await page.locator("#board .line-m").focus();
  await page.keyboard.press("ArrowLeft");
  log("after shape keys:", await text("#status"));

  // Every button, and every option in both directions.
  await page.uncheck("#feetBox");
  await page.uncheck("#perpsBox");
  await page.check("#perpsBox");
  await page.uncheck("#namesBox");
  await page.check("#namesBox");
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await page.keyboard.press("r");
  log("after r:", await text("#status"));
};
