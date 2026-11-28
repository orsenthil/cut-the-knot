// Monge via Desargues: two arrangements of the three circles.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs monge-desargues
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const toScreen = async (p) => {
    const box = await board.boundingBox();
    return { x: box.x + (p.x / 400) * box.width, y: box.y + (p.y / 300) * box.height };
  };
  const dragHandle = async (labelPrefix, target) => {
    const handle = page.locator(`[aria-label^="${labelPrefix}"]`);
    const dot = await handle.boundingBox();
    const to = await toScreen(target);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
  };
  const dragRim = async (n, from, to) => {
    const hits = page.locator("#board .geom-layer-hits circle");
    const rim = await hits.nth(n).boundingBox();
    const a = await toScreen(from);
    const b = await toScreen(to);
    // The wide transparent stroke is what the pointer must land on.
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.up();
    log(`rim drag ${n + 1}:`, rim ? "stroke found" : "no stroke");
  };

  // Configuration 1: move whole circle 2, then show everything the applet's
  // three check boxes can show. Its three centres should still line up.
  await dragRim(1, { x: 234, y: 170 }, { x: 286, y: 196 });
  await page.click("#namesBtn");
  await page.click("#lineBtn");
  await page.click("#hintBtn");
  const firstStatus = await text("#status");
  log("arrangement 1:", firstStatus);
  if (!firstStatus.includes("X, Y and Z")) throw new Error("no collinear report");
  for (const id of ["namesBtn", "lineBtn", "hintBtn"]) {
    const pressed = await page.locator(`#${id}`).getAttribute("aria-pressed");
    if (pressed !== "true") throw new Error(`${id} did not switch on`);
  }
  await shot("arrangement-1");
  if (!first) return; // the dark run has the same view

  // Configuration 2: reset, change one circle's radius with a boundary point,
  // move a centre, then switch the extra drawing back off.
  await page.click("#resetBtn");
  await dragHandle("Point A1", { x: 178, y: 150 });
  await dragHandle("Centre of circle 3", { x: 210, y: 118 });
  await page.click("#lineBtn");
  const secondStatus = await text("#status");
  log("arrangement 2:", secondStatus);
  if (!secondStatus.includes("X, Y and Z")) throw new Error("claim failed after drags");
  await shot("arrangement-2");

  // Keyboard movement must leave the focus on the moved handle.
  await page.locator('[aria-label^="Point B2"]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("after arrow keys, focus is on:", focused);
  if (!focused.startsWith("Point B2")) throw new Error("keyboard focus left the handle");

  await page.click("#namesBtn");
  await page.click("#hintBtn");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};
