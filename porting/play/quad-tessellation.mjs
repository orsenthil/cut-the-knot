// Quad Tessellation: explore the illustration, every button both ways, and a
// keyboard-only move. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs quad-tessellation
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const boardBox = async () => {
    const b = await page.locator("#board").boundingBox();
    if (!b) throw new Error("the board is not on the page");
    return b;
  };
  const local = async (x, y) => {
    const b = await boardBox();
    return { x: b.x + (x / 600) * b.width, y: b.y + (y / 550) * b.height };
  };
  const dragHandle = async (name, x, y) => {
    const dot = await handle(name).boundingBox();
    if (!dot) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    const p = await local(x, y);
    await page.mouse.move(p.x, p.y, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (!(await text("#status")).includes("One quadrilateral"))
    throw new Error("the opening picture did not report one quadrilateral");

  // Keyboard-only movement: two ordinary arrows and one Shift arrow, then
  // check that focus is still on the same handle after all redraws.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));
  if (!(await page.locator("#status").getAttribute("class") || "").includes("done"))
    throw new Error("exploration did not finish the picture");

  // Move D inside the other three corners to make a simple concave quad.
  await dragHandle("D", 300, 260);
  log("concave corner:", await text("#status"));
  if (!(await text("#status")).includes("Moved point D"))
    throw new Error("the corner drag did not speak");

  // Every option in both directions.
  for (const id of ["#anglesBtn", "#mediansBtn", "#fourBtn"]) {
    await page.click(id);
    log(id + " on:", await text("#status"));
    if (await page.getAttribute(id, "aria-pressed") !== "true")
      throw new Error(`${id} did not press`);
  }
  await shot("explore");
  for (const id of ["#anglesBtn", "#mediansBtn", "#fourBtn"]) {
    await page.click(id);
    log(id + " off:", await text("#status"));
    if (await page.getAttribute(id, "aria-pressed") !== "false")
      throw new Error(`${id} did not unpress`);
  }

  // Copy, Copy and rotate, Clear, then the same cycle again in reverse order.
  await page.click("#copyBtn");
  log("copy:", await text("#status"));
  if (!(await text("#status")).includes("same orientation"))
    throw new Error("Copy did not say what it did");
  await page.click("#rotateBtn");
  log("copy and rotate:", await text("#status"));
  const turned = await text("#status");
  if (!turned.includes("half-turn") || !turned.includes("colour"))
    throw new Error("Copy and rotate did not explain the half-turn");
  await shot("copies");

  await page.click("#clearBtn");
  log("clear:", await text("#status"));
  if (!(await text("#status")).includes("Cleared the copies"))
    throw new Error("Clear did not speak");
  await page.click("#rotateBtn");
  await page.click("#rotateBtn");
  log("two rotations:", await text("#status"));
  await page.click("#clearBtn");
  await page.click("#copyBtn");
  await page.click("#clearBtn");

  // Reset back to the opening quadrilateral and its four corner handles.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  if (!(await text("#status")).includes("Reset to the opening quadrilateral"))
    throw new Error("Reset did not restore the picture");

  // Drag a whole copy: the status must name that copy and say the others held.
  // The opening quadrilateral is convex, so the centroid of its four handles
  // shifted by the applet's (10,10) lies inside the copy.
  await page.click("#copyBtn");
  const corners = await page.evaluate(() =>
    [...document.querySelectorAll("#board circle.geom-handle")].map((n) => ({
      x: Number(n.getAttribute("cx")), y: Number(n.getAttribute("cy")),
    })));
  if (corners.length !== 4) throw new Error("the four corner handles are missing");
  const centroid = {
    x: corners.reduce((a, p) => a + p.x, 0) / 4 + 10,
    y: corners.reduce((a, p) => a + p.y, 0) / 4 + 10,
  };
  const copyDot = await local(centroid.x, centroid.y);
  await page.mouse.move(copyDot.x, copyDot.y);
  await page.mouse.down();
  const target = await local(centroid.x + 45, centroid.y + 35);
  await page.mouse.move(target.x, target.y, { steps: 8 });
  await page.mouse.up();
  log("dragged copy:", await text("#status"));
  if (!(await text("#status")).includes("Dragged quadrilateral 2"))
    throw new Error("dragging a copy did not speak");
  await page.click("#resetBtn");
  if (first) {
    await page.click("#fourBtn");
    await shot("final");
    log("four-copy tile:", await text("#status"));
  }
};
