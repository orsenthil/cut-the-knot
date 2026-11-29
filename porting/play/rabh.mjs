// RABH: peel every ring, sweep each option to both ends, press every button,
// and drive the peel handle with the keyboard alone. This is an illustration,
// so "done" (explored) takes the place of a win or a loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs rabh
export default async ({ page, first, log, shot, text }) => {
  const focus = () => page.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.getAttribute("aria-label")));
  const status = async (label) => log(label + ":", await text("#status"));
  // Focusing a control scrolls it into view; screenshot the top of the page so
  // the picture itself can be inspected in every shot.
  const snap = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };

  await status("initial");
  await snap("start");

  // Two keyboard moves on the SVG handle; focus must stay on it. Shift is a
  // bigger step in Geom, so it lands further along the track.
  await page.focus("#peelHandle");
  await page.keyboard.press("ArrowRight");
  await status("handle ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await status("handle Shift+ArrowRight");
  log("focus after keyboard peeling:", await focus());
  await snap("peeling");

  // Slider to both ends, with focus kept on the slider.
  await page.focus("#stepInput");
  await page.keyboard.press("End");
  await status("slider End");
  log("focus after End:", await focus());
  await snap("unrolled");
  await page.keyboard.press("Home");
  await status("slider Home");

  // Every option in both directions, including a value past its maximum.
  for (const [id, low, high] of [
    ["layersInput", 10, 30], ["thicknessInput", 1, 5], ["gapInput", 0, 3],
  ]) {
    await page.locator("#" + id).fill(String(high));
    await status(id + " at maximum");
    await page.locator("#" + id).fill(String(low));
    await status(id + " at minimum");
    await page.locator("#" + id).fill("999");
    await status(id + " past maximum");
  }
  await snap("small-stripes");

  // Restore the largest board and unroll it: nothing may overlap at 375px.
  await page.locator("#layersInput").fill("30");
  await page.locator("#thicknessInput").fill("5");
  await page.locator("#gapInput").fill("3");
  await page.click("#unrollBtn");
  await status("all buttons' largest board");
  await snap("largest-unrolled");

  // Every button, in the order a player would press them.
  await page.click("#stepMore");
  await status("after Peel more");
  await page.click("#stepLess");
  await status("after Peel less");
  await page.click("#layersMore");
  await status("after Rings +");
  await page.click("#layersLess");
  await status("after Rings -");
  await page.click("#thicknessMore");
  await status("after Thickness +");
  await page.click("#thicknessLess");
  await status("after Thickness -");
  await page.click("#gapMore");
  await status("after Gap +");
  await page.click("#gapLess");
  await status("after Gap -");
  await page.click("#colorsBtn");
  await status("after Colors");
  await page.click("#grayBtn");
  await status("after Gray scale");
  await page.click("#resetBtn");
  await status("after Reset");
  await snap("reset");

  if (!first) return; // the dark run only needs the screenshots above
};
