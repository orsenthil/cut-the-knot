// Forge the Secret Key: play Gardner 1977 to a win via Extended Euclid
// subtraction, then reset and test a loss path (invalid moves / give up).
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs key-forger
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));

  // Switch to Gardner 1977 (puzzle index 3)
  await page.selectOption("#puzzleSelect", "3");
  log("gardner start:", await text("#actionPrompt"));

  // Step 1: subtract exact max (x156)
  await page.click("#btnSubMax");
  log("after step 1:", await text("#status"));
  await shot("mid");

  // Step 2: subtract exact max (x1) -> remainder 1, win!
  await page.click("#btnSubMax");
  log("win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("win");

  if (!first) return;

  // Reset and play a loss path (wrong direct d + give up)
  await page.click("#resetBtn");
  await page.fill("#dInput", "100");
  await page.click("#dSubmitBtn");
  log("wrong d:", await text("#status"));

  await page.click("#giveUpBtn");
  log("lose:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("lose");
};
