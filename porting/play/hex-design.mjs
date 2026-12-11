// Hex Design is an illustration: there is no win or loss to play to, so the
// scenario explores instead. It picks pairs by mouse and by keyboard, checks
// the rings and the status, then moves every option to both ends of its range
// (side 3 and side 40, wrapping on and off) and starts over.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs hex-design
export default async ({ page, log, shot, text }) => {
  const dots = page.locator("#board .dot");
  const dot = (n, i, j) => dots.nth(i * n + j);
  const status = () => text("#status");
  const marks = () =>
    page.evaluate(() => ({
      pick1: document.querySelectorAll("#board .pick1").length,
      pick2: document.querySelectorAll("#board .pick2").length,
      ring: document.querySelectorAll("#board .derived-a").length,
      dashed: document.querySelectorAll("#board .derived-b").length,
    }));
  const statusClass = () => page.evaluate(() => document.getElementById("status").className);

  log("initial:", await dots.count(), "dots |", await status());
  await dot(10, 0, 0).click();
  log("one pick:", await status());
  await dot(10, 1, 0).click();
  log("two picks:", await status(), "| class:", JSON.stringify(await statusClass()));
  log("legend:", await text("#legend"), "| marks:", JSON.stringify(await marks()));
  await shot("pair");

  await dot(10, 2, 3).click();
  log("third pick replaces the second:", await status());
  await dot(10, 2, 3).click();
  log("same dot again clears it:", await status(), "| marks:", JSON.stringify(await marks()));

  await dot(10, 0, 0).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  log("keyboard pick:", await status(),
    "| focus:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  log("keyboard second pick:", await status());

  await page.fill("#nInput", "3");
  await page.press("#nInput", "Enter");
  log("side 3:", await dots.count(), "dots |", await status());
  await dot(3, 0, 0).click();
  await dot(3, 1, 1).click();
  log("wrap on, (0,0) and (1,1):", await status(), "| marks:", JSON.stringify(await marks()));
  await shot("wrap");
  await page.check('input[name="wrap"][value="nowrap"]');
  log("wrap off:", await status(), "| marks:", JSON.stringify(await marks()));
  await shot("nowrap");
  await page.check('input[name="wrap"][value="wrap"]');

  await page.fill("#nInput", "40");
  await page.press("#nInput", "Enter");
  log("side 40:", await dots.count(), "dots |", await status());
  await dot(40, 39, 39).click();
  await dot(40, 0, 0).click();
  log("corner pair at side 40:", await status());
  await shot("max");

  await page.click("#resetBtn");
  log("after Start over:", await dots.count(), "dots |", await status(), "| marks:", JSON.stringify(await marks()));
  await shot("reset");
};
