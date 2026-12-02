import { Link } from "react-router-dom";
import {
  BarChart3,
  MessageSquareHeart,
  HelpCircle,
  Wrench,
  ShieldCheck,
  UserPlus,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/providers/AuthProvider";

const UPCOMING_MODULES = [
  {
    phase: "Phase 2",
    title: "Campus Issue Reporting",
    description: "Facility complaints with photo uploads, auto-routing, duplicate checks & live status.",
    icon: Wrench,
  },
  {
    phase: "Phase 3",
    title: "Academic Doubts",
    description: "Direct student-to-faculty Q&A threads with response-time tracking and answer ratings.",
    icon: HelpCircle,
  },
  {
    phase: "Phase 4",
    title: "Anonymous Faculty Feedback",
    description: "Split-storage anonymity, weekly/monthly batching, and EN/ML/Manglish moderation.",
    icon: MessageSquareHeart,
  },
  {
    phase: "Phases 5–6",
    title: "SLAs, Escalations & Dashboards",
    description: "Automated pg_cron SLA alerts, role-scoped analytics, and CSV exports.",
    icon: BarChart3,
  },
];

export function WorkspaceHomePage() {
  const { profile, departments } = useAuth();
  const dept = departments.find((d) => d.id === profile?.department_id);

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <Badge variant="success">Phase 1 Active · Auth, Roles &amp; RLS</Badge>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Welcome, {profile?.full_name ?? "Member"}
              </h1>
              <p className="text-sm text-muted-foreground">
                Signed in as{" "}
                <span className="font-semibold text-foreground">{profile?.email}</span>
                {dept ? ` · ${dept.name} (${dept.code})` : ""}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {profile?.role === "student" && (
                <Link to="/role-request">
                  <Button variant="outline" size="sm">
                    <UserPlus className="h-4 w-4" />
                    Request Faculty / Staff Role
                  </Button>
                </Link>
              )}
              {profile?.role === "admin" && (
                <Link to="/admin/roles">
                  <Button size="sm">
                    <UserCheck className="h-4 w-4" />
                    Open Role Approvals
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          {UPCOMING_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Card key={mod.title} className="relative overflow-hidden">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge variant="secondary">{mod.phase}</Badge>
                  </div>
                  <CardTitle className="pt-2 text-base">{mod.title}</CardTitle>
                  <CardDescription>{mod.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    RLS &amp; role foundation ready
                  </span>
                </CardContent>
              </Card>
            );
          })}
        </section>
      </div>
    </AppShell>
  );
}
