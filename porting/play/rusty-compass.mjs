// Rusty Compass: nothing to win or lose. Move both points with the keyboard and
// by dragging, take the slider to both ends, tick every box both ways, reach
// each kind of status (built, too narrow, half, off the drawing, A on B) and
// press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs rusty-compass
export default async ({ page, first, log, shot, text }) => {
  const status = () => text("#status");
  const at = (name) => page.evaluate((n) => {
    const h = document.querySelectorAll("#board .grab")[n];
    return `${h.getAttribute("cx")},${h.getAttribute("cy")}`;
  }, name === "A" ? 0 : 1);
  const slide = (v) => page.$eval("#radius", (el, value) => {
    el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, String(v));
  const dragTo = async (index, p) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const box = await page.locator("#board").boundingBox();
    const h = await page.locator("#board .grab").nth(index).boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + (p.x * box.width) / 500, box.y + (p.y * box.height) / 390, { steps: 6 });
    await page.mouse.up();
  };
  const view = async (name) => {
    await page.locator("#stage").evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 120));
    await shot(name);
  };

  log("start:", await status());
  await view("start");
  const grab = await page.locator("#board .grab").first().boundingBox();
  log("handle width in screen pixels:", Math.round(grab.width));

  for (const id of ["showNames", "showLines", "showMoreLines"]) await page.check(`#${id}`);
  log("all lines:", await status());
  await view("lines");
  if (first) {
    await page.check("#removeCircles");
    log("circles removed, hidden first circles:",
      await page.$$eval("#board .ring", (c) => c.filter((x) => x.style.display === "none").length));
    await page.uncheck("#removeCircles");

    // Two moves by keyboard; focus must stay on the point.
    await page.locator("#board .grab").first().focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowDown");
    log("keyboard: A at", await at("A"), "focus kept:",
      await page.evaluate(() => document.activeElement === document.querySelector("#board .grab")));
    log("after keys:", await status());
    await shot("focus");
    await dragTo(1, { x: 360, y: 110 });
    log("after dragging B:", await at("B"), "|", await status());
  }

  await page.click("#resetBtn");
  for (const id of ["showNames", "showLines", "showMoreLines"]) await page.check(`#${id}`);
  await slide(210);
  log("widest:", await status());
  await view("widest");
  await slide(37);
  log("narrowest:", await status());
  await view("narrowest");
  await slide(65);
  log("half:", await status());
  await slide(130);
  log("opening equals AB:", await status());
  await view("equal");
  if (first) {
    await slide(66);
    log("just over half:", await status());
    await slide(150);
    await dragTo(0, { x: 60, y: 330 });
    await dragTo(1, { x: 300, y: 330 });
    log("low on the board:", await status());
    await dragTo(1, { x: 60, y: 330 });
    log("A on B:", await status());
    await view("same");
    for (const id of ["showNames", "showLines", "showMoreLines"]) await page.uncheck(`#${id}`);
  }

  await page.click("#resetBtn");
  log("after Reset:", await status(), "| slider", await page.inputValue("#radius"),
    "| class:", (await page.getAttribute("#status", "class")) || "none");
  await view("reset");
};
