import { Link } from "react-router-dom";
import { ShieldX } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function UnauthorizedPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-md py-12">
        <Card className="text-center">
          <CardHeader>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldX className="h-6 w-6" />
            </div>
            <CardTitle className="pt-2">Access Restricted</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Your current campus role does not have permission to view this page.
            </p>
            <Link to="/">
              <Button>Return to Overview</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
