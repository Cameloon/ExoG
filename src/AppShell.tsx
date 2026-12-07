import { AppAppearanceContext } from "@/hooks/app-appearance";
// Auth-gated shell. Imported lazily from App.tsx so the ~90 kB gz Clerk
// runtime is only fetched when a visitor actually hits an auth route —
// public landing pages render without it.
import { Suspense, lazy, useEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthenticateWithRedirectCallback, ClerkProvider } from "@clerk/clerk-react";
import { AuthProvider } from "@/hooks/useAuth";
import { useAuth } from "@/hooks/auth-context";
import { EXTERNAL_CONFIG } from "@/config/external";
import { PageLoader } from "@/components/ui/loading-snake";
import { V2_CSS } from "@/lib/v2Theme";
import { useAccentTheme } from "@/hooks/useAccentTheme";

import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";

const WorkspaceAdmin = lazy(() => import("./components/workspace/WorkspaceAdmin"));
const WorkspaceIntake = lazy(() => import("./components/workspace/WorkspaceIntake"));
const WorkspaceSettings = lazy(() => import("./components/workspace/WorkspaceSettings"));
const WorkspaceNetwork = lazy(() => import("./components/workspace/WorkspaceNetwork"));
const WorkspaceMessages = lazy(() => import("./components/workspace/WorkspaceMessages"));
const WorkspaceWorkbench = lazy(() => import("./components/workspace/WorkspaceWorkbench"));
const AccessOverview = lazy(() => import("./pages/AccessOverview.tsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.tsx"));
const SentinelPath = lazy(() => import("./pages/SentinelPath.tsx"));
const Pledge = lazy(() => import("./pages/Pledge.tsx"));
const SentinelApply = lazy(() => import("./pages/SentinelApply.tsx"));
const Wards = lazy(() => import("./pages/Wards.tsx"));
const Auth = lazy(() => import("./pages/Auth.tsx"));
const Admin = lazy(() => import("./pages/Admin.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const Behoerde = lazy(() => import("./pages/Behoerde.tsx"));
const BehoerdeNetwork = lazy(() => import("./pages/BehoerdeNetwork.tsx"));
const BehoerdeVerwaltung = lazy(() => import("./pages/BehoerdeVerwaltung.tsx"));
const Shelters = lazy(() => import("./pages/Shelters.tsx"));
const ShelterProfile = lazy(() => import("./pages/ShelterProfile.tsx"));
const SentinelNetwork = lazy(() => import("./pages/SentinelNetwork.tsx"));
const Account = lazy(() => import("./pages/Account.tsx"));
const Care = lazy(() => import("./pages/Care.tsx"));

const RouteFallback = () => <PageLoader label="Lade Seite" />;

export const RequireAdmin = ({ children }: { children: React.ReactNode }) => {
  const { user, isAdmin, loading } = useAuth();

  if (loading) {
    return <PageLoader label="Prüfe Zugang" />;
  }
  if (!user) return <Navigate to="/auth" state={{ from: "/admin" }} replace />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
};

export const RequireAuth = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return <PageLoader label="Prüfe Zugang" />;
  }
  if (!user) return <Navigate to="/auth" state={{ from: location.pathname + location.search + location.hash }} replace />;
  return <>{children}</>;
};

// Logged-in users land on their role's real home; the demo lives at /demo.
const DashboardHome = () => {
  const { user, role, loading } = useAuth();
  if (loading) return <RouteFallback />;
  if (!user) return <Navigate to="/auth" state={{ from: "/dashboard" }} replace />;
  const home: Record<string, string> = {
    admin: "/admin",
    behoerde: "/behoerde",
    einrichtung: "/shelters",
    sentinel: "/care",
  };
  return home[role] ? <Navigate to={home[role]} replace /> : <AccessOverview />;
};

const AppShellRoot = () => {
  const { accent: acc } = useAccentTheme();
  const location = useLocation();
  const inWorkspace = location.pathname.startsWith("/workspace");
  const previousPath = useRef(location.pathname);

  useEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    const frame = requestAnimationFrame(() => document.getElementById("main")?.focus());
    return () => cancelAnimationFrame(frame);
  }, [location.pathname]);

  return (
    <AppAppearanceContext.Provider value={acc}>
    <div className="v2scope min-h-screen antialiased" data-acc={acc} data-app-v2>
      <style>{V2_CSS}</style>
      <ClerkProvider publishableKey={EXTERNAL_CONFIG.CLERK_PUBLISHABLE_KEY}>
        <AuthProvider>
          <div id={inWorkspace ? undefined : "main"} tabIndex={inWorkspace ? undefined : -1}>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/dashboard" element={<DashboardHome />} />
                <Route path="/demo" element={<Dashboard />} />
                <Route path="/care" element={<RequireAuth><Care /></RequireAuth>} />
                <Route path="/sentinel" element={<SentinelPath />} />
                <Route path="/pledge" element={<Pledge />} />
                <Route path="/sentinel/apply" element={<RequireAuth><SentinelApply /></RequireAuth>} />
                <Route path="/wards" element={<RequireAuth><Wards /></RequireAuth>} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/sso-callback" element={<><PageLoader label="Anmeldung abschließen" /><AuthenticateWithRedirectCallback signInUrl="/auth" signUpUrl="/auth?mode=signup" signInFallbackRedirectUrl="/dashboard" signUpFallbackRedirectUrl="/dashboard" /></>} />
                <Route path="/behoerde" element={<RequireAuth><Behoerde /></RequireAuth>} />
                <Route path="/sentinels" element={<RequireAuth><BehoerdeNetwork /></RequireAuth>} />
                <Route path="/behoerde/network" element={<RequireAuth><BehoerdeNetwork /></RequireAuth>} />
                <Route path="/behoerde/verwaltung" element={<RequireAuth><BehoerdeVerwaltung /></RequireAuth>} />
                <Route path="/shelters" element={<RequireAuth><Shelters /></RequireAuth>} />
                <Route path="/shelters/:id" element={<RequireAuth><ShelterProfile /></RequireAuth>} />
                <Route path="/sentinel/network" element={<RequireAuth><SentinelNetwork /></RequireAuth>} />
                <Route path="/admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
                <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
                <Route path="/workspace" element={<RequireAuth><WorkspaceShell /></RequireAuth>}>
                  <Route index element={<WorkspaceWorkbench />} />
                  <Route path="dashboard" element={<WorkspaceWorkbench />} />
                  <Route path="access" element={<AccessOverview />} />
                  <Route path="care" element={<WorkspaceWorkbench area="care" />} />
                  <Route path="housing" element={<WorkspaceWorkbench area="housing" />} />
                  <Route path="documents" element={<WorkspaceWorkbench area="documents" />} />
                  <Route path="placements" element={<WorkspaceWorkbench area="placements" />} />
                  <Route path="contacts" element={<WorkspaceWorkbench area="contacts" />} />
                  <Route path="authority" element={<WorkspaceWorkbench area="authority" />} />
                  <Route path="identification" element={<WorkspaceWorkbench area="identification" />} />
                  <Route path="messages" element={<WorkspaceMessages />} />
                  <Route path="wards" element={<WorkspaceWorkbench area="animals" />} />
                  <Route path="wards/manage" element={<WorkspaceIntake />} />
                  <Route path="wards/advanced" element={<Wards />} />
                  <Route path="wards/:id" element={<WorkspaceWorkbench area="animal" />} />
                  <Route path="behoerde" element={<WorkspaceWorkbench area="authority" />} />
                  <Route path="behoerde/vorgang" element={<Behoerde />} />
                  <Route path="sentinels" element={<WorkspaceNetwork sentinels />} />
                  <Route path="sentinels/details" element={<BehoerdeNetwork />} />
                  <Route path="behoerde/network" element={<BehoerdeNetwork />} />
                  <Route path="behoerde/verwaltung" element={<BehoerdeVerwaltung />} />
                  <Route path="shelters" element={<WorkspaceNetwork />} />
                  <Route path="shelters/manage" element={<Shelters />} />
                  <Route path="shelters/:id" element={<ShelterProfile />} />
                  <Route path="sentinel/network" element={<SentinelNetwork />} />
                  <Route path="sentinel/apply" element={<SentinelApply />} />
                  <Route path="admin" element={<RequireAdmin><WorkspaceAdmin /></RequireAdmin>} />
                  <Route path="admin/manage" element={<RequireAdmin><Admin /></RequireAdmin>} />
                  <Route path="account" element={<WorkspaceSettings />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </div>
        </AuthProvider>
      </ClerkProvider>
    </div>
    </AppAppearanceContext.Provider>
  );
};

export default AppShellRoot;
