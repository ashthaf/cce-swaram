import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { ToastProvider } from "@/providers/ToastProvider";
import { AuthProvider } from "@/providers/AuthProvider";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { AuthPage } from "@/features/auth/AuthPage";
import { RoleRequestPage } from "@/features/auth/RoleRequestPage";
import { RoleApprovalsPage } from "@/features/admin/RoleApprovalsPage";
import { WorkspaceHomePage } from "@/features/home/WorkspaceHomePage";
import { PrivacyPage } from "@/features/home/PrivacyPage";
import { UnauthorizedPage } from "@/features/home/UnauthorizedPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />

                <Route element={<ProtectedRoute />}>
                  <Route path="/" element={<WorkspaceHomePage />} />
                  <Route path="/unauthorized" element={<UnauthorizedPage />} />
                </Route>

                <Route element={<ProtectedRoute allowedRoles={["student"]} />}>
                  <Route path="/role-request" element={<RoleRequestPage />} />
                </Route>

                <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
                  <Route path="/admin/roles" element={<RoleApprovalsPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
export default App;
