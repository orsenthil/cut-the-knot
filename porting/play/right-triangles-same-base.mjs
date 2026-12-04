// Right Triangles on the Same Base: bring the feet together, check X, drag and
// key the handles, take V to the end of the diameter (a dead end), start over.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs right-triangles-same-base
export default async ({ page, first, log, shot, idle, text }) => {
  const expect = async (part, what) => {
    const s = await text("#status");
    log(`${what}:`, s);
    if (!s.includes(part)) throw new Error(`${what}: no "${part}" in the status`);
  };
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  // Drag a handle to a place given in the SVG's own units.
  const drag = async (name, x, y) => {
    const from = await handle(name).boundingBox();
    const to = await page.evaluate(([x, y]) => {
      const p = new DOMPoint(x, y).matrixTransform(document.getElementById("board").getScreenCTM());
      return [p.x, p.y];
    }, [x, y]);
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to[0], to[1], { steps: 6 });
    await page.mouse.up();
  };
  const at = (deg) => [250 + 122 * Math.cos(deg * Math.PI / 180), 276 - 122 * Math.sin(deg * Math.PI / 180)];

  await idle("#board .geom-handle");
  await page.locator("#board").scrollIntoViewIfNeeded();
  await expect("to the right of F", "opening");
  await shot("opening");

  await page.click("#matchBtn");
  await expect("on the upright line", "after Bring F' to F");
  if (!(await page.getAttribute("#status", "class")).includes("done")) throw new Error("not done");
  await shot("met");
  if (!first) return; // the dark run only needs the screenshots above

  await page.locator("#namesCheck").uncheck();
  if (await page.locator("#board text:visible").count()) throw new Error("names still shown");
  await page.locator("#namesCheck").check();

  // A press a little way off a handle still picks it up (a fingertip's reach).
  await page.click("#newBtn");
  const before = await handle("D").getAttribute("cx");
  const box = await handle("D").boundingBox();
  const [dx, dy] = await handle("D").evaluate((n) =>
    [(n.getAttribute("cx") - 250) / 122, (n.getAttribute("cy") - 276) / 122]);
  const px = box.x + box.width / 2 + 14 * dx, py = box.y + box.height / 2 + 14 * dy; // outside the circle
  await page.mouse.move(px, py);
  await page.mouse.down();
  await page.mouse.move(px, py + 30, { steps: 4 });
  await page.mouse.up();
  if ((await handle("D").getAttribute("cx")) === before) throw new Error("near miss did not drag D");
  await page.click("#matchBtn");

  // Handles below the line stand for the mirror points: the picture stays met.
  const c = await handle("C").evaluate((n) => [+n.getAttribute("cx"), +n.getAttribute("cy")]);
  await drag("C", c[0], 2 * 276 - c[1]);
  const label = await handle("C").getAttribute("aria-label");
  log("C below:", label);
  if (!label.includes("below AB")) throw new Error("C did not go below");
  await page.click("#matchBtn");
  await expect("Moved V.", "met with C below");
  await shot("below");

  await page.click("#resetBtn");
  await expect("Back to this picture", "reset");

  // Two moves with the keyboard alone; focus must stay on the handle.
  await handle("U").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  if (!focused.startsWith("Point U.")) throw new Error("focus left U");
  await expect("of F", "after the keys");

  // C past D: E climbs above the circle.
  await page.click("#newBtn");
  await drag("C", ...at(50));
  await drag("D", ...at(85));
  await page.click("#matchBtn");
  await shot("swapped");
  log("swapped:", await text("#status"));

  // The dead ends: U exactly on B leaves no V; the same two pairs leave no X.
  await page.click("#newBtn");
  await drag("U", 395, 276);
  await handle("U").focus();
  await page.click("#matchBtn");
  await expect("No place for V", "U on B");
  await shot("dead-end");
  await page.click("#newBtn");
  const d = await handle("D").evaluate((n) => [+n.getAttribute("cx"), +n.getAttribute("cy")]);
  const cc = await handle("C").evaluate((n) => [+n.getAttribute("cx"), +n.getAttribute("cy")]);
  await drag("U", cc[0], cc[1]);
  await page.click("#matchBtn");
  log("U on C:", await text("#status"), "| D at", d.join(","));
  await shot("same-pairs");
  await page.click("#resetBtn");
  await page.click("#newBtn");
  await expect("to the right of F", "new points");
};
