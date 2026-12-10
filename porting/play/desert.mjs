// Sending Scouts into the Desert: 3-jump win on the default army (keyboard
// for the first jump, clicks for the rest); then Take Back, Set position,
// and the largest board.
export default async ({ page, first, log, shot, idle, text }) => {
  const cell = (x, y) => page.locator(`.cell[data-x="${x}"][data-y="${y}"]`);

  // Jump 1 by keyboard alone: (0,3) over (0,2) to (0,1).
  await cell(0, 3).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  // Focus should be back on the landing cell; press it.
  await page.keyboard.press("Enter");
  log("after keyboard jump:", await text("#status"));

  // Jump 2 by mouse: (2,2) over (1,2) to (0,2).
  await cell(2, 2).click();
  await cell(0, 2).click();

  // Jump 3 by mouse: (0,2) over (0,1) to the top row (0,0) — the win.
  await cell(0, 2).click();
  await cell(0, 0).click();
  log("win:", await text("#status"));
  await shot("win");
  if (!first) return;

  // One jump, then Take Back restores it.
  await page.click("#newBtn");
  await cell(0, 3).click();
  await cell(0, 1).click();
  await page.click("#backBtn");
  log("after Take Back:", await text("#status"), "| back off:", await page.locator("#backBtn").isDisabled());
  await shot("back");

  // Set position: add a scout in the desert, then remove it again.
  await page.check("#setPosInput");
  await cell(3, 0).click();
  await shot("setpos");
  await cell(3, 0).click();
  await page.uncheck("#setPosInput");

  // Smallest, then largest board.
  await page.selectOption("#colsInput", "4");
  await page.selectOption("#armyInput", "3");
  await page.selectOption("#levelInput", "2");
  await shot("smallest");
  await page.selectOption("#colsInput", "9");
  await page.selectOption("#armyInput", "9");
  await page.selectOption("#levelInput", "5");
  log("largest board:", await text("#status"));
  await shot("largest");
};
