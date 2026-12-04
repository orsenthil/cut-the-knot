// Scintillating Grid: a demo, so no win or loss. The opening picture, switched
// colours, both sliders at each end, keyboard only moves and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs scintillating-grid
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = (selector, value) => page.evaluate(([sel, v]) => {
    const input = document.querySelector(sel);
    input.value = String(v);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, [selector, value]);

  log("opening:", await text("#status"));
  await shot("opening");
  await page.click("#switchBox");
  log("switched:", await text("#status"));
  await shot("switched");

  await setRange("#nInput", 10);
  await setRange("#partInput", 100);
  log("largest values:", await text("#status"));
  await shot("largest");
  if (!first) return;

  await setRange("#partInput", 0);
  log("Part 0:", await text("#status"));
  await shot("part-0");
  await setRange("#nInput", 2);
  await setRange("#partInput", 30);
  log("N 2, Part 30:", await text("#status"));
  await shot("two");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await page.focus("#nInput");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.focus("#partInput");
  await page.keyboard.press("ArrowLeft");
  await page.focus("#switchBox");
  await page.keyboard.press("Space");
  await idle();
  log("keyboard:", await text("#status"),
    "| focus:", await page.evaluate(() => document.activeElement?.id));
};
