// Vecten–Nikolin hexagon demo: drag corners, tick the three Facts on,
// drive the rectangle ratio to both ends of its slider, and move a corner
// with the keyboard alone. There is no win or loss to reach.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs vecten-nikolin

export default async ({ page, first, log, shot, text }) => {
  const drag = async (name, fx, fy) => {
    const board = await page.locator("#board").boundingBox();
    const handle = await page.locator(`[aria-label^="Vertex ${name}"]`).boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 10 });
    await page.mouse.up();
  };

  log("start:", await text("#status"));
  log("ratio:", await text("#kValue"));
  await shot("start");

  await drag("A", 0.24, 0.54);
  log("after dragging A:", await text("#status"));
  await shot("dragged-a");

  for (const id of ["#namesCheck", "#fact1Check", "#fact2Check", "#fact3Check"]) {
    await page.click(id);
  }
  await drag("C", 0.54, 0.20);
  log("all facts on, after dragging C:", await text("#status"));
  await shot("facts-on");

  if (first) {
    await page.locator('[aria-label^="Vertex B"]').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    log("focused after keyboard moves:", focused);
    log("after keyboard:", await text("#status"));
    await shot("keyboard");

    // Both ends of the ratio slider, then back to the squares.
    await page.locator("#kSlider").fill("200");
    log("ratio at max:", await text("#kValue"), "| status:", await text("#status"));
    await shot("max-ratio");
    await page.locator("#kSlider").fill("0");
    log("ratio at min:", await text("#kValue"), "| status:", await text("#status"));
    await shot("min-ratio");
    await page.locator("#kSlider").fill("100");
    log("ratio back at squares:", await text("#kValue"));

    // Every box off and back on, then reset.
    for (const id of ["#namesCheck", "#fact1Check", "#fact2Check", "#fact3Check"]) {
      await page.click(id);
    }
    log("all boxes off:", await text("#status"));
    await shot("minimal");
    for (const id of ["#namesCheck", "#fact1Check", "#fact2Check", "#fact3Check"]) {
      await page.click(id);
    }
    await page.click("#resetBtn");
    log("after reset:", await text("#status"), "| ratio:", await text("#kValue"));
    await shot("reset");
  }

  await shot("final");
};
