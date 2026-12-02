import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { supabase } from "@/lib/supabase";
import { roleRequestSchema, type RoleRequestInput } from "@/lib/validation";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import type { Database } from "@/types/database";

type RoleRequestRow = Database["public"]["Tables"]["role_requests"]["Row"];

export function RoleRequestPage() {
  const { user, profile, departments } = useAuth();
  const { toast } = useToast();
  const [requests, setRequests] = useState<RoleRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<RoleRequestInput>({
    resolver: zodResolver(roleRequestSchema),
    defaultValues: {
      requestedRole: "faculty",
      departmentId: profile?.department_id ?? "",
      reason: "",
    },
  });

  const loadRequests = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("role_requests")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setRequests(data ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const hasPending = requests.some((r) => r.status === "pending");

  const onSubmit = async (values: RoleRequestInput) => {
    if (!user) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from("role_requests").insert({
        user_id: user.id,
        requested_role: values.requestedRole,
        department_id: values.departmentId,
        reason: values.reason.trim(),
      });
      if (error) {
        toast({ title: "Could not submit request", description: error.message, variant: "error" });
        return;
      }
      toast({
        title: "Role request submitted",
        description: "An administrator will review your request.",
        variant: "success",
      });
      form.reset({
        requestedRole: "faculty",
        departmentId: profile?.department_id ?? "",
        reason: "",
      });
      await loadRequests();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Request Staff / Faculty Role</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            All new accounts start with Student access. Faculty, Department Staff, and HOD roles
            require administrator approval.
          </p>
        </div>

        {hasPending ? (
          <Alert variant="info">
            <Clock className="h-4 w-4 text-primary" />
            <div>
              <p className="font-semibold">You have a pending role request</p>
              <p className="text-xs text-muted-foreground">
                Wait for an administrator to review your existing request before submitting a new
                one.
              </p>
            </div>
          </Alert>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Submit Elevation Request</CardTitle>
              <CardDescription>
                Select your requested campus role and department.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="req-role">Requested Role</Label>
                    <Select id="req-role" {...form.register("requestedRole")}>
                      <option value="faculty">Faculty</option>
                      <option value="department_staff">Department Staff (Issues)</option>
                      <option value="hod">Head of Department (HOD)</option>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="req-dept">Department</Label>
                    <Select id="req-dept" {...form.register("departmentId")}>
                      <option value="">Select department...</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code} — {d.name}
                        </option>
                      ))}
                    </Select>
                    {form.formState.errors.departmentId && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.departmentId.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="req-reason">Designation &amp; Verification Note</Label>
                  <Textarea
                    id="req-reason"
                    placeholder="e.g. Assistant Professor in CSE handling DBMS & OS"
                    {...form.register("reason")}
                  />
                  {form.formState.errors.reason && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.reason.message}
                    </p>
                  )}
                </div>

                <Button type="submit" disabled={submitting}>
                  {submitting ? "Submitting..." : "Submit Role Request"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Your Request History</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading requests...</p>
            ) : requests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No role requests submitted yet.</p>
            ) : (
              <div className="space-y-3">
                {requests.map((req) => {
                  const dept = departments.find((d) => d.id === req.department_id);
                  return (
                    <div
                      key={req.id}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-border p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold capitalize">
                            {req.requested_role.replace("_", " ")}
                          </span>
                          {dept && <Badge variant="outline">{dept.code}</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground">{req.reason}</p>
                        {req.review_note && (
                          <p className="text-xs text-foreground">Note: {req.review_note}</p>
                        )}
                      </div>
                      <Badge
                        variant={
                          req.status === "approved"
                            ? "success"
                            : req.status === "rejected"
                              ? "destructive"
                              : "warning"
                        }
                      >
                        {req.status === "approved" && <CheckCircle2 className="mr-1 h-3.5 w-3.5" />}
                        {req.status === "rejected" && <XCircle className="mr-1 h-3.5 w-3.5" />}
                        {req.status === "pending" && <Clock className="mr-1 h-3.5 w-3.5" />}
                        {req.status}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
