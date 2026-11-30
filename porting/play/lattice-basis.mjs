// Same Grid, Different Arrows: puzzle 4 by the hint (a win in par), then
// puzzle 8 with a wasted move (a win over par), keyboard moves and undo.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs lattice-basis
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#readout"), "|", await text("#status"));
  await page.selectOption("#puzzle", "3");
  for (let k = 0; k < 10; k++) {
    if ((await page.getAttribute("#status", "class")) === "win") break;
    await page.click("#hintBtn");
    const h = await text("#status");
    const m = h.match(/Hint: (\w) ← \w ([+−]) (\w)/);
    await page.click(`[data-move="${m[1]}${m[2] === "+" ? "+" : "-"}${m[3]}"]`);
  }
  log("by the hint:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("par");
  if (!first) return;
  await page.selectOption("#puzzle", "7");
  await page.click('[data-move="a+b"]');
  await page.click("#undoBtn");
  await page.click('[data-move="a+b"]');
  await shot("wide");
  await page.focus('[data-move="b-a"]');
  await page.keyboard.press("Enter");
  log("keyboard move:", await text("#readout"), "| focus on:", await page.evaluate(() => document.activeElement.dataset.move));
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
};
