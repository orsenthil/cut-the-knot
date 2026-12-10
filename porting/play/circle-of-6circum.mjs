// Circle of six circumcenters demo: drag a vertex, slide the M points to
// the exceptional case and to the collapsed case, turn every display option
// on and off, cycle the trapezoid highlight, and move a point by keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs circle-of-6circum

export default async ({ page, first, log, shot, text }) => {
  const drag = async (label, fx, fy) => {
    const board = await page.locator("#board").boundingBox();
    const handle = await page.locator(`[aria-label^="${label}"]`).boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 10 });
    await page.mouse.up();
  };
  const setSlide = async (v) => {
    await page.evaluate((val) => {
      const el = document.getElementById("uRange");
      el.value = String(val);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, v);
  };
  const optionIds = ["#namesCheck", "#circleCheck", "#hexagonCheck", "#bisectorsCheck",
    "#trianglesCheck", "#moreCirclesCheck", "#diagonalsCheck", "#symAxesCheck",
    "#circumCheck", "#homothetyCheck"];

  log("start:", await text("#status"));
  await shot("start");

  // Drag vertex A, then slide all three M points by dragging MA.
  await drag("Vertex A", 0.25, 0.62);
  log("after dragging A:", await text("#status"));
  await shot("dragged-a");

  await drag("Point MA", 0.62, 0.30);
  log("after dragging MA:", await text("#status"));
  await shot("dragged-ma");

  // The exceptional case (slide 100 = u of 1): rectangles, centre at G.
  await setSlide(100);
  log("exceptional case:", await text("#status"));
  await shot("exceptional");

  if (first) {
    // Every display option on, both slider ends, and ++ cycled through.
    for (const id of optionIds) await page.check(id);
    await setSlide(200);
    log("all options on, slide at maximum:", await text("#status"));
    await shot("all-on-max");
    await page.click("#pairBtn");
    await page.click("#pairBtn");
    await page.click("#pairBtn");
    await page.click("#pairBtn");
    log("after cycling ++ four times:", await text("#status"));
    await shot("all-on-cycled");
    await setSlide(-150);
    log("slide at minimum:", await text("#status"));
    await shot("all-on-min");

    // Every option back off (circumcenters and homothety before bisectors,
    // since those two are switched off together with it).
    for (const id of ["#circumCheck", "#homothetyCheck", "#namesCheck", "#circleCheck",
      "#hexagonCheck", "#bisectorsCheck", "#trianglesCheck", "#moreCirclesCheck",
      "#diagonalsCheck", "#symAxesCheck"]) await page.uncheck(id);
    log("all options off:", await text("#status"));
    await shot("all-off");

    // The collapsed case, then a keyboard move that keeps focus.
    await setSlide(0);
    log("collapsed (slide zero):", await text("#status"));
    await shot("collapsed");
    await page.click("#resetBtn");
    await page.locator('[aria-label^="Vertex B"]').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    log("focused after keyboard moves:", focused);
    log("after keyboard:", await text("#status"));
    await shot("keyboard");
  }

  await page.click("#resetBtn");
  await shot("final");
};
