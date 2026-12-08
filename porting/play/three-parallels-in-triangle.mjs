// Three Parallels in a Triangle: illustration scenario. There is no win or loss;
// the screenshots show the opening state, reshaping the triangle, turning on the
// construction circles and incircle, keyboard handle moves, reset, and a flat triangle.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-parallels-in-triangle
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 250) * box.height });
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
    ["nameBox", "constructionBox", "incircleBox"].map((id) => page.locator("#" + id).isChecked())
  );

  log("initial:", await text("#status"));
  await shot("start");

  // Reshape C so all three parallel lines are widely separated, and show incircle + construction.
  await drag([133, 62], [200, 50]);
  await show("incircleBox", true);
  log("reshaped+incircle:", await text("#status"));
  await shot("reshaped-incircle");

  await show("constructionBox", true);
  log("all-on:", await text("#status"), "| checkboxes:", (await checked()).join(","));
  await shot("all-on");

  if (!first) return; // dark run only needs the key screenshots above

  // Toggle every option off and back on, verifying status updates cleanly.
  for (const id of ["nameBox", "constructionBox", "incircleBox"]) await show(id, false);
  log("all-off:", await text("#status"), "| checkboxes:", (await checked()).join(","));
  await show("nameBox", true);

  // Keyboard alone: two moves on corner A handle, keeping focus.
  await page.locator("#board circle.vertex-handle").first().focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Reset restores initial triangle and default checkboxes.
  await page.click("#resetBtn");
  log("reset:", await text("#status"), "| checkboxes:", (await checked()).join(","));
  await shot("reset");

  // Flat (collinear) triangle: status explains cleanly.
  await drag([133, 62], [200, 166]);
  log("flat:", await text("#status"));
  await shot("flat");
};
