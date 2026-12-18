// The Silver Dollar Game: a keyboard win in two-step mode (1 coin moved to
// square 1 forces the computer into square 0), a loss in two-step mode, a
// one-step "Grab dollar" win, a 3-coin computer reply, and the largest 30x12 board.
export default async ({ page, first, log, shot, idle, text }) => {
  const thinking = () => !/Thinking/.test(document.getElementById("status").textContent);

  // Win in two-step mode with 1 coin using the keyboard alone:
  // move the Silver Dollar to square 1; the computer is forced to move it to 0 and loses.
  await page.selectOption("#chipsInput", "1");
  await page.locator(".cell.counter:not(:disabled)").first().focus();
  await page.keyboard.press("Enter");
  log("focus stays on board after pick:", await page.evaluate(() => document.activeElement.className));
  await page.locator('.cell.target[data-pos="1"]').focus();
  await page.keyboard.press("Enter");
  await idle(thinking);
  log("two-step 1-coin win (keyboard):", await text("#status"), "|", await text("#score"));
  await shot("win");

  if (!first) return;

  // Loss in two-step mode: move the Silver Dollar straight into square 0.
  await page.click("#newBtn");
  await page.locator(".cell.counter").first().click();
  await page.locator('.cell.target[data-pos="0"]').click();
  log("two-step 1-coin loss:", await text("#status"), "|", await text("#score"));
  await shot("loss");

  // One-step (Grab dollar) win: tick Grab dollar and move the Silver Dollar to square 0.
  await page.click("#newBtn");
  await page.check("#grabInput");
  await page.locator(".cell.counter").first().click();
  await page.locator('.cell.target[data-pos="0"]').click();
  log("one-step grab win:", await text("#status"), "|", await text("#score"));

  // Three coins in two-step mode: make a move and inspect the computer's reply.
  await page.uncheck("#grabInput").catch(async () => {
    await page.click("#newBtn");
    await page.uncheck("#grabInput");
  });
  await page.selectOption("#chipsInput", "3");
  await page.locator(".cell.counter:not(:disabled)").last().click();
  await page.locator(".cell.target").last().click();
  await idle(thinking);
  log("after computer reply (3 coins):", await text("#status"));
  await shot("reply");

  // Largest board: 30 squares, 12 counters, with one coin picked up.
  await page.selectOption("#lengthInput", "30");
  await page.selectOption("#chipsInput", "12");
  await page.locator(".cell.counter:not(:disabled)").first().click();
  await shot("largest");
};
