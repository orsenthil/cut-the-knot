// Two Ellipses Three Squares is a demo, so the two special positions stand
// in for a win and a loss: m = 1, where the blocks are squares, and
// m = 1/2, where the ellipses are circles and the proof segments appear.
// The scenario also moves B with the keyboard (checking focus stays on the
// board), drags it with the pointer, presses every button, and resets.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-ellipses-three-squares
export default async ({ page, first, log, shot, text }) => {
  const focused = () => page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("aria-label"));
  const statusClass = () => page.evaluate(() => document.getElementById("status").className);
  const handle = () => page.locator('[aria-label^="Point B"]');

  log("initial:", await text("#status"), "|", await statusClass());
  await shot("squares");

  // Keyboard alone: focus B and squeeze it down twice (m leaves 1).
  await (await handle()).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  log("after two ArrowDown keys:", await text("#status"), "|", await statusClass());
  log("after two arrow keys, focus:", await focused());
  await shot("keyboard-squeeze");

  // The circles position: ellipses fill as circles, proof segments appear.
  await page.click("#circlesBtn");
  log("circles (m = 1/2):", await text("#status"), "|", await statusClass());
  await shot("circles");

  if (!first) return; // the dark run only needs the screenshots above

  // Back up with the keyboard from the circles position.
  await (await handle()).focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  log("after ArrowUp and ArrowLeft from circles:", await text("#status"));
  log("focus after those keys:", await focused());

  // Drag B with the pointer, well away from both specials.
  await page.evaluate(() => document.getElementById("board").scrollIntoView({ block: "center" }));
  const boardBox = await page.locator("#board").boundingBox();
  const handleBox = await (await handle()).boundingBox();
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(boardBox.x + boardBox.width * 0.83, boardBox.y + boardBox.height * 0.62, { steps: 8 });
  await page.mouse.up();
  log("after dragging B down:", await text("#status"));

  // Extreme keyboard travel in both directions (clamped inside the board).
  await (await handle()).focus();
  for (let i = 0; i < 90; i++) await page.keyboard.press("ArrowUp");
  log("after ArrowUp x90 (top end):", await text("#status"));
  await shot("top-end");
  for (let i = 0; i < 90; i++) await page.keyboard.press("ArrowDown");
  log("after ArrowDown x90 (bottom end):", await text("#status"));
  log("focus at the bottom end:", await focused());
  await shot("bottom-end");

  // Every button, in the order a player would press them.
  await page.click("#squaresBtn");
  log("after Squares button:", await text("#status"), "|", await statusClass());
  await shot("squares-again");
  await page.click("#circlesBtn");
  log("after Circles button again:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"), "|", await statusClass());
  await shot("reset");
};
