// Two Triangles: move a corner and the cevian point, press every box both
// ways, then bring the two dots home with the keyboard alone until both paths
// close into triangles.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-triangles
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const meet = page.locator('#board [aria-label^="The meeting point"]');
  const redDot = page.locator('#board [aria-label^="The red dot"]');
  const blueDot = page.locator('#board [aria-label^="The blue dot"]');
  const drag = async (locator, dx, dy) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error("no handle to drag");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // A corner moves and the whole figure follows it.
  await drag(corner("C"), 18, -12);
  log("after dragging corner C:", await text("#status"));
  await shot("corner");

  // Every box on, then every box off again.
  for (const id of ["blueBox", "ceviansBox", "connectionsBox", "centerBox", "reflectionBox"]) {
    await page.check(`#${id}`);
  }
  log("all boxes on:", await text("#status"));
  await shot("all-on");

  // The meeting point appears with Cevians and can be dragged anywhere.
  await drag(meet, 22, 14);
  log("after dragging the cevian point:", await text("#status"));
  await shot("meet-moved");

  for (const id of ["redBox", "blueBox", "ceviansBox", "connectionsBox", "centerBox", "reflectionBox"]) {
    await page.uncheck(`#${id}`);
  }
  log("all boxes off:", await text("#status"));
  await shot("all-off");

  if (!first) return; // the dark run only needs the screenshots above

  // Reset, then keyboard only: slide the red dot towards A until its path closes.
  await page.click("#resetBtn");
  await page.check("#redBox");
  await page.check("#blueBox");
  await redDot.focus();
  for (let i = 0; i < 12 && !(await text("#status")).includes("red path is closed"); i++) {
    await page.keyboard.press("ArrowRight");
  }
  log("red dot home:", await text("#status"));

  // Then the blue dot towards B until both paths have closed.
  await blueDot.focus();
  for (let i = 0; i < 16 && !(await text("#status")).includes("Both paths are closed"); i++) {
    await page.keyboard.press("ArrowLeft");
  }
  log("both home:", await text("#status"));
  await shot("closed");

  // Focus stays on the handle that was moved.
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after the keyboard run:", focused);

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
