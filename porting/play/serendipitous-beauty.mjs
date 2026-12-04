// Serendipitous Beauty: an illustration, so there is no win or loss. Look at
// the opening picture, the solid styles, the keyboard and the pointer, the
// flat setting and the largest options.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs serendipitous-beauty
export default async ({ page, first, log, shot, text }) => {
  const set = async (selector, value) => {
    await page.locator(selector).fill(String(value));
    await page.locator(selector).press("Tab");
  };
  const focus = () => page.evaluate(() => document.activeElement.id);
  const saved = () => page.evaluate(() => document.getElementById("spinBtn").textContent);

  await page.waitForTimeout(1500);
  await shot("opening");

  await set("#complexityInput", 3);
  await page.click("#solidRadio");
  await page.click("#generatorsBox");
  await page.focus("#board");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(1200);
  await page.keyboard.press("Space");
  log("solid, after two keyboard pushes and Space:", await text("#status"), "| focus:", await focus());
  await page.click("#biggerBtn");
  await page.evaluate(() => document.getElementById("board").scrollIntoView({ block: "center" }));
  await shot("solid");
  if (!first) {
    await page.click("#transparentBox");
    await page.evaluate(() => document.getElementById("board").scrollIntoView({ block: "center" }));
    await shot("transparent");
    return;
  }

  await page.click("#transparentBox");
  await page.locator("#board").scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById("board").scrollIntoView({ block: "center" }));
  const box = await page.locator("#board").boundingBox();
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 90, { steps: 5 });
  await page.mouse.up();
  log("after a drag:", await text("#status"), "| button:", await saved());
  await page.mouse.click(box.x + 100, box.y + 100);
  log("after a click:", await text("#status"), "| button:", await saved());
  await page.click("#spinBtn");
  log("Spin:", await text("#status"));
  await page.click("#spinBtn");
  await page.keyboard.down("Alt");
  await page.mouse.move(box.x + 100, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 100, box.y + 300, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up("Alt");
  log("Alt-drag down, Smaller disabled:", await page.locator("#smallerBtn").isDisabled());
  for (let i = 0; i < 25; i++) if (!(await page.locator("#biggerBtn").isDisabled())) await page.click("#biggerBtn");
  log("Bigger to the limit:", await page.locator("#biggerBtn").isDisabled());

  await page.click("#frameRadio");
  log("frame again, boxes disabled:", await page.locator("#generatorsBox").isDisabled(),
    "ticks kept:", await page.locator("#generatorsBox").isChecked());

  await set("#complexityInput", 11);
  await set("#gridInput", 3);
  log("out of range refused:", await page.inputValue("#complexityInput"), await page.inputValue("#gridInput"));
  await set("#complexityInput", 0);
  log("complexity 0:", await text("#status"));
  await page.focus("#board");
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(900);
  await page.keyboard.press("Space");
  log("complexity 0, pushed:", await text("#status"));
  await shot("flat");
  await set("#complexityInput", 10);
  await set("#gridInput", 5);
  log("10 and 5:", await text("#status"));

  await page.click("#newBtn");
  await set("#complexityInput", 10);
  await set("#gridInput", 200);
  await page.waitForTimeout(300);
  log("largest options:", await text("#status"));
  await shot("largest");

  await page.click("#newBtn");
  log("reset:", await text("#status"));
};
