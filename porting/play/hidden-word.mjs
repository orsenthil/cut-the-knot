// Hidden Word: open a blank, pick a wrong answer (underlined), pick the right
// one, answer the other four, read the congratulations dialog, close it, line
// the answer up three ways, start over, and play one blank by keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs hidden-word
export default async ({ page, first, log, shot, text }) => {
  const problem = (n) => `#problems .problem:nth-child(${n})`;
  const blank = (n) => page.locator(`${problem(n)} .blank`);
  const answerOf = (n) => page.textContent(`${problem(n)} .answer`);
  const xOf = (n) => page.getAttribute(`${problem(n)} .answer`, "x");
  // A horizontal SVG line has an empty box, so ask the style, not isVisible.
  const underlined = (n) =>
    page.evaluate((sel) => document.querySelector(sel).style.display !== "none", `${problem(n)} .underline`);
  const open = async (n) => {
    await blank(n).click();
    return page.locator(`${problem(n)} .menu button`).allTextContents();
  };
  const pick = (n, word) => page.click(`${problem(n)} .menu button[data-word="${word}"]`);

  log("initial:", await text("#status"));
  await shot("start");
  if (!first) return; // the dark run only needs the opening picture

  // Problem 1: a wrong answer is written and underlined, then the right one.
  log("menu 1:", (await open(1)).join(","));
  await pick(1, "4");
  log("wrong pick:", JSON.stringify(await answerOf(1)), "underlined:", await underlined(1),
    "|", await text("#status"));
  await shot("wrong");
  await open(1);
  await pick(1, "5");
  log("right pick:", JSON.stringify(await answerOf(1)), "underlined:", await underlined(1),
    "|", await text("#status"));

  // The other four, each opened and answered correctly.
  for (const [n, word] of [[2, "9"], [3, "10"], [4, "8"], [5, "7"]]) {
    await open(n);
    await pick(n, word);
    log(`problem ${n}:`, await text("#status"), "| dialog hidden:", await page.locator("#dialog").isHidden());
  }
  log("dialog title:", JSON.stringify(await text("#dialogTitle")));
  log("dialog text:", JSON.stringify(await text("#dialogText")));
  log("dialog phrase:", JSON.stringify(await text("#dialogPhrase")));
  await shot("dialog");

  // Close it: the tally stays and the status keeps its win.
  await page.click("#closeBtn");
  log("closed:", await page.locator("#dialog").isHidden(), "|", await text("#status"),
    "| status class:", await page.getAttribute("#status", "class"));

  // The alignment option, both directions (problem 5 shows "7").
  log("center x:", await xOf(5));
  await page.check('input[name="adjust"][value="2"]');
  log("right x:", await xOf(5));
  await shot("right-aligned");
  await page.check('input[name="adjust"][value="0"]');
  log("left x:", await xOf(5));
  await page.check('input[name="adjust"][value="1"]');

  // Start over: nothing answered, the dialog gone, the menu gone.
  await page.click("#resetBtn");
  log("start over:", await text("#status"), "| answer 1:", JSON.stringify(await answerOf(1)),
    "| menus open:", await page.locator("#problems .menu:not([hidden])").count());
  await shot("over");

  // Keyboard alone: open a blank, Escape closes it, open again and pick.
  await blank(1).focus();
  await page.keyboard.press("Enter");
  log("keyboard open, focus:", await page.evaluate(() => document.activeElement?.textContent),
    "| menu open:", await page.locator(`${problem(1)} .menu`).isVisible());
  await page.keyboard.press("Escape");
  log("after Escape, focus:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
    "| menu open:", await page.locator(`${problem(1)} .menu`).isVisible());
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab"); // from 5 to 4
  await page.keyboard.press("Enter");
  log("keyboard wrong pick:", JSON.stringify(await answerOf(1)), "underlined:", await underlined(1));
  await page.keyboard.press("Enter"); // the blank has focus again
  await page.keyboard.press("Enter"); // pick the first answer, 5
  log("keyboard right pick:", JSON.stringify(await answerOf(1)), "|", await text("#status"),
    "| focus:", await page.evaluate(() => document.activeElement?.className));
  await shot("keyboard");
};
