// Sealed Bids II: type a small worked table with the keyboard, run the three
// processing steps, then exercise every control in both directions and take
// the table to its largest size. No win or loss: a demo.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs sealed-bids-applet
export default async ({ page, first, log, shot, text }) => {
  log("at the start:", await text("#status"));
  await shot("start");

  // A 3 by 3 worked table, entered with the keyboard only.
  await page.fill("#playersInput", "3");
  await page.press("#playersInput", "Tab");
  await page.fill("#itemsInput", "3");
  await page.press("#itemsInput", "Tab");
  const wanted = [[9, 3, 0], [4, 8, 6], [2, 1, 7]];
  for (let i = 0; i < 3; i++) {
    for (let p = 0; p < 3; p++) {
      const input = page.locator(`input[data-item="${i}"][data-player="${p}"]`);
      await input.fill(String(wanted[i][p]));
      await input.press("Tab");
    }
  }
  log("Fair shares enabled after typing:", await page.isEnabled("#sharesBtn"));
  await page.click("#sharesBtn");
  log("after Fair shares:", await text("#status"));
  log("fair share row:", (await page.locator("tr.special").first().locator("td").allTextContents()).join(" | "));
  await shot("shares");

  await page.click("#firstBtn");
  log("after First settlement:", await text("#status"));
  log("winners:", (await page.locator("tr.special").nth(2).locator("td").allTextContents()).join(" | "));
  await shot("first");

  await page.click("#finalBtn");
  log("after Final settlement:", await text("#status"));
  log("status class:", await page.getAttribute("#status", "class"));
  log("cash row:", (await page.locator("tr.special").last().locator("td").allTextContents()).join(" | "));
  await shot("final");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard: a bid changes with the arrow keys and is kept on Tab.
  const cell = page.locator('input[data-item="0"][data-player="0"]');
  await cell.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Tab");
  log("after two ArrowUp and Tab, the bid is:", await cell.inputValue(), "| status:", await text("#status"));
  log("editing a bid started the process over:", await page.isEnabled("#sharesBtn"), await page.isDisabled("#finalBtn"));
  await shot("keyboard");

  // Every control in both directions.
  for (const id of ["playersDown", "playersUp", "itemsDown", "itemsUp"]) {
    await page.click(`#${id}`);
    log(`${id}: ${await page.inputValue("#playersInput")} players, ${await page.inputValue("#itemsInput")} items`);
  }
  await page.fill("#namesInput", "Ann,Bob,Cy");
  await page.press("#namesInput", "Enter");
  log("after Read names, the columns are:", (await page.locator("thead th").allTextContents()).join(","));
  await shot("names");

  // The largest table the applet allows.
  await page.fill("#playersInput", "40");
  await page.press("#playersInput", "Tab");
  await page.fill("#itemsInput", "40");
  await page.press("#itemsInput", "Tab");
  log("maximum table:", await page.inputValue("#playersInput"), "players,",
    await page.inputValue("#itemsInput"), "items; sideways scroll in the stage:",
    await page.evaluate(() => {
      const e = document.querySelector("#tableScroll");
      return e.scrollWidth - e.clientWidth;
    }));
  await shot("maximum");

  // Below the minimum and above the maximum: the count follows the applet's range.
  for (const value of ["1", "99"]) {
    await page.fill("#playersInput", value);
    await page.press("#playersInput", "Tab");
    log(`players typed as ${value} becomes`, await page.inputValue("#playersInput"));
  }
  for (const value of ["0", "99"]) {
    await page.fill("#itemsInput", value);
    await page.press("#itemsInput", "Tab");
    log(`items typed as ${value} becomes`, await page.inputValue("#itemsInput"));
  }
  await shot("extremes");

  // Back down and process an all-zero table, then start over.
  await page.fill("#playersInput", "4");
  await page.press("#playersInput", "Tab");
  await page.click("#sharesBtn");
  await page.click("#firstBtn");
  await page.click("#finalBtn");
  log("all-zero table, final:", await text("#status"));
  await page.click("#restartBtn");
  log("after Start over:", await text("#status"), "| shares enabled:", await page.isEnabled("#sharesBtn"));
  await shot("restart");
};
