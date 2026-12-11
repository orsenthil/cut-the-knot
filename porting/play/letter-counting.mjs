// Letter Counting: press every button, change both numbers every way, run the
// cycle, use the keyboard, and reach both ends of the 0..999 range.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs letter-counting
export default async ({ page, first, log, shot, text }) => {
  log("sentence:", await text("#sentence"));
  log("truth:", await text("#truth"), "|", await text("#status"));
  await shot("start");

  // Iterate: one step at a time, into the two-step cycle.
  for (let i = 0; i < 4; i++) await page.click("#iterateBtn");
  log("after 4 Iterate:", await text("#sentence"));
  log("truth:", await text("#truth"));
  log("orbit:", await text("#orbit"));
  await shot("cycle");

  // Auto runs by itself; wait for two ticks, then stop it.
  await page.click("#autoBtn");
  log("auto button now says:", await text("#autoBtn"));
  await page.waitForTimeout(2300);
  await page.click("#autoBtn");
  log("after Auto/Stop:", await text("#sentence"), "| orbit entries:",
    await page.locator("#orbit li").count());
  await shot("auto");

  // The mouse: both halves of the first number (the sentence reflows, so
  // measure the button again before each click).
  let box = await page.locator('.num[data-index="0"]').boundingBox();
  const before = await text('.num[data-index="0"]');
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height / 2);
  const afterLeft = await text('.num[data-index="0"]');
  box = await page.locator('.num[data-index="0"]').boundingBox();
  await page.mouse.click(box.x + box.width * 0.8, box.y + box.height / 2);
  const afterRight = await text('.num[data-index="0"]');
  log("number 0:", before, "-> left half:", afterLeft, "-> right half:", afterRight);

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard: arrows on the second number, down to 0 and round both ends.
  await page.focus('.num[data-index="1"]');
  const value = Number((await text('.num[data-index="1"]')).replace(/\D/g, ""));
  for (let i = 0; i < value; i++) await page.keyboard.press("ArrowLeft");
  log("arrowed down to:", await text('.num[data-index="1"]'));
  await page.keyboard.press("ArrowLeft");
  log("one below 0 wraps:", await text('.num[data-index="1"]'));
  await page.keyboard.press("ArrowRight");
  log("and back:", await text('.num[data-index="1"]'));
  log("focus stayed on:", await page.evaluate(() => document.activeElement?.textContent));

  // Clear empties the orbit.
  await page.click("#clearBtn");
  log("after Clear:", await page.locator("#orbit li").count(), "|", await text("#orbitEmpty"));

  await shot("end");
};
