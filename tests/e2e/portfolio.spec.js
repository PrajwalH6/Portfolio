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
    page.getByRole("button", { name: "Sign in", exact: true }),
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
  await expect(
    page.getByRole("status").filter({ hasText: "Draft saved" }),
  ).toBeVisible();
  await page.getByRole("checkbox", { name: "Select Browser fixture" }).check();
  await page.getByRole("button", { name: "Publish selected" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Publication committed" }),
  ).toBeVisible();
  await expect(page.getByText("Published · Visible · Order 0")).toBeVisible();
});

test("signs in with email and password and signs out", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("browser-admin@example.test");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("wrong-password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  const signIn = page.getByRole("button", { name: "Sign in", exact: true });
  await signIn.click();
  await expect(page.getByRole("alert")).toContainText(
    "Incorrect email or password",
  );
  await password.fill("browser-fixture-password");
  await signIn.click();
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText(/Configure the GitHub repository/)).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: /Sign out/ }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  expect((await page.request.get("/api/admin/overview")).status()).toBe(401);
});

test("keeps server configuration and raw draft content private in development", async ({
  request,
}) => {
  for (const path of [
    "/server/admin-credentials.example.json?raw",
    "/server/auth.js",
    "/content/drafts/portfolio.json?raw",
  ]) {
    expect((await request.get(path)).status()).toBe(403);
  }
});

test("publishing through the real dashboard updates an already-open public page", async ({
  page,
  context,
}) => {
  const publicPage = await context.newPage();
  await publicPage.goto("/");
  await expect(publicPage.locator("h1")).toBeVisible();
  await page.goto("/admin/profile");
  await page.getByLabel("Email").fill("browser-admin@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("browser-fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await page.getByRole("button", { name: "Add Profile" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Local Live Portfolio");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
  await expect(
    publicPage.getByRole("heading", { name: "Local Live Portfolio" }),
  ).toHaveCount(0);
  await page
    .getByRole("checkbox", { name: "Select Local Live Portfolio" })
    .check();
  await page.getByRole("button", { name: "Publish selected" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText(/Publication committed/)).toBeVisible();
  await expect(
    publicPage.getByRole("heading", { name: "Local Live Portfolio" }),
  ).toBeVisible();
});

test("manages skills with logos, custom entries, bulk drafts and drag reordering", async ({
  page,
  context,
}) => {
  await page.goto("/admin/skills");
  await page.getByLabel("Email").fill("browser-admin@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("browser-fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("link", { name: "Skills", exact: true }).click();
  const publicPage = await context.newPage();
  await publicPage.goto("/");
  await expect(publicPage.locator("main h1")).toBeVisible();

  await page.getByRole("button", { name: "Add record" }).click();
  const technology = page.getByLabel("Technology");
  await expect(technology).toHaveAttribute("list", /.+/);
  await expect(page.locator('datalist option[value="React"]')).toHaveCount(1);
  await technology.fill("React");
  await expect(page.locator(".skill-preview img")).toHaveAttribute(
    "src",
    "/skill-logos/react.svg",
  );
  await expect
    .poll(() =>
      page
        .locator(".skill-preview img")
        .evaluate((image) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page
    .getByLabel("Category", { exact: true })
    .selectOption({ label: "Add custom category…" });
  await page.getByLabel("Custom category").fill("UI engineering");
  await page.getByLabel("Proficiency").selectOption("Intermediate");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  const skillRow = (name) =>
    page.locator(".skill-admin-row").filter({ hasText: name });
  await expect(skillRow("React")).toContainText("Order 0");

  await page.getByRole("button", { name: "Add skills in bulk" }).click();
  await page
    .getByLabel("Category", { exact: true })
    .selectOption("UI engineering");
  await page
    .getByLabel("Skill names")
    .fill("TypeScript\nCustom systems\nReact.js");
  await page.getByRole("button", { name: "Save skill drafts" }).click();
  await expect(page.getByRole("alert")).toContainText("already exists");
  await expect(skillRow("TypeScript")).toHaveCount(0);
  await page.getByLabel("Skill names").fill("TypeScript\nCustom systems");
  await page.getByRole("button", { name: "Save skill drafts" }).click();
  await expect(skillRow("TypeScript")).toContainText("Order 1");
  await expect(skillRow("Custom systems")).toContainText("Order 2");

  await skillRow("Custom systems")
    .getByTitle("Drag to reorder Custom systems")
    .dragTo(skillRow("React"));
  await expect(skillRow("Custom systems")).toContainText("Order 0");
  await expect(skillRow("React")).toContainText("Order 1");
  await expect(
    publicPage.getByRole("heading", { name: "UI engineering" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Publish selected" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  const card = publicPage.getByRole("article").filter({
    has: publicPage.getByRole("heading", { name: "UI engineering" }),
  });
  await expect(card.locator("li strong")).toHaveText([
    "Custom systems",
    "React",
    "TypeScript",
  ]);
  await expect(card.getByText("Intermediate")).toBeVisible();

  await skillRow("TypeScript")
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  await page.getByLabel("Proficiency").selectOption("Advanced");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(skillRow("TypeScript")).toContainText("Draft");
  await skillRow("TypeScript")
    .getByRole("button", { name: "Discard draft" })
    .click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(skillRow("TypeScript")).not.toContainText("Draft");
  await skillRow("TypeScript").getByRole("button", { name: "Remove" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(card.locator("li strong")).toHaveText([
    "Custom systems",
    "React",
  ]);
});

test("edits and publishes a structured project through the real admin", async ({
  page,
  context,
}) => {
  await page.goto("/admin/projects");
  await page.getByLabel("Email").fill("browser-admin@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("browser-fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await page.getByRole("button", { name: "Add record" }).click();
  await page
    .getByLabel("Title", { exact: true })
    .fill("Structured showcase fixture");
  await expect(page.getByLabel("Slug", { exact: true })).toHaveValue(
    "structured-showcase-fixture",
  );

  await page.getByText("Technology Stack", { exact: true }).click();
  const picker = page.getByRole("combobox", { name: "Search technologies" });
  await picker.fill("ReactJS");
  await expect(
    page.getByRole("option", { name: "React", exact: true }).locator("img"),
  ).toHaveAttribute("src", "/skill-logos/react.svg");
  await picker.press("Enter");
  await picker.fill("Custom architecture");
  await picker.press("Enter");
  await page
    .getByRole("button", { name: "Move Custom architecture earlier" })
    .click();
  await picker.fill("ReactJS");
  await expect(
    page.getByRole("option", { name: "React", exact: true }),
  ).toHaveCount(0);
  await picker.press("Escape");

  await page.getByText("Project Overview", { exact: true }).click();
  await page
    .getByLabel("Overview", { exact: true })
    .fill("**Structured overview** with a published project.");
  await page.getByText("Metrics and Results", { exact: true }).click();
  await page.getByRole("button", { name: "Add metrics entry" }).click();
  const metric = page.getByRole("group", { name: "Metrics 1", exact: true });
  await metric.getByLabel("Label", { exact: true }).fill("Response");
  await metric.getByLabel("Value", { exact: true }).fill("42");
  await page.getByRole("button", { name: "Add results entry" }).click();
  const result = page.getByRole("group", { name: "Results 1", exact: true });
  await result.getByLabel("Label", { exact: true }).fill("Fixture result");
  await result.getByLabel("Value", { exact: true }).fill("42");

  await page.getByText("Screenshots", { exact: true }).click();
  await page.getByLabel("Upload screenshots").setInputFiles({
    name: "project-fixture.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/X2sAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(
    page.getByText("Draft upload saved", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Preview project", exact: true })
    .click();
  await expect(
    page.getByText("Structured overview", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
  const publicPage = await context.newPage();
  await publicPage.goto("/");
  await expect(
    publicPage.getByRole("heading", { name: "Structured showcase fixture" }),
  ).toHaveCount(0);
  await page
    .getByRole("checkbox", { name: "Select Structured showcase fixture" })
    .check();
  await page.getByRole("button", { name: "Publish selected" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(
    publicPage.getByRole("heading", { name: "Structured showcase fixture" }),
  ).toBeVisible();
  await publicPage
    .locator(".project-card")
    .filter({ hasText: "Structured showcase fixture" })
    .getByRole("link", { name: "Structured showcase fixture" })
    .click();
  await expect(
    publicPage.getByRole("heading", { name: "Experimental results" }),
  ).toBeVisible();
  await expect(publicPage.getByRole("table")).toContainText("Fixture result");
  await publicPage
    .getByRole("button", { name: "Open screenshot fullscreen" })
    .click();
  await expect(publicPage.getByRole("dialog")).toBeVisible();
  await publicPage.getByRole("button", { name: "Zoom in" }).click();
  await expect(
    publicPage.getByRole("button", { name: "Zoom out" }),
  ).toHaveAttribute("aria-pressed", "true");
  await publicPage.keyboard.press("Escape");
  await expect(publicPage.getByRole("dialog")).toHaveCount(0);
});
