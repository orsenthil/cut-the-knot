// Three Orthogonal Circles: play scenario covering initial state, snapping A'
// onto a 90-degree orthogonal-circle solution with names + extra perspectivity
// lines, switching line modes and angle slider, keyboard handle focus, reset,
// and a degenerate flat triangle.
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 300) * box.height });
  const drag = async (from, to) => {
    const a = at(...from);
    const b = at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 14 });
    await page.mouse.up();
  };
  const show = async (id, on) => {
    const el = page.locator("#" + id);
    if ((await el.isChecked()) !== on) await el.click();
  };

  log("initial:", await text("#status"));
  await shot("start");

  // Slide A' along the perpendicular bisector of BC to the 90-deg solution
  // (240.7, 172.7), then turn on names and extra (perspectivity lines).
  await drag([283, 203], [241, 173]);
  await show("nameBox", true);
  await show("extraBox", true);
  log("solved with extra:", await text("#status"));
  await shot("solved-extra");

  if (!first) return; // dark run only needs the two screenshots above

  // Switch to medians, skew the triangle, change angle to 60 deg, and show
  // transformation outline (shows A''' missing A' on a skewed triangle).
  await page.locator('input[name="lineMode"][value="median"]').check();
  await drag([133, 75], [60, 50]);
  await page.locator("#angleSlider").fill("60");
  await page.locator("#angleSlider").dispatchEvent("input");
  await show("outlineBox", true);
  log("medians 60 outline:", await text("#status"));
  await shot("medians-outline");

  // Keyboard alone on A' handle; focus must survive redraw.
  const apHandle = page.locator("#board circle.ap-handle");
  await apHandle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));

  // Reset restores initial triangle, angle 90, perp bisectors, boxes off.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  await shot("reset");

  // Flat (collinear) triangle reports an invalid state plainly.
  await drag([133, 75], [133, 150]);
  await drag([266, 100], [266, 150]);
  await drag([180, 220], [180, 150]);
  log("flat:", await text("#status"));
};
