// Lattice Secret Message: the short key reads every point, the long key
// misses some; the shake at its largest, a new message, keyboard picking.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs lattice-secret
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await page.check('input[name="basis"][value="bad"]');
  for (let k = 0; k < 6; k++) {
    await page.click(`#points button:nth-child(${k + 1})`);
    if ((await text("#readout")).includes("wrong")) break;
  }
  log("long arrows:", await text("#readout"));
  await shot("long");
  if (!first) return;
  await page.check('input[name="basis"][value="good"]');
  await page.fill("#noise", "3");
  await page.dispatchEvent("#noise", "input");
  log("shake 3:", await text("#status"));
  await page.click("#newBtn");
  await page.focus("#points button:nth-child(3)");
  await page.keyboard.press("Enter");
  log("keyboard pick:", await text("#readout"), "| focus:", await page.evaluate(() => document.activeElement.textContent));
  await shot("shake");
};
