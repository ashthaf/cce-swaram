import { Link } from "react-router-dom";
import { ArrowLeft, Shield } from "lucide-react";
import { SwaramLogo } from "@/components/SwaramLogo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <SwaramLogo />
          <Link to="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Shield className="h-5 w-5 text-primary" />
              CCE Swaram Privacy Notice (DPDP Act Aligned)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              In alignment with India&apos;s Digital Personal Data Protection (DPDP) Act, Christ
              College of Engineering collects only the institutional account details needed to
              route campus facility issues, resolve academic doubts, and maintain constructive
              faculty feedback.
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-foreground">Institutional Scope:</strong> Accounts are
                restricted to verified <code className="font-mono">@cce.edu.in</code> email
                addresses.
              </li>
              <li>
                <strong className="text-foreground">Anonymous Feedback Protection:</strong> Faculty
                feedback is stored separately from sender identity, has no timestamps, and is
                released only in aggregated batches once the minimum response threshold is met.
              </li>
              <li>
                <strong className="text-foreground">Audited Governance:</strong> Sender reveals
                are restricted strictly to authorized management administrators and permanently
                recorded with a mandatory reason in an immutable audit log.
              </li>
              <li>
                <strong className="text-foreground">Retention &amp; Cleanup:</strong> Resolved
                operational data and issue photos are subject to configurable retention windows
                enforced automatically.
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
