// The Hidden Clock: test a colliding exponent, win with a coprime lock,
// trigger a 3-strike loss on a new round, and trace a power orbit.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs totient-clock
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));

  // Optional step 1: check phi(15) = 8
  await page.fill("#phiInput", "8");
  await page.click("#phiCheckBtn");
  log("phi check:", await text("#phiFeedback"));

  // Colliding exponent e = 2 (gcd(2, 8) = 2)
  await page.click('#expButtons button[aria-label="Test exponent 2"]');
  log("collision e=2:", await text("#status"));
  await shot("collision");

  // Safe exponent e = 3 (gcd(3, 8) = 1) -> win
  await page.click('#expButtons button[aria-label="Test exponent 3"]');
  log("win e=3:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("win");

  if (!first) return;

  // New round -> trigger 3-strike loss with e = 2, 4, 6
  await page.click("#resetBtn");
  for (const e of [2, 4, 6]) {
    await page.click(`#expButtons button[aria-label="Test exponent ${e}"]`);
  }
  log("loss:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("loss");

  // Switch to Orbit mode on mod 35 and trace spoke 2
  await page.selectOption("#presetSelect", "3");
  await page.click("#modeOrbit");
  await page.click('#spokeButtons button[aria-label="Trace powers of 2"]');
  log("orbit mod 35:", await text("#orbitReadout"));
  await shot("orbit");
};
