import { useCallback, useEffect, useState } from "react";
import { Check, ShieldAlert, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import type { Database } from "@/types/database";
import type { RoleRequestStatus } from "@/types/domain";

type RoleRequest = Database["public"]["Tables"]["role_requests"]["Row"] & {
  requester?: { full_name: string; email: string } | null;
};
type AuditRow = Database["public"]["Tables"]["audit_log"]["Row"];

export function RoleApprovalsPage() {
  const { departments, allowedDomains } = useAuth();
  const { toast } = useToast();
  const [requests, setRequests] = useState<RoleRequest[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditRow[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [reqRes, auditRes] = await Promise.all([
      supabase
        .from("role_requests")
        .select("*, requester:profiles!role_requests_user_id_fkey(full_name, email)")
        .order("created_at", { ascending: false }),
      supabase
        .from("audit_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(15),
    ]);

    setRequests((reqRes.data as RoleRequest[] | null) ?? []);
    setAuditEntries(auditRes.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDecision = async (requestId: string, decision: Exclude<RoleRequestStatus, "pending">) => {
    setBusyId(requestId);
    try {
      const { error } = await supabase.rpc("review_role_request", {
        p_request_id: requestId,
        p_decision: decision,
        p_note: notesById[requestId] ?? "",
      });
      if (error) {
        toast({ title: "Action failed", description: error.message, variant: "error" });
        return;
      }
      toast({
        title: `Request ${decision}`,
        description: "Profile role and immutable audit log updated.",
        variant: "success",
      });
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Role Approvals &amp; Audit</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Review Faculty, Department Staff, and HOD elevation requests. Every decision is
              recorded in the immutable audit log.
            </p>
          </div>
          <Badge variant="outline">
            Allowed domain(s): {allowedDomains.join(", ")}
          </Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Pending &amp; Recent Role Requests</CardTitle>
            <CardDescription>
              Only administrators can approve or reject institutional role elevations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : requests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No role requests found.</p>
            ) : (
              <div className="space-y-3">
                {requests.map((req) => {
                  const dept = departments.find((d) => d.id === req.department_id);
                  return (
                    <div
                      key={req.id}
                      className="space-y-3 rounded-xl border border-border p-4"
                      data-testid={`role-request-${req.id}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold">
                            {req.requester?.full_name ?? "Campus User"}{" "}
                            <span className="text-xs font-normal text-muted-foreground">
                              ({req.requester?.email ?? req.user_id})
                            </span>
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <Badge variant="default" className="capitalize">
                              {req.requested_role.replace("_", " ")}
                            </Badge>
                            {dept && <Badge variant="outline">{dept.code}</Badge>}
                          </div>
                          <p className="mt-2 text-sm text-muted-foreground">{req.reason}</p>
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
                          {req.status}
                        </Badge>
                      </div>

                      {req.status === "pending" && (
                        <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center">
                          <Input
                            placeholder="Optional approval/rejection note..."
                            value={notesById[req.id] ?? ""}
                            onChange={(e) =>
                              setNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            className="sm:flex-1"
                          />
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              disabled={busyId === req.id}
                              onClick={() => handleDecision(req.id, "approved")}
                            >
                              <Check className="h-4 w-4" />
                              Approve
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={busyId === req.id}
                              onClick={() => handleDecision(req.id, "rejected")}
                            >
                              <X className="h-4 w-4" />
                              Reject
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-primary" />
              Immutable Audit Log
            </CardTitle>
            <CardDescription>
              Append-only security trail (protected against updates and deletes at database level).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {auditEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground">No audit events recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {auditEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-foreground">
                        {entry.action}
                      </span>{" "}
                      <span className="text-muted-foreground">on {entry.target_table}</span>
                      {entry.reason && (
                        <span className="ml-2 text-foreground">— {entry.reason}</span>
                      )}
                    </div>
                    <span className="text-muted-foreground">
                      {new Date(entry.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
