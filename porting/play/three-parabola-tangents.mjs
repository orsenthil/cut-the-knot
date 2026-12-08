// Three Parabola Tangents: toggle names, circumcircle and angles, move a handle, then reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-parabola-tangents
export default async ({ page, first, log, shot, text }) => {
  await page.click("#nameBox");
  await page.click("#circleBox");
  await page.click("#angleBox");
  log("with all overlays:", await text("#status"));
  await shot("overlays");
  if (!first) return; // the dark run only needs the screenshot above

  // Move point C (third handle) to the left with keyboard arrows
  const handles = page.locator("#board .geom-handle");
  await handles.nth(2).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Shift+ArrowLeft");
  log("after sliding C:", await text("#status"));
  await shot("moved");

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};
