// Union of Two Squares: drag M small (overlap below a quarter), make the
// squares the same size (union 175), then turn it and move it by keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs union-of-two-squares
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = page.locator('#board [aria-label^="Point M"]');
  const dragTo = async (tx, ty) => {
    const hb = await handle.boundingBox();
    const sb = await page.locator("#board").boundingBox();
    if (!hb || !sb) throw new Error("no handle or board");
    const per = sb.width / 37; // viewBox is 37 units wide
    const cx = hb.x + hb.width / 2, cy = hb.y + hb.height / 2;
    const cur = await page.evaluate(() => {
      const el = document.querySelector("#mx");
      return { x: Number(el.value), y: Number(document.querySelector("#my").value) };
    });
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + (tx - cur.x) * per, cy + (ty - cur.y) * per, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"), "|", await text("#areas"));
  await shot("start");

  // Small blue square: it does not reach a corner of ABCD, so overlap < 25.
  await dragTo(4, 3);
  log("after dragging M in:", await text("#status"), "|", await text("#areas"));
  await shot("small");

  // Same size: side 10, overlap 25, union 175.
  await page.click("#sameBtn");
  log("after same size (focus back on M):", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  log("after same size:", await text("#status"), "|", await text("#areas"));
  await shot("same-size");

  // Turn the blue square while keeping it big: overlap stays 25.
  await dragTo(10, -8);
  log("after dragging M to (10, -8):", await text("#status"), "|", await text("#areas"));
  await shot("turned");

  // Both checkboxes, both ways.
  await page.click("#hintBox");
  log("hint on:", await text("#status"));
  await page.click("#namesBox");
  await page.click("#namesBox");
  await page.click("#hintBox");
  log("toggles restored:", await text("#status"));

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard: two arrow moves keep focus on the handle.
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("focus after two arrow keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  log("status after keyboard:", await text("#status"), "|", await text("#areas"));

  // Number boxes set M exactly, clamped at the board edge.
  await page.fill("#mx", "99");
  await page.keyboard.press("Tab");
  log("after x = 99 (clamped):", await text("#areas"), "| x box:", await page.locator("#mx").inputValue());
  await page.fill("#my", "0");
  await page.keyboard.press("Tab");
  log("after y = 0:", await text("#status"), "|", await text("#areas"));
  await shot("edge");

  // Reset restores the opening picture; toggles survive a reset.
  await page.click("#hintBox");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"), "|", await text("#areas"), "| hint checked:", await page.locator("#hintBox").isChecked());
  await shot("reset");
};
