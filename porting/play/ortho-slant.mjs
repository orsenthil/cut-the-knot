// Ortho Slant: an illustration with nothing to win. The scenario drags P
// round the circle to grow the trail, slides the angle through its whole range
// in both directions, presses Clear trail and Reset, drives P with the
// keyboard, and takes a screenshot at the largest angle.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs ortho-slant
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  const where = async (name) => {
    const box = await page.locator(`#board [aria-label^="Point ${name}."]`).boundingBox();
    if (!box) throw new Error(`no handle ${name}`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  /** Drag a handle to board coordinates (x, y) of the 400 by 250 board. */
  const dragTo = async (name, x, y) => {
    const from = await where(name);
    const svg = await page.locator("#board").boundingBox();
    const to = { x: svg.x + (x / 400) * svg.width, y: svg.y + (y / 250) * svg.height };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
  };
  const trailLength = () => page.evaluate(() => {
    const d = document.querySelector("#board .trail").getAttribute("d") || "";
    return d.split("M").length - 1;
  });

  log("start:", await text("#status"));
  log("trail at start:", await trailLength());
  if (!first) { await shot("start"); return; } // the dark run only needs the opening picture

  // Walk P round the circle: the trail grows and the crossing traces a circle.
  for (let k = 0; k < 12; k++) {
    const t = (k / 12) * 2 * Math.PI;
    await dragTo("P", 200 + 50 * Math.cos(t), 125 + 50 * Math.sin(t));
  }
  log("after walking P round, trail points:", await trailLength());
  log("status:", await text("#status"));
  await shot("walked");

  // The other three handles slide along the circle too.
  for (const [name, x, y] of [["A", 250, 125], ["B", 200, 175], ["C", 160, 80]]) {
    await dragTo(name, x, y);
    log(`after dragging ${name}:`, await text("#status"));
  }
  await shot("points");

  // The angle through its whole range, both directions.
  for (const a of [5, 175, 30, 150, 90]) {
    await page.fill("#angle", String(a));
    log(`angle ${a}:`, await text("#status"));
  }
  await page.fill("#angle", "175");
  await shot("angle-175");

  // Every button.
  await page.click("#clearBtn");
  log("after Clear trail, trail points:", await trailLength());
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  // Keyboard: two moves with the arrow keys; focus must stay on P.
  await page.locator('#board [aria-label^="Point P."]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after keys:", focused);
  if (!focused || !focused.startsWith("Point P.")) throw new Error("focus left the point");
  log("trail after keys:", await trailLength());
  await shot("keyboard");
};
