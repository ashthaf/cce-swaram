import { z } from "zod";

export const DEFAULT_COLLEGE_DOMAIN =
  (import.meta.env.VITE_COLLEGE_EMAIL_DOMAIN as string | undefined)?.replace(/^@/, "") ||
  "cce.edu.in";

export function normalizeDomain(domain: string): string {
  return domain.trim().toLowerCase().replace(/^@+/, "");
}

export function isInstitutionalEmail(
  email: string,
  allowedDomains: string[] = [DEFAULT_COLLEGE_DOMAIN],
): boolean {
  const cleaned = email.trim().toLowerCase();
  const parts = cleaned.split("@");
  if (parts.length !== 2) return false;
  const [localPart, domain] = parts;
  if (!localPart || !domain) return false;

  const normalizedAllowed = allowedDomains.map(normalizeDomain).filter(Boolean);
  return normalizedAllowed.includes(domain);
}

export function createSignUpSchema(allowedDomains: string[] = [DEFAULT_COLLEGE_DOMAIN]) {
  const domainHint = allowedDomains.map((d) => `@${normalizeDomain(d)}`).join(", ");

  return z
    .object({
      fullName: z
        .string()
        .trim()
        .min(2, "Full name must be at least 2 characters")
        .max(100, "Full name is too long"),
      email: z
        .string()
        .trim()
        .email("Enter a valid email address")
        .refine((val) => isInstitutionalEmail(val, allowedDomains), {
          message: `Only institutional email addresses (${domainHint}) are allowed`,
        }),
      departmentId: z.string().uuid("Please select your department"),
      password: z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(72, "Password is too long"),
      confirmPassword: z.string(),
      dpdpAccepted: z.literal(true, {
        errorMap: () => ({
          message: "Please acknowledge the DPDP Act campus privacy notice to register",
        }),
      }),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: "Passwords do not match",
      path: ["confirmPassword"],
    });
}

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const roleRequestSchema = z.object({
  requestedRole: z.enum(["faculty", "department_staff", "hod"]),
  departmentId: z.string().uuid("Select the department you belong to"),
  reason: z
    .string()
    .trim()
    .min(10, "Please provide at least 10 characters explaining your role/designation")
    .max(500, "Reason must be under 500 characters"),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type RoleRequestInput = z.infer<typeof roleRequestSchema>;
