// Candy Down: the one-way circle settles to all equal; keyboard and mouse
// edits and undo; then the symmetric even circle loops (2,0,2,0 swapping
// with 0,2,0,2); finally the largest and smallest numbers of students.
export default async ({ page, first, log, shot, idle, text }) => {
  const values = () =>
    page.$$eval("#board .candy-value", (els) => els.map((e) => e.textContent).join(" "));
  const clickSide = async (i, side) => {
    const bb = await page.locator("#board .candy-dot").nth(i).boundingBox();
    await page.mouse.click(bb.x + bb.width * (side > 0 ? 0.78 : 0.22), bb.y + bb.height / 2);
  };
  const step = async () => {
    await page.click("#stepBtn");
    await idle();
  };

  for (let i = 0; i < 120 && !/All equal after/.test(await text("#status")); i++) await step();
  log("one-way circle:", await text("#status"), "| holdings:", await values());
  await shot("equal");
  if (!first) return;

  const before = await values();
  await page.locator("#board .candy-dot").first().focus();
  await page.keyboard.press("ArrowRight");
  const focusLabel = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  const afterKey = await values();
  await page.click("#undoBtn");
  const undone = await values();
  log("keyboard edit then undo:", before, "->", afterKey, "->", undone,
    undone === before ? "(restored)" : "(NOT restored)", "| focus:", focusLabel);

  await clickSide(0, -1);
  log("mouse edit, left side of first number:", await values());
  await page.click("#undoBtn");
  log("after undo:", await values());

  await page.click("#resetBtn");
  log("after Reset (random ticked):", await values());

  await page.uncheck("#randomInput");
  log("random unticked resets to:", await values());
  for (const i of [0, 0, 2, 2]) await clickSide(i, 1);
  log("set by hand:", await values());

  await page.check("#symmetricInput");
  await step();
  await step();
  log("symmetric 2,0,2,0 after two steps:", await text("#status"), "| holdings:", await values());
  await shot("loop");

  await page.uncheck("#symmetricInput");
  await page.selectOption("#nInput", "20");
  await step();
  log("20 students:", await text("#stepLine"),
    "| discs:", await page.locator("#board .candy-dot").count(),
    "| holdings:", (await values()).split(" ").slice(0, 6).join(" "), "...");
  await shot("twenty");

  await page.selectOption("#nInput", "3");
  log("3 students: discs:", await page.locator("#board .candy-dot").count(),
    "| holdings:", await values());

  await page.check("#randomInput");
  log("random re-ticked resets to:", await values());
  await step();
  log("after a step:", await text("#stepLine"), "| holdings:", await values());
};
