// The Prime Padlock: crack Gardner's 1977 key (2773 = 47 × 59), lose a 2-digit
// lock by exhausting probes, and test Forge a Lock mode.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs prime-padlock
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));

  // Switch to 4-digit tier (Gardner's 1977 key: 2773 = 47 * 59)
  await page.click('#tierGroup button:nth-child(3)');
  log("4-digit:", await text("#lockNumberText"), "|", await text("#status"));

  // Probe 29 (too low), then 47 (win!)
  await page.click('#primeChips button[data-prime="29"]');
  await page.click('#primeChips button[data-prime="47"]');
  log("win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("win");

  if (!first) return;

  // Switch back to 2-digit (77 = 7 * 11, budget 3) and exhaust probes on 2, 3, 5 -> lose
  await page.click('#tierGroup button:nth-child(1)');
  await page.click('#primeChips button[data-prime="2"]');
  await page.click('#primeChips button[data-prime="3"]');
  await page.click('#primeChips button[data-prime="5"]');
  log("lose:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("lose");

  // Open Forge a Lock and test a preset
  await page.click("#modeForge");
  await page.click('#forgePresets button:nth-child(4)');
  log("forge:", await text("#forgeHeadline"), "|", await text("#forgeTrialsVal"));
  await shot("forge");
};
