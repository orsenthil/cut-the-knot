// Fractal Curves: grow the Koch curve to its last stage, then switch curves
// and bend the turn both ways.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs cls-fractal
export default async ({ page, first, log, shot, idle, text }) => {
  await idle();
  log("opening:", await text("#status"));

  // Grow the Koch curve to its last stage with the Next stage button.
  for (let i = 0; i < 5; i++) await page.click("#nextBtn");
  log("koch at the last stage:", await text("#status"));
  await shot("last-stage");

  if (!first) return; // the dark run only needs the screenshot above

  // Back down, restart, then use the sliders the other way.
  await page.click("#prevBtn");
  log("after back:", await text("#status"));
  await page.click("#newBtn");
  log("after restart:", await text("#status"));

  // Turn slider to its maximum, then back to the Koch angle.
  await page.$eval("#turnSlider", (el) => { el.value = "180"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  log("turn at 180:", await text("#status"), await page.$eval("#turnOut", (el) => el.textContent));
  await page.$eval("#turnSlider", (el) => { el.value = "0"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  log("turn at 0:", await text("#status"), await page.$eval("#turnOut", (el) => el.textContent));
  await page.$eval("#turnSlider", (el) => { el.value = "60"; el.dispatchEvent(new Event("input", { bubbles: true })); });

  // The heaviest curve at its largest stage.
  await page.selectOption("#presetSelect", "sierpinski");
  await page.$eval("#genSlider", (el) => { el.value = el.max; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await idle();
  log("sierpinski at max stage:", await text("#status"));
  await shot("sierpinski-max");

  // Keyboard alone: focus the stage slider and arrow it both ways.
  await page.focus("#genSlider");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("keyboard stages:", await page.$eval("#genOut", (el) => el.textContent));
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");
};
