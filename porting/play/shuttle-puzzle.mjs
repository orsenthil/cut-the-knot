// Shuttle Puzzle: read the live position from Track, solve a 1-shuttle
// problem (win), verify "Seek new problem" lock, play a losing problem
// (lose), test multi-shuttle countdown, keyboard play, and 20 poles.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs shuttle-puzzle
export default async ({ page, first, log, shot, text }) => {
  const drag = async (n, a, b, row) => {
    const box = await page.locator("#board").boundingBox();
    const xOf = (p) => box.x + ((p + 1) / (n + 1)) * box.width;
    const yOf = (h) => box.y + ((80 + (h / 240) * 440) / 600) * box.height;
    const x0 = xOf(a), y0 = yOf(row), x1 = xOf(b), y1 = yOf(row);
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move(x1, y1, { steps: 6 });
    await page.mouse.up();
  };

  const getState = () => page.evaluate(async () => {
    window.Track.flush();
    const live = await window.Track.live();
    return live.state;
  });

  // 1. Solve the initial 3-pole, 1-shuttle problem (win).
  const s0 = await getState();
  const plan0 = await page.evaluate((st) => ShuttlePuzzleCore.solve(st), s0);
  log("initial:", `n=${s0.n} start=${s0.startPole} target=${s0.targetPole} bars=${s0.bars.length}`);
  await drag(s0.n, plan0[0].a, plan0[0].b, plan0[0].h);
  log("after win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("solved");
  if (!first) return;

  // 2. Try drawing after round is over -> "Seek new problem".
  await drag(s0.n, 0, 1, 235);
  log("after round drag:", await text("#status"));

  // 3. New problem -> intentionally lose.
  await page.click("#resetBtn");
  const s1 = await getState();
  const currEnd = await page.evaluate((st) => ShuttlePuzzleCore.itinerary(st, st.startPole).to, s1);
  // Pick a wrong destination pole != targetPole.
  const wrongDest = (s1.targetPole + 1) % s1.n;
  const maxH = Math.max(...s1.bars.map((b) => b.h));
  const loseH = Math.min(235, maxH + 10);
  if (currEnd !== wrongDest) {
    await drag(s1.n, currEnd, wrongDest, loseH);
  } else {
    const other = [0, 1, 2].filter((p) => p !== currEnd);
    await drag(s1.n, other[0], other[1], loseH);
  }
  log("after loss:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("lost");

  // 4. Switch to 2 shuttles, test keyboard play & countdown.
  await page.fill("#shuttlesInput", "2");
  await page.dispatchEvent("#shuttlesInput", "change");
  await page.focus("#board");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  log("keyboard 1/2:", await text("#status"), "| focus:", await page.evaluate(() => document.activeElement.id));
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  log("keyboard 2/2:", await text("#status"), "| focus:", await page.evaluate(() => document.activeElement.id));

  // 5. Max options: 20 poles, 5 shuttles.
  await page.fill("#polesInput", "20");
  await page.dispatchEvent("#polesInput", "change");
  await page.fill("#shuttlesInput", "5");
  await page.dispatchEvent("#shuttlesInput", "change");
  log("max options (20 poles, 5 shuttles):", await text("#status"));
  await shot("twenty");
};
