// Age Problem: start solved, unbalance and rebalance both shared numbers,
// nudge the targets, go below zero by keyboard, then New Target and the
// maximum-number controls in both directions.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs age-problem
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));
  await shot("true");

  // The second number is shared: raising it in the first line breaks both.
  await page.click('[data-nudge="b:1"]');
  log("after + on b in line 1:", await text("#status"));
  await shot("changed");
  if (!first) return;

  await page.click('[data-nudge="b:-1"]');
  log("after - on b in line 1:", await text("#status"));

  // The same numbers in the second line do the same job.
  await page.locator('[data-nudge="a:1"]').nth(1).click();
  log("after + on a in line 2:", await text("#status"));
  await page.locator('[data-nudge="a:-1"]').nth(1).click();
  log("after - on a in line 2:", await text("#status"));

  // The targets belong to one line each.
  await page.click('[data-nudge="c:1"]');
  log("after + on the total:", await text("#status"));
  await page.click('[data-nudge="c:-1"]');
  await page.click('[data-nudge="d:1"]');
  log("after + on the difference:", await text("#status"));
  await page.click('[data-nudge="d:-1"]');
  log("targets restored:", await text("#status"));

  // Clicking a number: right half up, left half down.
  for (const [sel, frac, label] of [["#num-c", 0.85, "c right half"], ["#num-c", 0.15, "c left half"], ["#num-d", 0.85, "d right half"], ["#num-d", 0.15, "d left half"]]) {
    const box = await page.locator(sel).boundingBox();
    await page.mouse.click(box.x + box.width * frac, box.y + box.height / 2);
    log(`after ${label}:`, await text("#status"));
  }

  // Keyboard alone, on the shared number in the second line: seven down
  // takes b below zero, seven up brings it back, and focus stays put.
  await page.focus("#num-b2");
  for (let i = 0; i < 7; i++) await page.keyboard.press("ArrowDown");
  log("after seven ArrowDown on b:", await text("#status"), "| focus:", await page.evaluate(() => document.activeElement.id));
  for (let i = 0; i < 7; i++) await page.keyboard.press("ArrowUp");
  log("after seven ArrowUp on b:", await text("#status"), "| focus:", await page.evaluate(() => document.activeElement.id));

  // New Target picks fresh right-hand numbers and leaves the shared pair.
  await page.click("#newTargetBtn");
  log("after New Target:", await text("#status"), "| a,b:", await page.textContent("#num-a1"), await page.textContent("#num-b1"));
  await shot("newtarget");

  // The maximum number: up, down to its floor of 10, a typed 9 refused,
  // a typed 25 accepted, nonsense refused.
  await page.click("#maxMore");
  await page.click("#maxMore");
  log("maximum after two > presses:", await page.inputValue("#maxNum"));
  for (let i = 0; i < 12; i++) await page.click("#maxLess");
  log("maximum after twelve < presses (floored at 10):", await page.inputValue("#maxNum"),
    "| < disabled:", await page.evaluate(() => document.getElementById("maxLess").disabled));
  await page.fill("#maxNum", "9");
  await page.keyboard.press("Enter");
  await page.click("#maxMore");
  log("maximum after typing 9 then > (9 refused, < had floored at 10):", await page.inputValue("#maxNum"));
  await page.fill("#maxNum", "25");
  await page.keyboard.press("Enter");
  log("maximum after typing 25:", await page.inputValue("#maxNum"));
  await page.fill("#maxNum", "abc");
  await page.keyboard.press("Enter");
  log("maximum after typing abc (refused):", await page.inputValue("#maxNum"));

  // The largest setting used here, then a fresh target at that size.
  await page.fill("#maxNum", "145");
  await page.keyboard.press("Enter");
  await page.click("#newTargetBtn");
  log("after New Target at maximum 145:", await text("#status"));
  await shot("final");
};
