// Square in a Circle in a Square: turn to the Meno position, drag, use the
// keyboard alone, set the slider to both ends and press every button.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs square-circle-square
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  const angle = () => page.inputValue("#angleRange");
  const picture = () => page.evaluate(() => ({
    circle: document.querySelector("#board .circle").style.opacity,
    midlines: [...document.querySelectorAll("#board .midline")].map((e) => e.style.display || "shown").join(),
    cls: document.getElementById("status").className,
  }));
  const report = async (what) => log(what, await angle(), JSON.stringify(await picture()), await text("#status"));
  await report("start:");
  await shot("start");

  await page.click("#fullBtn");
  await report("45:");
  await shot("full");
  if (!first) return;

  await page.click("#minusBtn");
  await report("-1:");
  await shot("almost");
  await page.click("#plusBtn");
  await page.click("#plusBtn");
  await report("+1 twice (stays at 45):");
  await page.click("#newBtn");
  await report("reset:");
  await page.click("#minusBtn");
  await report("-1 at 0:");

  const setRange = (v) => page.evaluate((value) => {
    const r = document.getElementById("angleRange");
    r.value = value;
    r.dispatchEvent(new Event("input", { bubbles: true }));
  }, v);
  await setRange("45");
  await report("slider max:");
  await setRange("0");
  await report("slider min:");
  await setRange("20");
  await report("slider 20:");
  await shot("twenty");

  await page.click("#newBtn");
  const handle = page.locator("#board .geom-handle");
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  await report("keys right, shift-up:");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await report("keys left, down:");
  await page.keyboard.press("End");
  await report("End:");
  await page.keyboard.press("Home");
  await report("Home:");
  log("focus stays:", await page.evaluate(() => document.activeElement?.getAttribute("class")));

  // Drag the dot to the bottom, then round to the far side.
  await handle.scrollIntoViewIfNeeded();
  const box = await page.locator("#board").boundingBox();
  const at = (x, y) => [box.x + ((x - 60) / 380) * box.width, box.y + ((y - 60) / 380) * box.height];
  const h = await handle.boundingBox();
  log("handle size px:", Math.round(h.width), "board px:", Math.round(box.width));
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(...at(300, 410), { steps: 5 });
  await report("drag part way:");
  await page.mouse.move(...at(150, 400), { steps: 5 });
  await report("drag past 45:");
  await page.mouse.move(...at(420, 150), { steps: 5 });
  await report("drag back past 0:");
  await page.mouse.up();
};
