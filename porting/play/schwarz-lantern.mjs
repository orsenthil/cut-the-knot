// Schwarz Lantern is a demo: explore the largest lantern, remove triangles,
// press every control.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs schwarz-lantern
export default async ({ page, first, log, shot, text }) => {
  const status = () => text("#status");
  const frame = () => page.evaluate(() => document.getElementById("board").toDataURL());
  const type = async (id, value) => { await page.fill(id, value); await page.press(id, "Enter"); };
  /** The board's box, after bringing it to the middle of the window. */
  const board = async () => {
    await page.$eval("#board", (el) => el.scrollIntoView({ block: "center" }));
    return page.locator("#board").boundingBox();
  };
  await page.waitForTimeout(400);
  await shot("start");
  if (first) {
    const a = await frame();
    await page.waitForTimeout(300);
    log("spins on opening:", a !== (await frame()));
    await page.click("#spinBtn");
    const b = await frame();
    await page.waitForTimeout(300);
    log("still after stop:", b === (await frame()), await status());

    const box = await board();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 30, cy + 10, { steps: 4 });
    await page.waitForTimeout(150);
    await page.mouse.up();
    const c = await frame();
    await page.waitForTimeout(300);
    log("thrown by a drag, keeps spinning:", c !== (await frame()), await text("#spinBtn"));
    await page.mouse.click(cx, cy);
    log("a click stops it:", await text("#spinBtn"));

    await page.mouse.click(cx, cy, { button: "right" });
    log("right click:", await status(), "|", await text("#countLine"));
    await page.mouse.click(cx, cy, { button: "right" });
    log("again:", await status());
    await page.mouse.click(box.x + 4, box.y + 4, { button: "right" });
    log("corner:", await status());

    await page.click("#newBtn"); // the starting view has a triangle in the middle
    await page.click("#spinBtn");
    await page.focus("#board");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    log("keyboard remove:", await status());
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("+");
    log("keyboard zoom:", await status(), "| focus:", await page.evaluate(() => document.activeElement.id));
    await shot("keyboard");

    await page.click("#restoreBtn");
    log("restore:", await status());
    await page.click("#restoreBtn");
    log("restore again:", await status());
    for (let i = 0; i < 12; i++) await page.click("#zoomIn");
    log("zoom limit:", await status());
    for (let i = 0; i < 20; i++) await page.click("#zoomOut");
    log("zoom limit:", await status());

    await page.check("#picking");
    await page.click("#zoomIn");
    await page.click("#zoomIn");
    await page.click("#zoomIn");
    await page.click("#zoomIn");
    const again = await board();
    await page.mouse.click(again.x + again.width / 2, again.y + again.height / 2);
    log("tap removes:", await status());
    await page.uncheck("#picking");

    await page.click('[data-key="n"][data-delta="1"]');
    log("N+:", await status(), "|", await text("#countLine"));
    await page.click('[data-key="m"][data-delta="-1"]');
    log("M-:", await status());
    await type("#inputN", "4");
    log("N=4:", await status(), await page.inputValue("#inputN"));
    await type("#inputM", "51");
    log("M=51:", await status(), await page.inputValue("#inputM"));
    await type("#inputN", "5");
    await page.click('[data-key="n"][data-delta="-1"]');
    log("below 5:", await status());
    await type("#inputM", "1");
    log("N=5 M=1:", await text("#areaLine"));
    await type("#inputM", "25");
    log("N=5 M=25:", await text("#areaLine"));
    await type("#inputM", "50");
    log("N=5 M=50:", await text("#areaLine"));
    await shot("accordion");
  }
  await type("#inputN", "50");
  await type("#inputM", "50");
  log("largest:", await text("#areaLine"), "|", await text("#leanLine"));
  await shot("largest");
  await type("#inputN", "9");
  await type("#inputM", "20");
  await page.check("#generators");
  await page.check("#transparent");
  await board();
  await shot("transparent");
  await page.check("#modeFrame");
  log("frame:", await status(), "generators disabled:", await page.isDisabled("#generators"));
  await board();
  await shot("frame");
  await page.check("#modeSolid");
  await page.uncheck("#transparent");
  const box = await board();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
  await page.mouse.click(box.x + box.width / 2 + 20, box.y + box.height / 2, { button: "right" });
  log("window:", await text("#countLine"));
  await shot("window");
  if (first) {
    await page.click("#newBtn");
    log("reset:", await status(), await page.inputValue("#inputN"), await page.inputValue("#inputM"), await text("#spinBtn"));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.click("#newBtn");
    log("reduced motion after reset:", await text("#spinBtn"));
  }
};
