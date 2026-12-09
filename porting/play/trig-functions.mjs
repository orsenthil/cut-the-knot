// Trig Functions: an illustration, so the "win" is every line drawn and the
// "loss" is the empty picture after Reset. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs trig-functions
const NAMES = ["sin", "cos", "tan", "cot", "sec", "csc", "versin"];

async function setAngle(page, degrees) {
  await page.fill("#angleInput", String(degrees));
  await page.dispatchEvent("#angleInput", "change");
}

export default async ({ page, first, log, shot, text }) => {
  /* Draw all seven functions at the largest setting: every checkbox on. */
  for (const name of NAMES) await page.click(`#show-${name}`);
  await setAngle(page, 45);
  log("all seven lines:", await text("#status"));
  log("status class:", await page.getAttribute("#status", "class"));
  await shot("all-lines");

  if (!first) return; // the dark run only needs the picture above

  /* Keyboard alone: two arrow moves on the board, then a bigger shifted one.
     No node is rebuilt, so focus must still be on the point afterwards. */
  await page.focus("#board .geom-handle");
  const before = await page.inputValue("#angleInput");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const after = await page.inputValue("#angleInput");
  const focus = await page.evaluate(() => document.activeElement.getAttribute("class"));
  log("keyboard angle:", `${before} -> ${after}; focus = ${focus}`);
  if (!/geom-handle/.test(focus || "")) throw new Error("focus left the board after keyboard moves");

  /* Every button and both directions; the animation must stop when asked. */
  await page.click("#runBtn");
  await page.waitForTimeout(220);
  const running = await text("#status");
  await page.click("#runBtn");
  log("running:", running);
  log("stopped:", await text("#status"));
  await setAngle(page, 359);
  await page.click("#minusBox");
  await shot("largest-values");
  log("359 degrees, minus:", await text("#status"));
  await page.click("#plusBox");
  await page.click("#runBtn");
  await page.waitForTimeout(120);
  await page.click("#runBtn");
  await setAngle(page, 90);
  log("90 degrees (tan and sec undefined):", await text("#status"));
  await shot("quarter-turn");

  /* The empty picture: press Reset and switch every option off and on again. */
  await page.click("#newBtn");
  for (const name of NAMES) await page.click(`#show-${name}`);
  log("after reset:", await text("#status"));
  await shot("empty");
  for (const name of NAMES) await page.click(`#show-${name}`);
  await page.click("#minusBox");
  await setAngle(page, 300);
  log("finished:", await text("#status"));
  await shot("finished");
};
