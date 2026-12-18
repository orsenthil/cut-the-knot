// Crack the Cipher: play through Level 1 (shared-prime win & loss),
// Level 2 (Fermat difference of squares), and Level 3 (RSA-129 congruence of squares).
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs rsa-129-crack
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));

  // Level 1: Shared Primes — pick keys 1 & 3 (n1=7663, n3=8137, gcd=79) -> win
  await page.click('.key-card[data-key-index="0"]');
  await page.click('.key-card[data-key-index="2"]');
  await page.click("#actionBtn");
  log("level 1 win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("shared-win");

  if (first) {
    // Level 1 loss (3 coprime pairs)
    await page.click("#resetBtn");
    for (const [a, b] of [[0, 1], [1, 2], [1, 3]]) {
      await page.click(`.key-card[data-key-index="${a}"]`);
      await page.click(`.key-card[data-key-index="${b}"]`);
      await page.click("#actionBtn");
    }
    log("level 1 lose:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));

    // Level 2: Fermat Split (n=5959, a0=78 -> step twice to 80 -> Split n)
    await page.click('#levelBar button[data-level="fermat"]');
    await page.click("#stepBtn");
    await page.click("#stepBtn");
    await page.click("#actionBtn");
    log("level 2 win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
    await shot("fermat-win");
  }

  // Level 3: Congruence of Squares (n=1649) — test trivial subset, then win subset
  await page.click('#levelBar button[data-level="sieve"]');
  for (const idx of [0, 1, 2, 3]) {
    await page.click(`.rel-row[data-rel-index="${idx}"]`);
  }
  await page.click("#actionBtn");
  log("level 3 trivial:", await text("#status"));

  // Deselect [1, 2, 3], select [4] so [0, 4] is active -> non-trivial factor 17!
  for (const idx of [1, 2, 3, 4]) {
    await page.click(`.rel-row[data-rel-index="${idx}"]`);
  }
  await page.click("#actionBtn");
  log("level 3 win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("sieve-win");
};
