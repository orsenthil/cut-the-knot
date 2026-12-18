// Skyscrapers: play to a win (with Skyscrapers + Numbers view), then trigger
// a row/clue error, exercise Undo/Store/Restore/Restart, and test N = 8.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs skyscrapers
export default async ({ page, first, log, shot, text }) => {
  // Turn on 3D Skyscrapers alongside Numbers so both modes show in the screenshot.
  await page.click("#showSkyscrapers");

  // Solve the current 4x4 puzzle via SkyscrapersCore.solve and play every cell with keyboard.
  const sol = await page.evaluate(() => {
    const board = document.getElementById("board");
    const n = Number(board.dataset.n);
    const clues = JSON.parse(board.dataset.clues);
    return SkyscrapersCore.solve(n, clues, 1)[0];
  });

  await page.focus("#board");
  for (let r = 0; r < sol.length; r++) {
    for (let c = 0; c < sol.length; c++) {
      await page.keyboard.press(String(sol[r][c]));
      if (c < sol.length - 1) await page.keyboard.press("ArrowRight");
    }
    if (r < sol.length - 1) {
      await page.keyboard.press("ArrowDown");
      for (let c = 0; c < sol.length - 1; c++) {
        await page.keyboard.press("ArrowLeft");
      }
    }
  }

  log("after a win:", await text("#status"));
  await shot("win");
  if (!first) return;

  // Test Undo, Store, Restore, Restart, and an invalid full board ("Check row #1").
  await page.click("#newBtn");
  await page.focus("#board");
  // Place a cell, store it, modify it, undo it, restore it.
  await page.keyboard.press("2");
  await page.click("#storeBtn");
  await page.focus("#board");
  await page.keyboard.press("3");
  await page.click("#undoBtn");
  await page.click("#restoreBtn");
  await page.click("#restartBtn");

  // Fill every cell with 1 to trigger "Check row #1".
  await page.focus("#board");
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      await page.keyboard.press("1");
      if (c < 3) await page.keyboard.press("ArrowRight");
    }
    if (r < 3) {
      await page.keyboard.press("ArrowDown");
      for (let c = 0; c < 3; c++) await page.keyboard.press("ArrowLeft");
    }
  }
  log("after invalid full board:", await text("#status"));
  await shot("error");

  // Set N to largest value (8) and place a few towers to check layout at max size.
  await page.selectOption("#sizeSelect", "8");
  await page.focus("#board");
  await page.keyboard.press("8");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("5");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("3");
  await shot("max-size");
};
