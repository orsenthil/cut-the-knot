// The Unforgeable Seal: unpack and judge all 5 dispatches to win, then
// start a new shift and make two bad stamps to reach a loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs unforgeable-seal
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));

  // Dispatch 1: Signed genuine (accept)
  await page.click("#btnAliceE");
  log("case 1 unpacked:", await text("#matchLine"));
  await shot("case1");
  await page.click("#btnAccept");

  // Dispatch 2: Signed tampered (reject)
  await page.click("#btnAliceE");
  log("case 2 unpacked:", await text("#matchLine"));
  await page.click("#btnReject");

  // Dispatch 3: Double-locked genuine — try wrong order, reset, then right order
  await page.click("#btnAliceE");
  await page.click("#btnResetPacket");
  await page.click("#btnBobD");
  await page.click("#btnAliceE");
  log("case 3 unpacked:", await text("#matchLine"));
  await page.click("#btnAccept");

  // Dispatch 4: Double-locked forgery (reject)
  await page.click("#btnBobD");
  await page.click("#btnAliceE");
  await page.click("#btnReject");

  // Dispatch 5: Multiplicative trick (reject)
  await page.click("#btnAliceE");
  log("case 5 unpacked:", await text("#matchLine"));
  await shot("case5");
  await page.click("#btnReject");

  log("win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("win");

  if (!first) return;

  // Start a new shift and make 2 mistakes to verify loss path
  await page.click("#btnNew");
  await page.click("#btnReject");
  await page.click("#btnAccept");
  log("lose:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("lose");
};
