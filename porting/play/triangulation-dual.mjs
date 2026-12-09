// Triangulation Dual: draw a full triangulation by keyboard and by drag, hit every
// refusal, rearrange a corner, pop and reset, and look at the largest board (N = 40).
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs triangulation-dual
export default async ({ page, first, log, shot, text }) => {
  const handle = (i) => page.locator("#board .geom-handle").nth(i);
  const pick = async (a, b) => {
    await handle(a).focus();
    await page.keyboard.press("Enter");
    await handle(b).focus();
    await page.keyboard.press("Enter");
  };
  const setN = async (n) => {
    await page.locator("#nInput").fill(String(n));
    await page.locator("#nInput").dispatchEvent("change");
  };

  await setN(8);
  log("start N=8:", await text("#status"));
  await pick(2, 2);
  log("zero length:", await text("#status"));
  await pick(2, 3);
  log("neighbours:", await text("#status"));
  await pick(0, 4);
  await pick(2, 6);
  log("crossing:", await text("#status"));
  const stillFocused = await handle(6).evaluate((el) => document.activeElement === el);
  if (!stillFocused) throw new Error("focus left the corner after a refused diagonal");
  await pick(0, 2);
  await pick(0, 3);
  await pick(4, 6);
  await pick(0, 4);
  log("repeat:", await text("#status"));
  await pick(4, 7);
  log("complete:", await text("#status"));
  await shot("triangulated");

  // a sixth diagonal on a finished board
  await pick(1, 3);
  log("finished board:", await text("#status"));

  await page.click("#popBtn");
  log("after Pop:", await text("#status"));
  if (!first) return; // the dark run only needs the screenshot above

  // rearrange: drag a corner with the keyboard; focus must stay
  await page.check("#modeMove");
  await handle(1).focus();
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  const f2 = await handle(1).evaluate((el) => document.activeElement === el);
  if (!f2) throw new Error("focus left the corner after keyboard moves");
  log("moved a corner:", await text("#status"));
  await page.click("#popBtn");
  log("pop all the way:", await text("#status"));
  await page.click("#resetBtn");
  log("reset:", await text("#status"));

  // drag a diagonal with the mouse
  await page.check("#modeDraw");
  const a = await handle(0).boundingBox();
  const b = await handle(3).boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  log("after a drag:", await text("#status"));

  // the largest board
  await setN(40);
  for (let k = 2; k <= 38; k++) {
    await pick(0, k);
    if (k % 6 === 0) await page.waitForTimeout(0);
  }
  log("N=40 fan:", await text("#status"));
  await shot("max-40");
  await setN(4);
  log("N=4:", await text("#status"));
};
