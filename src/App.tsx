import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { lazy, Suspense } from "react";
import { Loader2 } from "lucide-react";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import SSO from "./pages/SSO";
import NovoTicket from "./pages/NovoTicket";
import TicketDetail from "./pages/TicketDetail";
import Dashboard from "./pages/Dashboard";
import ExecutiveDashboard from "./pages/ExecutiveDashboard";
import TicketReports from "./pages/TicketReports";
import ManagementReports from "./pages/ManagementReports";
import TicketWorkspace from "./pages/TicketWorkspace";
import TicketHistory from "./pages/TicketHistory";
import Admin from "./pages/Admin";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
const Budgets = lazy(() => import("./pages/Budgets"));

const queryClient = new QueryClient();

function AppRoutes() {
  const { isPasswordRecovery } = useAuth();
  const location = useLocation();

  if (isPasswordRecovery && location.pathname !== "/redefinir-senha") {
    return (
      <Navigate
        to={{ pathname: "/redefinir-senha", search: location.search, hash: location.hash }}
        replace
      />
    );
  }

  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
      <Routes>
        <Route path="/sso" element={<SSO />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/redefinir-senha" element={<ResetPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Index />
            </ProtectedRoute>
          }
        />
        <Route
          path="/novo-ticket"
          element={
            <ProtectedRoute allowedRoles={['solicitante', 'agente_ti', 'agente_manutencao', 'admin']}>
              <NovoTicket />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ticket/:id"
          element={
            <ProtectedRoute>
              <TicketDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={['agente_ti', 'agente_manutencao', 'admin']}>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/historico"
          element={
            <ProtectedRoute>
              <TicketHistory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/gestao"
          element={
            <ProtectedRoute>
              <ExecutiveDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/relatorios/tickets"
          element={
            <ProtectedRoute>
              <TicketReports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/relatorios/gestao"
          element={
            <ProtectedRoute>
              <ManagementReports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/workspace/:id"
          element={
            <ProtectedRoute allowedRoles={['agente_ti', 'agente_manutencao', 'admin']}>
              <TicketWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orcamentos"
          element={
            <ProtectedRoute requireManagementReportAccess>
              <Budgets />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <Admin />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <AppErrorBoundary>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AppErrorBoundary>
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;