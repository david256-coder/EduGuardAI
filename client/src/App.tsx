import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { useAuth } from "@/hooks/use-auth";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Skeleton } from "@/components/ui/skeleton";

import LandingPage from "@/pages/landing";
import AuthPage from "@/pages/auth";
import DashboardPage from "@/pages/dashboard";
import DetectPage from "@/pages/detect";
import SubmissionsPage from "@/pages/submissions";
import ReviewPage from "@/pages/review";
import PoliciesPage from "@/pages/policies";
import AnalyticsPage from "@/pages/analytics";
import AutomationsPage from "@/pages/automations";
import UsersPage from "@/pages/users";
import PortfolioPage from "@/pages/portfolio";
import NotFound from "@/pages/not-found";

function RoleGuard({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const { user } = useAuth();
  const userRole = user?.role || "student";
  if (!roles.includes(userRole)) {
    return <Redirect to="/" />;
  }
  return <>{children}</>;
}

function AuthenticatedRouter() {
  return (
    <Switch>
      <Route path="/auth"><Redirect to="/" /></Route>
      <Route path="/" component={DashboardPage} />
      <Route path="/detect" component={DetectPage} />
      <Route path="/submissions" component={SubmissionsPage} />
      <Route path="/portfolio" component={PortfolioPage} />
      <Route path="/review">
        <RoleGuard roles={["admin", "faculty"]}><ReviewPage /></RoleGuard>
      </Route>
      <Route path="/policies">
        <RoleGuard roles={["admin", "faculty"]}><PoliciesPage /></RoleGuard>
      </Route>
      <Route path="/analytics">
        <RoleGuard roles={["admin", "faculty"]}><AnalyticsPage /></RoleGuard>
      </Route>
      <Route path="/automations">
        <RoleGuard roles={["admin"]}><AutomationsPage /></RoleGuard>
      </Route>
      <Route path="/users">
        <RoleGuard roles={["admin"]}><UsersPage /></RoleGuard>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function AuthenticatedLayout() {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3.5rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex items-center gap-2 p-2 border-b border-border bg-background sticky top-0 z-40">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <span className="text-[10px] font-mono text-muted-foreground tracking-widest uppercase">
              EduGuard AI // Command Interface
            </span>
          </header>
          <main className="flex-1 overflow-auto retro-scanline">
            <AuthenticatedRouter />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function AppContent() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background retro-grid">
        <div className="text-center space-y-4">
          <Skeleton className="w-12 h-12 rounded-md mx-auto" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-32 mx-auto" />
            <Skeleton className="h-3 w-24 mx-auto" />
          </div>
          <p className="text-xs font-mono text-muted-foreground">Initializing systems...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Switch>
        <Route path="/auth" component={AuthPage} />
        <Route><LandingPage /></Route>
      </Switch>
    );
  }

  return <AuthenticatedLayout />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <AppContent />
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
