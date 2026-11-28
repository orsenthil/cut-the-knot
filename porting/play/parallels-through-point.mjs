// Parallels Through Point: explore the picture, press every control and sweep
// both options in both directions. Run with:
//   export NODE_PATH=$(npm root -g) && node porting/play.mjs parallels-through-point
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 600) * svg.width,
      svg.y + (target.y / 500) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("JMR, PQR, KNR") || !opening.includes("products match"))
    throw new Error("the opening picture did not report both products");
  if (await page.getAttribute("#status", "class"))
    throw new Error("a fresh illustration should not already be marked done");

  // Move R: the picture is explored, and the status reports the two products.
  await drag("R", { x: 250, y: 270 });
  const moved = await text("#status");
  log("R moved:", moved);
  if (!moved.includes("Areas JMR, PQR, KNR"))
    throw new Error("dragging R did not update the area report");
  if (await page.getAttribute("#status", "class") !== "done")
    throw new Error("moving a point did not mark the illustration explored");
  await shot("identity");
  if (!first) return; // the dark run only needs the screenshot above

  // Keyboard-only moves keep focus on R after every redraw.
  await handle("R").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point R.")) throw new Error("keyboard focus left R");
  const keyed = await text("#status");
  if (!keyed.includes("Areas JMR")) throw new Error("keyboard move did not redraw");

  // Checkbox and radio group: both directions.
  await page.click("#namesBox");
  if (await page.locator("#namesBox").isChecked() !== true)
    throw new Error("Names did not switch on");
  await page.click("#namesBox");
  if (await page.locator("#namesBox").isChecked() !== false)
    throw new Error("Names did not switch off");
  await clickView(page, "#viewTriangles", "triangles");
  await clickView(page, "#viewParallelograms", "parallelograms");
  log("options swept:", await text("#status"));
  await shot("triangles-view");
  await clickView(page, "#viewTriangles", "triangles");

  // Drag the three corners; the identity still holds and R stays where it is.
  await drag("A", { x: 490, y: 330 });
  await drag("B", { x: 75, y: 390 });
  await drag("C", { x: 180, y: 65 });
  const corners = await text("#status");
  log("corners moved:", corners);
  if (!corners.includes("products match"))
    throw new Error("the products stopped matching after moving the corners");
  await shot("new-triangle");

  // Outside R is reported; a near-vertex R hides the construction.
  await drag("R", { x: 35, y: 40 });
  const outside = await text("#status");
  log("R outside:", outside);
  if (!outside.includes("outside")) throw new Error("outside state was not reported");
  const vertex = await handle("A").boundingBox();
  const svg = await page.locator("#board").boundingBox();
  await drag("R", {
    x: ((vertex.x + vertex.width / 2 - svg.x) / svg.width) * 600,
    y: ((vertex.y + vertex.height / 2 - svg.y) / svg.height) * 500,
  });
  const nearVertex = await text("#status");
  log("R on a corner:", nearVertex);
  if (!nearVertex.includes("away from the corners"))
    throw new Error("the one-pixel guard state was not reported");
  await shot("degenerate");

  // Reset restores the opening picture but keeps the chosen views.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset diagram:", reset);
  if (!reset.includes("Areas JMR, PQR, KNR"))
    throw new Error("reset did not restore the opening picture");
  if (await page.locator("#viewTriangles").isChecked() !== true)
    throw new Error("reset lost the chosen fill view");
  if (await page.getAttribute("#status", "class") !== "done")
    throw new Error("reset should still count as exploration");
  const a = await handle("A").boundingBox();
  if (!a || Math.abs(a.x + a.width / 2 - (svg.x + (530.969883 / 600) * svg.width)) > 3)
    throw new Error("reset did not restore point A");
};

async function clickView(page, selector, name) {
  await page.click(selector);
  if (await page.locator(selector).isChecked() !== true)
    throw new Error(`${name} view did not switch on`);
  await page.waitForTimeout(80);
}
