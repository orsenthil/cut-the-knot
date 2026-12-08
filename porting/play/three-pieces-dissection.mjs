// Three Pieces Dissection: illustration configurations. There is no win or loss;
// the screenshots show the opening 81.5/64.5/34 counterexample with hint+info,
// dragging A down to form a true rhombus at Angle=180 (with perpendicular diagonals),
// rotating vertices, keyboard handle movement, Reset, and a flat collinear triangle.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-pieces-dissection
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const drag = async (from, to) => {
    await board.scrollIntoViewIfNeeded();
    const box = await board.boundingBox();
    const a = { x: box.x + (from[0] / 440) * box.width, y: box.y + (from[1] / 320) * box.height };
    const b = { x: box.x + (to[0] / 440) * box.width, y: box.y + (to[1] / 320) * box.height };
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
  };
  const setRange = async (id, value) => {
    await page.locator("#" + id).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const show = async (id, on) => {
    const cb = page.locator("#" + id);
    if ((await cb.isChecked()) !== on) await cb.click();
  };

  // Opening counterexample with info + hint circles visible.
  await show("infoBox", true);
  await show("hintBox", true);
  log("initial (counterexample):", await text("#status"));
  await shot("start");

  // Drag A downward so h < a/2, pick the exact rhombus slant from Core, and rotate to 180 deg.
  await drag([141, 114], [195, 162]);
  const slantDeg = await page.evaluate(() => {
    const Core = ThreePiecesDissectionCore;
    const h0 = document.querySelector("#board circle.vertex-handle");
    const hs = [...document.querySelectorAll("#board circle.vertex-handle")];
    const V = hs.map((el) => ({ x: Number(el.getAttribute("cx")), y: Number(el.getAttribute("cy")) }));
    const g = Core.compute(Core.start({ V }));
    return g.validSolutions[0] ? Math.round(g.validSolutions[0].slantDeg) : 60;
  });
  await setRange("slantRange", slantDeg);
  await setRange("angleRange", 180);
  log("rhombus:", await text("#status"));
  await shot("rhombus");

  if (!first) return; // the dark run only needs the two screenshots above

  // Cycle vertices with Rotate vertices button.
  await page.click("#rotateBtn");
  log("after rotate 1:", await text("#status"));
  await page.click("#rotateBtn");
  log("after rotate 2:", await text("#status"));
  await page.click("#rotateBtn");
  log("after rotate 3:", await text("#status"));

  // Toggle all checkboxes off and back on.
  for (const id of ["nameBox", "infoBox", "hintBox"]) await show(id, false);
  log("all overlays off:", await text("#status"));
  await show("nameBox", true);

  // Keyboard alone: two moves on a corner handle, keeping focus.
  await page.locator("#board circle.vertex-handle").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 28)));
  await shot("keyboard");

  // Reset restores initial triangle, sliders and checkboxes.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  await shot("reset");

  // Collinear (flat) triangle: drag A onto line BC (y = 256).
  await drag([141, 114], [210, 256]);
  log("flat:", await text("#status"));
  await shot("flat");
};
