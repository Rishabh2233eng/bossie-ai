# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: a11y.e2e.ts >> no serious accessibility problems: /signup
- Location: tests\e2e\a11y.e2e.ts:5:3

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 3

- Array []
+ Array [
+   "link-in-text-block: Links must be distinguishable without relying on color (1 elements)",
+ ]
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - link "Skip to content" [ref=e2] [cursor=pointer]:
    - /url: "#main"
  - generic [ref=e3]:
    - complementary [ref=e4]:
      - link "Bossie AI" [ref=e5] [cursor=pointer]:
        - /url: /
        - generic [aria-hidden] [ref=e6]: B
      - generic [ref=e8]:
        - heading "Your Business Idea Deserves More Than Just a Plan." [level=2] [ref=e9]
        - list [ref=e10]:
          - listitem [ref=e11]: An adaptive AI interview that asks one question at a time
          - listitem [ref=e14]: Plans and projections in rupees, labelled as estimates
          - listitem [ref=e17]: Funding listings checked against official sources
      - paragraph [ref=e20]: © 2026 Bossie AI
    - main [ref=e21]:
      - generic [ref=e22]:
        - heading "Create your account" [level=1] [ref=e23]
        - generic [ref=e24]:
          - generic [ref=e25]:
            - generic [ref=e26]: Full name
            - textbox "Full name" [required] [ref=e27]
          - generic [ref=e28]:
            - generic [ref=e29]: Email
            - textbox "Email" [required] [ref=e30]
          - generic [ref=e31]:
            - generic [ref=e32]: Password
            - textbox "Password" [required] [ref=e33]
            - paragraph [ref=e34]: At least 8 characters, with a letter and a number.
          - generic [ref=e35]:
            - checkbox "I agree to the Terms and Privacy Policy." [required] [ref=e36]
            - generic [ref=e37]:
              - text: I agree to the
              - link "Terms" [ref=e38] [cursor=pointer]:
                - /url: /terms
              - text: and
              - link "Privacy Policy" [ref=e39] [cursor=pointer]:
                - /url: /privacy
              - text: .
          - button "Create account" [ref=e40]
        - paragraph [ref=e41]:
          - text: Already have an account?
          - link "Log in" [ref=e42] [cursor=pointer]:
            - /url: /login
  - button "Open Next.js Dev Tools" [ref=e48] [cursor=pointer]
  - alert [ref=e52]
```

# Test source

```ts
  1  | import { test, expect } from "@playwright/test";
  2  | import AxeBuilder from "@axe-core/playwright";
  3  | 
  4  | for (const path of ["/", "/pricing", "/features", "/how-it-works", "/about", "/contact", "/login", "/signup"]) {
  5  |   test("no serious accessibility problems: " + path, async ({ page }) => {
  6  |     await page.goto(path);
  7  |     const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  8  |     const bad = results.violations
  9  |       .filter((v) => v.impact === "serious" || v.impact === "critical")
  10 |       .map((v) => v.id + ": " + v.help + " (" + v.nodes.length + " elements)");
> 11 |     expect(bad).toEqual([]);
     |                 ^ Error: expect(received).toEqual(expected) // deep equality
  12 |   });
  13 | }
  14 | 
```