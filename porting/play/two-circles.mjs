// Two Circles: a picture, not a game. Trace the touching point (both circles
// draw it), roll the animation, change every option both ways, and drag the
// centre of the first circle with the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-circles
export default async ({ page, first, log, shot, idle, text }) => {
  log("opening status:", await text("#status"));

  // The point where the two circles touch is on both boundaries.
  await page.click("#traceBtn");
  log("after tracing the touching point:", await text("#status"));
  await shot("traced");

  // Roll for a moment, then stop.
  await page.click("#runBtn");
  await page.waitForTimeout(800);
  await page.click("#runBtn");
  log("after rolling:", await text("#status"));
  await shot("rolled");

  if (!first) return; // the dark run only needs the screenshots above

  // Every option, both directions.
  await page.click("#rodsBox");
  await page.click("#rodsBox");
  await page.click("#circlesBox");
  await page.click("#circlesBox");
  await page.click("#fastRadio");
  await page.click("#runBtn");
  await page.waitForTimeout(300);
  await page.click("#runBtn");
  await page.click("#slowRadio");
  log("after toggling every option:", await text("#status"));

  // The centre by keyboard alone; focus must stay on it.
  const centre = () => page.evaluate(() => {
    const h = document.querySelector("#board .geom-handle");
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  });
  const before = await centre();
  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const after = await centre();
  const focused = await page.evaluate(() =>
    !!document.activeElement && document.activeElement.classList.contains("geom-handle"));
  log("keyboard moved the centre:", before.x !== after.x || before.y !== after.y);
  log("focus stays on the centre:", focused);
  log("after dragging the centre:", await text("#status"));
  await shot("dragged");

  // Reset puts the circles back on a diameter and keeps the radius.
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};
