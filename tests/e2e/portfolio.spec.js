import { test, expect } from "@playwright/test";
const sizes = [
  [360, 800],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
];
const session = { user: { login: "local-browser-fixture", csrf: "test-only" } };
for (const [width, height] of sizes)
  test(
    "public and admin layout " + width + "×" + height,
    async ({ page }, info) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await expect(page.locator("main h1")).toBeVisible();
      if (width <= 1000) {
        await page.getByRole("button", { name: "Toggle navigation" }).click();
        await expect(
          page
            .getByRole("navigation", { name: "Portfolio navigation" })
            .getByRole("link", { name: "Home" }),
        ).toBeVisible();
      }
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
      if ([390, 1440].includes(width))
        await page.screenshot({
          path: info.outputPath("public-" + width + ".png"),
          fullPage: true,
        });
      await page.route("**/api/auth/session", (route) =>
        route.fulfill({ json: session }),
      );
      await page.route("**/api/admin/overview", (route) =>
        route.fulfill({ json: { drafts: {}, published: {}, history: [] } }),
      );
      await page.goto("/admin/dashboard");
      await expect(
        page.getByRole("heading", { name: "Dashboard" }),
      ).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
      if ([390, 1440].includes(width))
        await page.screenshot({
          path: info.outputPath("admin-" + width + ".png"),
          fullPage: true,
        });
    },
  );
test("redirects unauthenticated admin and rejects direct API access", async ({
  page,
  request,
}) => {
  await page.goto("/admin/projects");
  await expect(
    page.getByRole("link", { name: "Continue with GitHub" }),
  ).toBeVisible();
  expect((await request.get("/api/admin/content/projects")).status()).toBe(401);
});
test("editor validates, saves draft and confirms selected publication", async ({
  page,
}) => {
  let drafts = [],
    published = [];
  const head = "a".repeat(40);
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({ json: session }),
  );
  await page.route("**/api/admin/media", (route) =>
    route.fulfill({ json: { files: [], head } }),
  );
  await page.route("**/api/admin/content/projects", async (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: { drafts, published, head } });
    const { item } = route.request().postDataJSON();
    if (!/^[a-z-]+$/.test(item.slug || ""))
      return route.fulfill({
        status: 400,
        json: { error: "slug: Use lowercase letters" },
      });
    drafts = [{ ...item, id: "fixture", status: "draft" }];
    return route.fulfill({ json: { head }, status: 201 });
  });
  await page.route("**/api/admin/publish", (route) => {
    published = drafts;
    drafts = [];
    return route.fulfill({ json: { head, state: "publication committed" } });
  });
  await page.goto("/admin/projects");
  await expect(page.getByText("No records yet.")).toBeVisible();
  await page.getByRole("button", { name: "Add record" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Browser fixture");
  await page.getByLabel("Slug", { exact: true }).fill("INVALID");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("alert")).toContainText("Use lowercase letters");
  await page.getByLabel("Slug", { exact: true }).fill("browser-fixture");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status")).toHaveText("Draft saved");
  await page.getByRole("checkbox", { name: "Select Browser fixture" }).check();
  await page.getByRole("button", { name: "Publish selected" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByRole("status")).toContainText("Publication committed");
  await expect(page.getByText("Published · Visible · Order 0")).toBeVisible();
});
