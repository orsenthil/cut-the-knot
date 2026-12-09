// Touch Point: an illustration. Slide P to the touch point of ABC's incircle
// (the green circle appears), move a corner with the keyboard, switch to
// excircles and back, and press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs touch-point
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));
  const hP = page.locator("#board .geom-handle.p-handle");
  await hP.focus();
  // P starts 0.3 of the way along BC and the touch point is near 0.5: big steps first, then single ones
  const on = async () => (await text("#status")).startsWith("P is on");
  for (let i = 0; i < 12 && !(await on()); i++) await page.keyboard.press("Shift+ArrowRight");
  for (let i = 0; i < 40 && !(await on()); i++) await page.keyboard.press("ArrowLeft");
  for (let i = 0; i < 40 && !(await on()); i++) await page.keyboard.press("ArrowRight");
  if (!(await on())) throw new Error("could not land P on the touch point with the keyboard");
  const still = await hP.evaluate((el) => document.activeElement === el);
  if (!still) throw new Error("keyboard move lost focus on P");
  log("after keyboard moves:", await text("#status"));
  await shot("touch");
  if (!first) return;

  await page.click("#modeEx");
  log("excircles:", await text("#status"));
  await shot("excircles");
  await page.click("#modeIn");
  const hA = page.locator("#board .geom-handle").first();
  await hA.focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ArrowDown");
  if (!(await hA.evaluate((el) => document.activeElement === el))) throw new Error("keyboard move lost focus on a corner");
  log("after moving A:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
