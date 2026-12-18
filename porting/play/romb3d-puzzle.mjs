// Tiling a Triangulated Hexagon: play to a win (N=2, colored rhombi),
// test controls & keyboard, play to a dead-end (N=1), and check max N=10.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs romb3d-puzzle
export default async ({ page, first, log, shot, idle, text }) => {
  const clickTriKey = async (n, key) => {
    const pos = await page.evaluate(({ n, key }) => {
      const C = Romb3dPuzzleCore;
      const g = C.buildGrid(n);
      const t = g.byKey[key];
      const c = C.triCenter(n, t);
      const canvas = document.getElementById("board");
      const rect = canvas.getBoundingClientRect();
      const LOGICAL_W = 460;
      const LOGICAL_H = 410;
      const PAD = 18;
      const hexW = 2 * n;
      const hexH = 2 * n * C.H;
      const scale = Math.min((LOGICAL_W - 2 * PAD) / hexW, (LOGICAL_H - 2 * PAD) / hexH);
      const ox = (LOGICAL_W - hexW * scale) / 2;
      const oy = (LOGICAL_H - hexH * scale) / 2;
      const lx = ox + c.x * scale;
      const ly = oy + c.y * scale;
      return {
        x: rect.left + lx * (rect.width / LOGICAL_W),
        y: rect.top + ly * (rect.height / LOGICAL_H),
      };
    }, { n, key });
    await page.mouse.click(pos.x, pos.y);
  };

  // Switch to N = 2 and complete the canonical tiling via real clicks
  await page.selectOption("#nSelect", "2");
  const pairs = await page.evaluate(() => Romb3dPuzzleCore.canonicalTiling(2));
  for (const p of pairs) {
    await clickTriKey(2, p.t1);
    await clickTriKey(2, p.t2);
  }
  await page.click("#modeRhombi");
  await page.click("#colorToggle");
  await idle();
  log("after a win (N=2):", await text("#status"));
  await shot("win");
  if (!first) return;

  // Test Remove last, Reset, and keyboard navigation
  await page.click("#undoBtn");
  log("after Remove last:", await text("#status"));
  await page.click("#resetBtn");
  await page.focus("#board");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  const activeId = await page.evaluate(() => document.activeElement && document.activeElement.id);
  log("after keyboard move, focus is on:", activeId, "status:", await text("#status"));

  // Play N = 1 to a dead end (.lose)
  await page.selectOption("#nSelect", "1");
  await clickTriKey(1, "0,0,1");
  await clickTriKey(1, "0,0,0");
  await clickTriKey(1, "1,1,0");
  await clickTriKey(1, "1,1,1");
  await idle();
  log("after a loss (N=1 dead end):", await text("#status"));
  await shot("loss");

  // Check largest option N = 10
  await page.selectOption("#nSelect", "10");
  await page.click("#modeSticks");
  await idle();
  log("at max N=10:", await text("#countTotal"));
  await shot("max-n");
};
