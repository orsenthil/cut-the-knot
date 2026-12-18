// TacTix: select a contiguous line, play a Misère game to a loss (going first
// against Expert), and play a Misère game to a win (going second with optimal play).
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tactix

async function playMoveMask(page, idle, mask) {
  const indices = [];
  for (let i = 0; i < 16; i++) {
    if (mask & (1 << i)) indices.push(i);
  }
  await page.click(`.cell[data-idx="${indices[0]}"]`);
  if (indices.length > 1) {
    await page.click(`.cell[data-idx="${indices[indices.length - 1]}"]`);
  }
  await page.click("#moveBtn");
  await idle();
}

export default async ({ page, first, log, shot, idle, text }) => {
  log("start:", await text("#status"));
  await shot("start");

  // Select a contiguous 3-chip line in row 0: cells 0..2
  await page.click('.cell[data-idx="0"]');
  await page.click('.cell[data-idx="2"]');
  log("selected 3:", await text("#moveBtn"), "|", await text("#status"));
  await shot("select");

  // Remove those 3 chips and wait for the computer's reply
  await page.click("#moveBtn");
  await idle();
  log("after 1st turn:", await text("#metaRow"), "|", await text("#status"));

  // Continue playing single-chip moves in Misère (going first vs Expert) until loss
  for (let step = 0; step < 20; step++) {
    const done = await page.evaluate(() => {
      const s = document.getElementById("status");
      return s.classList.contains("win") || s.classList.contains("lose");
    });
    if (done) break;
    const firstChip = await page.evaluate(() => {
      const btn = document.querySelector(".cell.has-chip:not(:disabled)");
      return btn ? Number(btn.dataset.idx) : -1;
    });
    if (firstChip < 0) break;
    await playMoveMask(page, idle, 1 << firstChip);
  }
  const loseClass = await page.getAttribute("#status", "class");
  log("misere 1st vs expert:", loseClass, "|", await text("#status"));
  if (loseClass !== "lose") throw new Error(`expected lose, got ${loseClass}`);
  await shot("lose");

  if (first) {
    // Check Normal mode + Beginner level + keyboard selection
    await page.selectOption("#modeInput", "normal");
    await page.selectOption("#levelInput", "beginner");
    await page.selectOption("#turnInput", "first");
    await idle();
    await page.focus('.cell[data-idx="0"]');
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");
    log("keyboard select:", await text("#moveBtn"));
    await page.keyboard.press("Escape");
    log("after Escape:", await text("#moveBtn"));
  }

  // Switch to Misère, going Second against Expert, and play optimal winning moves to a win!
  await page.selectOption("#modeInput", "misere");
  await page.selectOption("#levelInput", "expert");
  await page.selectOption("#turnInput", "second");
  await idle();

  for (let step = 0; step < 20; step++) {
    const done = await page.evaluate(() => {
      const s = document.getElementById("status");
      return s.classList.contains("win") || s.classList.contains("lose");
    });
    if (done) break;
    const mv = await page.evaluate(() => {
      let mask = 0;
      document.querySelectorAll(".cell.has-chip").forEach((el) => {
        mask |= 1 << Number(el.dataset.idx);
      });
      const wins = TactixCore.winningMoves(mask, TactixCore.MODE_MISERE);
      return wins.length > 0 ? wins[0] : TactixCore.legalMoves(mask)[0];
    });
    await playMoveMask(page, idle, mv);
  }
  const winClass = await page.getAttribute("#status", "class");
  log("misere 2nd vs expert:", winClass, "|", await text("#status"));
  if (winClass !== "win") throw new Error(`expected win, got ${winClass}`);
  await shot("win");
};
