// Unfolding Spirals Illusion: nothing to win. Take every slider to both ends
// and to all-largest, press both buttons, and move a slider by keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs spiral-illusion
export default async ({ page, first, log, shot, text }) => {
  const set = (id, value) => page.locator(`#${id}`).evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  const look = async (name) => {
    await page.locator("#board").evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }));
    await shot(name);
  };

  log("opening:", await text("#status"));
  await look("opening");

  await page.click("#edgesBtn");
  log("traced:", await text("#status"));
  if (first) await look("traced");

  const ranges = [["pieces", 1, 25], ["rings", 2, 25], ["width", 1, 25], ["bands", 1, 9], ["gap", 0, 5]];
  for (const [id, min, max] of ranges) {
    await set(id, min);
    log(`${id} min:`, await text("#status"));
    await set(id, max);
    log(`${id} max:`, await text("#status"));
    await page.click("#resetBtn");
  }

  for (const [id, , max] of ranges) await set(id, max);
  log("all largest:", await text("#status"));
  await look("largest");
  await page.click("#edgesBtn");
  log("all largest, traced:", await text("#status"));

  await page.click("#resetBtn");
  for (const [id, min] of ranges) await set(id, min);
  log("all smallest:", await text("#status"));
  if (first) await look("smallest");

  await page.click("#resetBtn");
  await set("width", 9);
  log("past the middle:", await text("#status"));
  if (first) await look("flipped");

  await page.click("#resetBtn");
  await page.locator("#pieces").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  const focus = await page.evaluate(() => document.activeElement.id);
  if (focus !== "pieces") throw new Error("keyboard focus left the slider");
  log("after two keys:", await text("#status"));
  await page.keyboard.press("Tab");
  await set("width", 3);
  await shot("controls");
  if (!(await page.locator("#status.done").count())) throw new Error("not marked explored");
};
