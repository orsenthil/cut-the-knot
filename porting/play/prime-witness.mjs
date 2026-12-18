// Prime or Impostor?: test 561 with Fermat (passes!) and Strong test
// (unmasks 67^2 ≡ 1 mod 561), play through to a win, then trigger a loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs prime-witness
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));

  // Select 561 (candidate 3 in standard batch 1: [97, 91, 561, 341, 1009, 1729])
  await page.click("#candidates button:nth-child(3)");
  await page.click("#fermatBtn");
  log("561 fermat a=2:", await text("#status"));
  await page.click("#strongBtn");
  log("561 strong a=2:", await text("#status"));
  await shot("unmask-561");

  if (!first) return;

  // Classify all 6 correctly to win: [97 P, 91 C, 561 C, 341 C, 1009 P, 1729 C]
  const verdicts = [
    "#markPrimeBtn",
    "#markCompBtn",
    "#markCompBtn",
    "#markCompBtn",
    "#markPrimeBtn",
    "#markCompBtn",
  ];
  for (let i = 0; i < verdicts.length; i++) {
    await page.click(`#candidates button:nth-child(${i + 1})`);
    await page.click(verdicts[i]);
  }
  log("win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("win");

  // Switch to Carmichael challenge and make 2 mistakes to test .lose
  await page.check('input[name="mode"][value="carmichael"]');
  await page.click("#candidates button:nth-child(1)"); // 561 is composite -> mark Prime (mistake 1)
  await page.click("#markPrimeBtn");
  await page.click("#candidates button:nth-child(2)"); // 563 is prime -> mark Composite (mistake 2)
  await page.click("#markCompBtn");
  log("lose:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("lose");
};
