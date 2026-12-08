// Three Reflections: illustration configurations. There is no win or loss;
// the screenshots show the opening state, dragging a corner, toggling the
// four checkboxes (including hint), keyboard handles, reset, and a flat triangle.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-reflections
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 300) * box.height });
  const drag = async (from, to) => {
    const a = at(...from), b = at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
  };
  const show = async (id, on) => {
    const cb = page.locator("#" + id);
    if ((await cb.isChecked()) !== on) await cb.click();
  };
  const checked = async () => Promise.all(
    ["nameBox", "constructionBox", "statementBox", "hintBox"].map((id) => page.locator("#" + id).isChecked())
  );

  log("initial:", await text("#status"));
  await shot("start");

  // Turn on hint and drag A to the left (b > c) to show the dashed red circle and equal-length ticks.
  await show("hintBox", true);
  await drag([240, 60], [140, 65]);
  log("hint+reshaped:", await text("#status"));
  await shot("hint");

  if (!first) return; // the dark run only needs the screenshots above

  // Toggle every option off (droodle opening view) and test each flag individually.
  for (const id of ["nameBox", "constructionBox", "statementBox", "hintBox"]) await show(id, false);
  log("all off:", await text("#status"), "| checkboxes:", (await checked()).join(","));
  await show("constructionBox", true);
  log("construction only:", await text("#status"));
  await show("statementBox", true);
  await show("constructionBox", false);
  log("statement only:", await text("#status"));
  for (const id of ["nameBox", "constructionBox", "statementBox", "hintBox"]) await show(id, true);
  log("all on:", await text("#status"), "| checkboxes:", (await checked()).join(","));

  // Keyboard alone: two moves on a corner handle, keeping focus.
  await page.locator("#board circle.vertex-handle").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Reset restores initial triangle and default checkboxes.
  await page.click("#resetBtn");
  log("reset:", await text("#status"), "| checkboxes:", (await checked()).join(","));
  await shot("reset");

  // Flat (collinear) triangle: status explains cleanly.
  await drag([240, 60], [200, 150]);
  await drag([100, 240], [80, 150]);
  await drag([300, 240], [320, 150]);
  log("flat:", await text("#status"));
  await shot("flat");
};
