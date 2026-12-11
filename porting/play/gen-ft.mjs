// Genetic Frogs and Toads: breed with every step button, switch the policy
// both ways, take the puzzle size to both extremes, then play the row by
// pointer, undo, and by keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs gen-ft
export default async ({ page, first, log, shot, text }) => {
  const policy = (v) => page.check(`input[name="policy"][value="${v}"]`);

  log("initial:", await text("#status"));
  await shot("start");

  await page.click("#stepBtn");
  log("one step:", await text("#status"));
  await policy("worst");
  await page.click("#stepBtn");
  log("worst policy:", await text("#status"));
  await policy("best");
  await page.click("#stepBtn");
  log("best policy again:", await text("#status"));
  await page.click("#step100Btn");
  log("a hundred steps:", await text("#status"));
  await shot("steps");

  await page.selectOption("#frogsInput", "5");
  await page.selectOption("#toadsInput", "5");
  log("five and five:", await text("#status"));
  await page.click("#step1000Btn");
  log("a thousand on 5+5:", await text("#status"));
  await shot("big");

  await page.selectOption("#frogsInput", "1");
  await page.selectOption("#toadsInput", "1");
  log("one and one:", await text("#status"));
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));

  if (!first) return;

  // Puzzle mode: click a movable animal, then take it back.
  await page.click("#puzzleBtn");
  log("puzzle mode:", await text("#status"));
  const cell = page.locator("#board .cell.movable").first();
  log("clicking", await cell.getAttribute("aria-label"));
  await cell.click();
  log("after a click:", await text("#status"));
  await page.click("#backBtn");
  log("after back:", await text("#status"));

  // The same move with the keyboard alone.
  const again = page.locator("#board .cell.movable").first();
  await again.focus();
  await page.keyboard.press("Enter");
  log("after Enter:", await text("#status"), "| focus:",
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
  await page.keyboard.press("Enter");
  log("a second Enter:", await text("#status"), "| focus:",
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
  await shot("puzzle");
  await page.click("#puzzleBtn");
  log("back to watching:", await text("#status"));
};
