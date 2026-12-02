import { describe, expect, it } from "vitest";
import { createSignUpSchema, isInstitutionalEmail, roleRequestSchema } from "./validation";

describe("Institutional email domain validation", () => {
  it("accepts @cce.edu.in emails regardless of case", () => {
    expect(isInstitutionalEmail("ananya@cce.edu.in", ["cce.edu.in"])).toBe(true);
    expect(isInstitutionalEmail("  Faculty.CSE@CCE.EDU.IN ", ["cce.edu.in"])).toBe(true);
  });

  it("rejects non-college domains and malformed emails", () => {
    expect(isInstitutionalEmail("student@gmail.com", ["cce.edu.in"])).toBe(false);
    expect(isInstitutionalEmail("student@evilcce.edu.in", ["cce.edu.in"])).toBe(false);
    expect(isInstitutionalEmail("user@sub.cce.edu.in", ["cce.edu.in"])).toBe(false);
    expect(isInstitutionalEmail("@cce.edu.in", ["cce.edu.in"])).toBe(false);
    expect(isInstitutionalEmail("a@b@cce.edu.in", ["cce.edu.in"])).toBe(false);
  });

  it("validates sign-up schema rejecting external emails and requiring DPDP consent", () => {
    const schema = createSignUpSchema(["cce.edu.in"]);

    const invalidEmail = schema.safeParse({
      fullName: "Test User",
      email: "outsider@gmail.com",
      departmentId: "11111111-1111-4111-8111-111111111111",
      password: "Password123!",
      confirmPassword: "Password123!",
      dpdpAccepted: true,
    });
    expect(invalidEmail.success).toBe(false);

    const missingConsent = schema.safeParse({
      fullName: "Test User",
      email: "student@cce.edu.in",
      departmentId: "11111111-1111-4111-8111-111111111111",
      password: "Password123!",
      confirmPassword: "Password123!",
      dpdpAccepted: false,
    });
    expect(missingConsent.success).toBe(false);

    const valid = schema.safeParse({
      fullName: "Test User",
      email: "student@cce.edu.in",
      departmentId: "11111111-1111-4111-8111-111111111111",
      password: "Password123!",
      confirmPassword: "Password123!",
      dpdpAccepted: true,
    });
    expect(valid.success).toBe(true);
  });

  it("blocks requesting student or admin roles through roleRequestSchema", () => {
    const bad = roleRequestSchema.safeParse({
      requestedRole: "admin",
      departmentId: "11111111-1111-4111-8111-111111111111",
      reason: "Make me admin please",
    });
    expect(bad.success).toBe(false);
  });
});
