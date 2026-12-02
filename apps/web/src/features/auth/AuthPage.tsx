import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, MailCheck, Moon, Shield, Sun } from "lucide-react";
import { SwaramLogo } from "@/components/SwaramLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { createSignUpSchema, signInSchema, type SignInInput } from "@/lib/validation";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { useToast } from "@/providers/ToastProvider";

const LOCAL_DEMO_ACCOUNTS = [
  { label: "Student (CSE)", email: "student.demo@cce.edu.in" },
  { label: "Faculty (CSE)", email: "faculty.demo@cce.edu.in" },
  { label: "Staff (MAINT)", email: "staff.demo@cce.edu.in" },
  { label: "HOD (CSE)", email: "hod.demo@cce.edu.in" },
  { label: "Admin", email: "admin.demo@cce.edu.in" },
] as const;

export function AuthPage() {
  const { user, departments, allowedDomains } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isLocalDemo =
    import.meta.env.VITE_APP_ENV === "local" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  useEffect(() => {
    if (user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  const signInForm = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const signUpSchema = useMemo(() => createSignUpSchema(allowedDomains), [allowedDomains]);

  const signUpForm = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      fullName: "",
      email: "",
      departmentId: "",
      password: "",
      confirmPassword: "",
      dpdpAccepted: false as unknown as true,
    },
  });

  const handleSignIn = async (values: SignInInput) => {
    setAuthError(null);
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
      if (error) {
        setAuthError(error.message);
        return;
      }
      toast({ title: "Welcome back to Swaram", variant: "success" });
      navigate("/", { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (values: {
    fullName: string;
    email: string;
    departmentId: string;
    password: string;
    confirmPassword: string;
    dpdpAccepted: true;
  }) => {
    setAuthError(null);
    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: values.email.trim().toLowerCase(),
        password: values.password,
        options: {
          data: {
            full_name: values.fullName.trim(),
            department_id: values.departmentId,
            dpdp_accepted: true,
          },
        },
      });
      if (error) {
        setAuthError(error.message);
        return;
      }
      if (data.session) {
        toast({
          title: "Account created",
          description: "Signed in with your verified institutional email.",
          variant: "success",
        });
        navigate("/", { replace: true });
      } else {
        toast({
          title: "Check your college inbox",
          description: "Confirm your email address to complete registration.",
          variant: "success",
        });
        setMode("signin");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLocalDemoFill = (email: string) => {
    setMode("signin");
    setAuthError(null);
    signInForm.setValue("email", email);
    signInForm.setValue("password", "SwaramLocal123!");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between">
          <SwaramLogo />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </header>

        <main className="my-8 grid items-center gap-8 lg:grid-cols-12">
          <section className="space-y-5 lg:col-span-6">
            <Badge variant="default" className="px-3 py-1">
              Campus Voice Platform · Christ College of Engineering
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Every voice on campus,{" "}
              <span className="text-primary">heard and acted upon.</span>
            </h1>
            <p className="max-w-xl text-base text-muted-foreground">
              Swaram connects students, faculty, department staff, HODs, and management through
              transparent issue tracking, academic doubt resolution, and privacy-first anonymous
              feedback.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <MailCheck className="h-4 w-4 text-primary" />
                  <span>Institutional Access Only</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Sign-ups are restricted to{" "}
                  <code className="font-mono font-semibold text-foreground">
                    @{allowedDomains.join(", @")}
                  </code>{" "}
                  enforced at database level.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Shield className="h-4 w-4 text-accent" />
                  <span>DPDP Act Aligned</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Split-storage anonymity and role-scoped Postgres Row-Level Security protect
                  student identity.
                </p>
              </div>
            </div>
          </section>

          <section className="lg:col-span-6">
            <Card className="mx-auto w-full max-w-md shadow-md">
              <CardHeader>
                <div role="tablist" aria-label="Authentication mode" className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signin"}
                    onClick={() => {
                      setMode("signin");
                      setAuthError(null);
                    }}
                    className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                      mode === "signin"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signup"}
                    onClick={() => {
                      setMode("signup");
                      setAuthError(null);
                    }}
                    className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                      mode === "signup"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Sign Up
                  </button>
                </div>
                <CardTitle className="pt-3">
                  {mode === "signin" ? "Sign in to Swaram" : "Create your campus account"}
                </CardTitle>
                <CardDescription>
                  {mode === "signin"
                    ? "Use your institutional @cce.edu.in account."
                    : `New accounts start as Student using @${allowedDomains[0] ?? "cce.edu.in"}.`}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                {authError && (
                  <Alert variant="destructive" data-testid="auth-error-alert">
                    <div>
                      <p className="font-semibold">Authentication failed</p>
                      <p className="mt-0.5 text-xs">{authError}</p>
                    </div>
                  </Alert>
                )}

                {mode === "signin" ? (
                  <form
                    onSubmit={signInForm.handleSubmit(handleSignIn)}
                    className="space-y-4"
                    noValidate
                  >
                    <div className="space-y-1.5">
                      <Label htmlFor="signin-email">College Email</Label>
                      <Input
                        id="signin-email"
                        type="email"
                        autoComplete="email"
                        placeholder={`you@${allowedDomains[0] ?? "cce.edu.in"}`}
                        {...signInForm.register("email")}
                      />
                      {signInForm.formState.errors.email && (
                        <p className="text-xs text-destructive">
                          {signInForm.formState.errors.email.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signin-password">Password</Label>
                      <Input
                        id="signin-password"
                        type="password"
                        autoComplete="current-password"
                        {...signInForm.register("password")}
                      />
                      {signInForm.formState.errors.password && (
                        <p className="text-xs text-destructive">
                          {signInForm.formState.errors.password.message}
                        </p>
                      )}
                    </div>

                    <Button type="submit" className="w-full" disabled={submitting}>
                      {submitting ? "Signing in..." : "Sign In"}
                    </Button>
                  </form>
                ) : (
                  <form
                    onSubmit={signUpForm.handleSubmit(handleSignUp)}
                    className="space-y-3.5"
                    noValidate
                  >
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-name">Full Name</Label>
                      <Input
                        id="signup-name"
                        placeholder="e.g. Ananya Nair"
                        {...signUpForm.register("fullName")}
                      />
                      {signUpForm.formState.errors.fullName && (
                        <p className="text-xs text-destructive">
                          {signUpForm.formState.errors.fullName.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signup-email">Institutional Email</Label>
                      <Input
                        id="signup-email"
                        type="email"
                        placeholder={`name@${allowedDomains[0] ?? "cce.edu.in"}`}
                        {...signUpForm.register("email")}
                      />
                      {signUpForm.formState.errors.email && (
                        <p className="text-xs text-destructive" data-testid="signup-email-error">
                          {signUpForm.formState.errors.email.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signup-dept">Department</Label>
                      <Select id="signup-dept" {...signUpForm.register("departmentId")}>
                        <option value="">Select department...</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.code} — {d.name}
                          </option>
                        ))}
                      </Select>
                      {signUpForm.formState.errors.departmentId && (
                        <p className="text-xs text-destructive">
                          {signUpForm.formState.errors.departmentId.message}
                        </p>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-password">Password</Label>
                        <Input
                          id="signup-password"
                          type="password"
                          autoComplete="new-password"
                          {...signUpForm.register("password")}
                        />
                        {signUpForm.formState.errors.password && (
                          <p className="text-xs text-destructive">
                            {signUpForm.formState.errors.password.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="signup-confirm">Confirm</Label>
                        <Input
                          id="signup-confirm"
                          type="password"
                          autoComplete="new-password"
                          {...signUpForm.register("confirmPassword")}
                        />
                        {signUpForm.formState.errors.confirmPassword && (
                          <p className="text-xs text-destructive">
                            {signUpForm.formState.errors.confirmPassword.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 rounded border-input"
                        {...signUpForm.register("dpdpAccepted")}
                      />
                      <span className="text-muted-foreground">
                        I consent to CCE Swaram processing my institutional account data strictly
                        for campus grievance, doubt, and feedback workflows under India&apos;s DPDP
                        Act.{" "}
                        <Link to="/privacy" className="font-semibold text-primary underline">
                          Read privacy notice
                        </Link>
                      </span>
                    </label>
                    {signUpForm.formState.errors.dpdpAccepted && (
                      <p className="text-xs text-destructive">
                        {signUpForm.formState.errors.dpdpAccepted.message}
                      </p>
                    )}

                    <Button type="submit" className="w-full" disabled={submitting}>
                      {submitting ? "Creating account..." : "Create Student Account"}
                    </Button>
                  </form>
                )}

                {isLocalDemo && (
                  <div className="border-t border-border pt-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        Local Demo Quick-Fill
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        pw: SwaramLocal123!
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {LOCAL_DEMO_ACCOUNTS.map((acct) => (
                        <Button
                          key={acct.email}
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => handleLocalDemoFill(acct.email)}
                        >
                          {acct.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
          <span>CCE Swaram · Christ College of Engineering</span>
          <Link to="/privacy" className="inline-flex items-center gap-1 hover:text-foreground">
            <Lock className="h-3.5 w-3.5" />
            Privacy &amp; DPDP Act Notice
          </Link>
        </footer>
      </div>
    </div>
  );
}
