// Necklace Multiplication: puzzle 1 (turn once) is a win; puzzle 8 with
// eight beads, solved bead by bead, with keyboard clicks.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs ring-necklace
export default async ({ page, first, log, shot, text }) => {
  const bead = (i) => `#neckS [data-i="${i}"]`;
  log("start:", await text("#status"));
  await page.click(bead(1));
  log("one turn:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("turn");
  if (!first) return;
  await page.selectOption("#puzzle", "7");
  const secret = [1, 1, 0, -1, -1, -1, -1, 0];
  for (let i = 0; i < 8; i++) {
    const clicks = secret[i] === 1 ? 1 : secret[i] === -1 ? 2 : 0;
    for (let c = 0; c < clicks; c++) { await page.focus(bead(i)); await page.keyboard.press("Enter"); }
    if (i === 3) log("halfway:", await text("#status"));
  }
  log("eight beads:", await text("#status"), "| focus:", await page.evaluate(() => document.activeElement.dataset.i));
  await shot("eight");
  await page.click("#resetBtn");
  log("cleared:", await text("#status"));
};
