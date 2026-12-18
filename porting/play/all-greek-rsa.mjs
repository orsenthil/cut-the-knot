// It's All Greek to Me: play through Mission 1 (encrypt & verify), Mission 2
// (decrypt dispatch), and Mission 3 (Play Eve: factor n, crack key, win & lose).
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs all-greek-rsa

export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));
  await shot("start");

  // Mission 1: lock first block, then lock all and verify with d = 157 -> win.
  await page.click('.block-card[data-index="0"]');
  log("block 1 locked:", await text("#formula"));
  await page.click("#lockAllBtn");
  await page.click("#verifyBtn");
  log("mission 1 win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("encrypt-win");

  if (!first) return;

  // Mission 2: Decrypt a Dispatch -> unlock all and submit "SECRET KEY" -> win.
  await page.selectOption("#missionSelect", "decrypt");
  await page.click("#unlockAllBtn");
  await page.fill("#decryptInput", "SECRET KEY");
  await page.click("#decryptSubmitBtn");
  log("mission 2 win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("decrypt-win");

  // Mission 3: Play Eve (n = 391 = 17 * 23, e = 3) -> crack, unlock, submit "PRIME" -> win.
  await page.selectOption("#missionSelect", "crack");
  await page.fill("#factorP", "17");
  await page.fill("#factorQ", "23");
  await page.click("#factorBtn");
  await page.click("#crackUnlockAllBtn");
  await page.fill("#crackAnswerInput", "PRIME");
  await page.click("#crackSubmitBtn");
  log("mission 3 win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("eve-win");

  // Mission 3 lose state: switch to Key 2 (n = 667) and miss 3 factor guesses -> lose.
  await page.selectOption("#puzzleSelect", "1");
  for (let i = 0; i < 3; i++) {
    await page.fill("#factorP", "11");
    await page.fill("#factorQ", "13");
    await page.click("#factorBtn");
  }
  log("mission 3 lose:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("eve-lose");
};
