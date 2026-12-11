// Euler and Napoleon: a demonstration with no win or loss. Show the names,
// move corners by keyboard and by mouse, carry the whole triangle, flip it to
// reach the other Fermat point, and press the button.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs euler-and-napoleon
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const centre = async (locator) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error("not on screen");
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const dragBy = async (from, dx, dy) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + dx, from.y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");
  await page.check("#namesBox");
  await shot("names");

  await corner("A").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowUp");
  log("focus after the arrows:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  if (!first) return; // the dark run only needs the screenshots above

  // Drag inside the triangle: all three corners travel together.
  const before = await centre(corner("B"));
  const a = await centre(corner("A")), b = await centre(corner("B")), c = await centre(corner("C"));
  await dragBy({ x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 }, -30, 15);
  const after = await centre(corner("B"));
  log("B moved with the body drag:", Math.round(after.x - before.x), Math.round(after.y - before.y));
  await page.locator("#board .tri-grab").focus();
  await page.keyboard.press("Shift+ArrowRight");

  // Pull A under BC: the equilateral triangle turns inwards.
  const bar = await centre(corner("B"));
  await dragBy(await centre(corner("A")), -60, bar.y - (await centre(corner("A"))).y + 90);
  log("flipped:", await text("#status"));
  await shot("flipped");

  // A flat triangle.
  const cy = (await centre(corner("B"))).y;
  const now = await centre(corner("A"));
  await dragBy(now, 40, cy - now.y);
  log("flat:", await text("#status"));
  await shot("flat");

  await page.click("#resetBtn");
  log("after Start again:", await text("#status"));

  // A corner pushed far off stays on the board.
  await dragBy(await centre(corner("A")), 900, -900);
  await dragBy(await centre(corner("C")), -900, 900);
  log("big triangle:", await text("#status"));
  await shot("big");
};
