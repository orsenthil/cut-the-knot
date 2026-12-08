// String FSM: a demo. Explore it (the "done" moment is changing the picture),
// then try every control at both extremes.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs string-fsm
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  log("at the start:", await text("#status"));
  await shot("start");

  // Make the word "10" with the four-way cut, and turn and flip a piece.
  await page.click('input[name="len"][value="2"]');
  await page.click("#word button >> nth=0"); // 0 -> 1
  await page.click("#word button >> nth=1");
  await page.click("#word button >> nth=1");
  await page.click("#word button >> nth=1");
  await page.click("#word button >> nth=1"); // 0,1,2,3,0
  log("word buttons:", JSON.stringify(await page.locator("#word button:visible").allTextContents()));
  await page.click('.piece:nth-child(2) button:has-text("Turn")');
  await page.click('.piece:nth-child(3) button:has-text("Flip")');
  log("after turning and flipping:", await text("#status"));
  await shot("explored");

  if (!first) return; // the dark run only needs the screenshot above

  // Largest options: the cheapest cut with the most iterations, colourful, filled.
  await page.click('input[name="split"][value="2"]');
  log("after the 2-split:", await text("#status"));
  const setIters = (n) => page.evaluate((v) => {
    const el = document.getElementById("itersInput");
    el.value = String(v);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, n);
  await setIters(99);
  log("iterations driven above the 2-split maximum:", await page.inputValue("#itersInput"));
  await page.click('input[name="len"][value="5"]');
  await page.click('input[name="mode"][value="fill"]');
  await page.check("#colorBox");
  await page.check("#randomBox");
  await page.click("#reshuffleBtn");
  log("2-split, 5 symbols, filled, colourful, random:", await text("#status"));
  await shot("largest");

  await page.click('input[name="split"][value="4"]');
  await setIters(99);
  log("iterations above the 4-split maximum:", await page.inputValue("#itersInput"));
  await setIters(-5);
  log("iterations below 0:", await page.inputValue("#itersInput"));
  await setIters(8);
  await page.click('input[name="len"][value="1"]');
  await page.click('input[name="mode"][value="draw"]');
  await page.uncheck("#colorBox");
  await page.uncheck("#randomBox");
  await page.check("#longestBox");
  log("4-split, 8 iterations, longest only:", await text("#status"));
  await shot("gasket-longest");
  await page.uncheck("#longestBox");

  // Keyboard: the corner stays focused while the picture follows.
  const handle = page.locator("#board .geom-handle").first();
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("focus after two arrow keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));

  // Every button, in the order a player would press it: none is switched off.
  const disabled = await page.locator("#minusBtn, #plusBtn, #newBtn, .piece button")
    .evaluateAll((els) => els.map((e) => e.disabled));
  log("buttons disabled:", JSON.stringify(disabled));
  await page.click("#minusBtn");
  log("after minus:", await page.inputValue("#itersInput"));
  await page.click("#plusBtn");
  log("after plus:", await page.inputValue("#itersInput"));

  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
