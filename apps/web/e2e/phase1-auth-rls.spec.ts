import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

function readLocalEnv(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  const result: Record<string, string> = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq > 0) {
      result[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  }
  return result;
}

const ARTIFACT_DIR =
  "C:/Users/hp/.gemini/antigravity/brain/0b58f363-a66a-4f3a-b4be-2272d0cf0077";

test.describe("Phase 1: Auth, Domain Enforcement, Roles & RLS", () => {
  test("rejects non-college email on client and server, accepts @cce.edu.in sign-up", async ({
    page,
    request,
  }) => {
    const localEnv = readLocalEnv();
    const supabaseUrl = localEnv.VITE_SUPABASE_URL ?? "http://127.0.0.1:54321";
    const anonKey = localEnv.VITE_SUPABASE_ANON_KEY ?? "";

    await page.goto("/auth");
    await page.getByRole("tab", { name: "Sign Up" }).click();

    // 1. Client-side Zod validation rejects @gmail.com
    await page.getByLabel("Full Name").fill("External User");
    await page.getByLabel("Institutional Email").fill("outsider@gmail.com");
    await page.getByLabel("Department").selectOption({ index: 1 });
    await page.getByLabel("Password", { exact: true }).fill("Password123!");
    await page.getByLabel("Confirm").fill("Password123!");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Create Student Account" }).click();

    await expect(page.getByTestId("signup-email-error")).toContainText("@cce.edu.in");

    // 2. Server-side Postgres trigger ALSO rejects @gmail.com directly at Auth API
    expect(anonKey).not.toBe("");
    const res = await request.post(`${supabaseUrl}/auth/v1/signup`, {
      headers: {
        apikey: anonKey,
        "Content-Type": "application/json",
      },
      data: {
        email: "bypass.attempt@gmail.com",
        password: "Password123!",
      },
    });
    expect(res.ok()).toBe(false);

    // 3. Valid @cce.edu.in sign-up succeeds and creates Student session
    const uniqueEmail = `e2e.student.${Date.now()}@cce.edu.in`;
    await page.getByLabel("Full Name").fill("Meera Krishnan");
    await page.getByLabel("Institutional Email").fill(uniqueEmail);
    await page.getByRole("button", { name: "Create Student Account" }).click();

    await expect(page.getByRole("heading", { name: /Welcome, Meera Krishnan/i })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId("user-role-badge")).toContainText("Student");

    // 4. Student is blocked from Admin route
    await page.goto("/admin/roles");
    await expect(page.getByRole("heading", { name: "Access Restricted" })).toBeVisible();
  });

  test("enforces role-based access, role request submission, and admin approval + audit log", async ({
    page,
  }) => {
    // Capture desktop Auth page screenshot
    await page.goto("/auth");
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, "phase1_auth.png"),
      fullPage: true,
    });

    // Sign in as seeded Student (Ananya)
    await page.getByRole("button", { name: "Student (CSE)" }).click();
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page.getByRole("heading", { name: /Welcome, Ananya Nair/i })).toBeVisible({
      timeout: 15_000,
    });

    // Check 360px mobile layout has no horizontal overflow
    await page.setViewportSize({ width: 360, height: 800 });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, "phase1_student_mobile.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1280, height: 800 });

    // Submit role request as Student
    await page.goto("/role-request");
    await page.getByLabel("Requested Role").selectOption("faculty");
    await page.getByLabel("Department").selectOption({ index: 1 });
    await page
      .getByLabel("Designation & Verification Note")
      .fill("Assistant Professor in CSE joining this semester");
    await page.getByRole("button", { name: "Submit Role Request" }).click();
    await expect(page.getByText("You have a pending role request")).toBeVisible({
      timeout: 10_000,
    });

    // Sign out and sign in as HOD -> verify HOD cannot access Admin route
    await page.getByTestId("signout-button").click();
    await page.getByRole("button", { name: "HOD (CSE)" }).click();
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByTestId("user-role-badge")).toContainText("HOD", { timeout: 15_000 });
    await page.goto("/admin/roles");
    await expect(page.getByRole("heading", { name: "Access Restricted" })).toBeVisible();

    // Sign out and sign in as Admin
    await page.getByTestId("signout-button").click();
    await page.getByRole("button", { name: "Admin" }).click();
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page.getByTestId("user-role-badge")).toContainText("Admin / Management", {
      timeout: 15_000,
    });

    await page.goto("/admin/roles");
    await expect(page.getByRole("heading", { name: /Role Approvals/i })).toBeVisible();
    await expect(page.getByText("Allowed domain(s): cce.edu.in")).toBeVisible();

    // Approve first pending role request and verify audit log records it
    const approveBtn = page.getByRole("button", { name: "Approve" }).first();
    await expect(approveBtn).toBeVisible({ timeout: 10_000 });
    await approveBtn.click();

    await expect(page.getByText("review_role_request_approved").first()).toBeVisible({
      timeout: 10_000,
    });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, "phase1_admin_approvals.png"),
      fullPage: true,
    });
  });
});
