// Family Statistics: add one family, then batches until done, use the
// keyboard, run the counts up very high, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs family-statistics
export default async ({ page, first, log, shot, text }) => {
  log("initial:", await text("#status"));
  const press = (n) => page.click(`button[data-add="${n}"]`);

  await press(1);
  log("after 1:", await text("#status"), await text("#last"));
  await press(10);
  log("after 10:", await text("#status"));
  await press(1000);
  log("after 1000 (done expected):", await text("#status"),
    await page.getAttribute("#status", "class"));
  await shot("thousand");

  // The largest batch many times over: the widest numbers the page meets.
  for (let i = 0; i < 100; i++) await press(10000);
  log("after a million:", await text("#status"));
  const widths = await page.evaluate(() => {
    const s = document.querySelector(".table-scroll");
    return { page: document.documentElement.scrollWidth, table: s.scrollWidth, box: s.clientWidth };
  });
  log("widths:", JSON.stringify(widths));
  await shot("million");
  if (!first) return;

  await page.click("#resetBtn");
  log("after reset:", await text("#status"), await text("#families"), await text("#last"));
  await shot("reset");

  // Keyboard alone.
  await page.focus('button[data-add="100"]');
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  log("keyboard:", await text("#families"), await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
};
