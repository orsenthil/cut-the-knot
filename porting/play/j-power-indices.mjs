// Power Index Calculator: every mode and option both ways, an error, a
// keyboard weight change, a keyboard Compute, add and remove.
// Run with: NODE_PATH=... node porting/play.mjs j-power-indices
export default async ({ page, first, log, shot, text }) => {
  const row = async (i) => (await page.locator("#table tbody tr").nth(i).innerText()).replace(/\s+/g, " ");

  log("start:", await text("#note"));

  // The applet's quota warning: a quota below 1 does not compute.
  await page.fill("#quotaIn", "0");
  await page.dispatchEvent("#quotaIn", "change");
  await page.click("#computeBtn");
  log("quota 0:", await text("#status"));
  await shot("quota error");

  // Banzhaf on the Electoral College, then the same table as Shapley-Shubik.
  await page.selectOption("#setSel", "Electoral College (1990)");
  await page.click("#computeBtn");
  log("EC Banzhaf:", await text("#status"));
  log("  California:", await row(0));
  await shot("banzhaf");
  await page.click("#modeSS");
  await page.click("#computeBtn");
  log("EC Shapley-Shubik:", await text("#status"), "| totals:", await text("#totalCount"));
  log("  California:", await row(0));
  await shot("shapley");

  // The Security Council, where the two indices disagree the most.
  await page.selectOption("#setSel", "Security Council");
  await page.click("#computeBtn");
  log("SC Shapley-Shubik:", await row(0), "|", await row(5));
  await page.click("#modeBanzhaf");
  await page.click("#computeBtn");
  log("SC Banzhaf:", await row(0), "|", await row(5));
  await shot("security council");
  if (!first) return;

  // The quota at its extremes: above every vote, then 1.
  await page.selectOption("#setSel", "European Union (2007)");
  await page.fill("#quotaIn", "400");
  await page.dispatchEvent("#quotaIn", "change");
  await page.click("#computeBtn");
  log("EU quota 400:", await text("#note"));
  await page.fill("#quotaIn", "1");
  await page.dispatchEvent("#quotaIn", "change");
  await page.click("#computeBtn");
  log("EU quota 1:", await text("#note"));
  await shot("quota extremes");

  // A weight changed with the arrow keys only; focus must come back to it.
  await page.selectOption("#setSel", "Security Council");
  const weight = page.locator("#table tbody input").first();
  await weight.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  await weight.dispatchEvent("change");
  log("keyboard weight:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "|", await text("#note"));

  // Add Row, then remove that row with its button.
  await page.click("#addBtn");
  log("added:", await page.locator("#table tbody tr").count(), "players");
  await page.locator("#table tbody tr").last().locator(".remove").click();
  log("removed:", await page.locator("#table tbody tr").count(), "players");

  // Custom: a fresh table, then a small hand-made vote of 2 + 1 against a quota of 3.
  await page.selectOption("#setSel", "Custom");
  log("custom:", await text("#note"));
  await page.fill("#quotaIn", "3");
  await page.dispatchEvent("#quotaIn", "change");
  await page.click("#addBtn");
  const weights = page.locator("#table tbody input");
  await weights.nth(0).fill("2");
  await weights.nth(0).dispatchEvent("change");
  await weights.nth(1).fill("1");
  await weights.nth(1).dispatchEvent("change");
  await page.click("#computeBtn");
  log("custom computed:", await text("#status"), "|", await text("#note"));
  log("custom rows:", await row(0), "|", await row(1));
  await shot("custom");

  // Compute with the keyboard alone: Tab until Compute, then Enter.
  await page.locator("#table tbody input").first().focus();
  for (let i = 0; i < 30; i++) {
    const id = await page.evaluate(() => document.activeElement.id);
    if (id === "computeBtn") break;
    await page.keyboard.press("Tab");
  }
  log("tabbed to:", await page.evaluate(() => document.activeElement.id));
  await page.keyboard.press("Enter");
  log("keyboard compute:", await text("#status"));
};
