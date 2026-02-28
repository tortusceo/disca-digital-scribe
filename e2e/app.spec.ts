import { test, expect } from "@playwright/test";

test.describe("Login flow", () => {
  test("should show login page with research warning", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("DiSCa Digital Scribe")).toBeVisible();
    await expect(page.getByText("Research Tool Only")).toBeVisible();
    await expect(page.getByText("Do not enter real patient data")).toBeVisible();
    await expect(page.getByLabel("Username")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
  });

  test("should reject invalid credentials", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill("wrong");
    await page.getByLabel("Password").fill("wrong");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByText("Invalid credentials")).toBeVisible();
  });

  test("should login with correct credentials and reach dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill("disca");
    await page.getByLabel("Password").fill("changeme");
    await page.getByRole("button", { name: "Sign In" }).click();

    // Should redirect to dashboard
    await page.waitForURL("/", { timeout: 10000 });
    await expect(page.getByText("Recording Sessions")).toBeVisible();
  });

  test("should redirect unauthenticated users to login", async ({ page }) => {
    await page.goto("/");
    await page.waitForURL(/\/login/, { timeout: 10000 });
    await expect(page.getByLabel("Username")).toBeVisible();
  });
});

test.describe("Authenticated flows", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill("disca");
    await page.getByLabel("Password").fill("changeme");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL("/", { timeout: 10000 });
  });

  test("should show dashboard with warning banner", async ({ page }) => {
    await expect(page.getByText("Recording Sessions")).toBeVisible();
    await expect(page.getByText("Research Tool Only")).toBeVisible();
    await expect(page.getByText("New Session")).toBeVisible();
  });

  test("should navigate to new session form", async ({ page }) => {
    await page.getByRole("link", { name: "New Session" }).or(page.getByRole("button", { name: "New Session" })).first().click();
    await page.waitForURL(/\/session\/new/, { timeout: 10000 });
    await expect(page.getByLabel("GP Identifier")).toBeVisible();
    await expect(page.getByRole("radio", { name: "Scribed", exact: true })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Non-scribed" })).toBeVisible();
  });

  test("should create a new session and reach recording page", async ({ page }) => {
    await page.goto("/session/new");
    await page.getByLabel("GP Identifier").fill("GP-TEST-001");
    await page.getByLabel("Scenario ID").fill("S-TEST");
    await page.getByRole("button", { name: "Start Session" }).click();

    // Should redirect to the session page
    await page.waitForURL(/\/session\/[a-f0-9-]+/, { timeout: 10000 });
    await expect(page.getByText("GP-TEST-001")).toBeVisible();
    await expect(page.getByRole("button", { name: "Start Recording" })).toBeVisible();
  });

  test("should navigate to export page", async ({ page }) => {
    await page.getByRole("link", { name: "Export" }).click();
    await page.waitForURL(/\/export/, { timeout: 10000 });
    await expect(page.getByText("Export Data")).toBeVisible();
    await expect(page.getByLabel("JSON")).toBeVisible();
    await expect(page.getByLabel("CSV")).toBeVisible();
  });

  test("should logout and return to login", async ({ page }) => {
    await page.getByRole("button", { name: "Sign Out" }).click();
    await page.waitForURL(/\/login/, { timeout: 10000 });
    await expect(page.getByLabel("Username")).toBeVisible();
  });
});
