// Through Circumcenter: illustration configurations. There is no win or loss;
// the screenshots show the opening view, toggling hint (showing K on the
// circumcircle), toggling premises, dragging M and A, keyboard handles,
// reset, obtuse/supplementary case, and a collinear triangle.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs through-circumcenter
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
    ["premiseBox", "statementBox", "hintBox", "nameBox"].map((id) => page.locator("#" + id).isChecked())
  );

  log("initial:", await text("#status"));
  await shot("start");

  // Turn on hint and drag M slightly up along AB to show K on the circumcircle
  await show("hintBox", true);
  await drag([77, 142], [83, 108]);
  log("hint+dragM:", await text("#status"));
  await shot("hint");

  if (!first) return; // the dark run only needs the screenshots above

  // Test all checkboxes on, then premises only, then all off
  for (const id of ["premiseBox", "statementBox", "hintBox", "nameBox"]) await show(id, true);
  log("all on:", await text("#status"), "| checkboxes:", (await checked()).join(","));
  await shot("all-on");

  await show("hintBox", false);
  await show("statementBox", false);
  log("premises only:", await text("#status"));

  for (const id of ["premiseBox", "statementBox", "hintBox", "nameBox"]) await show(id, false);
  log("all off:", await text("#status"), "| checkboxes:", (await checked()).join(","));

  // Reset restores initial state
  await page.click("#resetBtn");
  log("reset:", await text("#status"), "| checkboxes:", (await checked()).join(","));

  // Keyboard alone: two moves on corner A, keeping focus
  await page.locator("#board circle.vertex-handle").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Obtuse at A -> supplementary angles (sum 180 deg)
  await page.click("#resetBtn");
  await drag([93, 50], [200, 170]);
  log("obtuse A:", await text("#status"));
  await shot("obtuse");

  // Collinear triangle: status explains cleanly
  await drag([200, 170], [200, 204]);
  log("flat:", await text("#status"));
  await shot("flat");
};
