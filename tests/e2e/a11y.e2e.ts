import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const path of ["/", "/pricing", "/features", "/how-it-works", "/about", "/contact", "/login", "/signup"]) {
  test("no serious accessibility problems: " + path, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const bad = results.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => v.id + ": " + v.help + " (" + v.nodes.length + " elements)");
    expect(bad).toEqual([]);
  });
}
