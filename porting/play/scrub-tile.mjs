// Scrub Tile: close the ring in variant 2, then fill every cell in variant 1
// (which can never close), and finally place a word with the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs scrub-tile

const SOLUTION = ["DIM", "WIT", "HOT", "MOB", "CUB", "CAR", "SAW", "SUN", "HEN", "RED"];
const PETERSEN = ["DIM", "WIT", "HUT", "MOB", "CUB", "CAR", "SAW", "SON", "HEN", "RED"];

export default async ({ page, first, log, shot, text }) => {
  const place = async (word, cell) => {
    await page.click(`#tray .word[data-word="${word}"]`);
    await page.click(`#ring .cell[data-cell="${cell}"]`);
  };

  log("at the start:", await text("#status"));

  // Variant 2 is the solvable one: the applet's own word order is a loop.
  await page.check('input[name="variant"][value="1"]');
  for (let i = 0; i < SOLUTION.length; i++) await place(SOLUTION[i], i);
  log("variant 2, ring closed:", await text("#status"), "| done:",
    await page.evaluate(() => document.getElementById("status").classList.contains("done")));
  await shot("closed");
  if (!first) return; // the dark run only needs the closed-ring screenshot

  // Variant 1 is the Petersen graph: all ten cells fill and the ring still fails.
  await page.check('input[name="variant"][value="0"]');
  for (let i = 0; i < PETERSEN.length; i++) await place(PETERSEN[i], i);
  log("variant 1, all cells filled:", await text("#status"), "| done:",
    await page.evaluate(() => document.getElementById("status").classList.contains("done")));
  await shot("dead-end");

  // Pointer drag: take CUB from the tray and drop it on cell 5, then press
  // the filled cell to send it back to the tray.
  await page.click("#resetBtn");
  const from = await page.locator('#tray .word[data-word="CUB"]').boundingBox();
  const to = await page.locator('#ring .cell[data-cell="4"]').boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  log("after dragging CUB to cell 5:", await text("#status"));
  await page.click('#ring .cell[data-cell="4"]');
  log("after pressing the filled cell:", await text("#status"));
  await shot("drag");

  // Keyboard alone: pick a word, walk the ring with the arrows, place it.
  await page.click("#resetBtn");
  await page.locator('#tray .word[data-word="DIM"]').focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  log("by keyboard:", await text("#status"), "| focus:",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label") || document.activeElement.textContent));
  await shot("keyboard");
};
