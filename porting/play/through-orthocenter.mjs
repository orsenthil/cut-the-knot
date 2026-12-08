// Through Orthocenter: illustration configurations. There is no win or loss;
// the screenshots show the opening state, dragging P around the circle,
// toggling all five checkboxes (names, altitudes, simson, halved segment, hint),
// keyboard handles keeping focus, and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs through-orthocenter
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
  const allBoxes = ["nameBox", "altitudesBox", "simsonBox", "halvedBox", "hintBox"];
  const checked = async () => Promise.all(allBoxes.map((id) => page.locator("#" + id).isChecked()));

  log("initial:", await text("#status"), "| checkboxes:", (await checked()).join(","));
  await shot("start");

  // Turn on names, altitudes, simson, halved segment, and drag P to the bottom-right arc.
  await show("nameBox", true);
  await show("altitudesBox", true);
  await show("simsonBox", true);
  await show("halvedBox", true);
  await drag([175, 95], [240, 200]);
  log("all-features:", await text("#status"));
  await shot("features");

  if (!first) return; // dark pass only needs the two main shots above

  // Toggle hint on and check status.
  await show("hintBox", true);
  log("with-hint:", await text("#status"), "| checkboxes:", (await checked()).join(","));
  await shot("hint");

  // Toggle each checkbox off individually.
  for (const id of allBoxes) await show(id, false);
  log("all-off:", await text("#status"), "| checkboxes:", (await checked()).join(","));

  // Keyboard alone: two moves on point P handle, verifying focus stays on handle.
  await page.locator("#board circle.p-handle").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Reset restores initial points and unchecked boxes.
  await page.click("#resetBtn");
  log("reset:", await text("#status"), "| checkboxes:", (await checked()).join(","));
  await shot("reset");
};
