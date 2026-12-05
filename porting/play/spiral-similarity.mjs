// Spiral Similarity: a demonstration. Add shapes, set every option to its
// largest value, press every button, and drive it with the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs spiral-similarity
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  await page.click("#addBtn");
  await page.check("#lines");
  log("one shape:", await text("#status"));
  await shot("one");
  if (!first) return;

  const set = async (id, v) => {
    await page.locator(id).fill(String(v));
    await page.locator(id).evaluate((el) => el.dispatchEvent(new Event("change", { bubbles: true })));
  };
  const slide = (id, v) => page.locator(id).evaluate((el, v) => {
    el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, String(v));

  /* two quarter turns, opposite ways: a slide */
  await set("#count", 2);
  await slide("#turn", 90);
  await page.click("#pick button:nth-child(2)");
  await slide("#turn", -90);
  log("90 then -90:", await text("#status"));
  await shot("slide");

  /* every option at its largest */
  await set("#sides", 99);
  log("corners 99 ->", await page.inputValue("#sides"));
  await set("#count", 99);
  log("similarities 99 ->", await page.inputValue("#count"));
  await page.click("#addBtn");
  await page.click("#pick button:nth-child(20)");
  await slide("#turn", 179);
  await slide("#ratio", 3);
  log("largest:", await text("#status"));
  await shot("largest");
  await slide("#ratio", 0);
  log("ratio 0:", await text("#status"));

  /* and below the smallest */
  await set("#sides", 1);
  await set("#count", 0);
  log("below min:", await page.inputValue("#sides"), await page.inputValue("#count"), await text("#status"));

  /* keyboard alone */
  const focus = () => page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  await page.locator("#dial .geom-handle").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowRight");
  log("dial keys:", await text("#status"), "| focus:", await focus());
  await page.locator("#board .centre").first().focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowUp");
  log("centre keys, focus:", await focus());
  await page.locator("#board .shape").first().focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowDown");
  log("shape keys, focus:", await focus());
  await page.locator("#board .vertex").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("corner keys, focus:", await focus());
  await shot("keyboard");

  /* drag a whole shape and a centre with the mouse */
  const drag = async (sel) => {
    const loc = page.locator(sel).first();
    await loc.evaluate((e) => e.scrollIntoView({ block: "center" }));
    const b = await loc.boundingBox();
    const before = await loc.evaluate((e) => e.getAttribute("points") || e.getAttribute("cx") + "," + e.getAttribute("cy"));
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 - 30, b.y + b.height / 2 + 30, { steps: 4 });
    await page.mouse.up();
    const after = await loc.evaluate((e) => e.getAttribute("points") || e.getAttribute("cx") + "," + e.getAttribute("cy"));
    log("drag", sel, before !== after ? "moved" : "DID NOT MOVE");
  };
  await drag("#board .centre");
  await drag("#dial .geom-handle");
  await page.uncheck("#drags");
  await shot("no-drag-points");
  await page.check("#drags");
  await page.click("#removeBtn");
  await page.click("#removeBtn");
  log("removed all:", await text("#status"), "| Remove disabled:", await page.isDisabled("#removeBtn"));
  await set("#sides", 4);
  await page.click("#addBtn");
  await drag("#board .shape");
  for (let i = 0; i < 9; i++) await page.click("#addBtn");
  log("ten shapes, Add disabled:", await page.isDisabled("#addBtn"));
  await page.click("#newBtn");
  log("start over:", await text("#status"));
  await shot("reset");
};
