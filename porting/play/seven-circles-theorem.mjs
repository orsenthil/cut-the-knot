// Seven Circles Theorem: nothing to win or lose. Close the ring inside and
// outside C, swap circle 6 both ways, move points by keyboard and by dragging,
// close a gap by hand, reach the degenerate statuses and start again.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs seven-circles-theorem
export default async ({ page, first, log, shot, text }) => {
  const status = () => text("#status");
  const kind = async () => (await page.getAttribute("#status", "class")) || "none";
  const handle = (name) => page.locator("#board .geom-handle").nth({ O: 0, B: 1 }[name] ?? Number(name) + 1);
  const at = async (name) => [Number(await handle(name).getAttribute("cx")), Number(await handle(name).getAttribute("cy"))];
  const dragTo = async (name, x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const box = await page.locator("#board").boundingBox();
    const h = await handle(name).boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + (x * box.width) / 500, box.y + (y * box.height) / 470, { steps: 8 });
    await page.mouse.up();
  };
  const view = async (name) => {
    await page.locator("#stage").evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 70));
    await shot(name);
  };

  log("start:", await status(), "|", await kind());
  await view("start");
  log("handle width in screen pixels:", Math.round((await handle("1").boundingBox()).width));

  if (first) {
    await page.click("#swapBtn");
    log("swap too early:", await status());
  }
  await page.click("#insideBtn");
  log("close inside:", await status(), "|", await kind());
  await view("inside");
  await page.click("#swapBtn");
  log("other circle 6:", await status(), "|", await kind());
  await view("other");
  await page.click("#swapBtn");
  log("and back:", await status());

  if (first) {
    await handle("3").focus();
    const before = await at("3");
    await page.keyboard.press("Shift+ArrowRight");
    await page.keyboard.press("ArrowDown");
    log("keyboard: circle 3 moved", before.map(Math.round), "->", (await at("3")).map(Math.round),
      "focus kept:", await handle("3").evaluate((el) => el === document.activeElement));
    log("after keys:", await status(), "|", await kind());
    await shot("focus");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Shift+ArrowLeft");
    log("keys back:", await status(), "|", await kind());

    // dragging must not jump by the grab offset
    const [x, y] = await at("2");
    await dragTo("2", x + 40, y + 10);
    log("dragged 2 by (40, 10):", (await at("2")).map(Math.round), "from", [x, y].map(Math.round), "|", await status());
    await page.click("#insideBtn");
    log("closed again:", await status());
    await dragTo("B", 130, 235);
    log("C resized:", await status());
    await page.click("#insideBtn");
  }
  await page.click("#outsideBtn");
  log("close outside:", await status(), "|", await kind());
  await view("outside");
  await page.click("#swapBtn");
  log("other circle 6 outside:", await status());
  await view("outside-swap");

  if (first) {
    const o = await at("O");
    await dragTo("4", o[0], o[1]);
    log("4 near O:", await status());
    await dragTo("B", ...(await at("O")));
    log("B near O:", await status());
    await dragTo("1", 600, -40);
    log("1 dragged off the board:", await at("1"));
    await page.click("#outsideBtn");
    log("outside from a mess:", await status());
    await page.click("#insideBtn");
    log("inside from outside:", await status());
  }
  await page.click("#newBtn");
  log("new circles:", await status(), "|", await kind());
};
