// Rotation is a demo: add shapes, use every control, drag and use the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs rotation
export default async ({ page, first, log, shot, text }) => {
  const status = () => text("#status");
  // keep what is pressed clear of the sticky header
  const middle = (sel) => page.locator(sel).first().evaluate((e) => e.scrollIntoView({ block: "center" }));
  log("opening:", await status());
  await page.click("#addBtn");
  await page.selectOption("#nSel", "2");
  await page.locator(".dial").nth(0).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("PageUp"); // 30 -> 90
  await page.locator(".dial").nth(1).focus();
  await page.keyboard.press("Home");
  for (let i = 0; i < 6; i++) await page.keyboard.press("PageDown"); // -90
  log("90 and -90:", await status());
  await page.check("#linesBox");
  await middle("#board");
  await shot("slide");
  if (first) {
    const focused = () => page.evaluate(() => document.activeElement.getAttribute("aria-label"));
    await page.locator("#board .centre").first().focus();
    await page.keyboard.press("Shift+ArrowLeft");
    await page.keyboard.press("ArrowDown");
    log("focus after two keys:", await focused());
    await page.locator("#board polygon.original").focus();
    await page.keyboard.press("Shift+ArrowLeft");
    await page.keyboard.press("Shift+ArrowUp");
    log("focus after sliding:", await focused());

    // pointer: a whole shape by its middle, then one corner, then a dial
    const at = (sel) => page.evaluate((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, sel);
    const corners = () => page.evaluate(() => document.querySelector("#board polygon.original").getAttribute("points"));
    for (const [name, sel] of [["shape", "#board polygon.original"], ["corner", "#board .corner"]]) {
      await middle("#board");
      const p = await at(sel);
      const was = await corners();
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
      await page.mouse.move(p.x + 25, p.y - 25, { steps: 5 });
      await page.mouse.up();
      const now = await corners();
      const changed = now.split(" ").filter((q, i) => q !== was.split(" ")[i]).length;
      log(`dragged ${name}: ${changed} corners moved;`, await status());
    }
    await middle(".dial svg");
    const box = await page.locator(".dial svg").first().boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.9);
    log("dial 1 pressed at the bottom:", await text(".dial span"));
    await page.mouse.click(box.x + box.width * 0.1, box.y + box.height / 2);
    log("dial 1 pressed on the left:", await text(".dial span"));

    await page.uncheck("#dragsBox");
    log("corners shown:", String(await page.locator("#board .corner:visible").count()));
    await page.check("#dragsBox");
    await page.click("#removeBtn");
    log("after remove, Remove disabled:", String(await page.isDisabled("#removeBtn")), await status());
    for (const v of ["20", "1", "20"]) await page.selectOption("#nSel", v);
    log("dials:", String(await page.locator(".dial").count()), "centres:", String(await page.locator("#board .centre").count()));
    await page.click("#newBtn");
    log("after reset:", String(await page.locator(".dial").count()), "dial,", String(await page.locator("#board polygon").count()), "polygons");
  } else {
    await page.click("#newBtn");
  }
  await page.selectOption("#sidesSel", "20");
  await page.click("#addBtn");
  await page.selectOption("#sidesSel", "3");
  await page.click("#addBtn");
  await page.selectOption("#nSel", "20");
  await page.check("#linesBox");
  log("largest:", await status());
  await middle("#board");
  await shot("largest");
  await page.locator("#dials").evaluate((e) => e.scrollIntoView({ block: "end" }));
  await shot("dials");
  const size = await page.evaluate(() => {
    const r = document.querySelector(".dial").getBoundingClientRect();
    return Math.round(r.width) + " x " + Math.round(r.height);
  });
  log("a dial is", size);
};
