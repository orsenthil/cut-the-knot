// Three Equal Circles: illustration configurations. There is no win or loss;
// the screenshots show the opening state, dragging a corner, toggling the
// three checkboxes, keyboard handles, reset, and a flat triangle.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-equal-circles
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
    ["nameBox", "sideBox", "circleBox"].map((id) => page.locator("#" + id).isChecked())
  );

  log("initial:", await text("#status"));
  await shot("start");

  // Reshape into a wide obtuse triangle with all overlays on.
  await drag([197, 50], [95, 65]);
  log("reshaped:", await text("#status"));
  await shot("reshaped");

  if (!first) return; // the dark run only needs the screenshots above

  // Toggle every option off and back on, verifying status updates cleanly.
  for (const id of ["nameBox", "sideBox", "circleBox"]) await show(id, false);
  log("all off:", await text("#status"), "| checkboxes:", (await checked()).join(","));
  await show("sideBox", true);
  log("side only:", await text("#status"));
  await show("sideBox", false);
  await show("circleBox", true);
  log("circle only:", await text("#status"));
  for (const id of ["nameBox", "sideBox", "circleBox"]) await show(id, true);
  log("all on:", await text("#status"), "| checkboxes:", (await checked()).join(","));

  // Keyboard alone: two moves on a corner handle, keeping focus.
  await page.locator("#board circle.vertex-handle").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Reset restores initial triangle and all checkboxes.
  await page.click("#resetBtn");
  log("reset:", await text("#status"), "| checkboxes:", (await checked()).join(","));
  await shot("reset");

  // Flat (collinear) triangle: status explains cleanly.
  await drag([197, 50], [197, 150]);
  await drag([135, 226], [80, 150]);
  await drag([298, 130], [320, 150]);
  log("flat:", await text("#status"));
  await shot("flat");
};
