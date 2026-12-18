// Slider Puzzles: cycles + keyboard moves + solve to win, surfaces, shuffle/reset, and 7x7 max size.
export default async ({ page, first, log, shot, text }) => {
  // Turn on Cycles and play a 2-move scramble + solve via keyboard on 4x4 Torus
  await page.click("#cyclesCheck");
  const leftBtn = page.locator('.slide-btn[data-dir="left"][data-index="0"]');
  await leftBtn.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  const focusedDir = await page.evaluate(() => document.activeElement?.dataset?.dir || "");
  log("keyboard focus retained:", focusedDir, "| cycles:", await text("#cyclesText"));

  // Undo the two left shifts with two right shifts to win
  const rightBtn = page.locator('.slide-btn[data-dir="right"][data-index="0"]');
  await rightBtn.click();
  await rightBtn.click();
  log("win:", await text("#status"));
  await shot("win");

  if (!first) return;

  // Test Klein bottle & Projective plane + Shuffle + Reset
  await page.selectOption("#surfaceSelect", "klein");
  await page.click('.slide-btn[data-dir="left"][data-index="0"]');
  log("klein move:", await text("#status"), "| cycles:", await text("#cyclesText"));
  await page.click("#shuffleBtn");
  log("shuffled:", await text("#status"));
  await page.click("#resetBtn");
  log("reset:", await text("#status"));

  await page.selectOption("#surfaceSelect", "projective");
  await page.click('.slide-btn[data-dir="up"][data-index="0"]');
  log("projective move:", await text("#status"));

  // Grow to max size (7x7) and verify cycles disabled + no overflow
  for (let i = 0; i < 3; i++) await page.click("#moreBtn");
  const maxState = await page.evaluate(() => ({
    dim: document.getElementById("dimDisplay").textContent,
    moreDisabled: document.getElementById("moreBtn").disabled,
    cyclesDisabled: document.getElementById("cyclesCheck").disabled,
  }));
  log("max size:", JSON.stringify(maxState));
  await page.click("#shuffleBtn");
  await shot("max");

  // Shrink to min size (3x3)
  for (let i = 0; i < 4; i++) await page.click("#lessBtn");
  const minState = await page.evaluate(() => ({
    dim: document.getElementById("dimDisplay").textContent,
    lessDisabled: document.getElementById("lessBtn").disabled,
    cyclesDisabled: document.getElementById("cyclesCheck").disabled,
  }));
  log("min size:", JSON.stringify(minState));
};
