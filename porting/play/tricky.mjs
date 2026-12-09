// Tricky (99 = 100): fit the staircase piece, then miss it.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tricky
// There is no computer player: the only reaction is three pairs of eyes,
// which open when the piece is in the square.  The two keyboard moves below
// check that focus stays on the board's handle the whole time.
const cell = (n) => 3 * Math.trunc(Math.ceil(Math.min(400 / n, 350 / n) / 5) + 0.5);

export default async ({ page, first, log, shot, text }) => {
  const size = () => text("#nValue").then(Number);
  const handle = page.locator(".geom-handle");

  // Every option, both ways, including attempts past each end of the range.
  await page.click("#lessBtn");
  await page.click("#lessBtn");
  log("size after two - presses:", await size());
  await page.click("#revealBtn");
  log("reveal on:", await page.getAttribute("#revealBtn", "aria-pressed"));
  await page.click("#revealBtn");
  log("reveal off:", await page.getAttribute("#revealBtn", "aria-pressed"));

  for (let i = 0; i < 30; i++) await page.click("#moreBtn");
  log("size after + past the maximum:", await size());
  await shot("size25");

  for (let i = 0; i < 30; i++) await page.click("#lessBtn");
  log("size after - past the minimum:", await size());
  for (let i = 5; i < 10; i++) await page.click("#moreBtn");
  log("size back to the 99 = 100 case:", await size());
  await page.click("#resetBtn");

  // Two keyboard moves first: focus must remain on the piece after them.
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("focus class after two arrow keys:", await page.evaluate(() => document.activeElement.className.baseVal || document.activeElement.className));
  log("status while moving:", await text("#status"));

  // Finish the drag with the keyboard alone: exactly s pixels right and up.
  const s = cell(10);
  for (let i = 1; i < s; i++) await page.keyboard.press("ArrowRight");
  for (let i = 1; i < s; i++) await page.keyboard.press("ArrowUp");
  log("after a fit:", await text("#status"));
  log("status class:", await page.getAttribute("#status", "class"));
  log("focus class after the eyes open:", await page.evaluate(() => document.activeElement.className.baseVal || document.activeElement.className));
  await shot("fit");

  if (!first) return; // dark run only needs the screenshot above

  await page.click("#resetBtn");
  await handle.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
  log("after a miss:", await text("#status"));
  log("status class on a miss:", await page.getAttribute("#status", "class"));
  await shot("miss");
};
