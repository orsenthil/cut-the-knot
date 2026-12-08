// Three Homologous Lines: play script for porting/play.mjs.
// Demonstrates dragging an endpoint, translating a segment by its midpoint,
// toggling the eight overlay checkboxes, keyboard handle control, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-homologous-lines
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 300) * box.height });
  const drag = async (from, to) => {
    const a = at(...from), b = at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.up();
  };
  const show = async (id, on) => {
    const el = page.locator("#" + id);
    if ((await el.isChecked()) !== on) await el.click();
  };
  const allBoxes = [
    "nameBox", "triangleBox", "circleBox", "perspectiveBox",
    "linesBox", "centersBox", "hintABox", "hintBBox",
  ];
  const checked = async () => Promise.all(allBoxes.map((id) => page.locator("#" + id).isChecked()));

  log("initial:", await text("#status"));
  await shot("start");

  // Main theorem view: names, triangle, circle, perspective, lines.
  for (const id of ["nameBox", "triangleBox", "circleBox", "perspectiveBox", "linesBox"]) {
    await show(id, true);
  }
  log("theorem view:", await text("#status"));
  await shot("theorem");

  if (!first) return; // dark run only needs the key shots above

  // Drag endpoint B1 and midpoint M2 to reshape and translate segments.
  await drag([250, 196.6], [275, 225]);
  await drag([159, 134.6], [115, 145]);
  log("after drags:", await text("#status"));
  await shot("dragged");

  // Turn on constructions, hint A, and hint B as well.
  for (const id of ["centersBox", "hintABox", "hintBBox"]) await show(id, true);
  log("all options on:", await text("#status"));
  log("checkboxes:", (await checked()).join(","));
  await shot("all-options");

  // Keyboard move on a handle, checking focus is retained.
  await page.locator("#board circle.end-handle").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));

  // Reset restores initial segments and turns all checkboxes off.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  log("checkboxes after reset:", (await checked()).join(","));
  await shot("reset");
};
