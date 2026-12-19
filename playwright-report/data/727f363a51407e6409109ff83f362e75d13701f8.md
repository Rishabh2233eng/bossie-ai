# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: public.e2e.ts >> public page loads cleanly: /signup
- Location: tests\e2e\public.e2e.ts:6:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator:  locator('h1, h2').first()
Expected: visible
Received: hidden
Timeout:  5000ms

Call log:
  - Expect "toBeVisible" locator('h1, h2').first() with timeout 5000ms
  - waiting for locator('h1, h2').first()
    13 × locator resolved to <h2 class="text-4xl font-bold leading-tight tracking-tight">Your Business Idea Deserves More Than Just a Plan.</h2>
       - unexpected value "hidden"

```

```yaml
- link "Skip to content":
  - /url: "#main"
- main:
  - link "Bossie AI":
    - /url: /
  - heading "Create your account" [level=1]
  - text: Full name
  - textbox "Full name" [required]
  - text: Email
  - textbox "Email" [required]
  - text: Password
  - textbox "Password" [required]
  - paragraph: At least 8 characters, with a letter and a number.
  - checkbox "I agree to the Terms and Privacy Policy." [required]
  - text: I agree to the
  - link "Terms":
    - /url: /terms
  - text: and
  - link "Privacy Policy":
    - /url: /privacy
  - text: .
  - button "Create account"
  - paragraph:
    - text: Already have an account?
    - link "Log in":
      - /url: /login
- alert
```

# Test source

```ts
  1  | import { test, expect } from "@playwright/test";
  2  | 
  3  | const pages = ["/", "/how-it-works", "/features", "/pricing", "/about", "/contact", "/privacy", "/terms", "/login", "/signup", "/forgot-password"];
  4  | 
  5  | for (const path of pages) {
  6  |   test("public page loads cleanly: " + path, async ({ page }) => {
  7  |     const res = await page.goto(path);
  8  |     expect(res?.status()).toBe(200);
> 9  |     await expect(page.locator("h1, h2").first()).toBeVisible();
     |                                                  ^ Error: expect(locator).toBeVisible() failed
  10 |     const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  11 |     expect(overflow, path + " scrolls sideways").toBeLessThanOrEqual(1);
  12 |   });
  13 | }
  14 | 
  15 | test("404 page is friendly", async ({ page }) => {
  16 |   const res = await page.goto("/this-page-does-not-exist");
  17 |   expect(res?.status()).toBe(404);
  18 |   await expect(page.getByText("Page not found")).toBeVisible();
  19 | });
  20 | 
  21 | test("keyboard users get a skip link", async ({ page, isMobile }) => {
  22 |   test.skip(isMobile, "Keyboard test is for desktop");
  23 |   await page.goto("/");
  24 |   await page.keyboard.press("Tab");
  25 |   await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  26 | });
  27 | 
  28 | test("phone menu opens and closes", async ({ page, isMobile }) => {
  29 |   test.skip(!isMobile, "Phone-only test");
  30 |   await page.goto("/");
  31 |   await page.getByRole("button", { name: "Open menu" }).click();
  32 |   await expect(page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Pricing" })).toBeVisible();
  33 |   await page.getByRole("button", { name: "Close menu" }).click();
  34 |   await expect(page.getByRole("navigation", { name: "Mobile" })).toHaveCount(0);
  35 | });
  36 | 
```