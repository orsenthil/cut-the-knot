// Two Altitudes One Midpoint: tick every box, then an acute and an obtuse triangle.
// Run with: export NODE_PATH=/home/senthil/.local/share/mise/installs/node/26.13.0/lib/node_modules && node porting/play.mjs two-altitudes-one-midpoint
export default async ({ page, first, log, shot, text }) => {
  const dragCorner = async (name, target) => {
    const svg = page.locator("#board");
    const box = await svg.boundingBox();
    const handle = page.locator(`[aria-label^="Corner ${name}."]`);
    const dot = await handle.boundingBox();
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + (target.x / 360) * box.width,
      box.y + (target.y / 240) * box.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  log("on opening:", await text("#status"));
  await page.click("#statementBox");
  await page.click("#premisesBox");
  await page.click("#hintBox");
  await page.click("#namesBox");

  // Configuration 1: a comfortable triangle with every overlay shown.
  await dragCorner("C", { x: 250, y: 90 });
  log("all boxes on:", await text("#status"));
  await shot("acute");
  if (!first) return; // the dark run has taken its screenshot of the same view

  // Configuration 2: move C past AB so the angle at C becomes obtuse.
  await dragCorner("C", { x: 185, y: 140 });
  log("obtuse triangle:", await text("#status"));
  await shot("obtuse");

  // Every option both ways, and the keyboard must keep focus on the corner.
  await page.click("#hintBox");
  await page.click("#statementBox");
  await page.click("#namesBox");
  await page.click("#premisesBox");
  await page.click("#premisesBox");
  log("boxes toggled off and on:", await text("#status"));

  const a = page.locator('[aria-label^="Corner A."]');
  await a.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("after arrow keys, focus is on:", focused);
  if (!focused.startsWith("Corner A.")) throw new Error("keyboard focus left the corner");

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};
