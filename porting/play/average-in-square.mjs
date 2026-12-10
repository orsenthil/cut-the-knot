// Average In Square: press both halves of a square, move and change
// squares by keyboard alone, then run every option to both ends
// (rows and columns to 12 and back to 2, every maximum, 4 and 8
// neighbours, Self included on and off) and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs average-in-square
export default async ({ page, first, log, shot, text }) => {
  const cell = () => page.locator(".cell.selected");
  const clickCellHalf = async (frac, label) => {
    const box = await cell().boundingBox();
    await page.mouse.click(box.x + box.width * frac, box.y + box.height / 2);
    log(`after ${label}:`, await text("#status"));
  };

  log("start:", await text("#status"));
  await shot("start");

  // Right half up, left half down, on the first square.
  await clickCellHalf(0.85, "right-half click");
  await shot("pressed");
  if (!first) return;
  await clickCellHalf(0.15, "left-half click");

  // Keyboard alone: arrows move between squares, + and - change them,
  // and the focus stays on the square being changed.
  await page.focus(".cell.selected");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("+");
  await page.keyboard.press("+");
  await page.keyboard.press("-");
  log("after arrows and + + -:", await text("#status"),
    "| focused row,col:", await page.evaluate(() => {
      const a = document.activeElement;
      return a && a.dataset ? a.dataset.y + "," + a.dataset.x : "none";
    }));
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  log("after arrows back:", await text("#status"));

  // Every option both ways. Rows and columns to their largest, then
  // back to their smallest; the largest grid must fit or slide inside
  // the stage, never push the page sideways.
  await page.selectOption("#rowsInput", "12");
  await page.selectOption("#colsInput", "12");
  log("at 12 by 12:", await text("#status"));
  await shot("largest");
  await page.selectOption("#rowsInput", "2");
  await page.selectOption("#colsInput", "2");
  log("at 2 by 2:", await text("#status"));
  await shot("smallest");

  await page.selectOption("#maxInput", "100");
  log("at Max 100:", await text("#status"));
  await page.selectOption("#maxInput", "10");
  log("at Max 10:", await text("#status"));

  // 4 neighbours, Self included off and on again, then back to 8.
  await page.click("#neigh4");
  log("with 4 neighbours:", await text("#status"));
  await page.click("#includedBox");
  log("with 4 neighbours, Self off:", await text("#status"));
  await shot("four-self-off");
  await page.click("#includedBox");
  await page.click("#neigh8");
  log("back to 8 neighbours, Self on:", await text("#status"));

  // Reset deals fresh numbers at the current settings.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
