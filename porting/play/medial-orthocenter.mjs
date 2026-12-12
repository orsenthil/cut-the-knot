// Medial triangle and orthocenter picture: slide the radius up until the circles cut the dashed
// lines, show the hint and the statement, drag a corner, then press Reset. It has no win or loss:
// the status line reports the six equal distances, and exploring ends the play as "done".
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs medial-orthocenter

export default async ({ page, first, log, shot, text }) => {
  const setRadius = async (v) => {
    await page.evaluate((value) => {
      const el = document.getElementById("radius");
      el.value = String(value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, v);
  };
  const drag = async (name, fx, fy) => {
    const board = await page.locator("#board").boundingBox();
    const handle = await page.locator(`[aria-label^="Corner ${name} of triangle ABC"]`).boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 12 });
    await page.mouse.up();
  };

  log("start:", await text("#status"));
  log("hint box disabled at the start:", await page.locator("#hint").isDisabled());
  await shot("start");

  // The largest radius: all six points, then the boxes.
  await setRadius(200);
  log("radius 200:", await text("#status"));
  await shot("radius-200");

  await setRadius(110);
  for (const id of ["#names", "#statement"]) await page.click(id);
  log("radius 110, names and statement:", await text("#status"));
  await shot("statement");

  await page.click("#statement");
  await page.click("#hint");
  await drag("A", 0.4, 0.1);
  log("hint, after dragging A:", await text("#status"));
  await shot("hint");

  // Between 'just reaches' and 'too small': only two circles cut, then none.
  await setRadius(95);
  log("radius 95:", await text("#status"));
  await shot("four-points");

  if (first) {
    await page.locator('[aria-label^="Corner B of triangle ABC"]').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log("focus after two arrow keys:", focused);
    await setRadius(0);
    log("radius 0:", await text("#status"), "| hint disabled:", await page.locator("#hint").isDisabled());
    await shot("radius-0");
    await page.click("#newBtn");
    log("after Reset:", await text("#status"), "| radius", await page.inputValue("#radius"));
  }
  await setRadius(200);
  await shot("final");
};
