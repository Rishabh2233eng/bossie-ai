import { test, expect } from "@playwright/test";

for (const path of ["/call/" + "0".repeat(64), "/call/not-a-token"]) {
  test("invalid call links are refused: " + path, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "This call link is not valid" })).toBeVisible();
  });
}
