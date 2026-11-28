// Orthic Axis: move the triangle into two configurations and look at the diagram.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs orthic-axis
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };
  const visibleLabels = () => page.evaluate(() =>
    [...document.querySelectorAll("#board .point-label")].filter((n) => n.style.display !== "none").length);

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // First configuration: move A so the triangle stays acute and L is visible.
  await drag("A", 12, -14);
  log("first configuration:", await text("#status"));
  await shot("first");

  // Second configuration: pull C a little way across, changing where the
  // perpendicular cuts the other side lines and where the square's corners
  // land, while keeping the whole square inside the board.
  await drag("C", 16, 10);
  log("second configuration:", await text("#status"));
  await shot("second");

  if (!first) return; // the dark run only needs the three screenshots above

  // Every option, both directions.
  for (const id of ["namesBox", "orthicBox", "altitudesBox", "squareBox"]) await page.check(`#${id}`);
  log("all boxes on, visible labels:", await visibleLabels());
  log("square outline:", await page.evaluate(() =>
    document.querySelector("#board .square-outline")?.style.display === "" ? "shown" : "hidden"));
  await shot("options-on");
  for (const id of ["namesBox", "orthicBox", "altitudesBox", "squareBox"]) await page.uncheck(`#${id}`);
  log("all boxes off, visible labels:", await visibleLabels());
  await shot("options-off");

  // Keyboard only: focus must stay on the moved handle after two arrows.
  await handle("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrows:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
