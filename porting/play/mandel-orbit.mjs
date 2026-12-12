// Mandelbrot Orbit Explorer: choose a point, iterate, clear, and the keyboard route.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs mandel-orbit
export default async ({ page, first, log, shot, idle, text }) => {
  const box = await page.locator("#pic").boundingBox();
  const at = (px, py) => ({ x: box.x + (px + 0.5) * box.width / 256, y: box.y + (py + 0.5) * box.height / 256 });
  // Iterate is off until a point is chosen.
  log("iterate disabled at first:", await page.locator("#goBtn").isDisabled());
  const p = at(180, 70); // outside the set, near its edge
  await page.mouse.click(p.x, p.y);
  log("after choosing:", await text("#status"));
  await page.click("#goBtn");
  await page.waitForTimeout(900);
  log("after iterating:", await text("#status"), "| button:", await text("#goBtn"));
  await shot("win");
  if (!first) return; // the dark run only needs the screenshot above

  await page.click("#goBtn"); // Stop
  log("stopped, button:", await text("#goBtn"));
  await page.click("#clearBtn");
  // keyboard only: arrows, Enter on the picture, then press Iterate
  await page.focus("#pic");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("Enter");
  log("focus after keys on picture:", await page.evaluate(() => document.activeElement.id));
  await page.click("#goBtn");
  await page.waitForTimeout(700);
  log("keyboard orbit:", await text("#status"));
  await shot("loss");
};
