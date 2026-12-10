// Dots and Fractions: a demo with nothing to win or lose, so the two runs
// explore its two shapes instead. The first (light) run pushes every option
// to both ends of its range, tries an entry that is refused, drives the
// steppers from the keyboard alone with the focus staying put, unticks Link
// for the mixed 6, 10, 15 picture, and presses Reset; the dark run only
// needs the screenshots.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs dots-and-fractions
export default async ({ page, first, log, shot, text }) => {
  const setInput = async (selector, value) => {
    await page.locator(selector).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
  };
  const values = async () => [
    await page.locator("#redInput").inputValue(),
    await page.locator("#blueInput").inputValue(),
    await page.locator("#yellowInput").inputValue(),
    await page.locator("#linkChk").isChecked(),
  ];
  const isDone = () => page.evaluate(() => document.getElementById("status").classList.contains("done"));
  const focusId = () => page.evaluate(() => document.activeElement && document.activeElement.id);

  log("initial:", await text("#status"), "| red,blue,yellow,linked =", (await values()).join(","));
  await shot("initial-collapsed");

  // Every option at its largest value: untick Link first so yellow can move.
  await page.click("#linkChk");
  await setInput("#redInput", 60);
  await setInput("#blueInput", 60);
  await setInput("#yellowInput", 60);
  log("all options at maximum:", await text("#status"), "| values =", (await values()).join(","));
  await shot("max-options");

  // Below the permitted range: the entry is refused and the old value restored.
  await setInput("#redInput", 1);
  log("entry of 1 refused:", await text("#status"), "| red =", await page.locator("#redInput").inputValue());
  // Above the range: clamped to the top of the control range.
  await setInput("#redInput", 999);
  log("entry of 999 clamped:", await text("#status"), "| red =", await page.locator("#redInput").inputValue());

  // Every option at its smallest: one interior dot each, all at 1/2.
  await setInput("#redInput", 2);
  await setInput("#blueInput", 2);
  await setInput("#yellowInput", 2);
  const lessDisabled = await page.evaluate(() =>
    ["redLess", "blueLess", "yellowLess"].map((id) => document.getElementById(id).disabled).join(","));
  log("all options at minimum:", await text("#status"), "| less buttons disabled =", lessDisabled);
  await shot("min-options");

  // Reset restores the untouched picture.
  await page.click("#newBtn");
  log("after Reset:", await text("#status"), "| done =", await isDone(), "| values =", (await values()).join(","));

  // Linked and separated: red 4, blue 6, yellow 10 all meet at 1/2.
  await setInput("#redInput", 4);
  await setInput("#blueInput", 6);
  log("linked 4 and 6:", await text("#status"), "| readout:", await text("#readout"));
  await shot("linked-meeting");

  // Unlinked and mixed: 6, 10, 15 — every pair meets, no triple meeting.
  await page.click("#linkChk");
  await setInput("#redInput", 6);
  await setInput("#blueInput", 10);
  await setInput("#yellowInput", 15);
  log("unlinked 6, 10, 15:", await text("#status"), "| readout:", await text("#readout"));
  await shot("mixed-6-10-15");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard alone: focus a stepper, press Enter twice, focus must stay put.
  await page.focus("#redMore");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  log("after two keyboard steps:", await text("#status"),
    "| red =", await page.locator("#redInput").inputValue(), "| focus =", await focusId());

  // Every button the other way: step red back down with its "<" button.
  await page.focus("#redLess");
  await page.keyboard.press("Enter");
  log("after one step back:", await text("#status"),
    "| red =", await page.locator("#redInput").inputValue(), "| focus =", await focusId());
  await shot("keyboard");

  // Relinking resets yellow to red + blue, whatever it was.
  await page.click("#linkChk");
  log("relinked:", await text("#status"), "| values =", (await values()).join(","));
  await shot("relinked");
};
