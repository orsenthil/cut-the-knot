// Constructible: a picture, not a game. Show the opening n = 5, the largest
// n at the finest accuracy, the label cut-off at n = 32, keyboard-only use
// of the n field, both stepper bounds, and the reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs constructible
export default async ({ page, first, log, shot, idle, text }) => {
  log("opening (n=5):", await text("#status"));
  await shot("opening");

  // The largest n: labels switch themselves off in the picture.
  await page.fill("#nInput", "124");
  await page.fill("#accInput", "5");
  await idle();
  log("n=124, accuracy 5:", await text("#status"));
  log("n stepper off at max:", await page.evaluate(() => document.getElementById("nMore").disabled));
  log("accuracy stepper off at max:", await page.evaluate(() => document.getElementById("accMore").disabled));
  await shot("max-n");

  // Just under the label cut-off, with labels back on and accuracy at 5.
  await page.fill("#nInput", "31");
  await page.uncheck("#labelsBox");
  await page.check("#labelsBox");
  await idle();
  log("n=31, labels on:", await text("#status"));
  await shot("labels-31");

  if (!first) return;

  // Keyboard alone: focus the n field and step it both ways with arrows,
  // then confirm focus is still on the field after the redraw.
  await page.focus("#nInput");
  const before = await page.inputValue("#nInput");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await idle();
  log("keyboard n:", before, "->", await page.inputValue("#nInput"));
  log("focus stays on n field:", await page.evaluate(() => document.activeElement.id));
  log("after keyboard steps:", await text("#status"));

  // Typed entry past the top reverts; the lower stepper likewise stops at 2.
  await page.fill("#nInput", "999");
  await page.keyboard.press("Enter");
  await idle();
  log("typed 999 reverts to:", await page.inputValue("#nInput"));
  await page.fill("#nInput", "2");
  await idle();
  log("n stepper off at min:", await page.evaluate(() => document.getElementById("nLess").disabled));
  log("n=2:", await text("#status"));
  await shot("min-n");

  // The accuracy stepper at its lower end, then reset the whole picture.
  await page.fill("#accInput", "0");
  await idle();
  log("accuracy stepper off at min:", await page.evaluate(() => document.getElementById("accLess").disabled));
  log("accuracy 0 labels:", await text("#status"));

  // Every stepper button, both ways.
  await page.click("#accMore");
  await page.click("#nMore");
  await idle();
  log("steppers up:", await page.inputValue("#nInput"), await page.inputValue("#accInput"));
  await page.click("#nLess");
  await page.click("#accLess");
  await idle();
  log("steppers down:", await page.inputValue("#nInput"), await page.inputValue("#accInput"), await text("#status"));

  await page.click("#resetBtn");
  await idle();
  log("after reset:", await page.inputValue("#nInput"), await page.inputValue("#accInput"), await text("#status"));
  await shot("reset");
};
