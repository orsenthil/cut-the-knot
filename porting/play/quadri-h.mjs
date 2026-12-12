// Complete Quadrilateral: a demonstration, so there is no win or loss to play.
// Two configurations with screenshots, then keyboard moves and every checkbox
// in both directions.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs quadri-h
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name} on line"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: move two points, then show the orthocentre line,
  // the circumcircles and the diagonal circles it is the radical axis of.
  await drag("A", 40, 26);
  await drag("F", -36, -20);
  for (const id of ["opt-orthocenters", "opt-ortholine", "opt-circumcircles",
    "opt-diagonals", "opt-diagonalCircles", "opt-midDiagonals", "opt-midline"]) {
    await page.click(`#${id}`);
  }
  log("first shape:", await text("#status"));
  await shot("first");

  // Second configuration: reset, move other points, then turn every layer on.
  await page.click("#resetBtn");
  await drag("C", 30, 40);
  await drag("H", -30, -34);
  for (const id of ["opt-orthocenters", "opt-circumcenters", "opt-centroids",
    "opt-ninePointCenters", "opt-altitudes", "opt-perpBisectors", "opt-medians",
    "opt-eulerLines", "opt-ortholine", "opt-circumcircles", "opt-diagonals",
    "opt-diagonalCircles", "opt-midDiagonals", "opt-midline", "opt-morleys"]) {
    if (!(await page.isChecked(`#${id}`))) await page.click(`#${id}`);
  }
  log("all layers:", await text("#status"));
  await shot("second");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves: the focus must stay on the moved point.
  await handle("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Drag a whole line by its body, both directions.
  const line = page.locator("#board .hit-line").first();
  const box = await line.boundingBox();
  if (!box) throw new Error("no line to drag");
  const lx = box.x + box.width / 2, ly = box.y + box.height / 2;
  await page.mouse.move(lx, ly);
  await page.mouse.down();
  await page.mouse.move(lx + 18, ly + 12, { steps: 8 });
  await page.mouse.up();
  log("after dragging line 1:", await text("#status"));
  await page.mouse.move(lx - 18, ly - 12);
  await page.mouse.down();
  await page.mouse.move(lx, ly, { steps: 8 });
  await page.mouse.up();

  // Hovering a translated triangle highlights it, as in the applet.  The board
  // is scrolled to the middle first, so no sticky header covers it.
  await page.evaluate(() => document.getElementById("board").scrollIntoView({ block: "center" }));
  const copy = page.locator("#board .copy").first();
  const pts = await copy.evaluate((node) => node.getAttribute("points"));
  const nums = (pts || "").trim().split(/\s+/).map((pair) => pair.split(",").map(Number));
  if (nums.length === 3 && nums.every((p) => p.length === 2 && p.every(Number.isFinite))) {
    const boardBox = await page.locator("#board").boundingBox();
    const scale = boardBox.width / 640;
    const cx = (nums[0][0] + nums[1][0] + nums[2][0]) / 3;
    const cy = (nums[0][1] + nums[1][1] + nums[2][1]) / 3;
    await page.mouse.move(boardBox.x + cx * scale, boardBox.y + cy * scale);
    const hovered = await page.evaluate(() => !!document.querySelector("#board .copy.copy-hover"));
    log("hover highlights a translated triangle:", hovered);
    if (!hovered) throw new Error("hover did not highlight the translated triangle");
    await page.mouse.move(1, 1);
  }

  // Every checkbox in both directions.
  for (const id of ["opt-orthocenters", "opt-circumcenters", "opt-centroids",
    "opt-ninePointCenters", "opt-altitudes", "opt-perpBisectors", "opt-medians",
    "opt-eulerLines", "opt-ortholine", "opt-circumcircles", "opt-diagonals",
    "opt-diagonalCircles", "opt-midDiagonals", "opt-midline", "opt-morleys"]) {
    await page.click(`#${id}`);
    await page.click(`#${id}`);
  }
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
