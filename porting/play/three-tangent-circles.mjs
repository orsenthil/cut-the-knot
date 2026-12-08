// Three Tangent Circles: toggle all three congruent circles, then drag a center.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-tangent-circles
export default async ({ page, first, log, shot, text }) => {
  await page.click("#a2Box");
  await page.click("#a3Box");
  log("all three circles:", await text("#status"));
  await shot("all-three");
  if (!first) return;

  // Move O1 with keyboard to reshape the three tangent circles.
  const h1 = page.locator("#board .geom-handle").first();
  await h1.focus();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Shift+ArrowLeft");
  }
  await page.keyboard.press("Shift+ArrowDown");
  log("after moving O1:", await text("#status"));
  await shot("reshaped");

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};
