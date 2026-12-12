// OET: a base-ten run settles on 123, then edit a digit by pointer and by
// keyboard, and change every option in both directions.
export default async ({ page, first, log, shot, text }) => {
  const setNumber = async (sel, value) => {
    await page.fill(sel, String(value));
    await page.dispatchEvent(sel, "change");
  };
  const statusClass = () => page.getAttribute("#status", "class");

  log("on load:", await text("#status"), "| class:", await statusClass());
  await shot("start");

  const before = await text("#digits .digit");
  await page.locator("#digits .digit").first().click({ position: { x: 8, y: 6 } });
  log("first digit", before, "->", await text("#digits .digit"), "by pressing its top half");

  // Drag the first digit up: the applet changes digits by dragging too.
  const draggedFrom = await text("#digits .digit");
  const box = await page.locator("#digits .digit").first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 30, { steps: 6 });
  await page.mouse.up();
  log("first digit", draggedFrom, "->", await text("#digits .digit"), "by dragging up 30px");

  await page.locator("#digits .digit").nth(1).focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  log("second digit after ArrowUp then ArrowDown:", await text("#digits .digit >> nth=1"));

  await setNumber("#baseInput", 2);
  log("base 2:", await text("#status"));
  await shot("binary");
  await setNumber("#baseInput", 36);
  log("base 36:", await text("#status"));
  await setNumber("#baseInput", 10);

  await setNumber("#lengthInput", 1);
  log("1 digit:", await text("#status"));
  await setNumber("#lengthInput", 40);
  log("40 digits:", await text("#status"));
  await shot("forty");
  await setNumber("#lengthInput", 10);

  await page.check("#autoInput");
  log("autonomous digits on:", await text("#status"));
  await page.uncheck("#autoInput");
  log("autonomous digits off:", await text("#status"));

  await page.click("#newBtn");
  log("after New number:", await text("#status"), "| class:", await statusClass());
  await shot("new");

  if (!first) return;
  // A 40-digit row at phone width is the widest the page gets; then the
  // smallest, to be sure the controls still work in the other direction.
  await setNumber("#lengthInput", 40);
  await shot("forty-light");
  await setNumber("#lengthInput", 1);
  await shot("one-light");
};
