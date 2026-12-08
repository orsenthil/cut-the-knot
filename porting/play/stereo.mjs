// Stereo: a picture with nothing to win. Change the shape and the pixel size
// (largest and smallest), switch to square dots, show the hidden shape, press
// New dots, and use the keyboard alone on the controls.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs stereo
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#canvas");
  log("start:", await text("#status"));
  await shot("start");

  await page.selectOption("#shapeSel", "house");
  await page.selectOption("#sizeSel", "7");
  log("house, size 7:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("house");

  await page.check("input[name=dotShape][value=square]");
  await page.check("#mapBox");
  log("hidden shape shown:", await text("#status"));
  await shot("map");
  await page.uncheck("#mapBox");

  await page.selectOption("#sizeSel", "1");
  await page.selectOption("#shapeSel", "USA");
  log("USA, size 1:", await text("#status"));
  await shot("usa");

  // keyboard alone: focus the shape box, step down, then press New dots
  await page.focus("#shapeSel");
  await page.keyboard.press("ArrowUp");
  await page.focus("#newBtn");
  await page.keyboard.press("Enter");
  const focus = await page.evaluate(() => document.activeElement && document.activeElement.id);
  log("after keys:", await text("#status"), "| focus:", focus);

  if (!first) return;
  await page.selectOption("#shapeSel", "28");
  await page.selectOption("#sizeSel", "7");
  await page.click("#newBtn");
  log("28, size 7, new dots:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("end");
};
